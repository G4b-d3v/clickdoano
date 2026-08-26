import { useState, type FormEvent } from "react";
import { protectedBackupMinimumPasswordLength } from "../lib/lab-save";

type BackupDialogProps = {
  mode: "export" | "import";
  fileName?: string;
  busy: boolean;
  error: string;
  onClose: () => void;
  onSubmit: (password: string) => Promise<void>;
};

export function BackupDialog({ mode, fileName, busy, error, onClose, onSubmit }: BackupDialogProps) {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [localError, setLocalError] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (mode === "export" && password.length < protectedBackupMinimumPasswordLength) return setLocalError(`Use pelo menos ${protectedBackupMinimumPasswordLength} caracteres.`);
    if (mode === "export" && password !== confirmation) return setLocalError("As senhas não coincidem.");
    setLocalError("");
    await onSubmit(password);
  }

  return <div className="backup-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}>
    <section className="backup-modal" role="dialog" aria-modal="true" aria-labelledby="backup-dialog-title">
      <div><p className="eyebrow">Arquivo protegido</p><h2 id="backup-dialog-title">{mode === "export" ? "Criar backup portátil" : "Abrir backup"}</h2><p>{mode === "export" ? "O arquivo será cifrado com esta senha. Ela não é armazenada e não poderá ser recuperada." : `Digite a senha de ${fileName || "este backup"}. Saves JSON antigos podem ser importados com o campo vazio.`}</p></div>
      <form onSubmit={submit}>
        <label>Senha<input type="password" value={password} minLength={mode === "export" ? protectedBackupMinimumPasswordLength : undefined} autoFocus autoComplete="new-password" onChange={(event) => setPassword(event.target.value)} /></label>
        {mode === "export" && <label>Confirmar senha<input type="password" value={confirmation} minLength={protectedBackupMinimumPasswordLength} autoComplete="new-password" onChange={(event) => setConfirmation(event.target.value)} /></label>}
        {(localError || error) && <p className="backup-error" role="alert">{localError || error}</p>}
        <div className="backup-actions"><button className="button secondary" type="button" disabled={busy} onClick={onClose}>Cancelar</button><button className="button primary" type="submit" disabled={busy}>{busy ? "Processando…" : mode === "export" ? "Baixar backup" : "Descriptografar"}</button></div>
      </form>
    </section>
  </div>;
}
