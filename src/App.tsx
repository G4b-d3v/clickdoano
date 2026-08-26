import { createContext, lazy, Suspense, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { essentialConsent, readConsent, saveConsent } from "./lib/consent";
import { AdaptiveClickGuard, type ClickGuardSnapshot } from "./lib/click-guard";
import { formatCompactNumber, formatNumber } from "./lib/lab";
import { completedMissionMilestones, formatMissionCountdown, getMissionWindow, missionProgress, nextMissionGoal } from "./lib/mission";
import { ActivityHistory, sumClicksInYear } from "./components/ActivityHistory";
import { AreaLineChart } from "./components/Charts";
import type { Announcement, ChartPoint, Consent, GameSnapshot, MissionSnapshot, SessionMetrics, Theme, UpdatePost } from "./types";

type Page = "home" | "game" | "lab" | "guide" | "updates" | "about" | "privacy" | "terms" | "not-found";

const navigation = [
  { href: "/", label: "Início", page: "home" },
  { href: "/jogar/", label: "Placar", page: "game" },
  { href: "/click-lab/", label: "Click Lab", page: "lab" },
  { href: "/como-jogar/", label: "Regras", page: "guide" },
  { href: "/novidades/", label: "Novidades", page: "updates" },
  { href: "/sobre/", label: "Sobre", page: "about" }
];

const supportEmail = import.meta.env.VITE_SUPPORT_EMAIL || "cosmonexosoficial@gmail.com";
const emptySnapshot: GameSnapshot = { totalClicks: 0, byMonth: {}, byDay: {}, byHour: {} };
const emptyMission: MissionSnapshot = { clicks: 0 };
const naturalClickPolicy: ClickGuardSnapshot = { accepted: true, confidence: 0, currentCps: 0, limit: 50, rhythm: "natural" };
const LEGAL_UPDATED_AT = new Date("2026-08-26T12:00:00-03:00");
const firebaseConfigured = Boolean(import.meta.env.VITE_FIREBASE_API_KEY && import.meta.env.VITE_FIREBASE_PROJECT_ID && import.meta.env.VITE_FIREBASE_APP_ID);
const ConsentContext = createContext<Consent>(essentialConsent);
const ClickLabPage = lazy(() => import("./pages/ClickLabPage").then((module) => ({ default: module.ClickLabPage })));
type GameServiceModule = typeof import("./lib/game-service");
let gameServicePromise: Promise<GameServiceModule> | null = null;
const adSlotIds = {
  home: import.meta.env.VITE_ADSENSE_HOME_SLOT,
  guide: import.meta.env.VITE_ADSENSE_GUIDE_SLOT,
  updates: import.meta.env.VITE_ADSENSE_UPDATES_SLOT,
  gameFooter: import.meta.env.VITE_ADSENSE_GAME_FOOTER_SLOT
};
let adScriptPromise: Promise<void> | null = null;
let sharedAudioContext: AudioContext | null = null;

async function loadGameService() {
  const firebase = await import("./lib/firebase");
  firebase.startAppCheck();
  gameServicePromise ??= import("./lib/game-service");
  return gameServicePromise;
}

function trackEvent(name: string, parameters: Record<string, string | number | boolean> = {}) {
  void import("./lib/analytics").then((analytics) => analytics.trackEvent(name, parameters));
}

function useTheme() {
  const [theme, setTheme] = useState<Theme>(() => {
    const stored = window.localStorage.getItem("clickdoano-theme");
    if (stored === "light" || stored === "dark") return stored;
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  });
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    window.localStorage.setItem("clickdoano-theme", theme);
  }, [theme]);
  return { theme, setTheme };
}

function useSiteMotion() {
  useEffect(() => {
    const root = document.documentElement;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    root.classList.add("motion-ready");
    const observed = new WeakSet<Element>();
    const revealObserver = reduceMotion ? null : new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      });
    }, { threshold: .12, rootMargin: "0px 0px -4%" });
    const register = (scope: ParentNode) => {
      const elements = scope instanceof Element && scope.matches("[data-reveal]") ? [scope] : [...scope.querySelectorAll("[data-reveal]")];
      elements.forEach((element) => {
        if (observed.has(element)) return;
        observed.add(element);
        if (reduceMotion) element.classList.add("is-visible");
        else revealObserver?.observe(element);
      });
    };
    register(document);
    const mutations = new MutationObserver((records) => records.forEach((record) => record.addedNodes.forEach((node) => { if (node instanceof Element) register(node); })));
    mutations.observe(document.body, { childList: true, subtree: true });
    let frame = 0;
    const followPointer = (event: PointerEvent) => {
      if (reduceMotion || event.pointerType === "touch") return;
      const card = (event.target as Element | null)?.closest<HTMLElement>("[data-glow]");
      if (!card) return;
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => {
        const bounds = card.getBoundingClientRect();
        card.style.setProperty("--glow-x", `${event.clientX - bounds.left}px`);
        card.style.setProperty("--glow-y", `${event.clientY - bounds.top}px`);
      });
    };
    document.addEventListener("pointermove", followPointer, { passive: true });
    return () => {
      mutations.disconnect();
      revealObserver?.disconnect();
      document.removeEventListener("pointermove", followPointer);
      window.cancelAnimationFrame(frame);
      root.classList.remove("motion-ready");
    };
  }, []);
}

function formatDate(value?: Date) {
  return value ? new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium" }).format(value) : "agora";
}

function getCountdown() {
  const now = new Date();
  const target = new Date(now.getFullYear() + 1, 0, 1);
  const difference = Math.max(0, target.getTime() - now.getTime());
  const days = Math.floor(difference / 86_400_000);
  const hours = Math.floor((difference % 86_400_000) / 3_600_000);
  const minutes = Math.floor((difference % 3_600_000) / 60_000);
  const seconds = Math.floor((difference % 60_000) / 1_000);
  return { days, hours, minutes, seconds };
}

function getBrasiliaDateParts(timestamp: number) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit", weekday: "short" }).formatToParts(timestamp);
  const read = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? "";
  return { year: Number(read("year")), month: Number(read("month")), day: Number(read("day")), weekday: read("weekday") };
}

