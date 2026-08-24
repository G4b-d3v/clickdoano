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
