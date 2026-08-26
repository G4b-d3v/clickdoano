export const LAB_SAVE_KEY = "clickdoano-lab-v2";
const OFFLINE_CAP_SECONDS = 4 * 60 * 60;
const BASE_OFFLINE_EFFICIENCY = 0.7;
const REBIRTH_TARGET = 10_000_000_000;
const CONTRACT_WINDOW_MS = 12 * 60 * 60 * 1_000;
const BASE_SURGE_DURATION_MS = 30_000;
const ANOMALY_PENDING_MS = 45_000;
const ANOMALY_ACTIVE_MS = 3 * 60 * 1_000;
const ANOMALY_MIN_DELAY_MS = 5 * 60 * 1_000;
const ANOMALY_DELAY_RANGE_MS = 3 * 60 * 1_000;

export type GeneratorId = "cursor" | "spring" | "orbit" | "factory" | "drone" | "reactor" | "constellation" | "singularity" | "calibrator" | "orbital" | "photon" | "archive";
export type ResearchId = "focus" | "calibration" | "relay" | "harmonics" | "compression" | "capacitor" | "offline" | "resonance" | "afterglow" | "blueprint" | "continuity" | "singularity";
export type LabSpecialization = "manual" | "automation" | null;
export type BuyMode = 1 | 10 | "max";
export type AnomalyEffect = "manual" | "automation";
export type LabAnomaly =
  | { id: string; status: "pending"; expiresAt: number }
  | { id: string; status: "active"; effect: AnomalyEffect; endsAt: number };
export type LabSynergy = { id: string; name: string; description: string; active: boolean };

export type LabState = {
  version: 6;
  crystals: number;
  totalGenerated: number;
  runGenerated: number;
  totalTaps: number;
  cores: number;
  rebirths: number;
  generators: Record<GeneratorId, number>;
  research: Record<ResearchId, boolean>;
  achievements: string[];
  completedContracts: string[];
  contractWindowKey: string;
  contractTaps: number;
  contractGenerated: number;
  contractSurges: number;
  lastActiveAt: number;
  lastTapAt: number;
  bestStreak: number;
  currentStreak: number;
  precision: number;
  surgeCharge: number;
  surgeUntil: number;
  specialization: LabSpecialization;
  timePlayedSeconds: number;
  bestProductionPerSecond: number;
  offlineGenerated: number;
  anomaliesResolved: number;
  nextAnomalyAt: number;
  anomaly: LabAnomaly | null;
};

export type GeneratorDefinition = {
  id: GeneratorId;
  name: string;
  description: string;
  baseCost: number;
  production: number;
  unlockAt: number;
  icon: string;
};

export type LabPhase = {
  id: string;
  title: string;
  description: string;
  target: number;
  current: (state: LabState) => number;
};

export const generators: GeneratorDefinition[] = [
  { id: "cursor", name: "Ponteira de precisão", description: "Cada nível acrescenta +1 carga por coleta manual.", baseCost: 15, production: 0, unlockAt: 0, icon: "+1" },
  { id: "spring", name: "Dínamo de bancada", description: "Cada nível produz 0,6 carga por segundo.", baseCost: 60, production: 0.6, unlockAt: 20, icon: "~" },
  { id: "orbit", name: "Bobina ressonante", description: "Cada nível produz 4 cargas por segundo.", baseCost: 320, production: 4, unlockAt: 200, icon: "◌" },
  { id: "factory", name: "Linha de montagem", description: "Cada nível produz 24 cargas por segundo.", baseCost: 1_800, production: 24, unlockAt: 1_500, icon: "∞" },
  { id: "drone", name: "Rede de coletores", description: "Cada nível produz 135 cargas por segundo.", baseCost: 9_500, production: 135, unlockAt: 10_000, icon: "✦" },
  { id: "reactor", name: "Câmara térmica", description: "Cada nível produz 760 cargas por segundo.", baseCost: 52_000, production: 760, unlockAt: 75_000, icon: "◈" },
  { id: "constellation", name: "Matriz distribuída", description: "Cada nível produz 4.300 cargas por segundo.", baseCost: 300_000, production: 4_300, unlockAt: 500_000, icon: "✧" },
  { id: "singularity", name: "Núcleo autônomo", description: "Cada nível produz 25.000 cargas por segundo.", baseCost: 1_800_000, production: 25_000, unlockAt: 3_000_000, icon: "◉" },
  { id: "calibrator", name: "Banco de calibração", description: "Cada nível produz 140.000 cargas por segundo.", baseCost: 8_000_000, production: 140_000, unlockAt: 5_000_000_000, icon: "⟁" },
  { id: "orbital", name: "Rede orbital", description: "Cada nível produz 780.000 cargas por segundo.", baseCost: 45_000_000, production: 780_000, unlockAt: 25_000_000_000, icon: "◇" },
  { id: "photon", name: "Computador fotônico", description: "Cada nível produz 4.500.000 cargas por segundo.", baseCost: 260_000_000, production: 4_500_000, unlockAt: 150_000_000_000, icon: "⬡" },
  { id: "archive", name: "Arquivo temporal", description: "Cada nível produz 26.000.000 cargas por segundo.", baseCost: 1_500_000_000, production: 26_000_000, unlockAt: 900_000_000_000, icon: "◐" }
];