function getCurrentWeekPoints(byDay: Record<string, number>, timestamp: number): ChartPoint[] {
  const current = getBrasiliaDateParts(timestamp);
  const weekdayIndex = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(current.weekday);
  const localNoonUtc = Date.UTC(current.year, current.month - 1, current.day, 12);
  const monday = localNoonUtc - Math.max(0, weekdayIndex) * 86_400_000;
  const labels = ["seg", "ter", "qua", "qui", "sex", "sáb", "dom"];
  return labels.map((label, index) => {
    const date = new Date(monday + index * 86_400_000);
    const key = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
    return { key, label, value: byDay[key] ?? 0, detail: new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", timeZone: "UTC" }).format(date) };
  });
}

function formatSessionDuration(startedAt: number, now: number) {
  const seconds = Math.max(0, Math.floor((now - startedAt) / 1_000));
  const minutes = Math.floor(seconds / 60);
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

function safePlayClick() {
  try {
    const audioWindow = window as typeof window & { webkitAudioContext?: typeof AudioContext };
    const AudioContextClass = window.AudioContext || audioWindow.webkitAudioContext;
    if (!AudioContextClass) return;
    sharedAudioContext ??= new AudioContextClass();
    const context = sharedAudioContext;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.frequency.value = 220;
    gain.gain.setValueAtTime(0.035, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.07);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + 0.07);
  } catch {
    // Áudio é apenas um detalhe opcional.
  }
}

function Countdown({ featured = false }: { featured?: boolean }) {
  const [time, setTime] = useState(getCountdown);
  useEffect(() => {
    const interval = window.setInterval(() => setTime(getCountdown()), 1_000);
    return () => window.clearInterval(interval);
  }, []);
  const cells = [
    { label: "dias", value: time.days },
    { label: "horas", value: time.hours },
    { label: "minutos", value: time.minutes },
    { label: "segundos", value: time.seconds }
  ];
  if (featured) {
    return <div className="countdown featured-countdown" aria-label="Tempo restante até o próximo ano">{cells.map((cell, index) => <div className={`time-cell${index === 0 ? " time-cell-days" : ""}`} key={cell.label}><strong>{String(cell.value).padStart(2, "0")}</strong><span>{cell.label}</span></div>)}</div>;
  }
  return <div className="countdown" aria-label="Tempo restante até o próximo ano">{cells.map((cell) => <div className="time-cell" key={cell.label}><strong>{String(cell.value).padStart(2, "0")}</strong><span>{cell.label}</span></div>)}</div>;
}

function DonationButton({ compact = false }: { compact?: boolean }) {
  const donationUrl = import.meta.env.VITE_SUPPORT_URL || import.meta.env.VITE_LIVEPIX_URL;
  const [notice, setNotice] = useState(false);
  function donate() {
    trackEvent("click_donation", { source: compact ? "header" : "page" });
    if (!donationUrl) {
      setNotice(true);
      window.setTimeout(() => setNotice(false), 4_000);
      return;
    }
    window.open(donationUrl, "_blank", "noopener,noreferrer");
  }
  return <div className="donation-wrap">
    <button className={"donation-button" + (compact ? " compact" : "")} type="button" onClick={donate}><span aria-hidden="true">♥</span>{compact ? "Doar" : "Doar via Pix"}</button>
    {notice && <span className="donation-notice" role="status">O link de apoio ainda não foi publicado.</span>}
  </div>;
}

function loadAdScript(client: string) {
  if (adScriptPromise) return adScriptPromise;
  const existing = document.querySelector<HTMLScriptElement>('script[src*="pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"]');
  if (existing) {
    adScriptPromise = new Promise((resolve, reject) => {
      if (window.adsbygoogle) {
        resolve();
        return;
      }
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("Não foi possível carregar anúncios.")), { once: true });
    });
    return adScriptPromise;
  }
  adScriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.async = true;
    script.src = "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=" + client;
    script.crossOrigin = "anonymous";
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Não foi possível carregar anúncios."));
    document.head.appendChild(script);
  });
  return adScriptPromise;
}

function AdSlot({ placement, label = "Publicidade" }: { placement: keyof typeof adSlotIds; label?: string }) {
  const consent = useContext(ConsentContext);
  const slotId = adSlotIds[placement];
  const client = import.meta.env.VITE_ADSENSE_CLIENT;
  const ref = useRef<HTMLModElement>(null);
  const enabled = import.meta.env.VITE_ENABLE_ADS === "true" && consent.ads && Boolean(client && slotId);
  useEffect(() => {
    if (!enabled || !client || !ref.current || ref.current.dataset.loaded === "true") return;
    loadAdScript(client).then(() => {
      if (!ref.current || ref.current.dataset.loaded === "true") return;
      window.adsbygoogle = window.adsbygoogle || [];
      window.adsbygoogle.push({});
      ref.current.dataset.loaded = "true";
    }).catch(() => undefined);
  }, [client, enabled]);
  if (!enabled || !client || !slotId) return null;
  return <aside className={"ad-slot ad-slot-" + placement} aria-label={label}><span className="ad-label">{label}</span><ins ref={ref} className="adsbygoogle" style={{ display: "block" }} data-ad-client={client} data-ad-slot={slotId} data-ad-format="auto" data-full-width-responsive="true" /></aside>;
}

function ConsentPanel({ onSave }: { onSave: (consent: Consent) => void }) {
  const [analytics, setAnalytics] = useState(false);
  const [ads, setAds] = useState(false);
  return <section className="consent-panel" aria-label="Preferências de privacidade">
    <div><p className="eyebrow">Antes de continuar</p><h2>Escolha como seus dados podem ser usados.</h2><p>O armazenamento necessário mantém preferências e progresso. Métricas e publicidade permanecem opcionais.</p><a href="/privacidade/">Consultar a Política de Privacidade</a></div>
    <div className="consent-actions">
      <label><input type="checkbox" checked={analytics} onChange={(event) => setAnalytics(event.target.checked)} /> Permitir métricas de uso</label>
      <label><input type="checkbox" checked={ads} onChange={(event) => setAds(event.target.checked)} /> Permitir publicidade personalizada</label>
      <div><button className="button secondary" type="button" onClick={() => onSave({ necessary: true, analytics: false, ads: false })}>Recusar opcionais</button><button className="button primary" type="button" onClick={() => onSave({ necessary: true, analytics, ads })}>Confirmar escolhas</button></div>
    </div>
  </section>;
}

