import type { Consent } from "../types";
import { firebaseApp } from "./firebase";

let analyticsReady = false;

export async function enableAnalytics(consent: Consent) {
  if (!consent.analytics || !firebaseApp || analyticsReady) return;
  try {
    const { getAnalytics, isSupported } = await import("firebase/analytics");
    if (await isSupported()) {
      getAnalytics(firebaseApp);
      analyticsReady = true;
    }
  } catch (error) {
    console.warn("Analytics não foi iniciado.", error);
  }
}

export async function trackEvent(name: string, parameters: Record<string, string | number | boolean> = {}) {
  if (!analyticsReady || !firebaseApp) return;
  try {
    const { getAnalytics, logEvent } = await import("firebase/analytics");
    logEvent(getAnalytics(firebaseApp), name, parameters);
  } catch {
    // Métricas não podem bloquear a experiência do jogo.
  }
}