export const research = [
  { id: "focus" as const, name: "Ajuste fino", description: "+3 cargas por coleta manual.", cost: 900, currency: "crystals" as const },
  { id: "calibration" as const, name: "Escala de precisão", description: "Cada faixa de Precisão passa de +10% para +15% por coleta.", cost: 8_000, currency: "crystals" as const },
  { id: "relay" as const, name: "Transmissão estável", description: "+25% na produção de todos os módulos.", cost: 15_000, currency: "crystals" as const },
  { id: "harmonics" as const, name: "Harmônicos alinhados", description: "+50% na produção de todos os módulos nesta rodada.", cost: 120_000, currency: "crystals" as const },
  { id: "compression" as const, name: "Compressão de fluxo", description: "Dobra a produção de todos os módulos nesta rodada.", cost: 1_200_000, currency: "crystals" as const },
  { id: "capacitor" as const, name: "Capacitor ampliado", description: "A Sobrecarga passa a durar 45 segundos.", cost: 4_000_000, currency: "crystals" as const },
  { id: "offline" as const, name: "Turno de vigília", description: "A produção offline sobe de 70% para 90% por até quatro horas.", cost: 10_000_000, currency: "crystals" as const },
  { id: "resonance" as const, name: "Memória de bancada", description: "+75% na produção permanente.", cost: 1, currency: "cores" as const },
  { id: "afterglow" as const, name: "Registro residual", description: "+4 por coleta para cada renascimento concluído.", cost: 2, currency: "cores" as const },
  { id: "blueprint" as const, name: "Projeto de partida", description: "Cada nova rodada começa com 25.000 cargas disponíveis.", cost: 3, currency: "cores" as const },
  { id: "continuity" as const, name: "Protocolo contínuo", description: "+60% na produção permanente.", cost: 4, currency: "cores" as const },
  { id: "singularity" as const, name: "Operação contínua", description: "+125% na produção permanente.", cost: 6, currency: "cores" as const }
];

const emptyGenerators: Record<GeneratorId, number> = { cursor: 0, spring: 0, orbit: 0, factory: 0, drone: 0, reactor: 0, constellation: 0, singularity: 0, calibrator: 0, orbital: 0, photon: 0, archive: 0 };
const emptyResearch: Record<ResearchId, boolean> = { focus: false, calibration: false, relay: false, harmonics: false, compression: false, capacitor: false, offline: false, resonance: false, afterglow: false, blueprint: false, continuity: false, singularity: false };

export const labPhases: LabPhase[] = [
  { id: "signal", title: "Primeiro sinal", description: "Produza 100 cargas e coloque a bancada em movimento.", target: 100, current: (state) => state.totalGenerated },
  { id: "bench", title: "Bancada ocupada", description: "Instale 10 módulos de qualquer tipo.", target: 10, current: generatorCount },
  { id: "steady", title: "Ritmo estável", description: "Alcance 25 cargas por segundo.", target: 25, current: productionPerSecond },
  { id: "choice", title: "Escolha de método", description: "Produza 25 mil cargas e defina uma especialização.", target: 25_000, current: (state) => state.specialization ? 25_000 : Math.min(state.totalGenerated, 24_999) },
  { id: "network", title: "Operação em escala", description: "Alcance 1.000 cargas por segundo.", target: 1_000, current: productionPerSecond },
  { id: "rebirth", title: "Primeiro ciclo completo", description: "Produza 10 bilhões nesta rodada e prepare o renascimento.", target: REBIRTH_TARGET, current: (state) => state.runGenerated }
];