function SiteShell({ page, children, sound, setSound }: { page: Page; children: ReactNode; sound: boolean; setSound: (sound: boolean) => void }) {
  useSiteMotion();
  const { theme, setTheme } = useTheme();
  const [consent, setConsent] = useState<Consent | null>(() => readConsent());
  const [announcement, setAnnouncement] = useState<Announcement | null>(null);

  useEffect(() => {
    let active = true;
    let unsubscribe: () => void = () => undefined;
    void loadGameService().then((service) => {
      if (active) unsubscribe = service.subscribeToAnnouncement(setAnnouncement);
    });
    return () => { active = false; unsubscribe(); };
  }, []);
  useEffect(() => { if (consent) void import("./lib/analytics").then((analytics) => analytics.enableAnalytics(consent)); }, [consent]);
  function savePreferences(next: Consent) {
    saveConsent(next);
    setConsent(next);
    trackEvent("consent_saved", { analytics: next.analytics, ads: next.ads });
  }
  return <ConsentContext.Provider value={consent ?? essentialConsent}><div className="site-shell" data-sound={sound ? "on" : "off"}>
    <header className="site-header">
      <a className="brand" href="/" aria-label="Click do Ano, início"><span className="brand-mark">C</span><span>Click do Ano</span></a>
      <nav className="main-nav" aria-label="Navegação principal">{navigation.map((item) => <a className={item.page === page ? "active" : ""} href={item.href} key={item.page}>{item.label}</a>)}</nav>
      <div className="header-tools">
        <DonationButton compact />
        <button className="icon-button" type="button" aria-label={sound ? "Desligar som" : "Ligar som"} onClick={() => setSound(!sound)}>{sound ? "♫" : "◌"}</button>
        <button className="theme-button" type="button" onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>{theme === "dark" ? "☀ Tema claro" : "☾ Tema escuro"}</button>
      </div>
    </header>
    <main>
      {announcement && <section className="announcement" role="status"><span className="announcement-icon">✦</span><div><strong>{announcement.title}</strong><p>{announcement.message}</p></div></section>}
      {children}
    </main>
    <footer className="site-footer"><span>© {new Date().getFullYear()} Click do Ano</span><div><a href="/privacidade/">Privacidade</a><a href="/termos/">Termos de Uso</a><a href={"/sobre/#contato"}>Contato</a><button type="button" onClick={() => setConsent(null)}>Preferências de dados</button></div></footer>
    {!consent && <ConsentPanel onSave={savePreferences} />}
  </div></ConsentContext.Provider>;
}

function PageHero({ eyebrow, title, children, compact = false }: { eyebrow: string; title: string; children: ReactNode; compact?: boolean }) {
  return <section className={"page-hero" + (compact ? " compact" : "")} data-reveal={compact ? "game" : "editorial"}><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><div className="hero-copy">{children}</div></section>;
}

function HomePage() {
  return <><section className="home-hero" data-reveal="editorial"><div className="hero-orbit orbit-one" /><div className="hero-orbit orbit-two" /><p className="eyebrow">Contagem aberta até 31 de dezembro</p><h1>Quantos cliques<br /><em>cabem em um ano?</em></h1><p className="lead">Há um único placar e gente de verdade do outro lado da tela. Cada clique entra na mesma contagem; a cada hora, uma nova meta dá à comunidade um motivo para voltar.</p><div className="hero-actions"><a className="button primary" href="/jogar/">Somar meu clique <span>→</span></a><a className="button text" href="/como-jogar/">Ler as regras</a></div><Countdown /><div className="hero-note"><span className="status-dot" /> Atualização em tempo real, sem conta de usuário.</div></section>
    <section className="feature-grid content-width" data-reveal="editorial"><article className="feature-card feature-highlight" data-glow><p className="eyebrow">A contagem</p><h2>Um número construído por todo mundo.</h2><p>Cada ano começa em zero. Os meses permanecem no arquivo e, na virada, formam um retrato completo de tudo o que a comunidade fez.</p><a href="/jogar/">Ver o placar agora →</a></article><article className="feature-card" data-glow><span className="feature-number">01</span><h3>Sem perfil público</h3><p>O site cria uma sessão técnica anônima apenas para sincronizar cliques e reduzir abuso.</p></article><article className="feature-card" data-glow><span className="feature-number">02</span><h3>Uma página para jogar sozinho</h3><p>O Click Lab tem progresso local, escolhas de estratégia e um primeiro ciclo pensado para durar de uma a duas horas.</p></article><article className="feature-card" data-glow><span className="feature-number">03</span><h3>Sem vantagem paga</h3><p>Apoios ajudam a manter o projeto, mas nunca compram cliques, bônus ou posição no placar.</p></article></section>
    <section className="support-banner donation-campaign content-width" data-reveal="editorial" data-glow><div><p className="eyebrow">Apoio voluntário</p><h2>Um projeto mantido 110% por quem acredita nele.</h2><p>A conta não fecha matematicamente; o compromisso fecha. Cada contribuição ajuda a pagar infraestrutura e a manter o desenvolvimento independente.</p></div><DonationButton /></section>
    <AdSlot placement="home" label="Publicidade" /></>;
}

