import { LAB_SAVE_KEY, applyOfflineGain, createLabState, importLabState, serializeLabState, type LabState } from "./lab";

const DATABASE_NAME = "clickdoano-secure";
const DATABASE_VERSION = 1;
const STORE_NAME = "lab";
const DEVICE_KEY_ID = "device-key-v1";
const SAVE_ID = "encrypted-save-v1";
const LOCAL_AAD = "clickdoano:lab:local:v1";
const BACKUP_AAD = "clickdoano:lab:backup:v1";
const PBKDF2_ITERATIONS = 310_000;
const MINIMUM_PASSWORD_LENGTH = 10;

export type EncryptedSaveEnvelope = {
  format: "clickdoano-lab-local";
  envelopeVersion: 1;
  iv: string;
  ciphertext: string;
  updatedAt: number;
};

export type PortableSaveEnvelope = {
  format: "clickdoano-lab-backup";
  envelopeVersion: 1;
  kdf: "PBKDF2-SHA256";
  iterations: number;
  salt: string;
  iv: string;
  ciphertext: string;
  createdAt: number;
};

export type EncryptedLabSession = {
  state: LabState;
  offlineAmount: number;
  offlineSeconds: number;
  available: boolean;
  migrated: boolean;
  error?: string;
};

const encoder = new TextEncoder();
const decoder = new TextDecoder();
let databasePromise: Promise<IDBDatabase> | null = null;
let deviceKeyPromise: Promise<CryptoKey> | null = null;
let saveQueue: Promise<void> = Promise.resolve();

function toArrayBuffer(bytes: Uint8Array) {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

function bytesToBase64(bytes: Uint8Array) {
  let binary = "";
  for (let index = 0; index < bytes.length; index += 1) binary += String.fromCharCode(bytes[index]);
  return btoa(binary);
}

function base64ToBytes(value: string) {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

function randomBytes(length: number) {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return bytes;
}

function readLegacySave() {
  try { return window.localStorage.getItem(LAB_SAVE_KEY); } catch { return null; }
}

function removeLegacySave() {
  try { window.localStorage.removeItem(LAB_SAVE_KEY); } catch { /* O save cifrado já foi confirmado. */ }
}

function openDatabase() {
  if (!globalThis.indexedDB) return Promise.reject(new Error("IndexedDB indisponível."));
  if (databasePromise) return databasePromise;
  databasePromise = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) request.result.createObjectStore(STORE_NAME);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Não foi possível abrir o armazenamento protegido."));
    request.onblocked = () => reject(new Error("O armazenamento protegido está bloqueado por outra aba."));
  });
  return databasePromise;
}

function transactionComplete(transaction: IDBTransaction) {
  return new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error("Falha ao gravar o arquivo protegido."));
    transaction.onabort = () => reject(transaction.error ?? new Error("A gravação do arquivo protegido foi interrompida."));
  });
}

async function readRecord<T>(key: IDBValidKey) {
  const database = await openDatabase();
  return new Promise<T | undefined>((resolve, reject) => {
    const request = database.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).get(key);
    request.onsuccess = () => resolve(request.result as T | undefined);
    request.onerror = () => reject(request.error ?? new Error("Falha ao ler o arquivo protegido."));
  });
}

async function writeRecord(key: IDBValidKey, value: unknown) {
  const database = await openDatabase();
  const transaction = database.transaction(STORE_NAME, "readwrite");
  transaction.objectStore(STORE_NAME).put(value, key);
  await transactionComplete(transaction);
}

async function getDeviceKey() {
  if (!globalThis.crypto?.subtle) throw new Error("Web Crypto indisponível.");
  if (deviceKeyPromise) return deviceKeyPromise;
  deviceKeyPromise = (async () => {
    const stored = await readRecord<CryptoKey>(DEVICE_KEY_ID);
    if (stored) return stored;
    const generated = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
    await writeRecord(DEVICE_KEY_ID, generated);
    return generated;
  })();
  return deviceKeyPromise;
}

function isLocalEnvelope(value: unknown): value is EncryptedSaveEnvelope {
  if (!value || typeof value !== "object") return false;
  const envelope = value as Partial<EncryptedSaveEnvelope>;
  return envelope.format === "clickdoano-lab-local" && envelope.envelopeVersion === 1 && typeof envelope.iv === "string" && typeof envelope.ciphertext === "string";
}

function isPortableEnvelope(value: unknown): value is PortableSaveEnvelope {
  if (!value || typeof value !== "object") return false;
  const envelope = value as Partial<PortableSaveEnvelope>;
  return envelope.format === "clickdoano-lab-backup" && envelope.envelopeVersion === 1 && envelope.kdf === "PBKDF2-SHA256" &&
    envelope.iterations === PBKDF2_ITERATIONS && typeof envelope.salt === "string" && typeof envelope.iv === "string" && typeof envelope.ciphertext === "string";
}

