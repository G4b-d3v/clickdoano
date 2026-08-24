import {
  Timestamp,
  doc,
  increment,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
  collection,
  runTransaction
} from "firebase/firestore";
import type { Announcement, GameSnapshot, MissionSnapshot, UpdatePost } from "../types";
import { ensureAnonymousSession, firestore } from "./firebase";
import { getBrasiliaParts, getMissionWindow } from "./mission";

const emptyGame: GameSnapshot = { totalClicks: 0, byMonth: {}, byDay: {}, byHour: {} };

function plainNumber(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function asDate(value: unknown): Date | undefined {
  return value instanceof Timestamp ? value.toDate() : undefined;
}

function mergeCounters(...sources: Record<string, number>[]) {
  return sources.reduce<Record<string, number>>((merged, source) => {
    Object.entries(source).forEach(([key, value]) => { merged[key] = (merged[key] ?? 0) + plainNumber(value); });
    return merged;
  }, {});
}

export function subscribeToGame(onChange: (game: GameSnapshot) => void, onError?: () => void) {
  if (!firestore) {
    onChange(emptyGame);
    return () => undefined;
  }
  let legacyGame = emptyGame;
  let yearlyGames: GameSnapshot[] = [];
  const emit = () => onChange({
    totalClicks: legacyGame.totalClicks,
    byMonth: mergeCounters(legacyGame.byMonth, ...yearlyGames.map((year) => year.byMonth)),
    byDay: mergeCounters(legacyGame.byDay, ...yearlyGames.map((year) => year.byDay)),
    byHour: mergeCounters(legacyGame.byHour, ...yearlyGames.map((year) => year.byHour)),
    updatedAt: legacyGame.updatedAt
  });
  const unsubscribeLegacy = onSnapshot(doc(firestore, "games", "click-year"), (snapshot) => {
    const data = snapshot.data();
    legacyGame = snapshot.exists() ? {
      totalClicks: plainNumber(data?.totalClicks), byMonth: data?.byMonth ?? {}, byDay: data?.byDay ?? {},
      byHour: data?.byHour ?? {}, updatedAt: asDate(data?.updatedAt)
    } : emptyGame;
    emit();
  }, () => onError?.());
  const unsubscribeYears = onSnapshot(collection(firestore, "games", "click-year", "years"), (snapshot) => {
    yearlyGames = snapshot.docs.map((item) => {
      const data = item.data();
      return { totalClicks: plainNumber(data.totalClicks), byMonth: data.byMonth ?? {}, byDay: data.byDay ?? {}, byHour: data.byHour ?? {}, updatedAt: asDate(data.updatedAt) };
    });
    emit();
  }, () => onError?.());
  return () => { unsubscribeLegacy(); unsubscribeYears(); };
}

export async function flushGlobalClicks(amount: number) {
  if (!firestore || amount < 1 || amount > 250) throw new Error("Sincronização indisponível.");
  const uid = await ensureAnonymousSession();
  if (!uid) throw new Error("Sessão indisponível.");

  const now = new Date();
  const parts = getBrasiliaParts(now);
  const monthKey = parts.year + "-" + parts.month;
  const dayKey = monthKey + "-" + parts.day;
  const hourKey = dayKey + "-" + parts.hour;
  const missionWindow = getMissionWindow(now);
  const gameRef = doc(firestore, "games", "click-year");
  const yearRef = doc(firestore, "games", "click-year", "years", parts.year);
  const missionRef = doc(firestore, "games", "click-year", "missions", missionWindow.key);
  const playerRef = doc(firestore, "games", "click-year", "players", uid);

  await runTransaction(firestore, async (transaction) => {
    const game = await transaction.get(gameRef);
    const year = await transaction.get(yearRef);
    const mission = await transaction.get(missionRef);
    if (game.exists()) {
      transaction.update(gameRef, {
        totalClicks: increment(amount),
        updatedAt: serverTimestamp()
      });
    } else {
      transaction.set(gameRef, {
        totalClicks: amount,
        byMonth: { [monthKey]: amount },
        byDay: { [dayKey]: amount },
        byHour: { [hourKey]: amount },
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    }
    if (year.exists()) {
      transaction.update(yearRef, {
        totalClicks: increment(amount),
        [`byMonth.${monthKey}`]: increment(amount),
        [`byDay.${dayKey}`]: increment(amount),
        [`byHour.${hourKey}`]: increment(amount),
        updatedAt: serverTimestamp()
      });
    } else {
      transaction.set(yearRef, {
        totalClicks: amount,
        byMonth: { [monthKey]: amount },
        byDay: { [dayKey]: amount },
        byHour: { [hourKey]: amount },
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    }
    if (mission.exists()) {
      transaction.update(missionRef, { clicks: increment(amount), updatedAt: serverTimestamp() });
    } else {
      transaction.set(missionRef, { clicks: amount, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    }
    transaction.set(playerRef, {
      lastFlushAt: serverTimestamp(),
      lastBatch: amount,
      acceptedClicks: increment(amount)
    }, { merge: true });
  });
}

export function subscribeToMission(missionKey: string, onChange: (mission: MissionSnapshot) => void) {
  if (!firestore) {
    onChange({ clicks: 0 });
    return () => undefined;
  }
  return onSnapshot(doc(firestore, "games", "click-year", "missions", missionKey), (snapshot) => {
    const data = snapshot.data();
    onChange({ clicks: plainNumber(data?.clicks), updatedAt: asDate(data?.updatedAt) });
  }, () => onChange({ clicks: 0 }));
}

export function subscribeToOnlineCount(onChange: (count: number) => void) {
  if (!firestore) {
    onChange(0);
    return () => undefined;
  }
  const activeAfter = Timestamp.fromMillis(Date.now() - 120_000);
  return onSnapshot(query(collection(firestore, "presence"), where("lastSeen", ">", activeAfter)), (snapshot) => onChange(snapshot.size), () => onChange(0));
}

export async function heartbeatPresence() {
  if (!firestore) return;
  const uid = await ensureAnonymousSession();
  if (!uid) return;
  await setDoc(doc(firestore, "presence", uid), { lastSeen: serverTimestamp() }, { merge: true });
}

export function subscribeToAnnouncement(onChange: (announcement: Announcement | null) => void) {
  if (!firestore) return () => undefined;
  return onSnapshot(doc(firestore, "settings", "announcement"), (snapshot) => {
    const data = snapshot.data();
    if (!data?.enabled) return onChange(null);
    const expiresAt = asDate(data.expiresAt);
    if (expiresAt && expiresAt < new Date()) return onChange(null);
    onChange({ id: String(data.id ?? "announcement"), enabled: true, title: String(data.title ?? ""), message: String(data.message ?? ""), expiresAt });
  }, () => onChange(null));
}

export function subscribeToUpdates(onChange: (posts: UpdatePost[]) => void) {
  if (!firestore) {
    onChange([]);
    return () => undefined;
  }
  return onSnapshot(collection(firestore, "updates"), (snapshot) => {
    const posts = snapshot.docs.map((item) => {
      const data = item.data();
      return { id: item.id, title: String(data.title ?? ""), summary: String(data.summary ?? ""), body: String(data.body ?? ""), publishedAt: asDate(data.publishedAt) };
    }).sort((first, second) => (second.publishedAt?.getTime() ?? 0) - (first.publishedAt?.getTime() ?? 0));
    onChange(posts);
  }, () => onChange([]));
}
