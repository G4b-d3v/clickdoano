import { useEffect, useRef, useState, type ChangeEvent } from "react";
import {
  achievements,
  activateSurge,
  buyGenerator,
  buyResearch,
  canRebirth,
  chooseSpecialization,
  completeContract,
  contractReward,
  createLabState,
  dailyContracts,
  exportLabState,
  formatCompactNumber,
  formatContractCountdown,
  formatNumber,
  generatorMilestoneMultiplier,
  generatorPurchaseQuote,
  generators,
  getContractWindow,
  getCurrentLabPhase,
  importLabState,
  labPhases,
  loadLabSession,
  nextGeneratorMilestone,
  precisionMultiplier,
  productionPerSecond,
  rebirthLab,
  rebirthReward,
  rebirthTarget,
  research,
  saveLabState,
  surgeSecondsRemaining,
  tapLab,
  tapValue,
  tickLab,
  type BuyMode,
  type LabState
} from "../lib/lab";

type LabTab = "office" | "research" | "contracts" | "achievements";

export function ClickLabPage() {
  const [initialSession] = useState(loadLabSession);
  const [state, setState] = useState<LabState>(initialSession.state);
  const [tab, setTab] = useState<LabTab>("office");
  const [buyMode, setBuyMode] = useState<BuyMode>(1);
  const [showTools, setShowTools] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [offlineNotice, setOfflineNotice] = useState(initialSession.offlineAmount);
  const importRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const interval = window.setInterval(() => {
      const timestamp = Date.now();
      setNow(timestamp);
      setState((current) => tickLab(current, 1, timestamp));
    }, 1_000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => { saveLabState(state); }, [state]);

  function downloadSave() {
    const blob = new Blob([exportLabState(state)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "click-lab-progresso.json";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function importSave(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const next = importLabState(await file.text());
    if (next) setState(next);
    event.target.value = "";
  }

  const pps = productionPerSecond(state, now);
  const surgeRemaining = surgeSecondsRemaining(state, now);
  const contracts = dailyContracts(state, now);
  const contractWindow = getContractWindow(now);
  const phase = getCurrentLabPhase(state);
  const phaseCurrent = Math.min(phase.target, phase.current(state));
  const phaseProgress = Math.min(100, phaseCurrent / phase.target * 100);

  return <div className="content-width lab-page">
    <section className="lab-page-hero">
      <div><p className="eyebrow">Jogo individual · salvo neste navegador</p><h1>Click Lab</h1><p>Monte uma bancada capaz de produzir sozinha. Cada rodada começa manual, ganha escala com módulos e termina quando você transforma todo o trabalho em conhecimento permanente.</p></div>
      <div className="lab-summary"><span><b>{formatNumber(state.cores)}</b> núcleos</span><span><b>{state.rebirths}</b> ciclos concluídos</span></div>
    </section>

    {offlineNotice > 0 && <aside className="offline-notice" role="status"><div><strong>A bancada continuou trabalhando.</strong><span>Você recebeu {formatNumber(offlineNotice, 1)} cargas pela produção offline.</span></div><button type="button" onClick={() => setOfflineNotice(0)}>Entendi</button></aside>}

    <section className="lab-objective" aria-labelledby="current-objective">
      <div><p className="eyebrow">Próximo marco</p><h2 id="current-objective">{phase.title}</h2><p>{phase.description}</p></div>
      <div className="objective-progress"><strong>{formatCompactNumber(phaseCurrent)} / {formatCompactNumber(phase.target)}</strong><div className="progress-track"><span style={{ width: phaseProgress + "%" }} /></div></div>
    </section>

    <section className="lab-dashboard">
      <article className="lab-console">
        <div className="lab-balance"><p className="eyebrow">Carga disponível</p><output>{formatCompactNumber(state.crystals)}</output><span>{formatNumber(pps, 1)} por segundo</span></div>
        <button className="lab-click-button" type="button" onClick={() => setState((current) => tapLab(current))}><b>COLETAR</b><small>+{formatNumber(tapValue(state), 1)} por toque</small></button>
        <div className="lab-meters">
          <div><span><b>Precisão</b><small>x{precisionMultiplier(state).toFixed(1).replace(".", ",")}</small></span><div className="progress-track"><span style={{ width: state.precision + "%" }} /></div></div>
          <div><span><b>Sobrecarga</b><small>{surgeRemaining ? surgeRemaining + "s restantes" : Math.round(state.surgeCharge) + "%"}</small></span><div className="progress-track surge-track"><span style={{ width: surgeRemaining ? "100%" : state.surgeCharge + "%" }} /></div></div>
        </div>
        <button className="surge-button" type="button" disabled={state.surgeCharge < 100 || surgeRemaining > 0} onClick={() => setState((current) => activateSurge(current))}>{surgeRemaining ? "Sobrecarga ativa · produção x2,5" : state.surgeCharge >= 100 ? `Ativar Sobrecarga por ${state.research.capacitor ? 45 : 30} segundos` : "Complete 100 coletas para liberar a Sobrecarga"}</button>
        <div className="lab-rate"><span><b>{formatNumber(state.totalTaps)}</b> coletas</span><span><b>{formatNumber(state.bestStreak)}</b> melhor sequência</span></div>
      </article>

      <div className="lab-workbench">
        <div className="lab-toolbar">
          <div className="lab-tabs" role="tablist" aria-label="Seções do Click Lab">
            <button type="button" className={tab === "office" ? "active" : ""} onClick={() => setTab("office")}>Módulos</button>
            <button type="button" className={tab === "research" ? "active" : ""} onClick={() => setTab("research")}>Pesquisa</button>
            <button type="button" className={tab === "contracts" ? "active" : ""} onClick={() => setTab("contracts")}>Contratos <span>15</span></button>
            <button type="button" className={tab === "achievements" ? "active" : ""} onClick={() => setTab("achievements")}>Arquivo <span>{state.achievements.length}/50</span></button>
          </div>
          <button className="lab-tools-button" type="button" aria-expanded={showTools} onClick={() => setShowTools((value) => !value)}>Gerenciar arquivo</button>
        </div>

        {showTools && <div className="lab-toolbox"><button type="button" onClick={downloadSave}>Exportar arquivo</button><button type="button" onClick={() => importRef.current?.click()}>Importar arquivo</button><button type="button" onClick={() => { if (window.confirm("Reiniciar todo o progresso do Click Lab?")) setState(createLabState()); }}>Reiniciar bancada</button><input ref={importRef} type="file" accept="application/json" onChange={importSave} hidden /></div>}

        <div className="lab-panel">
          {tab === "office" && <div className="office-panel">
            <div className="panel-heading"><div><p className="eyebrow">Produção</p><h2>Módulos da bancada</h2></div><div className="buy-mode" aria-label="Quantidade de compra">{([1, 10, "max"] as BuyMode[]).map((mode) => <button type="button" className={buyMode === mode ? "active" : ""} key={String(mode)} onClick={() => setBuyMode(mode)}>{mode === "max" ? "Máx." : "x" + mode}</button>)}</div></div>
            <div className="upgrade-list">{generators.map((generator) => {
              const level = state.generators[generator.id];
              const unlocked = state.totalGenerated >= generator.unlockAt;
              const quote = generatorPurchaseQuote(state, generator, buyMode);
              const nextMilestone = nextGeneratorMilestone(level);
              return <button type="button" className={"upgrade-row" + (!unlocked ? " locked" : "")} key={generator.id} disabled={!unlocked || !quote.quantity} onClick={() => setState((current) => buyGenerator(current, generator.id, buyMode))}>
                <span className="upgrade-icon">{generator.icon}</span><span><b>{generator.name} <em>Nv. {level}</em></b><small>{generator.description}</small>{!unlocked && <span className="unlock-note">Disponível após {formatNumber(generator.unlockAt)} cargas produzidas</span>}{unlocked && nextMilestone && <span className="milestone-note">Próximo marco: nível {nextMilestone} · produção x{generatorMilestoneMultiplier(nextMilestone)}</span>}</span><strong>{unlocked ? quote.quantity ? `${formatNumber(quote.cost)} · +${quote.quantity}` : "Sem carga" : "Bloqueado"}</strong>
              </button>;
            })}</div>
          </div>}

          {tab === "research" && <div className="research-panel">
            <div className="panel-heading"><div><p className="eyebrow">Decisões permanentes e de rodada</p><h2>Caderno técnico</h2></div></div>
            <div className="specialization-card"><div><p className="eyebrow">Especialização da rodada</p><h3>{state.specialization === "manual" ? "Método manual" : state.specialization === "automation" ? "Método automático" : "Escolha como esta bancada trabalha"}</h3><p>{state.specialization === "manual" ? "Coletas manuais valem 75% a mais e a precisão sobe mais rápido." : state.specialization === "automation" ? "Todos os módulos produzem 35% a mais." : "A escolha é liberada após 25 mil cargas e dura até o próximo renascimento."}</p></div>{!state.specialization && <div className="specialization-actions"><button type="button" disabled={state.totalGenerated < 25_000} onClick={() => setState((current) => chooseSpecialization(current, "manual"))}>Priorizar coleta</button><button type="button" disabled={state.totalGenerated < 25_000} onClick={() => setState((current) => chooseSpecialization(current, "automation"))}>Priorizar módulos</button></div>}</div>
            <div className="research-list">{research.map((item) => { const done = state.research[item.id]; const balance = item.currency === "cores" ? state.cores : state.crystals; return <button type="button" className={"research-row" + (done ? " done" : "")} key={item.id} disabled={done || balance < item.cost} onClick={() => setState((current) => buyResearch(current, item.id))}><span>✦</span><span><b>{item.name}</b><small>{item.description}</small></span><strong>{done ? "Concluída" : formatNumber(item.cost) + " " + (item.currency === "cores" ? "núcleo(s)" : "cargas")}</strong></button>; })}</div>
            <div className="rebirth-card"><div><p className="eyebrow">Renascimento</p><h3>Arquive a rodada e comece melhor.</h3><p>Ao produzir {formatNumber(rebirthTarget)} cargas nesta rodada, você pode reiniciar módulos e pesquisas temporárias em troca de Núcleos. Pesquisas compradas com Núcleos permanecem; cada Núcleo também acrescenta 8% à produção futura.</p></div><button className="button primary" type="button" disabled={!canRebirth(state)} onClick={() => setState((current) => rebirthLab(current))}>{canRebirth(state) ? "Concluir ciclo · +" + rebirthReward(state) : formatCompactNumber(state.runGenerated) + " / " + formatCompactNumber(rebirthTarget)}</button></div>
          </div>}

          {tab === "contracts" && <div className="goals-list"><section><div className="contract-heading"><div><p className="eyebrow">Contratos de 12 horas</p><h2>Trabalhos com prazo</h2></div><small>Renovação em {formatContractCountdown(contractWindow.endsAt, now)}</small></div><p className="panel-intro">Quinze tarefas acompanham coleta, produção e decisões de bancada. Cada entrega concede {formatNumber(contractReward(state))} cargas e a lista é renovada às 00h e 12h.</p><div className="contract-list">{contracts.map((contract) => { const complete = contract.current >= contract.target; const claimed = state.completedContracts.includes(contract.id); return <article className="contract-row" key={contract.id}><div><b>{contract.label}</b><small>{contract.description}</small><div className="progress-track"><span style={{ width: Math.min(100, contract.current / contract.target * 100) + "%" }} /></div></div><button type="button" disabled={!complete || claimed} onClick={() => setState((current) => completeContract(current, contract.id))}>{claimed ? "Entregue" : complete ? "Receber" : formatNumber(contract.current) + "/" + formatNumber(contract.target)}</button></article>; })}</div></section></div>}

          {tab === "achievements" && <div><div className="panel-heading"><div><p className="eyebrow">Registro permanente</p><h2>Arquivo de conquistas</h2></div><strong>{state.achievements.length} de 50</strong></div><div className="achievement-grid">{achievements.map((achievement) => <article className={state.achievements.includes(achievement.id) ? "achievement unlocked" : "achievement"} key={achievement.id}><span>{state.achievements.includes(achievement.id) ? "✦" : "○"}</span><div><b>{achievement.title}</b><small>{achievement.description}</small></div></article>)}</div></div>}
        </div>
      </div>
    </section>

    <section className="lab-roadmap"><div><p className="eyebrow">Primeira sessão</p><h2>Uma bancada, seis marcos.</h2><p>O roteiro abaixo organiza o primeiro ciclo sem impedir que você compre o que quiser.</p></div><ol>{labPhases.map((item, index) => { const complete = item.current(state) >= item.target; return <li className={complete ? "complete" : item.id === phase.id ? "current" : ""} key={item.id}><span>{complete ? "✓" : String(index + 1).padStart(2, "0")}</span><div><b>{item.title}</b><small>{item.description}</small></div></li>; })}</ol></section>
  </div>;
}
