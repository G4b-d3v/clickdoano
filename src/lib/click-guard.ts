export type ClickRhythm = "natural" | "repetitive";

export type ClickGuardSnapshot = {
  accepted: boolean;
  confidence: number;
  currentCps: number;
  limit: number;
  rhythm: ClickRhythm;
};

const NATURAL_LIMIT = 50;
const REPETITIVE_LIMIT = 12;
const SAMPLE_SIZE = 16;
const REPETITIVE_COOLDOWN_MULTIPLIER = 1.1;

function standardDeviation(values: number[], mean: number) {
  if (!values.length) return 0;
  const variance = values.reduce((sum, value) => sum + Math.pow(value - mean, 2), 0) / values.length;
  return Math.sqrt(variance);
}

function dominantIntervalRatio(values: number[]) {
  const buckets = new Map<number, number>();
  values.forEach((value) => {
    const bucket = Math.round(value / 4) * 4;
    buckets.set(bucket, (buckets.get(bucket) ?? 0) + 1);
  });
  return Math.max(0, ...buckets.values()) / Math.max(1, values.length);
}

export class AdaptiveClickGuard {
  private acceptedClicks: number[] = [];
  private intervals: number[] = [];
  private lastClickAt: number | null = null;
  private lastAcceptedAt: number | null = null;
  private suspicion = 0;
  private rhythm: ClickRhythm = "natural";

  register(now: number): ClickGuardSnapshot {
    if (this.lastClickAt !== null) {
      const interval = now - this.lastClickAt;
      if (interval > 1_500) {
        this.intervals = [];
        this.suspicion = Math.max(0, this.suspicion - 35);
      } else if (interval >= 8) {
        this.intervals = [...this.intervals.slice(-(SAMPLE_SIZE - 1)), interval];
        this.evaluateRhythm();
      }
    }
    this.lastClickAt = now;

    this.acceptedClicks = this.acceptedClicks.filter((timestamp) => now - timestamp < 1_000);
    const limit = this.rhythm === "repetitive" ? REPETITIVE_LIMIT : NATURAL_LIMIT;
    const cooldown = this.rhythm === "repetitive" ? 1_000 / limit * REPETITIVE_COOLDOWN_MULTIPLIER : 0;
    const cooldownElapsed = this.lastAcceptedAt === null || now - this.lastAcceptedAt >= cooldown;
    const accepted = cooldownElapsed && this.acceptedClicks.length < limit;
    if (accepted) {
      this.acceptedClicks.push(now);
      this.lastAcceptedAt = now;
    }

    return {
      accepted,
      confidence: this.suspicion,
      currentCps: this.acceptedClicks.length,
      limit,
      rhythm: this.rhythm
    };
  }

  private evaluateRhythm() {
    if (this.intervals.length < 10) return;
    const sample = this.intervals.slice(-SAMPLE_SIZE);
    const mean = sample.reduce((sum, value) => sum + value, 0) / sample.length;
    const deviation = standardDeviation(sample, mean);
    const coefficientOfVariation = mean ? deviation / mean : 1;
    const dominantRatio = dominantIntervalRatio(sample);
    const looksMechanical = mean <= 400 && coefficientOfVariation <= 0.035 && dominantRatio >= 0.7;

    this.suspicion = looksMechanical ? Math.min(100, this.suspicion + 18) : Math.max(0, this.suspicion - 14);
    if (this.suspicion >= 58) this.rhythm = "repetitive";
    if (this.suspicion <= 24) this.rhythm = "natural";
  }
}

export const clickLimits = { natural: NATURAL_LIMIT, repetitive: REPETITIVE_LIMIT } as const;