async function encryptWithKey(plaintext: string, key: CryptoKey, additionalData: string) {
  const iv = randomBytes(12);
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv: toArrayBuffer(iv), additionalData: toArrayBuffer(encoder.encode(additionalData)) }, key, toArrayBuffer(encoder.encode(plaintext)));
  return { iv: bytesToBase64(iv), ciphertext: bytesToBase64(new Uint8Array(ciphertext)) };
}

async function decryptWithKey(iv: string, ciphertext: string, key: CryptoKey, additionalData: string) {
  const decrypted = await crypto.subtle.decrypt({ name: "AES-GCM", iv: toArrayBuffer(base64ToBytes(iv)), additionalData: toArrayBuffer(encoder.encode(additionalData)) }, key, toArrayBuffer(base64ToBytes(ciphertext)));
  return decoder.decode(decrypted);
}

async function deriveBackupKey(password: string, salt: Uint8Array, iterations: number) {
  const material = await crypto.subtle.importKey("raw", toArrayBuffer(encoder.encode(password)), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: toArrayBuffer(salt), iterations }, material, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

async function writeEncryptedState(state: LabState) {
  const key = await getDeviceKey();
  const encrypted = await encryptWithKey(serializeLabState(state), key, LOCAL_AAD);
  const envelope: EncryptedSaveEnvelope = { format: "clickdoano-lab-local", envelopeVersion: 1, ...encrypted, updatedAt: Date.now() };
  await writeRecord(SAVE_ID, envelope);
}

export function saveEncryptedLabState(state: LabState) {
  const operation = saveQueue.then(() => writeEncryptedState(state));
  saveQueue = operation.catch(() => undefined);
  return operation;
}

export async function loadEncryptedLabSession(): Promise<EncryptedLabSession> {
  try {
    const envelope = await readRecord<EncryptedSaveEnvelope>(SAVE_ID);
    if (envelope) {
      if (!isLocalEnvelope(envelope)) throw new Error("O formato do arquivo protegido não é reconhecido.");
      const plaintext = await decryptWithKey(envelope.iv, envelope.ciphertext, await getDeviceKey(), LOCAL_AAD);
      const state = importLabState(plaintext);
      if (!state) throw new Error("O arquivo protegido contém dados incompatíveis.");
      return { ...applyOfflineGain(state), available: true, migrated: false };
    }

    const legacyRaw = readLegacySave();
    const legacyState = legacyRaw ? importLabState(legacyRaw) : null;
    const session = applyOfflineGain(legacyState ?? createLabState());
    await writeEncryptedState(session.state);
    if (legacyState) removeLegacySave();
    return { ...session, available: true, migrated: Boolean(legacyState) };
  } catch (error) {
    const legacyRaw = readLegacySave();
    const legacyState = legacyRaw ? importLabState(legacyRaw) : null;
    return {
      ...applyOfflineGain(legacyState ?? createLabState()),
      available: false,
      migrated: false,
      error: error instanceof Error ? error.message : "O armazenamento protegido não está disponível."
    };
  }
}

export async function exportProtectedBackup(state: LabState, password: string) {
  if (password.length < MINIMUM_PASSWORD_LENGTH) throw new Error(`Use uma senha com pelo menos ${MINIMUM_PASSWORD_LENGTH} caracteres.`);
  const salt = randomBytes(16);
  const key = await deriveBackupKey(password, salt, PBKDF2_ITERATIONS);
  const encrypted = await encryptWithKey(serializeLabState(state), key, BACKUP_AAD);
  const envelope: PortableSaveEnvelope = {
    format: "clickdoano-lab-backup",
    envelopeVersion: 1,
    kdf: "PBKDF2-SHA256",
    iterations: PBKDF2_ITERATIONS,
    salt: bytesToBase64(salt),
    ...encrypted,
    createdAt: Date.now()
  };
  return JSON.stringify(envelope);
}

export async function importProtectedBackup(raw: string, password: string) {
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { throw new Error("O arquivo selecionado não contém um save válido."); }
  if (!isPortableEnvelope(parsed)) {
    const legacy = importLabState(raw);
    if (!legacy) throw new Error("O arquivo selecionado não é compatível com o Click Lab.");
    return legacy;
  }
  if (!password) throw new Error("Informe a senha usada ao criar este backup.");
  try {
    const key = await deriveBackupKey(password, base64ToBytes(parsed.salt), parsed.iterations);
    const plaintext = await decryptWithKey(parsed.iv, parsed.ciphertext, key, BACKUP_AAD);
    const state = importLabState(plaintext);
    if (!state) throw new Error("O conteúdo descriptografado é incompatível.");
    return state;
  } catch {
    throw new Error("Senha incorreta ou backup alterado.");
  }
}

export const protectedBackupMinimumPasswordLength = MINIMUM_PASSWORD_LENGTH;