export function createLabState(): LabState {
  const now = Date.now();
  return {
    version: 6, crystals: 0, totalGenerated: 0, runGenerated: 0, totalTaps: 0, cores: 0, rebirths: 0,
    generators: { ...emptyGenerators }, research: { ...emptyResearch }, achievements: [], completedContracts: [],
    contractWindowKey: getContractWindow(now).key, contractTaps: 0, contractGenerated: 0, contractSurges: 0, lastActiveAt: now, lastTapAt: 0,
    bestStreak: 0, currentStreak: 0, precision: 0, surgeCharge: 0, surgeUntil: 0, specialization: null,
    timePlayedSeconds: 0, bestProductionPerSecond: 0, offlineGenerated: 0, anomaliesResolved: 0,
    nextAnomalyAt: scheduleNextAnomaly(now), anomaly: null
  };
}

function finiteNumber(value: unknown, fallback = 0) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : fallback;
}

function scheduleNextAnomaly(now: number, randomValue = Math.random()) {
  return now + ANOMALY_MIN_DELAY_MS + Math.floor(Math.min(1, Math.max(0, randomValue)) * ANOMALY_DELAY_RANGE_MS);
}

function hydrateAnomaly(value: unknown): LabAnomaly | null {
  if (!value || typeof value !== "object") return null;
  const anomaly = value as Partial<LabAnomaly>;
  const expiresAt = finiteNumber("expiresAt" in anomaly ? anomaly.expiresAt : 0);
  const endsAt = finiteNumber("endsAt" in anomaly ? anomaly.endsAt : 0);
  if (anomaly.status === "pending" && typeof anomaly.id === "string" && expiresAt > 0) return { id: anomaly.id, status: "pending", expiresAt };
  if (anomaly.status === "active" && typeof anomaly.id === "string" && (anomaly.effect === "manual" || anomaly.effect === "automation") && endsAt > 0) return { id: anomaly.id, status: "active", effect: anomaly.effect, endsAt };
  return null;
}

function hydrate(value: Partial<LabState>): LabState {
  const base = createLabState();
  return {
    ...base, ...value, version: 6,
    crystals: finiteNumber(value.crystals), totalGenerated: finiteNumber(value.totalGenerated),
    runGenerated: finiteNumber(value.runGenerated ?? value.totalGenerated), totalTaps: finiteNumber(value.totalTaps),
    cores: finiteNumber(value.cores), rebirths: finiteNumber(value.rebirths),
    generators: { ...emptyGenerators, ...value.generators }, research: { ...emptyResearch, ...value.research },
    achievements: Array.isArray(value.achievements) ? value.achievements.filter((item): item is string => typeof item === "string") : [],
    completedContracts: Array.isArray(value.completedContracts) ? value.completedContracts.filter((item): item is string => typeof item === "string") : [],
    contractWindowKey: typeof value.contractWindowKey === "string" ? value.contractWindowKey : base.contractWindowKey,
    contractTaps: finiteNumber(value.contractTaps), contractGenerated: finiteNumber(value.contractGenerated),
    contractSurges: finiteNumber(value.contractSurges), lastActiveAt: finiteNumber(value.lastActiveAt, Date.now()),
    lastTapAt: finiteNumber(value.lastTapAt), bestStreak: finiteNumber(value.bestStreak), currentStreak: finiteNumber(value.currentStreak),
    precision: Math.min(100, finiteNumber(value.precision)), surgeCharge: Math.min(100, finiteNumber(value.surgeCharge)),
    surgeUntil: finiteNumber(value.surgeUntil),
    specialization: value.specialization === "manual" || value.specialization === "automation" ? value.specialization : null,
    timePlayedSeconds: finiteNumber(value.timePlayedSeconds), bestProductionPerSecond: finiteNumber(value.bestProductionPerSecond),
    offlineGenerated: finiteNumber(value.offlineGenerated), anomaliesResolved: finiteNumber(value.anomaliesResolved),
    nextAnomalyAt: finiteNumber(value.nextAnomalyAt, base.nextAnomalyAt), anomaly: hydrateAnomaly(value.anomaly)
  };
}

export function formatNumber(value: number, fractionDigits = 0) {
  return value.toLocaleString("pt-BR", { maximumFractionDigits: fractionDigits });
}

export function formatCompactNumber(value: number) {
  if (value < 1_000_000) return formatNumber(value);
  const units = ["mi", "bi", "tri", "qua"];
  const index = Math.min(Math.floor(Math.log10(value) / 3) - 2, units.length - 1);
  return (value / Math.pow(1_000, index + 2)).toLocaleString("pt-BR", { maximumFractionDigits: 2 }) + " " + units[index];
}

export function generatorCost(definition: GeneratorDefinition, level: number) { return Math.ceil(definition.baseCost * Math.pow(1.15, level)); }

export function generatorMilestoneMultiplier(level: number) {
  if (level >= 100) return 36;
  if (level >= 50) return 12;
  if (level >= 25) return 4;
  if (level >= 10) return 2;
  return 1;
}

