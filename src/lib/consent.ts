import type { Consent } from "../types";

const STORAGE_KEY = "clickdoano-consent-v2";
export const essentialConsent: Consent = { necessary: true, analytics: false, ads: false };

export function readConsent(): Consent | null {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return value ? { ...essentialConsent, ...JSON.parse(value) } : null;
  } catch {
    return null;
  }
}

export function saveConsent(consent: Consent) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(consent));
}