function GlobalGame({ sound }: { sound: boolean }) {
  const [game, setGame] = useState<GameSnapshot>(emptySnapshot);
  const [online, setOnline] = useState(0);
  const [mission, setMission] = useState<MissionSnapshot>(emptyMission);
  const [missionNow, setMissionNow] = useState(Date.now());
  const [celebration, setCelebration] = useState<number | null>(null);
  const [pending, setPending] = useState(0);
  const [syncIssue, setSyncIssue] = useState(false);
  const [burst, setBurst] = useState(0);
  const [clickPolicy, setClickPolicy] = useState<ClickGuardSnapshot>(naturalClickPolicy);
  const [sessionMetrics, setSessionMetrics] = useState<SessionMetrics>(() => ({ acceptedClicks: 0, confirmedClicks: 0, currentCps: 0, peakCps: 0, startedAt: Date.now() }));
  const [paceEvents, setPaceEvents] = useState<Array<{ at: number; amount: number }>>([]);
  const queued = useRef(0);
  const clickGuard = useRef(new AdaptiveClickGuard());
  const acceptedTimestamps = useRef<number[]>([]);
  const gameService = useRef<GameServiceModule | null>(null);
  const previousTotal = useRef(0);
  const hasInitialSnapshot = useRef(false);
  const awaiting = useRef(0);
  const latestMilestone = useRef(0);
  const burstTimer = useRef(0);
  const missionWindow = useMemo(() => getMissionWindow(new Date(missionNow)), [missionNow]);

  useEffect(() => {
    let active = true;
    let unsubscribeGame: () => void = () => undefined;
    let unsubscribeOnline: () => void = () => undefined;
    let heartbeat = 0;
    const flusher = window.setInterval(async () => {
      const amount = queued.current;
      if (!amount) return;
      queued.current = 0;
      setPending(0);
      awaiting.current += amount;
      try {
        const service = gameService.current ?? await loadGameService();
        gameService.current = service;
        await service.flushGlobalClicks(amount);
        setSessionMetrics((current) => ({ ...current, confirmedClicks: current.confirmedClicks + amount }));
        setSyncIssue(false);
      } catch {
        awaiting.current = Math.max(0, awaiting.current - amount);
        queued.current += amount;
        setPending(queued.current);
        setSyncIssue(true);
      }
    }, 5_000);
    void loadGameService().then((service) => {
      if (!active) return;
      gameService.current = service;
      unsubscribeGame = service.subscribeToGame((snapshot) => {
        const difference = hasInitialSnapshot.current ? Math.max(0, snapshot.totalClicks - previousTotal.current) : 0;
        if (hasInitialSnapshot.current) {
          awaiting.current = Math.max(0, awaiting.current - difference);
          if (difference > 0) setPaceEvents((events) => [...events.filter((event) => Date.now() - event.at <= 125_000), { at: Date.now(), amount: difference }]);
        }
        hasInitialSnapshot.current = true;
        previousTotal.current = snapshot.totalClicks;
        setGame(snapshot);
      }, () => setSyncIssue(true));
      unsubscribeOnline = service.subscribeToOnlineCount(setOnline);
      void service.heartbeatPresence();
      heartbeat = window.setInterval(() => void service.heartbeatPresence(), 60_000);
    });
    return () => { active = false; unsubscribeGame(); unsubscribeOnline(); window.clearInterval(heartbeat); window.clearInterval(flusher); window.clearTimeout(burstTimer.current); };
  }, []);
  useEffect(() => {
    const ticker = window.setInterval(() => {
      const timestamp = Date.now();
      setMissionNow(timestamp);
      acceptedTimestamps.current = acceptedTimestamps.current.filter((clickAt) => timestamp - clickAt < 1_000);
      setSessionMetrics((current) => current.currentCps === acceptedTimestamps.current.length ? current : { ...current, currentCps: acceptedTimestamps.current.length });
      setPaceEvents((events) => events.length && timestamp - events[0].at > 125_000 ? events.filter((event) => timestamp - event.at <= 125_000) : events);
    }, 1_000);
    return () => window.clearInterval(ticker);
  }, []);
  useEffect(() => {
    let active = true;
    let unsubscribe: () => void = () => undefined;
    latestMilestone.current = 0;
    setMission(emptyMission);
    void loadGameService().then((service) => {
      if (!active) return;
      gameService.current = service;
      unsubscribe = service.subscribeToMission(missionWindow.key, setMission);
    });
    return () => { active = false; unsubscribe(); };
  }, [missionWindow.key]);
  useEffect(() => {
    const completed = completedMissionMilestones(mission.clicks);
    if (!completed || completed <= latestMilestone.current) return;
    latestMilestone.current = completed;
    setCelebration(completed * 5_000);
    const timeout = window.setTimeout(() => setCelebration(null), 5_000);
    return () => window.clearTimeout(timeout);
  }, [mission.clicks]);
  useEffect(() => {
    const beforeUnload = () => { const amount = queued.current; if (amount) void gameService.current?.flushGlobalClicks(amount); };
    window.addEventListener("pagehide", beforeUnload);
    return () => window.removeEventListener("pagehide", beforeUnload);
  }, []);
  function addClick() {
    const decision = clickGuard.current.register(performance.now());
    setClickPolicy(decision);
    if (!decision.accepted) return;
    queued.current += 1;
    setPending(queued.current);
    setBurst((value) => value + 1);
    window.clearTimeout(burstTimer.current);
    burstTimer.current = window.setTimeout(() => setBurst(0), 480);
    const acceptedAt = Date.now();
    acceptedTimestamps.current = [...acceptedTimestamps.current.filter((clickAt) => acceptedAt - clickAt < 1_000), acceptedAt];
    setSessionMetrics((current) => ({ ...current, acceptedClicks: current.acceptedClicks + 1, currentCps: acceptedTimestamps.current.length, peakCps: Math.max(current.peakCps, acceptedTimestamps.current.length) }));
    if (sound) safePlayClick();
  }
  const currentYear = getBrasiliaDateParts(missionNow).year;
  const displayTotal = sumClicksInYear(game.byMonth, currentYear) + pending + awaiting.current;
  const target = nextMissionGoal(mission.clicks);
  const progress = missionProgress(mission.clicks);
  const currentPace = paceEvents.filter((event) => missionNow - event.at <= 60_000).reduce((total, event) => total + event.amount, 0);
  const previousPace = paceEvents.filter((event) => missionNow - event.at > 60_000 && missionNow - event.at <= 120_000).reduce((total, event) => total + event.amount, 0);
  const paceTrend = previousPace ? Math.round((currentPace - previousPace) / previousPace * 100) : currentPace ? 100 : 0;
  const pacePoints: ChartPoint[] = Array.from({ length: 12 }, (_, index) => {
    const startsAt = missionNow - (12 - index) * 5_000;
    const endsAt = startsAt + 5_000;
    return { key: String(index), label: index === 11 ? "agora" : `-${55 - index * 5}s`, value: paceEvents.filter((event) => event.at > startsAt && event.at <= endsAt).reduce((total, event) => total + event.amount, 0) };
  });
  const weekPoints = getCurrentWeekPoints(game.byDay, missionNow);
  return <section className="global-zone" aria-labelledby="global-title"><div className="section-intro global-intro"><div><p className="eyebrow">Placar público</p><h2 id="global-title">A contagem de {currentYear}.</h2><p>Na virada, o resultado deste ano entra para o arquivo e uma nova contagem começa.</p></div></div>
    <div className="global-stage" data-reveal="game"><article className="global-core" data-glow><Countdown featured /><div className="global-score"><p className="eyebrow">Cliques em {currentYear}</p><output aria-live="polite">{formatNumber(displayTotal)}</output></div><div className="global-action"><button className="global-click-button" type="button" onClick={addClick} aria-label="Somar um clique ao placar global"><span>SOMAR</span><small>+1 no placar de todos</small></button></div>{burst > 0 && <span className="burst-feedback" key={burst} aria-hidden="true">+{burst}</span>}</article>
      <div className="global-meta"><article className="global-meta-card"><p className="eyebrow">Agora no site</p><strong><span className="status-dot" /> {online ? `${formatNumber(online)} ${online === 1 ? "pessoa presente" : "pessoas presentes"}` : "Presença indisponível"}</strong><small>Estimativa atualizada por atividade recente</small></article><article className="global-meta-card"><p className="eyebrow">Envio dos cliques</p><strong><span className={syncIssue ? "status-dot warning" : "status-dot"} /> {syncIssue ? "Aguardando conexão" : clickPolicy.rhythm === "repetitive" ? "Ritmo limitado" : "Conectado"}</strong><small>{syncIssue ? "Os cliques pendentes serão reenviados." : clickPolicy.rhythm === "repetitive" ? "A frequência aceita foi reduzida temporariamente." : "Cliques aceitos entram na próxima sincronização."}</small></article><article className="mission-card"><div><p className="eyebrow">Meta coletiva desta hora</p><h3>Próxima marca: {formatNumber(target)} cliques</h3></div><strong>{formatNumber(mission.clicks)} / {formatNumber(target)}</strong><div className="progress-track"><span style={{ width: progress + "%" }} /></div><p className="mission-timer"><span>◷</span> Restam {formatMissionCountdown(missionWindow.endsAt, missionNow)} · {missionWindow.label}</p>{celebration && <div className="mission-celebration" role="status">A comunidade alcançou {formatNumber(celebration)} cliques nesta hora.</div>}</article></div></div>
    <section className="live-observatory" aria-label="Métricas ao vivo" data-reveal="game">
      <article className="session-card" data-glow><div className="live-card-heading"><div><p className="eyebrow">Meu turno</p><h3>Esta visita, sem criar perfil.</h3></div><span>{formatSessionDuration(sessionMetrics.startedAt, missionNow)}</span></div><div className="session-metric-grid"><div><small>Aceitos</small><strong>{formatNumber(sessionMetrics.acceptedClicks)}</strong></div><div><small>Confirmados</small><strong>{formatNumber(sessionMetrics.confirmedClicks)}</strong></div><div><small>Pendentes</small><strong>{formatNumber(pending + awaiting.current)}</strong></div><div><small>Ritmo / recorde</small><strong>{sessionMetrics.currentCps} / {sessionMetrics.peakCps}</strong></div></div></article>
      <article className="pace-card" data-glow><div className="live-card-heading"><div><p className="eyebrow">Ritmo da comunidade</p><h3>{formatNumber(currentPace)} cliques no último minuto</h3></div><span className={paceTrend > 0 ? "trend up" : paceTrend < 0 ? "trend down" : "trend"}>{paceTrend > 0 ? "+" : ""}{paceTrend}%</span></div><AreaLineChart points={pacePoints} ariaLabel="Cliques globais nos últimos sessenta segundos" compact /></article>
      <article className="week-card" data-glow><div className="live-card-heading"><div><p className="eyebrow">Semana atual · Brasília</p><h3>De segunda a domingo.</h3></div><span>{formatNumber(weekPoints.reduce((total, point) => total + point.value, 0))} cliques</span></div><AreaLineChart points={weekPoints} ariaLabel="Cliques globais na semana atual" compact /></article>
    </section>
    <ActivityHistory byMonth={game.byMonth} byDay={game.byDay} byHour={game.byHour} /></section>;
}