export function nextGeneratorMilestone(level: number) { return [10, 25, 50, 100].find((milestone) => milestone > level) ?? null; }

export function generatorPurchaseQuote(state: LabState, definition: GeneratorDefinition, mode: BuyMode) {
  if (state.totalGenerated < definition.unlockAt) return { quantity: 0, cost: 0 };
  const desired = mode === "max" ? 500 : mode;
  let cost = 0;
  let quantity = 0;
  while (quantity < desired) {
    const nextCost = generatorCost(definition, state.generators[definition.id] + quantity);
    if (cost + nextCost > state.crystals) break;
    cost += nextCost;
    quantity += 1;
  }
  return { quantity, cost };
}

export function generatorCount(state: LabState) { return Object.values(state.generators).reduce((sum, value) => sum + value, 0); }
export function researchCount(state: LabState) { return Object.values(state.research).filter(Boolean).length; }

export function getLabSynergies(state: LabState): LabSynergy[] {
  return [
    { id: "manual-rhythm", name: "Ritmo calibrado", description: "Ponteira e Dínamo no nível 10: coletas manuais +25%.", active: state.generators.cursor >= 10 && state.generators.spring >= 10 },
    { id: "resonant-circuit", name: "Circuito ressonante", description: "Dínamo e Bobina no nível 25: produção dessas famílias x2.", active: state.generators.spring >= 25 && state.generators.orbit >= 25 },
    { id: "synchronized-line", name: "Linha sincronizada", description: "Bobina e Linha no nível 25: produção automática global +20%.", active: state.generators.orbit >= 25 && state.generators.factory >= 25 },
    { id: "thermal-network", name: "Rede térmica", description: "Coletores e Câmara no nível 10: Sobrecarga passa para x3.", active: state.generators.drone >= 10 && state.generators.reactor >= 10 },
    { id: "autonomous-matrix", name: "Matriz autônoma", description: "Matriz e Núcleo no nível 10: produção offline por até seis horas.", active: state.generators.constellation >= 10 && state.generators.singularity >= 10 },
    { id: "orbital-mesh", name: "Malha orbital", description: "Banco e Rede orbital no nível 10: produção automática global +35%.", active: state.generators.calibrator >= 10 && state.generators.orbital >= 10 }
  ];
}

function hasSynergy(state: LabState, id: string) {
  return getLabSynergies(state).some((synergy) => synergy.id === id && synergy.active);
}

function moduleProduction(state: LabState) {
  return generators.reduce((sum, definition) => {
    const level = state.generators[definition.id];
    const resonanceMultiplier = hasSynergy(state, "resonant-circuit") && (definition.id === "spring" || definition.id === "orbit") ? 2 : 1;
    return sum + definition.production * level * generatorMilestoneMultiplier(level) * resonanceMultiplier;
  }, 0);
}

export function productionPerSecond(state: LabState, now = Date.now()) {
  const researchMultiplier = (state.research.relay ? 1.25 : 1) * (state.research.harmonics ? 1.5 : 1) *
    (state.research.compression ? 2 : 1) * (state.research.resonance ? 1.75 : 1) *
    (state.research.continuity ? 1.6 : 1) * (state.research.singularity ? 2.25 : 1);
  const permanentMultiplier = 1 + state.cores * 0.08;
  const specializationMultiplier = state.specialization === "automation" ? 1.35 : 1;
  const synergyMultiplier = (hasSynergy(state, "synchronized-line") ? 1.2 : 1) * (hasSynergy(state, "orbital-mesh") ? 1.35 : 1);
  const surgeMultiplier = state.surgeUntil > now ? hasSynergy(state, "thermal-network") ? 3 : 2.5 : 1;
  const anomalyMultiplier = state.anomaly?.status === "active" && state.anomaly.effect === "automation" && state.anomaly.endsAt > now ? 2 : 1;
  return moduleProduction(state) * researchMultiplier * permanentMultiplier * specializationMultiplier * synergyMultiplier * surgeMultiplier * anomalyMultiplier;
}

export function precisionMultiplier(state: LabState) { return 1 + Math.floor(state.precision / 20) * (state.research.calibration ? 0.15 : 0.1); }

export function tapValue(state: LabState, now = Date.now()) {
  const cursorLevel = state.generators.cursor;
  const cursorBonus = cursorLevel * generatorMilestoneMultiplier(cursorLevel);
  const base = 1 + cursorBonus + (state.research.focus ? 3 : 0) + (state.research.afterglow ? state.rebirths * 4 : 0);
  const synergyMultiplier = hasSynergy(state, "manual-rhythm") ? 1.25 : 1;
  const anomalyMultiplier = state.anomaly?.status === "active" && state.anomaly.effect === "manual" && state.anomaly.endsAt > now ? 3 : 1;
  return base * precisionMultiplier(state) * (state.specialization === "manual" ? 1.75 : 1) * synergyMultiplier * anomalyMultiplier;
}

