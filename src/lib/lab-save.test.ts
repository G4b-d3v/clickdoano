import { describe, expect, it } from "vitest";
import { createLabState } from "./lab";
import { exportProtectedBackup, importProtectedBackup, protectedBackupMinimumPasswordLength, type PortableSaveEnvelope } from "./lab-save";

describe("backups protegidos do Click Lab", () => {
  it("cifra, restaura e usa um IV novo em cada exportação", async () => {
    const state = createLabState();
    state.crystals = 98_765;
    state.generators.cursor = 12;
    const password = "uma-senha-segura";
    const first = await exportProtectedBackup(state, password);
    const second = await exportProtectedBackup(state, password);
    const firstEnvelope = JSON.parse(first) as PortableSaveEnvelope;
    const secondEnvelope = JSON.parse(second) as PortableSaveEnvelope;
    expect(first).not.toContain("98765");
    expect(firstEnvelope.iv).not.toBe(secondEnvelope.iv);
    expect((await importProtectedBackup(first, password)).crystals).toBe(98_765);
  }, 15_000);

  it("rejeita senha incorreta e conteúdo adulterado", async () => {
    const password = "outra-senha-segura";
    const raw = await exportProtectedBackup(createLabState(), password);
    await expect(importProtectedBackup(raw, "senha-incorreta")).rejects.toThrow("Senha incorreta ou backup alterado");
    const envelope = JSON.parse(raw) as PortableSaveEnvelope;
    envelope.ciphertext = `${envelope.ciphertext[0] === "A" ? "B" : "A"}${envelope.ciphertext.slice(1)}`;
    await expect(importProtectedBackup(JSON.stringify(envelope), password)).rejects.toThrow("Senha incorreta ou backup alterado");
  }, 15_000);

  it("exige uma senha portátil com comprimento mínimo", async () => {
    await expect(exportProtectedBackup(createLabState(), "x".repeat(protectedBackupMinimumPasswordLength - 1))).rejects.toThrow("pelo menos");
  });
});