function GamePage({ sound }: { sound: boolean }) {
  return <><PageHero compact eyebrow="O placar de todo mundo" title="Um botão. Um ano inteiro."><p>Some um clique, acompanhe a meta da hora e veja quando a comunidade esteve mais ativa. Cada mês fica registrado; cada ano termina com um resultado próprio.</p></PageHero><div className="content-width"><GlobalGame sound={sound} /><section className="game-support"><div><p className="eyebrow">Quer continuar jogando?</p><h2>O Click Lab começa com uma bancada vazia.</h2><p>Construa módulos, escolha um método e conclua seu primeiro ciclo.</p></div><a className="button secondary" href="/click-lab/">Abrir Click Lab →</a></section><section className="game-support donation-campaign"><div><p className="eyebrow">Apoio voluntário</p><h2>O projeto funciona 110% à base de doações.</h2><p>É uma hipérbole honesta: o apoio ajuda a manter o site, o placar e as próximas melhorias disponíveis.</p></div><DonationButton /></section><AdSlot placement="gameFooter" label="Publicidade" /></div></>;
}

function GuidePage() {
  return <div className="content-width"><PageHero eyebrow="Regras e funcionamento" title="Duas formas de jogar, sem misturar os resultados."><p>O placar global é uma contagem compartilhada. O Click Lab é um jogo individual salvo no navegador. Nenhuma melhoria local altera o número público.</p></PageHero><section className="article-grid"><article><span>01</span><h2>Como o placar recebe cliques</h2><p>O botão responde imediatamente na sua tela. Em seguida, os cliques aceitos são enviados ao Firebase em lotes para reduzir operações e manter a contagem sincronizada.</p><p>Quando a conexão falha, o site informa que há um envio pendente. Um clique local não é apresentado como confirmado até que o placar remoto o reconheça.</p></article><article><span>02</span><h2>Limite adaptativo</h2><p>O placar possui um limite de frequência. Padrões compatíveis com automação podem sofrer redução drástica desse limite e um intervalo maior antes de um novo clique ser aceito.</p><p>A análise usa amostras temporárias do ritmo, mantidas apenas na memória da página. Ela funciona como barreira contra abuso casual e não como acusação individual.</p></article><article><span>03</span><h2>Meta da hora e arquivo anual</h2><p>A missão começa do zero no início de cada hora de Brasília. A primeira meta é 5.000 cliques; quando ela é concluída, a próxima marca aumenta em mais 5.000.</p><p>O placar principal recomeça a cada ano. Os meses encerrados continuam no arquivo coletivo, com comparação mensal e detalhes agregados por dia e horário — nunca por pessoa.</p></article><article><span>04</span><h2>Primeiro ciclo do Click Lab</h2><p>Coletas manuais financiam os primeiros módulos. Níveis 10, 25, 50 e 100 multiplicam a produção de cada uma das 12 famílias; depois de 25 mil cargas, a rodada pede uma escolha entre coleta ativa e automação.</p><p>Ao produzir 10 bilhões de cargas na rodada, o laboratório pode renascer. Módulos e pesquisas temporárias são reiniciados, enquanto pesquisas de Núcleo e bônus permanentes atravessam os ciclos.</p></article></section><AdSlot placement="guide" label="Publicidade" /><section className="editorial-callout"><p className="eyebrow">Regra central</p><h2>Apoio financeiro não compra resultado.</h2><p>Doações e publicidade ajudam na manutenção, mas não concedem cliques globais, cargas, módulos, Núcleos ou qualquer outro benefício de jogo.</p><div className="hero-actions"><a className="button primary" href="/jogar/">Abrir o placar</a><a className="button secondary" href="/click-lab/">Abrir o Click Lab</a></div></section></div>;
}