function gain(state: LabState, amount: number, countForContract = true) {
  return {
    ...state,
    crystals: state.crystals + amount,
    totalGenerated: state.totalGenerated + amount,
    runGenerated: state.runGenerated + amount,
    contractGenerated: state.contractGenerated + (countForContract ? amount : 0)
  };
}

export function applyOfflineGain(state: LabState) {
  const now = Date.now();
  const offlineCap = hasSynergy(state, "autonomous-matrix") ? 6 * 60 * 60 : OFFLINE_CAP_SECONDS;
  const offlineSeconds = Math.max(0, Math.min(offlineCap, Math.floor((now - state.lastActiveAt) / 1_000)));
  const stableState = { ...state, surgeUntil: 0, anomaly: null };
  const offlineEfficiency = stableState.research.offline ? 0.9 : BASE_OFFLINE_EFFICIENCY;
  const offlineAmount = productionPerSecond(stableState, now) * offlineSeconds * offlineEfficiency;
  return { state: withAchievements({ ...gain(stableState, offlineAmount), offlineGenerated: stableState.offlineGenerated + offlineAmount, lastActiveAt: now }), offlineAmount, offlineSeconds };
}

function advanceAnomaly(state: LabState, now: number) {
  if (state.anomaly?.status === "pending" && state.anomaly.expiresAt <= now) return { ...state, anomaly: null, nextAnomalyAt: scheduleNextAnomaly(now) };
  if (state.anomaly?.status === "active" && state.anomaly.endsAt <= now) return { ...state, anomaly: null };
  if (!state.anomaly && state.nextAnomalyAt <= now) return { ...state, anomaly: { id: `anomaly-${now}`, status: "pending" as const, expiresAt: now + ANOMALY_PENDING_MS } };
  return state;
}

export function tickLab(state: LabState, seconds = 1, now = Date.now()) {
  const current = advanceAnomaly(refreshContractWindow(state, now), now);
  const precision = now - current.lastTapAt > 1_500 ? Math.max(0, current.precision - seconds * 2.5) : current.precision;
  const pps = productionPerSecond(current, now);
  return withAchievements({ ...gain(current, pps * seconds), precision, timePlayedSeconds: current.timePlayedSeconds + seconds, bestProductionPerSecond: Math.max(current.bestProductionPerSecond, pps), lastActiveAt: now });
}

export function tapLab(state: LabState, now = Date.now()) {
  const current = refreshContractWindow(state, now);
  const interval = current.lastTapAt ? now - current.lastTapAt : 0;
  const continued = interval >= 70 && interval <= 1_500;
  const precisionGain = current.specialization === "manual" ? 7 : 5;
  const precision = continued ? Math.min(100, current.precision + precisionGain) : interval > 1_500 ? 0 : Math.min(100, current.precision + 1);
  const currentStreak = continued ? current.currentStreak + 1 : 1;
  const prepared = { ...current, precision, currentStreak, bestStreak: Math.max(current.bestStreak, currentStreak) };
  const next = gain({
    ...prepared, totalTaps: prepared.totalTaps + 1, contractTaps: prepared.contractTaps + 1,
    surgeCharge: Math.min(100, prepared.surgeCharge + 1), lastTapAt: now, lastActiveAt: now
  }, tapValue(prepared, now));
  return withAchievements(next);
}

export function resolveAnomaly(state: LabState, effect: AnomalyEffect, now = Date.now(), randomValue = Math.random()): LabState {
  if (state.anomaly?.status !== "pending" || state.anomaly.expiresAt <= now) return state;
  return {
    ...state,
    anomaly: { id: state.anomaly.id, status: "active", effect, endsAt: now + ANOMALY_ACTIVE_MS },
    anomaliesResolved: state.anomaliesResolved + 1,
    nextAnomalyAt: scheduleNextAnomaly(now, randomValue)
  };
}

export function anomalySecondsRemaining(state: LabState, now = Date.now()) {
  if (!state.anomaly) return 0;
  const endsAt = state.anomaly.status === "pending" ? state.anomaly.expiresAt : state.anomaly.endsAt;
  return Math.max(0, Math.ceil((endsAt - now) / 1_000));
}

export function activateSurge(state: LabState, now = Date.now()) {
  if (state.surgeCharge < 100 || state.surgeUntil > now) return state;
  const duration = state.research.capacitor ? 45_000 : BASE_SURGE_DURATION_MS;
  return { ...state, surgeCharge: 0, surgeUntil: now + duration, contractSurges: state.contractSurges + 1 };
}

