import { describe, expect, it } from "vitest";
import {
  achievements,
  buyGenerator,
  buyResearch,
  canRebirth,
  chooseSpecialization,
  createLabState,
  dailyContracts,
  generatorCost,
  generatorMilestoneMultiplier,
  generators,
  getLabSynergies,
  getContractWindow,
  importLabState,
  productionPerSecond,
  rebirthLab,
  rebirthTarget,
  research,
  resolveAnomaly,
  serializeLabState,
  tapLab,
  tapValue,
  tickLab,
  type LabState
} from "./lab";

function buyBestAvailable(state: LabState, tapsPerSecond: number) {
  let current = state;
  for (let purchase = 0; purchase < 50; purchase += 1) {
    const baseline = productionPerSecond(current) + tapValue(current) * tapsPerSecond;
    const candidates = generators.flatMap((generator) => {
      const level = current.generators[generator.id];
      const cost = generatorCost(generator, level);
      if (current.totalGenerated < generator.unlockAt || current.crystals < cost) return [];
      const preview = { ...current, generators: { ...current.generators, [generator.id]: level + 1 } };
      const gain = productionPerSecond(preview) + tapValue(preview) * tapsPerSecond - baseline;
      return gain > 0 ? [{ generator, score: gain / cost }] : [];
    });
    const best = candidates.sort((left, right) => right.score - left.score)[0];
    if (!best) break;
    current = buyGenerator(current, best.generator.id);
  }
  return current;
}

describe("Click Lab", () => {
  it("mantém os marcos de módulo e as 50 conquistas", () => {
    expect(generatorMilestoneMultiplier(9)).toBe(1);
    expect(generatorMilestoneMultiplier(10)).toBe(2);
    expect(generatorMilestoneMultiplier(25)).toBe(4);
    expect(generatorMilestoneMultiplier(50)).toBe(12);
    expect(generatorMilestoneMultiplier(100)).toBe(36);
    expect(generators).toHaveLength(12);
    expect(research).toHaveLength(12);
    expect(achievements).toHaveLength(50);
  });

  it("renova contratos em janelas de 12 horas", () => {
    const morning = getContractWindow(new Date(2026, 7, 24, 8, 30).getTime());
    const afternoon = getContractWindow(new Date(2026, 7, 24, 18, 30).getTime());
    expect(morning.endsAt - new Date(2026, 7, 24, 0, 0).getTime()).toBe(12 * 60 * 60 * 1_000);
    expect(afternoon.endsAt - new Date(2026, 7, 24, 12, 0).getTime()).toBe(12 * 60 * 60 * 1_000);
    expect(morning.key).not.toBe(afternoon.key);
    expect(dailyContracts(createLabState(), new Date(2026, 7, 24, 8, 30).getTime())).toHaveLength(15);
  });

  it("preserva pesquisas de Núcleo ao renascer", () => {
    const state = createLabState();
    state.runGenerated = rebirthTarget;
    state.totalGenerated = rebirthTarget;
    state.cores = 4;
    state.research.focus = true;
    state.research.blueprint = true;
    const reborn = rebirthLab(state);
    expect(reborn.research.focus).toBe(false);
    expect(reborn.research.blueprint).toBe(true);
    expect(reborn.crystals).toBe(25_000);
  });

  it("migra saves das versões 2 a 5 para a versão cifrada atual", () => {
    const base = createLabState();
    base.crystals = 1_234;
    for (const version of [2, 3, 4, 5]) {
      const migrated = importLabState(JSON.stringify({ ...base, version }));
      expect(migrated?.version).toBe(6);
      expect(migrated?.crystals).toBe(1_234);
      expect(migrated?.anomaliesResolved).toBe(0);
      expect(migrated?.anomaly).toBeNull();
    }
    expect(JSON.parse(serializeLabState(base)).version).toBe(6);
  });

  it("ativa as seis sinergias somente com os pares necessários", () => {
    const state = createLabState();
    state.generators = { ...state.generators, cursor: 10, spring: 25, orbit: 25, factory: 25, drone: 10, reactor: 10, constellation: 10, singularity: 10, calibrator: 10, orbital: 10 };
    expect(getLabSynergies(state).filter((synergy) => synergy.active)).toHaveLength(6);
    state.generators.cursor = 9;
    expect(getLabSynergies(state).find((synergy) => synergy.id === "manual-rhythm")?.active).toBe(false);
  });

  it("abre, resolve e encerra uma anomalia sem alterar o equilíbrio permanente", () => {
    const now = 1_800_000_000_000;
    const state = createLabState();
    state.nextAnomalyAt = now;
    const pending = tickLab(state, 0, now);
    expect(pending.anomaly?.status).toBe("pending");
    const active = resolveAnomaly(pending, "manual", now, 0);
    expect(active.anomaly?.status).toBe("active");
    expect(active.anomaliesResolved).toBe(1);
    expect(tapValue(active, now)).toBe(tapValue({ ...active, anomaly: null }, now) * 3);
    const finished = tickLab(active, 0, now + 3 * 60_000 + 1);
    expect(finished.anomaly).toBeNull();
  });

  it("permite concluir o primeiro ciclo em uma sessão ativa de 1 a 2 horas", () => {
    const tapsPerSecond = 3;
    let state = createLabState();
    let elapsedSeconds = 0;
    const start = 1_800_000_000_000;

    while (!canRebirth(state) && elapsedSeconds < 7_200) {
      for (let tap = 0; tap < tapsPerSecond; tap += 1) {
        state = tapLab(state, start + elapsedSeconds * 1_000 + tap * 220);
      }
      state = tickLab(state, 1, start + elapsedSeconds * 1_000 + 999);
      if (!state.research.focus && state.crystals >= 900) state = buyResearch(state, "focus");
      if (!state.specialization && state.totalGenerated >= 25_000) state = chooseSpecialization(state, "manual");
      state = buyBestAvailable(state, tapsPerSecond);
      elapsedSeconds += 1;
    }
    expect(canRebirth(state)).toBe(true);
    expect(elapsedSeconds).toBeGreaterThanOrEqual(3_600);
    expect(elapsedSeconds).toBeLessThanOrEqual(7_200);
  });
});