const fallbackPosts: UpdatePost[] = [
  { id: "annual-archive", title: "Cada ano agora guarda seu próprio resultado", summary: "A contagem principal recomeça na virada, enquanto os meses anteriores permanecem disponíveis em um arquivo detalhado.", body: "O novo histórico compara os doze meses, destaca o recordista e permite abrir a atividade diária e horária de cada período. Os dados anuais também foram separados no Firebase para que o arquivo possa crescer sem concentrar todos os anos em um único documento.", publishedAt: new Date() },
  { id: "lab-expansion", title: "A bancada ganhou uma segunda escala", summary: "O Click Lab passa a ter 12 módulos, 12 pesquisas e 15 contratos renovados a cada 12 horas.", body: "Os quatro módulos avançados entram depois do primeiro renascimento. Novas pesquisas ampliam precisão, produção offline, Sobrecarga e bônus permanentes, sem encurtar o ciclo inicial planejado para uma sessão de uma a duas horas.", publishedAt: new Date(Date.now() - 3_600_000) },
  { id: "click-lab-separate", title: "O Click Lab ganhou endereço próprio", summary: "A bancada deixou de disputar espaço com o placar e recebeu um primeiro ciclo completo de progressão.", body: "A nova versão acrescenta precisão manual, Sobrecarga, compras em lote, marcos de nível, especializações e um renascimento calibrado para a primeira sessão. O arquivo anterior é migrado automaticamente.", publishedAt: new Date() },
  { id: "integrity", title: "O limite de cliques agora considera o ritmo", summary: "Cliques humanos e sequências mecanicamente regulares deixaram de receber exatamente o mesmo tratamento.", body: "A análise acontece apenas na memória do navegador. Padrões compatíveis com automação podem receber um limite temporário muito menor e um intervalo adicional entre cliques aceitos, sem registro de histórico individual.", publishedAt: new Date(Date.now() - 86_400_000) }
];

function UpdatesPage() {
  const [posts, setPosts] = useState<UpdatePost[]>(fallbackPosts);
  useEffect(() => {
    let active = true;
    let unsubscribe: () => void = () => undefined;
    void loadGameService().then((service) => {
      if (active) unsubscribe = service.subscribeToUpdates((remote) => { if (remote.length) setPosts(remote); });
    });
    return () => { active = false; unsubscribe(); };
  }, []);
  return <div className="content-width"><PageHero eyebrow="Registro de versões" title="O que mudou — e por quê."><p>Esta página reúne alterações relevantes de mecânica, interface, privacidade e infraestrutura. Avisos temporários continuam aparecendo apenas no topo do site.</p></PageHero><section className="updates-list">{posts.map((post) => <article className="update-post" key={post.id} data-reveal="editorial" data-glow><div><p className="eyebrow">{formatDate(post.publishedAt)}</p><h2>{post.title}</h2><p className="lead">{post.summary}</p><p>{post.body}</p></div><span className="post-arrow" aria-hidden="true">↗</span></article>)}</section><AdSlot placement="updates" label="Publicidade" /><section className="editorial-callout" data-reveal="editorial" data-glow><p className="eyebrow">Histórico público</p><h2>Mudanças importantes não devem desaparecer em um aviso.</h2><p>Por isso, anúncios globais têm prazo para sair do ar, enquanto registros de versão permanecem disponíveis nesta página.</p></section></div>;
}

function AboutPage() {
  return <div className="content-width"><PageHero eyebrow="Projeto independente" title="Feito por curiosidade, mantido com cuidado."><p>Click do Ano começou com uma pergunta simples: o que acontece quando um botão não termina a partida, mas atravessa o ano inteiro?</p></PageHero><section className="about-grid"><article><p className="eyebrow">A proposta</p><h2>Uma praça pequena na internet.</h2><p>O placar não pede nome, foto ou competição individual. A graça está em reconhecer que o número só existe porque outras pessoas também passaram por aqui.</p><p>O Click Lab segue outra direção: é um jogo local, mais longo e estratégico, criado para quem quer ficar. As duas experiências compartilham o site, mas nunca a pontuação.</p></article><article><p className="eyebrow">Sustentação</p><h2>Receita sem vender vantagem.</h2><p>O projeto pode ser mantido por publicidade identificada e contribuições voluntárias. Nenhuma dessas formas de apoio altera o placar, o laboratório ou o acesso às mecânicas.</p><p>Espaços de publicidade permanecem afastados dos controles de jogo para reduzir cliques acidentais.</p></article><article id="contato" className="contact-card"><p className="eyebrow">Contato e suporte</p><h2>Há uma pessoa lendo do outro lado.</h2><p>Envie sugestões, relatos de erro, questões de privacidade ou propostas relacionadas ao projeto para:</p><a href={"mailto:" + supportEmail}>{supportEmail}</a><p className="contact-note">Não envie senhas, documentos, dados bancários ou outras informações sensíveis.</p></article></section></div>;
}