export function surgeSecondsRemaining(state: LabState, now = Date.now()) { return Math.max(0, Math.ceil((state.surgeUntil - now) / 1_000)); }

export function buyGenerator(state: LabState, id: GeneratorId, mode: BuyMode = 1) {
  const definition = generators.find((item) => item.id === id);
  if (!definition) return state;
  const quote = generatorPurchaseQuote(state, definition, mode);
  if (!quote.quantity) return state;
  return withAchievements({ ...state, crystals: state.crystals - quote.cost, generators: { ...state.generators, [id]: state.generators[id] + quote.quantity }, lastActiveAt: Date.now() });
}

export function buyResearch(state: LabState, id: ResearchId) {
  const definition = research.find((item) => item.id === id);
  if (!definition || state.research[id]) return state;
  const balance = definition.currency === "cores" ? state.cores : state.crystals;
  if (balance < definition.cost) return state;
  return withAchievements({
    ...state,
    crystals: definition.currency === "crystals" ? state.crystals - definition.cost : state.crystals,
    cores: definition.currency === "cores" ? state.cores - definition.cost : state.cores,
    research: { ...state.research, [id]: true }, lastActiveAt: Date.now()
  });
}

export function chooseSpecialization(state: LabState, specialization: Exclude<LabSpecialization, null>) {
  if (state.specialization || state.totalGenerated < 25_000) return state;
  return { ...state, specialization };
}

export function getCurrentLabPhase(state: LabState) { return labPhases.find((phase) => phase.current(state) < phase.target) ?? labPhases[labPhases.length - 1]; }
export function rebirthReward(state: LabState) { return Math.max(1, Math.floor(Math.sqrt(state.runGenerated / REBIRTH_TARGET))); }
export function canRebirth(state: LabState) { return state.runGenerated >= REBIRTH_TARGET; }

export function rebirthLab(state: LabState) {
  if (!canRebirth(state)) return state;
  const reward = rebirthReward(state);
  const permanentResearch = { ...emptyResearch };
  research.forEach((item) => { if (item.currency === "cores") permanentResearch[item.id] = state.research[item.id]; });
  const startingCrystals = permanentResearch.blueprint ? 25_000 : 0;
  return withAchievements({
    ...createLabState(), crystals: startingCrystals, totalGenerated: state.totalGenerated, totalTaps: state.totalTaps,
    cores: state.cores + reward, rebirths: state.rebirths + 1, achievements: state.achievements,
    completedContracts: state.completedContracts, bestStreak: state.bestStreak, research: permanentResearch,
    timePlayedSeconds: state.timePlayedSeconds, bestProductionPerSecond: state.bestProductionPerSecond,
    offlineGenerated: state.offlineGenerated, anomaliesResolved: state.anomaliesResolved
  });
}

export function getContractWindow(now = Date.now()) {
  const current = new Date(now);
  const startsAt = new Date(current);
  startsAt.setHours(current.getHours() < 12 ? 0 : 12, 0, 0, 0);
  const endsAt = startsAt.getTime() + CONTRACT_WINDOW_MS;
  const dateKey = [startsAt.getFullYear(), String(startsAt.getMonth() + 1).padStart(2, "0"), String(startsAt.getDate()).padStart(2, "0")].join("-");
  return { key: `shift-${dateKey}-${String(startsAt.getHours()).padStart(2, "0")}`, endsAt };
}

export function formatContractCountdown(endsAt: number, now = Date.now()) {
  const remaining = Math.max(0, Math.ceil((endsAt - now) / 1_000));
  return String(Math.floor(remaining / 3_600)).padStart(2, "0") + ":" + String(Math.floor((remaining % 3_600) / 60)).padStart(2, "0");
}

function refreshContractWindow(state: LabState, now = Date.now()) {
  const window = getContractWindow(now);
  return state.contractWindowKey === window.key ? state : { ...state, contractWindowKey: window.key, contractTaps: 0, contractGenerated: 0, contractSurges: 0 };
}

export function contractReward(state: LabState) {
  return Math.max(500, Math.round(productionPerSecond(state) * 120), Math.round(Math.sqrt(Math.max(1, state.totalGenerated)) * 30));
}

