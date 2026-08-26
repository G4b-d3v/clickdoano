import { describe, expect, it } from "vitest";
import { AdaptiveClickGuard } from "./click-guard";

describe("AdaptiveClickGuard", () => {
  it("mantém ritmos humanos irregulares no limite normal", () => {
    const guard = new AdaptiveClickGuard();
    const intervals = [43, 61, 48, 72, 39, 55, 67, 46, 76, 51, 42, 64, 58, 47, 70, 44, 62, 53];
    let now = 0;
    let snapshot = guard.register(now);
    intervals.forEach((interval) => {
      now += interval;
      snapshot = guard.register(now);
    });
    expect(snapshot.rhythm).toBe("natural");
    expect(snapshot.limit).toBe(50);
  });

  it("reduz sequências mecanicamente regulares para 12 CPS", () => {
    const guard = new AdaptiveClickGuard();
    let snapshot = guard.register(0);
    let rejected = 0;
    for (let index = 1; index <= 24; index += 1) {
      snapshot = guard.register(index * 50);
      if (!snapshot.accepted) rejected += 1;
    }
    expect(snapshot.rhythm).toBe("repetitive");
    expect(snapshot.limit).toBe(12);
    expect(rejected).toBeGreaterThan(0);
  });

  it("aplica um intervalo adicional quando o ritmo fica repetitivo", () => {
    const guard = new AdaptiveClickGuard();
    let snapshot = guard.register(0);
    for (let index = 1; index <= 24; index += 1) snapshot = guard.register(index * 50);
    expect(snapshot.rhythm).toBe("repetitive");
    expect(guard.register(1_250).accepted).toBe(true);
    expect(guard.register(1_290).accepted).toBe(false);
    expect(guard.register(1_350).accepted).toBe(true);
  });

  it("limita uma rajada natural a 50 cliques em um segundo", () => {
    const guard = new AdaptiveClickGuard();
    let now = 0;
    const acceptedAt: number[] = [];
    const intervals = [11, 19, 13, 23, 17, 29, 12, 21];
    for (let index = 0; index < 60; index += 1) {
      now += intervals[index % intervals.length];
      if (guard.register(now).accepted) acceptedAt.push(now);
    }
    const largestWindow = Math.max(...acceptedAt.map((start) => acceptedAt.filter((timestamp) => timestamp >= start && timestamp - start < 1_000).length));
    expect(largestWindow).toBeLessThanOrEqual(50);
  });
});