function PrivacyPage() {
  return <div className="content-width policy legal-page"><PageHero eyebrow="Documento institucional" title="Política de Privacidade"><p>Este documento descreve como o Click do Ano trata dados, preferências e informações técnicas. Última atualização: {formatDate(LEGAL_UPDATED_AT)}.</p></PageHero><article>
    <section><h2>1. Identificação e alcance</h2><p>O Click do Ano é um projeto independente disponibilizado em <strong>clickdoano.web.app</strong>. Para fins desta Política, o responsável pelo projeto atua como controlador das informações diretamente determinadas pelo site e pode ser contatado pelo e-mail <a href={"mailto:" + supportEmail}>{supportEmail}</a>.</p><p>Esta Política se aplica às páginas, ao placar global e ao Click Lab. Serviços externos acessados por links próprios, como Mercado Pago e Google, mantêm políticas e responsabilidades independentes.</p></section>
    <section><h2>2. Dados mantidos no navegador</h2><p>O site utiliza armazenamento local para registrar tema e preferências de consentimento. O progresso do Click Lab — incluindo cargas, módulos, pesquisas, conquistas, contratos, estatísticas e renascimentos — é mantido no IndexedDB do navegador e não é enviado ao placar global.</p><p>O arquivo do Click Lab é cifrado com AES-GCM por uma chave criptográfica não exportável, criada e mantida pelo próprio navegador. Essa proteção vincula a leitura normal do save ao dispositivo e ao perfil em que ele foi criado, reduzindo inspeção e alteração casual. Ela não transforma o navegador em ambiente inviolável: quem controla integralmente o dispositivo ainda pode instrumentar o site enquanto o progresso está aberto.</p><p>O visitante pode criar um backup portátil protegido por senha. A chave desse backup é derivada localmente por PBKDF2-SHA256; senha e conteúdo descriptografado não são enviados ao Firebase. O projeto não armazena a senha e não pode recuperá-la em caso de esquecimento. Saves JSON de versões antigas são removidos somente depois da primeira migração cifrada confirmada.</p></section>
    <section><h2>3. Dados do placar e da presença</h2><p>Para sincronizar o jogo, o Firebase Authentication cria um identificador anônimo. O Firestore recebe lotes de cliques, horário do último envio, quantidade do último lote, total aceito por essa sessão e um registro recente de presença. O placar público exibe apenas totais agregados e uma estimativa de pessoas conectadas.</p><p>O site não solicita nome, e-mail, fotografia, endereço ou perfil público para jogar. O Firebase pode processar dados técnicos, como endereço IP e agente do navegador, para autenticação, segurança e prevenção de abuso, conforme sua própria documentação.</p></section>
    <section><h2>4. Análise do ritmo de clique</h2><p>Intervalos recentes entre cliques são comparados temporariamente para identificar padrões excessivamente regulares e ajustar o limite local. As amostras permanecem apenas na memória da página, não são gravadas no navegador e não são enviadas ao Firebase ou a terceiros.</p></section>
    <section><h2>5. Finalidades e bases de tratamento</h2><ul><li><strong>Funcionamento e segurança:</strong> sincronizar o placar, manter presença aproximada, conservar preferências e reduzir abuso, com fundamento no interesse legítimo de oferecer e proteger o serviço.</li><li><strong>Métricas:</strong> compreender uso e desempenho do site somente após consentimento específico.</li><li><strong>Publicidade:</strong> carregar unidades e permitir personalização somente quando houver configuração, aprovação e consentimento aplicável.</li><li><strong>Obrigações legais:</strong> preservar ou fornecer informações quando exigido por lei ou autoridade competente.</li></ul></section>
    <section><h2>6. Firebase e transferências internacionais</h2><p>Hospedagem, autenticação anônima, banco de dados e métricas opcionais são fornecidos pelo Google Firebase. Alguns serviços podem processar dados em infraestrutura localizada fora do Brasil; o Firebase Authentication, por exemplo, opera em centros de dados nos Estados Unidos. Aplicam-se as salvaguardas e os termos do fornecedor.</p><p>Consulte as informações oficiais de <a href="https://firebase.google.com/support/privacy" target="_blank" rel="noreferrer">privacidade e segurança do Firebase</a>.</p></section>
    <section><h2>7. Métricas, publicidade e cookies</h2><p>O Firebase Analytics permanece desativado até que o visitante permita métricas. O Google AdSense pode manter uma tag técnica para verificar a propriedade do site; unidades publicitárias só são ativadas após aprovação e configuração. Quando anúncios forem exibidos, Google e outros fornecedores autorizados poderão utilizar cookies, identificadores, endereço IP e tecnologias semelhantes para entrega, limitação de frequência, medição e, quando consentido, personalização.</p><p>O visitante pode rever suas escolhas pelo link “Preferências de dados” no rodapé e gerenciar anúncios personalizados nas <a href="https://adssettings.google.com/" target="_blank" rel="noreferrer">Configurações de anúncios do Google</a>.</p></section>
    <section><h2>8. Apoio financeiro</h2><p>O botão de apoio direciona para uma página hospedada pelo Mercado Pago. O Click do Ano não recebe nem armazena chave Pix, número de cartão, dados bancários ou credenciais de pagamento. Essas informações são fornecidas diretamente ao intermediador e tratadas conforme a <a href="https://www.mercadopago.com.br/privacidade/declaracao-privacidade/31199" target="_blank" rel="noreferrer">Declaração de Privacidade do Mercado Pago</a>.</p></section>
    <section><h2>9. Retenção e segurança</h2><p>Preferências e o save cifrado permanecem no navegador até que o visitante os apague, reinicie a bancada ou limpe o perfil local. A chave de dispositivo é preservada ao reiniciar apenas o progresso, mas pode ser perdida com a limpeza do IndexedDB, troca de navegador, perfil ou dispositivo.</p><p>Registros do placar e totais agregados podem ser mantidos enquanto o projeto estiver disponível ou forem necessários para preservar sua integridade. São adotadas conexão HTTPS, criptografia local autenticada, regras de acesso do Firestore, autenticação anônima e limitação de lotes; nenhum sistema, entretanto, é absolutamente imune a incidentes.</p></section>
    <section><h2>10. Direitos do titular</h2><p>Nos termos da legislação aplicável, o titular pode solicitar confirmação de tratamento, acesso, correção, informação sobre compartilhamento, oposição, revogação de consentimento e eliminação de dados tratados com base em consentimento, quando cabível. Como o placar usa identificador anônimo, poderá ser necessário fornecer informações técnicas suficientes para localizar um registro sem expor dados de terceiros.</p><p>Solicitações devem ser enviadas para <a href={"mailto:" + supportEmail}>{supportEmail}</a>. O pedido será analisado dentro de prazo razoável e poderá exigir confirmação de legitimidade.</p></section>
    <section><h2>11. Crianças e adolescentes</h2><p>O site não foi projetado para coletar dados pessoais de crianças e não solicita cadastro. Responsáveis devem acompanhar o uso por menores e evitar o envio de informações pessoais por e-mail ou serviços externos.</p></section>
    <section><h2>12. Alterações desta Política</h2><p>Esta Política pode ser atualizada para refletir mudanças legais, técnicas ou de fornecedores. A data no início do documento será alterada e mudanças relevantes poderão ser comunicadas na página de Novidades.</p></section>
  </article></div>;
}