export function dailyContracts(state: LabState, now = Date.now()) {
  const current = refreshContractWindow(state, now);
  const window = getContractWindow(now);
  const scale = Math.max(1, current.rebirths + 1);
  const tapTarget = 300 + current.rebirths * 100;
  const generatedTarget = Math.max(10_000, Math.round(contractReward(current) * 4));
  const moduleTarget = 12 + current.rebirths * 4;
  const flowTarget = 50 * Math.pow(scale, 2);
  const advancedModules = current.generators.drone + current.generators.reactor + current.generators.constellation + current.generators.singularity + current.generators.calibrator + current.generators.orbital + current.generators.photon + current.generators.archive;
  const milestoneModules = Object.values(current.generators).filter((level) => level >= 10).length;
  const specializationProgress = current.specialization ? 1 : 0;
  return [
    { id: window.key + "-tap", label: "Coleta de turno", description: `Faça ${formatNumber(tapTarget)} coletas manuais neste período.`, current: Math.min(current.contractTaps, tapTarget), target: tapTarget },
    { id: window.key + "-generated", label: "Lote produzido", description: `Produza ${formatNumber(generatedTarget)} cargas durante este turno.`, current: Math.min(current.contractGenerated, generatedTarget), target: generatedTarget },
    { id: window.key + "-machines", label: "Bancada equipada", description: `Mantenha ${formatNumber(moduleTarget)} módulos instalados.`, current: Math.min(generatorCount(current), moduleTarget), target: moduleTarget },
    { id: window.key + "-flow", label: "Produção comprovada", description: `Alcance ${formatNumber(flowTarget)} cargas por segundo.`, current: Math.min(productionPerSecond(current, now), flowTarget), target: flowTarget },
    { id: window.key + "-cursor", label: "Ponteira revisada", description: `Leve a Ponteira de precisão ao nível ${10 + current.rebirths * 2}.`, current: Math.min(current.generators.cursor, 10 + current.rebirths * 2), target: 10 + current.rebirths * 2 },
    { id: window.key + "-spring", label: "Dínamos em série", description: `Leve o Dínamo de bancada ao nível ${8 + current.rebirths * 2}.`, current: Math.min(current.generators.spring, 8 + current.rebirths * 2), target: 8 + current.rebirths * 2 },
    { id: window.key + "-orbit", label: "Ressonância medida", description: `Leve a Bobina ressonante ao nível ${5 + current.rebirths}.`, current: Math.min(current.generators.orbit, 5 + current.rebirths), target: 5 + current.rebirths },
    { id: window.key + "-factory", label: "Linha em operação", description: `Leve a Linha de montagem ao nível ${3 + current.rebirths}.`, current: Math.min(current.generators.factory, 3 + current.rebirths), target: 3 + current.rebirths },
    { id: window.key + "-advanced", label: "Setor avançado", description: `Instale ${2 + current.rebirths} módulos da Rede de coletores em diante.`, current: Math.min(advancedModules, 2 + current.rebirths), target: 2 + current.rebirths },
    { id: window.key + "-research", label: "Caderno revisado", description: `Conclua ${Math.min(8, 2 + current.rebirths)} pesquisas.`, current: Math.min(researchCount(current), Math.min(8, 2 + current.rebirths)), target: Math.min(8, 2 + current.rebirths) },
    { id: window.key + "-precision", label: "Mão calibrada", description: "Alcance 80% de Precisão em uma sequência manual.", current: Math.min(current.precision, 80), target: 80 },
    { id: window.key + "-streak", label: "Ritmo sem falhas", description: `Registre uma sequência de ${50 + current.rebirths * 25} coletas.`, current: Math.min(current.bestStreak, 50 + current.rebirths * 25), target: 50 + current.rebirths * 25 },
    { id: window.key + "-surge", label: "Reserva descarregada", description: "Ative uma Sobrecarga durante este turno.", current: Math.min(current.contractSurges, 1), target: 1 },
    { id: window.key + "-method", label: "Método documentado", description: "Defina a especialização desta rodada.", current: specializationProgress, target: 1 },
    { id: window.key + "-milestones", label: "Série padronizada", description: `Mantenha ${Math.min(6, 2 + current.rebirths)} famílias de módulo no nível 10 ou superior.`, current: Math.min(milestoneModules, Math.min(6, 2 + current.rebirths)), target: Math.min(6, 2 + current.rebirths) }
  ];
}

export function completeContract(state: LabState, id: string) {
  if (state.completedContracts.includes(id)) return state;
  return withAchievements({ ...gain(state, contractReward(state), false), completedContracts: [...state.completedContracts, id] });
}

