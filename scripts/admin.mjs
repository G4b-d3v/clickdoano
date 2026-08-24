import { readFile } from "node:fs/promises";
import { cert, initializeApp } from "firebase-admin/app";
import { FieldValue, getFirestore } from "firebase-admin/firestore";

function readArgument(name) {
  const index = process.argv.indexOf(name);
  return index === -1 ? "" : process.argv[index + 1] || "";
}

function numberArgument(name, fallback) {
  const value = Number(readArgument(name));
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

const command = process.argv[2];
const credentialsPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;

if (!credentialsPath) {
  throw new Error("Defina GOOGLE_APPLICATION_CREDENTIALS com o caminho do JSON da conta de serviço.");
}

const serviceAccount = JSON.parse(await readFile(credentialsPath, "utf8"));
initializeApp({ credential: cert(serviceAccount), projectId: "clickdoano" });
const database = getFirestore();

if (command === "announcement") {
  const isTurningOff = process.argv.includes("--off");
  const title = readArgument("--title").trim();
  const message = readArgument("--message").trim();
  const id = readArgument("--id").trim() || "announcement-" + Date.now();
  const minutes = numberArgument("--minutes", 120);
  if (!isTurningOff && (!title || !message)) {
    throw new Error("Use --title e --message, ou --off para ocultar o anúncio.");
  }
  if (title.length > 90 || message.length > 280) {
    throw new Error("O título aceita até 90 caracteres e a mensagem até 280.");
  }
  await database.doc("settings/announcement").set({
    enabled: !isTurningOff,
    id,
    title: isTurningOff ? "" : title,
    message: isTurningOff ? "" : message,
    expiresAt: isTurningOff ? null : new Date(Date.now() + minutes * 60_000),
    updatedAt: FieldValue.serverTimestamp()
  });
  console.log(isTurningOff ? "Anúncio global ocultado." : "Anúncio publicado: " + title);
} else if (command === "update") {
  const title = readArgument("--title").trim();
  const summary = readArgument("--summary").trim();
  const body = readArgument("--body").trim();
  const id = readArgument("--id").trim() || "update-" + Date.now();
  if (!title || !summary || !body) {
    throw new Error("Use --title, --summary e --body para publicar uma novidade.");
  }
  if (title.length > 120 || summary.length > 240 || body.length > 2_000) {
    throw new Error("Limites: título 120, resumo 240 e texto 2000 caracteres.");
  }
  await database.doc("updates/" + id).set({
    title,
    summary,
    body,
    publishedAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp()
  });
  console.log("Novidade publicada: " + title);
} else {
  throw new Error("Comando inválido. Use announcement ou update.");
}