function TermsPage() {
  return <div className="content-width policy legal-page"><PageHero eyebrow="Documento institucional" title="Termos de Uso"><p>Estes Termos regulam o acesso ao Click do Ano, ao placar global e ao Click Lab. Última atualização: {formatDate(LEGAL_UPDATED_AT)}.</p></PageHero><article>
    <section><h2>1. Aceitação</h2><p>Ao acessar ou utilizar o site, o visitante declara ter lido e aceitado estes Termos e a Política de Privacidade. Quem não concordar deve interromper o uso.</p></section>
    <section><h2>2. Natureza do projeto</h2><p>O Click do Ano é uma experiência recreativa e gratuita. O placar representa cliques aceitos pelo sistema e não concede prêmio, remuneração, propriedade, crédito, moeda virtual negociável ou direito econômico. O Click Lab é um jogo individual cujo progresso fica salvo localmente.</p></section>
    <section><h2>3. Regras de uso do placar</h2><p>É permitido clicar manualmente e utilizar os recursos normais de acessibilidade do dispositivo. Não é permitido interferir no funcionamento do serviço, explorar falhas, contornar limites, alterar requisições, falsificar sessões, executar scripts de envio ou utilizar automação com a finalidade de inflar artificialmente o placar.</p><p>O site aplica limites adaptativos. Padrões repetitivos podem receber teto temporário menor, e lotes incompatíveis com as regras podem ser rejeitados. A detecção é heurística e não constitui acusação individual.</p></section>
    <section><h2>4. Click Lab e arquivos locais</h2><p>O progresso do Click Lab depende do IndexedDB e da Web Crypto do navegador. O save normal é cifrado com uma chave não exportável vinculada ao perfil local. Limpeza de dados, troca de dispositivo, modo privado, falhas de hardware ou alterações do navegador podem remover tanto o arquivo quanto a chave necessária para abri-lo.</p><p>Backups portáteis exigem senha definida pelo visitante. O projeto não recebe, armazena ou recupera essa senha; sua perda torna o backup inacessível. A criptografia dificulta leitura e adulteração casual, mas não substitui um servidor autoritativo nem garante proteção contra alguém que controle integralmente o navegador durante a execução do jogo.</p><p>O responsável pode ajustar custos, produção, metas e mecânicas para corrigir erros ou melhorar o equilíbrio. Sempre que possível, versões anteriores do arquivo serão migradas, sem garantia de recuperação de arquivos perdidos, incompatíveis ou corrompidos.</p></section>
    <section><h2>5. Condutas vedadas</h2><ul><li>tentar obter acesso administrativo ou a dados de outros visitantes;</li><li>sobrecarregar deliberadamente a infraestrutura;</li><li>distribuir código malicioso por meio do site ou de seus canais;</li><li>copiar a identidade visual ou apresentar versão não autorizada como oficial;</li><li>utilizar o projeto para atividade ilícita, fraudulenta ou lesiva a terceiros.</li></ul></section>
    <section><h2>6. Apoios e serviços de pagamento</h2><p>Contribuições são voluntárias e processadas pelo Mercado Pago em ambiente externo. Elas não compram cliques, cargas, prioridade, ausência de anúncios ou qualquer vantagem. Regras de pagamento, identificação, estorno e disponibilidade do meio escolhido são determinadas pelo intermediador e pela legislação aplicável.</p></section>
    <section><h2>7. Publicidade e links externos</h2><p>O site pode exibir publicidade identificada e conter links para serviços de terceiros. Esses serviços possuem termos, políticas e práticas próprias. O Click do Ano não controla o conteúdo, a disponibilidade ou o tratamento de dados realizado em páginas externas.</p></section>
    <section><h2>8. Propriedade intelectual</h2><p>Salvo indicação diferente, nome, textos, interface, identidade visual e código autoral do projeto são protegidos pela legislação aplicável. O acesso ao site não transfere direitos de exploração comercial. Bibliotecas e serviços de terceiros permanecem sujeitos às respectivas licenças.</p></section>
    <section><h2>9. Disponibilidade e alterações</h2><p>O serviço é oferecido no estado em que se encontra e pode apresentar interrupções, atrasos, perda de conectividade ou mudanças de funcionalidade. O responsável pode suspender páginas, redefinir missões, corrigir placares incompatíveis com as regras ou encerrar o projeto, observada a legislação aplicável.</p></section>
    <section><h2>10. Limitação de responsabilidade</h2><p>Na extensão permitida por lei, o responsável não responde por perdas indiretas, lucros cessantes, indisponibilidade de serviços externos, perda de arquivos locais ou atos de terceiros. Nada nestes Termos exclui direitos que não possam ser afastados pela legislação de proteção ao consumidor.</p></section>
    <section><h2>11. Legislação e contato</h2><p>Estes Termos são regidos pelas leis da República Federativa do Brasil. Dúvidas, notificações ou pedidos relacionados ao uso do site podem ser enviados para <a href={"mailto:" + supportEmail}>{supportEmail}</a>.</p></section>
    <section><h2>12. Alterações dos Termos</h2><p>O texto pode ser atualizado para acompanhar mudanças no projeto ou na legislação. A continuidade do uso após a publicação de nova versão representa ciência dos termos atualizados, sem prejuízo de consentimentos específicos exigidos por lei.</p></section>
  </article></div>;
}

function NotFoundPage() {
  return <div className="content-width not-found"><p className="eyebrow">Página não encontrada</p><h1>Este endereço não existe.</h1><p>O placar continua disponível; apenas este caminho chegou ao fim.</p><a className="button primary" href="/">Voltar ao início</a></div>;
}

export function App({ page }: { page: string }) {
  const resolvedPage = (["home", "game", "lab", "guide", "updates", "about", "privacy", "terms", "not-found"].includes(page) ? page : "not-found") as Page;
  const [sound, setSound] = useState(true);
  const content = useMemo(() => {
    if (resolvedPage === "home") return <HomePage />;
    if (resolvedPage === "game") return <GamePage sound={sound} />;
    if (resolvedPage === "lab") return <Suspense fallback={<div className="content-width page-loading" role="status">Preparando a bancada…</div>}><ClickLabPage /></Suspense>;
    if (resolvedPage === "guide") return <GuidePage />;
    if (resolvedPage === "updates") return <UpdatesPage />;
    if (resolvedPage === "about") return <AboutPage />;
    if (resolvedPage === "privacy") return <PrivacyPage />;
    if (resolvedPage === "terms") return <TermsPage />;
    return <NotFoundPage />;
  }, [resolvedPage, sound]);
  return <SiteShell page={resolvedPage} sound={sound} setSound={setSound}>{content}<script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", "@type": "WebSite", name: "Click do Ano", url: "https://clickdoano.web.app/" }) }} />{firebaseConfigured ? null : <div className="dev-warning">Firebase não configurado neste ambiente.</div>}</SiteShell>;
}
