const TIME_ZONE = "America/Sao_Paulo";
const MISSION_STEP = 5_000;

export type BrasiliaParts = {
  year: string;
  month: string;
  day: string;
  hour: string;
};

export type MissionWindow = {
  key: string;
  endsAt: number;
  label: string;
};

export function getBrasiliaParts(date = new Date()): BrasiliaParts {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23"
  });
  const values = Object.fromEntries(formatter.formatToParts(date).filter((part) => part.type !== "literal").map((part) => [part.type, part.value]));
  return { year: values.year, month: values.month, day: values.day, hour: values.hour };
}

export function getMissionWindow(date = new Date()): MissionWindow {
  const parts = getBrasiliaParts(date);
  const endsAt = Math.floor(date.getTime() / 3_600_000) * 3_600_000 + 3_600_000;
  return {
    key: parts.year + "-" + parts.month + "-" + parts.day + "-" + parts.hour,
    endsAt,
    label: parts.hour + ":00 BRT"
  };
}

export function nextMissionGoal(clicks: number) {
  return (Math.floor(clicks / MISSION_STEP) + 1) * MISSION_STEP;
}

export function missionProgress(clicks: number) {
  return Math.min(100, clicks / nextMissionGoal(clicks) * 100);
}

export function completedMissionMilestones(clicks: number) {
  return Math.floor(clicks / MISSION_STEP);
}

export function formatMissionCountdown(endsAt: number, now = Date.now()) {
  const seconds = Math.max(0, Math.ceil((endsAt - now) / 1_000));
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return String(minutes).padStart(2, "0") + ":" + String(remainder).padStart(2, "0");
}
