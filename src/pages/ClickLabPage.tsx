import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { BackupDialog } from "../components/BackupDialog";
import {
  achievements,
  activateSurge,
  anomalySecondsRemaining,
  applyOfflineGain,
  buyGenerator,
  buyResearch,
  canRebirth,
  chooseSpecialization,
  completeContract,
  contractReward,
  createLabState,
  dailyContracts,
  formatCompactNumber,
  formatContractCountdown,
  formatNumber,
  generatorMilestoneMultiplier,
  generatorPurchaseQuote,
  generators,
  getContractWindow,
  getCurrentLabPhase,
  getLabSynergies,
  labPhases,
  nextGeneratorMilestone,
  precisionMultiplier,
  productionPerSecond,
  rebirthLab,
  rebirthReward,
  rebirthTarget,
  research,
  resolveAnomaly,
  surgeSecondsRemaining,
  tapLab,
  tapValue,
  tickLab,
  type BuyMode,
  type LabState
} from "../lib/lab";
import { exportProtectedBackup, importProtectedBackup, loadEncryptedLabSession, saveEncryptedLabState } from "../lib/lab-save";

type LabTab = "office" | "research" | "contracts" | "achievements";
type BackupFlow = { mode: "export" } | { mode: "import"; raw: string; fileName: string };

function formatPlayTime(seconds: number) {
  const hours = Math.floor(seconds / 3_600);
  const minutes = Math.floor(seconds % 3_600 / 60);
  return hours ? `${hours}h ${String(minutes).padStart(2, "0")}min` : `${minutes} min`;
}

