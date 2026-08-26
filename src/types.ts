export type Theme = "light" | "dark";

export type Consent = {
  necessary: true;
  analytics: boolean;
  ads: boolean;
};

export type GameSnapshot = {
  totalClicks: number;
  byMonth: Record<string, number>;
  byDay: Record<string, number>;
  byHour: Record<string, number>;
  updatedAt?: Date;
};

export type MissionSnapshot = {
  clicks: number;
  updatedAt?: Date;
};

export type SessionMetrics = {
  acceptedClicks: number;
  confirmedClicks: number;
  currentCps: number;
  peakCps: number;
  startedAt: number;
};

export type ChartPoint = {
  key: string;
  label: string;
  value: number;
  detail?: string;
};

export type Announcement = {
  enabled: boolean;
  id: string;
  title: string;
  message: string;
  expiresAt?: Date;
};

export type UpdatePost = {
  id: string;
  title: string;
  summary: string;
  body: string;
  publishedAt?: Date;
};