type AchievementDefinition = { id: string; title: string; description: string; done: (state: LabState) => boolean };
const tapTargets = [1, 50, 250, 1_000, 5_000, 25_000, 100_000, 500_000];
const totalTargets = [100, 1_000, 10_000, 100_000, 1_000_000, 10_000_000, 100_000_000, 1_000_000_000];
const productionTargets = [1, 10, 100, 1_000, 10_000, 100_000, 1_000_000];
const generatorTargets = [1, 10, 25, 50, 100, 250, 500];
const rebirthTargets = [1, 3, 7, 15, 30];
const researchTargets = [1, 4, 8];

export const achievements: AchievementDefinition[] = [
  ...tapTargets.map((target) => ({ id: "tap-" + target, title: "Coleta " + formatNumber(target), description: "Faça " + formatNumber(target) + " coletas manuais.", done: (state: LabState) => state.totalTaps >= target })),
  ...totalTargets.map((target) => ({ id: "total-" + target, title: "Carga " + formatNumber(target), description: "Produza " + formatNumber(target) + " cargas no total.", done: (state: LabState) => state.totalGenerated >= target })),
  ...productionTargets.map((target) => ({ id: "pps-" + target, title: "Fluxo " + formatNumber(target), description: "Alcance " + formatNumber(target) + " cargas por segundo.", done: (state: LabState) => productionPerSecond(state) >= target })),
  ...generatorTargets.map((target) => ({ id: "machines-" + target, title: "Bancada " + formatNumber(target), description: "Instale " + formatNumber(target) + " módulos.", done: (state: LabState) => generatorCount(state) >= target })),
  ...rebirthTargets.map((target) => ({ id: "rebirth-" + target, title: "Novo ciclo " + target, description: "Conclua " + target + " renascimento(s).", done: (state: LabState) => state.rebirths >= target })),
  ...researchTargets.map((target) => ({ id: "research-" + target, title: "Caderno técnico " + target, description: "Conclua " + target + " pesquisas.", done: (state: LabState) => researchCount(state) >= target })),
  { id: "first-contract", title: "Trabalho entregue", description: "Conclua um contrato de turno.", done: (state) => state.completedContracts.length > 0 },
  { id: "five-contracts", title: "Nome na prancheta", description: "Conclua cinco contratos de turno.", done: (state) => state.completedContracts.length >= 5 },
  { id: "streak-100", title: "Mão calibrada", description: "Mantenha uma sequência de 100 coletas.", done: (state) => state.bestStreak >= 100 },
  { id: "cores-25", title: "Arquivo permanente", description: "Acumule 25 núcleos.", done: (state) => state.cores >= 25 },
  { id: "all-families", title: "Bancada completa", description: "Instale ao menos um módulo de cada família.", done: (state) => generators.every((generator) => state.generators[generator.id] > 0) },
  { id: "first-core", title: "Primeiro registro", description: "Conquiste seu primeiro núcleo.", done: (state) => state.cores >= 1 },
  { id: "ready-rebirth", title: "Fim do primeiro caderno", description: "Prepare um renascimento.", done: (state) => state.runGenerated >= REBIRTH_TARGET },
  { id: "surge-ready", title: "Reserva completa", description: "Carregue a Sobrecarga até 100%.", done: (state) => state.surgeCharge >= 100 },
  { id: "specialization", title: "Método próprio", description: "Escolha uma especialização.", done: (state) => Boolean(state.specialization) },
  { id: "milestone-10", title: "Primeira série", description: "Leve um módulo ao nível 10.", done: (state) => Object.values(state.generators).some((level) => level >= 10) },
  { id: "milestone-50", title: "Produção madura", description: "Leve um módulo ao nível 50.", done: (state) => Object.values(state.generators).some((level) => level >= 50) },
  { id: "total-trillion", title: "Escala industrial", description: "Produza um trilhão de cargas.", done: (state) => state.totalGenerated >= 1_000_000_000_000 }
];

function withAchievements(state: LabState) {
  const unlocked = new Set(state.achievements);
  achievements.forEach((achievement) => { if (achievement.done(state)) unlocked.add(achievement.id); });
  return { ...state, achievements: [...unlocked] };
}

export function importLabState(raw: string): LabState | null {
  try {
    const parsed = JSON.parse(raw) as Omit<Partial<LabState>, "version"> & { version?: number };
    const supportedVersion = parsed.version === 2 || parsed.version === 3 || parsed.version === 4 || parsed.version === 5 || parsed.version === 6;
    return supportedVersion && parsed.generators && parsed.research ? hydrate(parsed as Partial<LabState>) : null;
  } catch { return null; }
}

export function serializeLabState(state: LabState) { return JSON.stringify({ ...state, version: 6, lastActiveAt: Date.now() }); }
export const rebirthTarget = REBIRTH_TARGET;
export const surgeDurationSeconds = BASE_SURGE_DURATION_MS / 1_000;