export function ClickLabPage() {
  const [state, setState] = useState<LabState | null>(null);
  const [tab, setTab] = useState<LabTab>("office");
  const [buyMode, setBuyMode] = useState<BuyMode>(1);
  const [showTools, setShowTools] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [offlineNotice, setOfflineNotice] = useState(0);
  const [storageAvailable, setStorageAvailable] = useState(true);
  const [storageMessage, setStorageMessage] = useState("");
  const [saveStatus, setSaveStatus] = useState<"loading" | "protected" | "saving" | "error">("loading");
  const [backupFlow, setBackupFlow] = useState<BackupFlow | null>(null);
  const [backupBusy, setBackupBusy] = useState(false);
  const [backupError, setBackupError] = useState("");
  const stateRef = useRef<LabState | null>(null);
  const importRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    void loadEncryptedLabSession().then((session) => {
      if (!active) return;
      setState(session.state);
      stateRef.current = session.state;
      setOfflineNotice(session.offlineAmount);
      setStorageAvailable(session.available);
      setStorageMessage(session.error ?? (session.migrated ? "Seu arquivo antigo foi cifrado neste dispositivo." : "Save cifrado com chave deste dispositivo."));
      setSaveStatus(session.available ? "protected" : "error");
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const interval = window.setInterval(() => {
      const timestamp = Date.now();
      setNow(timestamp);
      setState((current) => current ? tickLab(current, 1, timestamp) : current);
    }, 1_000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    stateRef.current = state;
    if (!state || !storageAvailable) return;
    const timeout = window.setTimeout(() => {
      setSaveStatus("saving");
      void saveEncryptedLabState(state).then(() => setSaveStatus("protected")).catch((error) => {
        setSaveStatus("error");
        setStorageAvailable(false);
        setStorageMessage(error instanceof Error ? error.message : "Não foi possível proteger o save.");
      });
    }, 750);
    return () => window.clearTimeout(timeout);
  }, [state, storageAvailable]);

  useEffect(() => {
    const persistWhenHidden = () => {
      if (document.visibilityState === "hidden" && stateRef.current && storageAvailable) void saveEncryptedLabState(stateRef.current);
    };
    document.addEventListener("visibilitychange", persistWhenHidden);
    return () => document.removeEventListener("visibilitychange", persistWhenHidden);
  }, [storageAvailable]);

  function changeState(update: (current: LabState) => LabState) {
    setState((current) => current ? update(current) : current);
  }

  function downloadBackup(contents: string) {
    const blob = new Blob([contents], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "click-lab-backup.cdasave";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function importSave(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setBackupError("");
    setBackupFlow({ mode: "import", raw: await file.text(), fileName: file.name });
    event.target.value = "";
  }

  async function submitBackup(password: string) {
    if (!state || !backupFlow) return;
    setBackupBusy(true);
    setBackupError("");
    try {
      if (backupFlow.mode === "export") downloadBackup(await exportProtectedBackup(state, password));
      else {
        const imported = applyOfflineGain(await importProtectedBackup(backupFlow.raw, password));
        await saveEncryptedLabState(imported.state);
        setState(imported.state);
        setOfflineNotice(imported.offlineAmount);
        setStorageAvailable(true);
        setSaveStatus("protected");
        setStorageMessage("Backup descriptografado e protegido neste dispositivo.");
      }
      setBackupFlow(null);
    } catch (error) {
      setBackupError(error instanceof Error ? error.message : "Não foi possível processar o backup.");
    } finally { setBackupBusy(false); }
  }

  if (!state) return <div className="lab-loading" role="status"><span className="status-dot" /><strong>Descriptografando a bancada…</strong><small>A chave permanece neste navegador.</small></div>;

  const pps = productionPerSecond(state, now);
  const surgeRemaining = surgeSecondsRemaining(state, now);
  const contracts = dailyContracts(state, now);
  const contractWindow = getContractWindow(now);
  const phase = getCurrentLabPhase(state);
  const phaseCurrent = Math.min(phase.target, phase.current(state));
  const phaseProgress = Math.min(100, phaseCurrent / phase.target * 100);
  const synergies = getLabSynergies(state);
  const activeSynergies = synergies.filter((synergy) => synergy.active).length;
  const anomalyRemaining = anomalySecondsRemaining(state, now);

  return <div className="content-width lab-page">
    <section className="lab-page-hero" data-reveal="game">
      <div><p className="eyebrow">Jogo individual · salvo neste navegador</p><h1>Click Lab</h1><p>Monte uma bancada capaz de produzir sozinha. Cada rodada começa manual, ganha escala com módulos e termina quando você transforma todo o trabalho em conhecimento permanente.</p></div>
      <div className="lab-summary"><span><b>{formatNumber(state.cores)}</b> núcleos</span><span><b>{state.rebirths}</b> ciclos concluídos</span><span className={saveStatus === "error" ? "save-state error" : "save-state"}><b>{saveStatus === "saving" ? "Salvando" : saveStatus === "error" ? "Sem proteção" : "Protegido"}</b> {saveStatus === "error" ? "nesta sessão" : "neste dispositivo"}</span></div>
    </section>

    {offlineNotice > 0 && <aside className="offline-notice" role="status"><div><strong>A bancada continuou trabalhando.</strong><span>Você recebeu {formatNumber(offlineNotice, 1)} cargas pela produção offline.</span></div><button type="button" onClick={() => setOfflineNotice(0)}>Entendi</button></aside>}
    {storageMessage && <aside className={storageAvailable ? "secure-save-notice" : "secure-save-notice error"} role="status"><span aria-hidden="true">{storageAvailable ? "◇" : "!"}</span><div><strong>{storageAvailable ? "Arquivo local protegido" : "Progresso apenas nesta sessão"}</strong><small>{storageMessage}</small></div></aside>}
    {state.anomaly?.status === "pending" && <aside className="anomaly-card pending" role="status"><div><p className="eyebrow">Sinal instável · {anomalyRemaining}s</p><h2>Uma anomalia atravessou a bancada.</h2><p>Escolha onde concentrar a energia antes que o sinal desapareça.</p></div><div className="anomaly-actions"><button type="button" onClick={() => changeState((current) => resolveAnomaly(current, "manual", now))}><b>Condensar no coletor</b><small>Coletas manuais x3 por três minutos</small></button><button type="button" onClick={() => changeState((current) => resolveAnomaly(current, "automation", now))}><b>Distribuir nos módulos</b><small>Produção automática x2 por três minutos</small></button></div></aside>}
    {state.anomaly?.status === "active" && <aside className="anomaly-card active" role="status"><div><p className="eyebrow">Anomalia estabilizada · {anomalyRemaining}s</p><h2>{state.anomaly.effect === "manual" ? "Coleta condensada x3" : "Módulos em sobrefluxo x2"}</h2><p>O efeito termina automaticamente e uma nova leitura será agendada.</p></div><span className="anomaly-orb" aria-hidden="true" /></aside>}

    <section className="lab-objective" aria-labelledby="current-objective" data-reveal="game" data-glow>
      <div><p className="eyebrow">Próximo marco</p><h2 id="current-objective">{phase.title}</h2><p>{phase.description}</p></div>
      <div className="objective-progress"><strong>{formatCompactNumber(phaseCurrent)} / {formatCompactNumber(phase.target)}</strong><div className="progress-track"><span style={{ width: phaseProgress + "%" }} /></div></div>
    </section>

    <section className="lab-dashboard" data-reveal="game">
      <article className="lab-console" data-glow>
        <div className="lab-balance"><p className="eyebrow">Carga disponível</p><output>{formatCompactNumber(state.crystals)}</output><span>{formatNumber(pps, 1)} por segundo</span></div>
        <button className="lab-click-button" type="button" onClick={() => changeState((current) => tapLab(current))}><b>COLETAR</b><small>+{formatNumber(tapValue(state, now), 1)} por toque</small></button>
        <div className="lab-meters">
          <div><span><b>Precisão</b><small>x{precisionMultiplier(state).toFixed(1).replace(".", ",")}</small></span><div className="progress-track"><span style={{ width: state.precision + "%" }} /></div></div>
          <div><span><b>Sobrecarga</b><small>{surgeRemaining ? surgeRemaining + "s restantes" : Math.round(state.surgeCharge) + "%"}</small></span><div className="progress-track surge-track"><span style={{ width: surgeRemaining ? "100%" : state.surgeCharge + "%" }} /></div></div>
        </div>
        <button className="surge-button" type="button" disabled={state.surgeCharge < 100 || surgeRemaining > 0} onClick={() => changeState((current) => activateSurge(current))}>{surgeRemaining ? `Sobrecarga ativa · produção x${synergies.some((item) => item.id === "thermal-network" && item.active) ? "3" : "2,5"}` : state.surgeCharge >= 100 ? `Ativar Sobrecarga por ${state.research.capacitor ? 45 : 30} segundos` : "Complete 100 coletas para liberar a Sobrecarga"}</button>
        <div className="lab-rate"><span><b>{formatNumber(state.totalTaps)}</b> coletas</span><span><b>{formatNumber(state.bestStreak)}</b> melhor sequência</span></div>
      </article>

      <div className="lab-workbench" data-glow>
        <div className="lab-toolbar">
          <div className="lab-tabs" role="tablist" aria-label="Seções do Click Lab">
            <button type="button" className={tab === "office" ? "active" : ""} onClick={() => setTab("office")}>Módulos</button>
            <button type="button" className={tab === "research" ? "active" : ""} onClick={() => setTab("research")}>Pesquisa</button>
            <button type="button" className={tab === "contracts" ? "active" : ""} onClick={() => setTab("contracts")}>Contratos <span>15</span></button>
            <button type="button" className={tab === "achievements" ? "active" : ""} onClick={() => setTab("achievements")}>Arquivo <span>{state.achievements.length}/50</span></button>
          </div>
          <button className="lab-tools-button" type="button" aria-expanded={showTools} onClick={() => setShowTools((value) => !value)}>Gerenciar arquivo</button>
        </div>

        {showTools && <div className="lab-toolbox"><button type="button" onClick={() => { setBackupError(""); setBackupFlow({ mode: "export" }); }}>Exportar backup cifrado</button><button type="button" onClick={() => importRef.current?.click()}>Importar backup</button><button type="button" onClick={() => { if (window.confirm("Reiniciar todo o progresso do Click Lab? A chave deste dispositivo será preservada.")) setState(createLabState()); }}>Reiniciar bancada</button><input ref={importRef} type="file" accept=".cdasave,application/json" onChange={importSave} hidden /></div>}

        <div className="lab-panel">
          {tab === "office" && <div className="office-panel">
            <div className="panel-heading"><div><p className="eyebrow">Produção</p><h2>Módulos da bancada</h2></div><div className="buy-mode" aria-label="Quantidade de compra">{([1, 10, "max"] as BuyMode[]).map((mode) => <button type="button" className={buyMode === mode ? "active" : ""} key={String(mode)} onClick={() => setBuyMode(mode)}>{mode === "max" ? "Máx." : "x" + mode}</button>)}</div></div>
            <div className="upgrade-list">{generators.map((generator) => {
              const level = state.generators[generator.id];
              const unlocked = state.totalGenerated >= generator.unlockAt;
              const quote = generatorPurchaseQuote(state, generator, buyMode);
              const nextMilestone = nextGeneratorMilestone(level);
              return <button type="button" className={"upgrade-row" + (!unlocked ? " locked" : "")} key={generator.id} disabled={!unlocked || !quote.quantity} onClick={() => changeState((current) => buyGenerator(current, generator.id, buyMode))}>
                <span className="upgrade-icon">{generator.icon}</span><span><b>{generator.name} <em>Nv. {level}</em></b><small>{generator.description}</small>{!unlocked && <span className="unlock-note">Disponível após {formatNumber(generator.unlockAt)} cargas produzidas</span>}{unlocked && nextMilestone && <span className="milestone-note">Próximo marco: nível {nextMilestone} · produção x{generatorMilestoneMultiplier(nextMilestone)}</span>}</span><strong>{unlocked ? quote.quantity ? `${formatNumber(quote.cost)} · +${quote.quantity}` : "Sem carga" : "Bloqueado"}</strong>
              </button>;
            })}</div>
          </div>}

          {tab === "research" && <div className="research-panel">
            <div className="panel-heading"><div><p className="eyebrow">Decisões permanentes e de rodada</p><h2>Caderno técnico</h2></div></div>
            <div className="specialization-card"><div><p className="eyebrow">Especialização da rodada</p><h3>{state.specialization === "manual" ? "Método manual" : state.specialization === "automation" ? "Método automático" : "Escolha como esta bancada trabalha"}</h3><p>{state.specialization === "manual" ? "Coletas manuais valem 75% a mais e a precisão sobe mais rápido." : state.specialization === "automation" ? "Todos os módulos produzem 35% a mais." : "A escolha é liberada após 25 mil cargas e dura até o próximo renascimento."}</p></div>{!state.specialization && <div className="specialization-actions"><button type="button" disabled={state.totalGenerated < 25_000} onClick={() => changeState((current) => chooseSpecialization(current, "manual"))}>Priorizar coleta</button><button type="button" disabled={state.totalGenerated < 25_000} onClick={() => changeState((current) => chooseSpecialization(current, "automation"))}>Priorizar módulos</button></div>}</div>
            <div className="research-list">{research.map((item) => { const done = state.research[item.id]; const balance = item.currency === "cores" ? state.cores : state.crystals; return <button type="button" className={"research-row" + (done ? " done" : "")} key={item.id} disabled={done || balance < item.cost} onClick={() => changeState((current) => buyResearch(current, item.id))}><span>✦</span><span><b>{item.name}</b><small>{item.description}</small></span><strong>{done ? "Concluída" : formatNumber(item.cost) + " " + (item.currency === "cores" ? "núcleo(s)" : "cargas")}</strong></button>; })}</div>
            <div className="rebirth-card"><div><p className="eyebrow">Renascimento</p><h3>Arquive a rodada e comece melhor.</h3><p>Ao produzir {formatNumber(rebirthTarget)} cargas nesta rodada, você pode reiniciar módulos e pesquisas temporárias em troca de Núcleos. Pesquisas compradas com Núcleos permanecem; cada Núcleo também acrescenta 8% à produção futura.</p></div><button className="button primary" type="button" disabled={!canRebirth(state)} onClick={() => changeState((current) => rebirthLab(current))}>{canRebirth(state) ? "Concluir ciclo · +" + rebirthReward(state) : formatCompactNumber(state.runGenerated) + " / " + formatCompactNumber(rebirthTarget)}</button></div>
          </div>}

          {tab === "contracts" && <div className="goals-list"><section><div className="contract-heading"><div><p className="eyebrow">Contratos de 12 horas</p><h2>Trabalhos com prazo</h2></div><small>Renovação em {formatContractCountdown(contractWindow.endsAt, now)}</small></div><p className="panel-intro">Quinze tarefas acompanham coleta, produção e decisões de bancada. Cada entrega concede {formatNumber(contractReward(state))} cargas e a lista é renovada às 00h e 12h.</p><div className="contract-list">{contracts.map((contract) => { const complete = contract.current >= contract.target; const claimed = state.completedContracts.includes(contract.id); return <article className="contract-row" key={contract.id}><div><b>{contract.label}</b><small>{contract.description}</small><div className="progress-track"><span style={{ width: Math.min(100, contract.current / contract.target * 100) + "%" }} /></div></div><button type="button" disabled={!complete || claimed} onClick={() => changeState((current) => completeContract(current, contract.id))}>{claimed ? "Entregue" : complete ? "Receber" : formatNumber(contract.current) + "/" + formatNumber(contract.target)}</button></article>; })}</div></section></div>}

          {tab === "achievements" && <div><div className="panel-heading"><div><p className="eyebrow">Registro permanente</p><h2>Arquivo de conquistas</h2></div><strong>{state.achievements.length} de 50</strong></div><div className="achievement-grid">{achievements.map((achievement) => <article className={state.achievements.includes(achievement.id) ? "achievement unlocked" : "achievement"} key={achievement.id}><span>{state.achievements.includes(achievement.id) ? "✦" : "○"}</span><div><b>{achievement.title}</b><small>{achievement.description}</small></div></article>)}</div></div>}
        </div>
      </div>
    </section>

    <section className="lab-insights" aria-label="Sistemas avançados do Click Lab" data-reveal="game">
      <article className="synergy-panel" data-glow><div className="panel-heading"><div><p className="eyebrow">Engenharia combinada</p><h2>Sinergias da bancada</h2></div><strong>{activeSynergies}/6 ativas</strong></div><div className="synergy-grid">{synergies.map((synergy) => <div className={synergy.active ? "synergy active" : "synergy"} key={synergy.id}><span aria-hidden="true">{synergy.active ? "✦" : "◇"}</span><div><b>{synergy.name}</b><small>{synergy.description}</small></div></div>)}</div></article>
      <article className="lab-statistics" data-glow><div className="panel-heading"><div><p className="eyebrow">Registro permanente</p><h2>Diário da bancada</h2></div></div><div className="lab-stat-grid"><div><span>Tempo em operação</span><strong>{formatPlayTime(state.timePlayedSeconds)}</strong></div><div><span>Maior produção</span><strong>{formatCompactNumber(state.bestProductionPerSecond)}/s</strong></div><div><span>Produção offline</span><strong>{formatCompactNumber(state.offlineGenerated)}</strong></div><div><span>Anomalias resolvidas</span><strong>{formatNumber(state.anomaliesResolved)}</strong></div></div><p className="next-anomaly">{state.anomaly ? "Há uma leitura de anomalia em andamento." : `Próxima varredura em aproximadamente ${Math.max(1, Math.ceil((state.nextAnomalyAt - now) / 60_000))} min.`}</p></article>
    </section>

    <section className="lab-roadmap" data-reveal="game"><div><p className="eyebrow">Primeira sessão</p><h2>Uma bancada, seis marcos.</h2><p>O roteiro abaixo organiza o primeiro ciclo sem impedir que você compre o que quiser.</p></div><ol>{labPhases.map((item, index) => { const complete = item.current(state) >= item.target; return <li className={complete ? "complete" : item.id === phase.id ? "current" : ""} key={item.id}><span>{complete ? "✓" : String(index + 1).padStart(2, "0")}</span><div><b>{item.title}</b><small>{item.description}</small></div></li>; })}</ol></section>
    {backupFlow && <BackupDialog mode={backupFlow.mode} fileName={backupFlow.mode === "import" ? backupFlow.fileName : undefined} busy={backupBusy} error={backupError} onClose={() => { if (!backupBusy) setBackupFlow(null); }} onSubmit={submitBackup} />}
  </div>;
}
