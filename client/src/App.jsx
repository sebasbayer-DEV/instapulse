import { useEffect, useState, useCallback, useRef } from "react";
import { useLang, tx, locale } from "./lib/i18n.js";
import { RefreshCw } from "lucide-react";
import { fetchReport, transcribeReels, categorizeContent, generateIdeas, analyzeSentiment, completeOAuthLogin, getPlan, addPlanItem, syncBilling } from "./lib/api.js";
import { getMockReport } from "./lib/mock.js";
import { getStoredAuth, clearStoredAuth } from "./lib/auth.js";
import LoginPage from "./components/Auth/LoginPage.jsx";
import Sidebar, { MobileNav, NAV_ITEMS } from "./components/Layout/Sidebar.jsx";
import { routePath, appUrl } from "./lib/basePath.js";
import Header from "./components/Layout/Header.jsx";
import LoadingState from "./components/Layout/LoadingState.jsx";
import PostsPage from "./components/Posts/PostsPage.jsx";
import HomePage from "./components/Home/HomePage.jsx";
import Toast from "./components/Layout/Toast.jsx";
import { greeting, bestSlots } from "./lib/derived.js";
import { formatLastRun } from "./lib/aiSchedule.js";
import AiRunModal from "./components/AI/AiRunModal.jsx";
import AiDiagnosis from "./components/AI/AiDiagnosis.jsx";
import AiRunningBanner from "./components/AI/AiRunningBanner.jsx";
import RefreshBanner from "./components/Layout/RefreshBanner.jsx";
import CustomizePage from "./components/Settings/CustomizePage.jsx";
import { getBranding } from "./lib/suiteApi.js";
import { applyTheme, resetTheme } from "./lib/theme.js";
import ActionPlanPage from "./components/AI/ActionPlanPage.jsx";
import { isMonthlyDue, snoozeMonthly } from "./lib/aiSchedule.js";
import CategoriesPage from "./components/Categories/CategoriesPage.jsx";
import HooksPage from "./components/Hooks/HooksPage.jsx";
import FormulaAndFormatsPage from "./components/Formula/FormulaAndFormatsPage.jsx";
import AudiencePage from "./components/Audience/AudiencePage.jsx";
import Planner from "./components/Planner/index.jsx";
import StrategyChat from "./components/StrategyChat.jsx";
import ViralRadarPage from "./components/Viral/ViralRadarPage.jsx";
import ReportsTab from "./components/Suite/ReportsTab.jsx";
import InvoicesTab from "./components/Suite/InvoicesTab.jsx";
import ProposalsTab from "./components/Suite/ProposalsTab.jsx";
import RatesTab from "./components/Suite/RatesTab.jsx";
import PublicDocPage from "./components/Suite/PublicDocPage.jsx";
import BillingRequestPage from "./components/Suite/BillingRequestPage.jsx";
import BillingFlowPage from "./components/BillingFlow/BillingFlowPage.jsx";
import LegalPage, { LEGAL_PATHS } from "./components/Legal/LegalPage.jsx";
import UpgradeModal from "./components/Plans/UpgradeModal.jsx";
import WhatToPostPage from "./components/WhatToPost/WhatToPostPage.jsx";
import { UPGRADE_EVENT } from "./lib/upgrade.js";

// Links publicos compartibles: /r/:id/:token (reporte), /p/ (propuesta),
// /c/ (cuenta de cobro). Se detectan por pathname (la app no usa router).
function parsePublicShare() {
  const m = routePath().match(/^\/(r|p|c)\/[^/]+\/([^/]+)\/?$/);
  if (!m) return null;
  return { token: m[2], autoPrint: new URLSearchParams(window.location.search).get("print") === "1" };
}

// Link de bandeja "Me cobran": /s/:token (sin id — es la bandeja de la
// cuenta, no un documento puntual). Un proveedor lo abre para mandar su
// cuenta de cobro.
function parseBillingRequest() {
  const m = routePath().match(/^\/s\/([^/]+)\/?$/);
  return m ? m[1] : null;
}

// Flujo de cuentas de cobro: /send?company=TOKEN. Permite crear una
// cuenta sin estar logueado.
function parseBillingFlow() {
  if (routePath() !== "/send") return null;
  const params = new URLSearchParams(window.location.search);
  return params.get("company");
}


// Rango de fechas real cubierto por los posts analizados (para el header).
function dateRangeLabel(posts) {
  const times = (posts || []).filter((p) => p.timestamp).map((p) => new Date(p.timestamp).getTime());
  if (!times.length) return null;
  const fmt = (t) => new Date(t).toLocaleDateString(locale(), { day: "2-digit", month: "short" });
  return `${fmt(Math.min(...times))} - ${fmt(Math.max(...times))}`;
}

// Función (no constante): las etiquetas se leen en el idioma actual.
const navLabel = (id) => NAV_ITEMS.find((n) => n.id === id)?.label;

export default function App() {
  // Re-render de toda la app al cambiar de idioma (los textos usan tx()).
  const lang = useLang();
  const [authed, setAuthed] = useState(() => !!getStoredAuth());
  const [oauthResult, setOauthResult] = useState(null); // {accessToken, pages} tras login con Facebook
  const [oauthError, setOauthError] = useState(null);
  // Volviendo de Facebook (?code&state): se captura al montar, antes de que
  // el efecto de abajo limpie la URL, para mostrar "Entrando a tu cuenta".
  const [oauthPending] = useState(() => {
    const p = new URLSearchParams(window.location.search);
    return !!(p.get("code") && p.get("state"));
  });
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [demo, setDemo] = useState(false);
  const [transcribeMsg, setTranscribeMsg] = useState(null);
  // Corrida de IA en curso o recien terminada: { kind: transcribe|analysis|monthly,
  // phase: countdown|running|done|error, minStep, result, error }.
  const [aiJob, setAiJob] = useState(null);
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const monthlyChecked = useRef(false);
  // En modo demo los datos de ejemplo tambien cambian de idioma.
  useEffect(() => {
    if (demo) setReport(getMockReport());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);
  const [ideating, setIdeating] = useState(false);
  const [sentimenting, setSentimenting] = useState(false);
  const [tab, setTab] = useState("diagnostico");
  const [toast, setToast] = useState(null);
  // Plan de acción: vista (lista/semana), acción a enfocar y piezas del Planificador (para el "siguiente hito").
  const [planView, setPlanView] = useState("lista");
  const [planFocus, setPlanFocus] = useState(null);
  const [planItems, setPlanItems] = useState([]);
  // Mensaje que otra página manda al chat ("Crear guion con esta estructura"…).
  const [chatPrefill, setChatPrefill] = useState(null);
  const [printing, setPrinting] = useState(false);
  // Prefills entre modulos de la suite (reporte -> cobro, propuesta -> cobro, tarifas -> propuesta).
  const [invoicePrefill, setInvoicePrefill] = useState(null);
  const [proposalPrefill, setProposalPrefill] = useState(null);

  // Actualizacion en segundo plano: se muestran al instante los datos de la
  // ultima vez y, si ya pasaron las 24h, se piden los nuevos por detras con
  // un letrero en el header. La app se puede usar mientras tanto.
  const [bgRefresh, setBgRefresh] = useState(null); // null | { startedAt, label }
  const bgRunning = useRef(false);

  // Periodo analizado (selector del calendario): 50 = ultimas 50 publicaciones
  // (recomendado), o "30d" | "90d" | "180d" | "365d". Se recuerda por navegador.
  const [range, setRange] = useState(() => {
    try {
      return localStorage.getItem("ip_range") || "50";
    } catch {
      return "50";
    }
  });
  const rangeRef = useRef(range);
  rangeRef.current = range;

  const pendingRange = useRef(null); // periodo pedido mientras otra carga seguia
  const refreshInBackground = useCallback(async ({ force = false, label } = {}) => {
    if (bgRunning.current) {
      if (label) pendingRange.current = label;
      return;
    }
    bgRunning.current = true;
    setBgRefresh({ startedAt: Date.now(), label });
    const used = rangeRef.current;
    try {
      const fresh = await fetchReport({ limit: used, refresh: force });
      setReport(fresh);
      setToast({ message: tx("Tus datos están al día", "Your data is up to date") });
    } catch (err) {
      setToast({ type: "error", message: tx(`No se pudieron actualizar los datos: ${err.message}. Sigues viendo los de la última vez.`, `Couldn't update your data: ${err.message}. You're still seeing the last version.`) });
    } finally {
      bgRunning.current = false;
      setBgRefresh(null);
      // Si mientras tanto eligieron otro periodo, se carga ese ahora.
      if (rangeRef.current !== used) {
        const label = pendingRange.current || tx("Cargando el periodo elegido", "Loading the selected period");
        pendingRange.current = null;
        setTimeout(() => refreshRef.current?.({ label }), 0);
      }
    }
  }, []);
  const refreshRef = useRef(null);
  refreshRef.current = refreshInBackground;

  // Cambiar el periodo: se sigue viendo el anterior mientras carga el nuevo.
  const changeRange = (next, label) => {
    if (next === rangeRef.current) return;
    rangeRef.current = next;
    setRange(next);
    try {
      localStorage.setItem("ip_range", next);
    } catch {
      /* sin storage: solo no se recuerda */
    }
    if (demo) return;
    refreshInBackground({ label: tx(`Cargando ${label.toLowerCase()}`, `Loading ${label.toLowerCase()}`) });
  };

  const load = useCallback(async ({ refresh = false, useDemo = demo } = {}) => {
    setError(null);
    if (useDemo) {
      setReport(getMockReport());
      return;
    }
    // Con datos ya en pantalla, "Actualizar datos" tambien corre por detras.
    if (refresh && report && !report.demo) {
      refreshInBackground({ force: true });
      return;
    }
    setLoading(true);
    try {
      const data = await fetchReport({ limit: rangeRef.current, refresh, stale: !refresh });
      setReport(data);
      if (data.stale) refreshInBackground();
    } catch (err) {
      setError(err.details || { message: err.message, hint: tx("Revisa que el backend este corriendo en el puerto 3001.", "Check that the backend is running on port 3001.") });
    } finally {
      setLoading(false);
    }
  }, [demo, report, refreshInBackground]);

  // Marca de la cuenta (Personalizar): logo/nombre en el menu y colores de
  // la app. Se carga aparte del reporte para que no dependa de Instagram.
  const [branding, setBranding] = useState(null);
  useEffect(() => {
    if (!authed || demo) {
      resetTheme();
      return;
    }
    getBranding()
      .then((b) => {
        setBranding(b);
        applyTheme(b);
      })
      .catch(() => {});
  }, [authed, demo]);
  useEffect(() => {
    const name = branding?.agencyName?.trim();
    document.title = name ? `${name} · Creator Pulse by Sebas Bayer` : "Creator Pulse · Sebas Bayer";
  }, [branding]);

  // Carga inicial: solo si ya hay una sesion guardada (si no, se muestra el login).
  useEffect(() => {
    if (authed) load({ useDemo: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Vuelta del login con Facebook: el Valid OAuth Redirect URI registrado
  // en Meta apunta a la RAIZ del frontend, asi que Meta redirige el
  // navegador aca con ?code&state. La app no usa react-router, por eso se
  // revisa la URL a mano una sola vez al montar.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get("code");
    const state = params.get("state");
    if (!code || !state) return;

    window.history.replaceState(null, "", window.location.pathname);
    completeOAuthLogin(code, state)
      .then(setOauthResult)
      .catch((e) => setOauthError(e.message));
  }, []);

  const toggleDemo = () => {
    const next = !demo;
    setDemo(next);
    load({ useDemo: next });
  };

  // Login exitoso: ya hay credenciales guardadas (LoginPage las persistio).
  const handleLogin = () => {
    setAuthed(true);
    load({ useDemo: false });
  };

  // "Ver modo demo" desde el login: no requiere token.
  const handleDemoFromLogin = () => {
    setAuthed(true);
    setDemo(true);
    load({ useDemo: true });
  };

  // Menu negro de la izquierda recogible (solo iconos). Se recuerda por navegador.
  const [navCollapsed, setNavCollapsed] = useState(() => {
    try {
      // Por defecto recogido: se ve mas limpio; quien lo abra, lo deja abierto.
      return localStorage.getItem("ip_nav_collapsed") !== "0";
    } catch {
      return true;
    }
  });
  const toggleNav = () =>
    setNavCollapsed((c) => {
      try {
        localStorage.setItem("ip_nav_collapsed", c ? "0" : "1");
      } catch {
        /* sin storage: solo no se recuerda */
      }
      return !c;
    });

  const handleLogout = () => {
    clearStoredAuth();
    setAuthed(false);
    setDemo(false);
    setReport(null);
    setBranding(null);
  };

  // Recarga el reporte tras una corrida de IA, con reintentos silenciosos.
  const reloadWithRetry = useCallback(async () => {
    for (let i = 0; i < 3; i++) {
      try {
        setReport(await fetchReport({ limit: rangeRef.current, refresh: i === 0 }));
        setError(null);
        return true;
      } catch {
        await new Promise((r) => setTimeout(r, 5000));
      }
    }
    return false;
  }, []);

  // Analisis con IA (manual o mensual): siempre transcribe primero los Reels
  // nuevos (los ya hechos salen de cache) y despues analiza, asi la IA lee lo
  // que se dice en los videos y no solo el caption. El modal muestra el avance;
  // si el usuario lo cierra, la corrida sigue y el modal vuelve al terminar.
  const aiAbort = useRef(null);
  const runAiJob = useCallback(async (kind) => {
    const ac = new AbortController();
    aiAbort.current = ac;
    const { signal } = ac;
    setAiJob({ kind, phase: "running", minStep: 0, startedAt: Date.now() });
    setAiModalOpen(true);
    const lines = [];
    try {
      try {
        const r = await transcribeReels({ limit: 50, signal }); // la IA siempre sobre las ultimas 50 (recomendado)
        lines.push(tx(`${r.transcritos}/${r.totalReels} Reels transcritos (${r.nuevos} nuevos)`, `${r.transcritos}/${r.totalReels} Reels transcribed (${r.nuevos} new)`));
      } catch (err) {
        if (signal.aborted) throw err;
        // Sin Deepgram igual se corre el analisis (con captions).
        lines.push(tx(`Transcripción omitida: ${err.message}`, `Transcription skipped: ${err.message}`));
      }
      setAiJob((j) => ({ ...j, minStep: 1 }));
      const r = await categorizeContent({ limit: 50, force: true, signal });
      lines.push(tx(`${r.analyzedPosts} publicaciones analizadas con ${r.model}`, `${r.analyzedPosts} posts analyzed with ${r.model}`));
      lines.push(tx(`${r.categorias.length} temas y ${r.hooks.length} tipos de hook`, `${r.categorias.length} topics and ${r.hooks.length} hook types`));
      if (r.diagnostico?.recomendaciones?.length) lines.push(tx(`${r.diagnostico.recomendaciones.length} recomendaciones priorizadas`, `${r.diagnostico.recomendaciones.length} prioritized recommendations`));
      setAiJob((j) => ({ ...j, minStep: 99 })); // ultimo paso: actualizar el dashboard
      // El resultado ya quedo guardado en el servidor; si la recarga falla
      // (ej. un redeploy justo en ese momento) se reintenta sin refrescar Meta.
      if (!(await reloadWithRetry())) lines.push(tx("Tus resultados quedaron guardados; si no los ves, pulsa «Actualizar datos».", "Your results were saved; if you don't see them, click “Refresh data”."));
      setAiJob((j) => ({ ...j, phase: "done", result: lines }));
    } catch (err) {
      if (signal.aborted) {
        // Lo ya transcrito queda guardado; el analisis anterior sigue vigente.
        setAiJob(null);
        setAiModalOpen(false);
        setToast({ message: tx("Proceso detenido. Lo que ya se transcribió quedó guardado.", "Process stopped. Anything already transcribed was saved.") });
        return;
      }
      setAiJob((j) => ({ ...j, phase: "error", error: err.message }));
    } finally {
      if (aiAbort.current === ac) aiAbort.current = null;
    }
    setAiModalOpen(true);
  }, [reloadWithRetry]);
  const stopAiJob = useCallback(() => aiAbort.current?.abort(), []);

  // ---- Plan Pro ----
  const plan = report?.analysis?.plan || null;
  const [upgrade, setUpgrade] = useState(null); // { reason } mientras la invitación a Pro está abierta
  useEffect(() => {
    const open = (e) => setUpgrade({ reason: e.detail?.reason || null });
    window.addEventListener(UPGRADE_EVENT, open);
    return () => window.removeEventListener(UPGRADE_EVENT, open);
  }, []);
  // Un rango Pro guardado de antes: el servidor devolvió las últimas 50; el selector también vuelve ahí.
  useEffect(() => {
    if (!plan?.rangeLocked || rangeRef.current === "50") return;
    rangeRef.current = "50";
    setRange("50");
    try {
      localStorage.setItem("ip_range", "50");
    } catch {
      /* sin storage */
    }
  }, [plan?.rangeLocked]);
  // Vuelta de Mercado Pago (?billing=return): se relee la suscripción y se recarga.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("billing") !== "return") return;
    params.delete("billing");
    const qs = params.toString();
    window.history.replaceState(null, "", window.location.pathname + (qs ? `?${qs}` : ""));
    syncBilling()
      .then((p) => {
        setToast({
          message: p.tier === "pro"
            ? tx("¡Listo! Ya tienes Creator Pulse Pro.", "Done! You now have Creator Pulse Pro.")
            : tx("Tu suscripción todavía no está confirmada. Si ya pagaste, en unos minutos se activa sola.", "Your subscription isn't confirmed yet. If you already paid, it will activate on its own in a few minutes."),
        });
        load({ refresh: false });
      })
      .catch((e) => setToast({ type: "error", message: e.message }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Analisis mensual: la primera vez que se abre la app en un mes sin
  // analisis, aparece el aviso con cuenta regresiva (una vez por sesion).
  useEffect(() => {
    const status = report?.analysis?.aiStatus;
    if (!status || report?.demo || monthlyChecked.current || aiJob) return;
    monthlyChecked.current = true;
    if (isMonthlyDue(status.lastAnalysisAt, getStoredAuth()?.igUserId)) {
      setAiJob({ kind: "monthly", phase: "countdown" });
      setAiModalOpen(true);
    }
  }, [report, aiJob]);

  // Piezas del Planificador para el "siguiente hito" del plan de acción.
  useEffect(() => {
    if ((tab !== "plan" && tab !== "estrategia") || !report || report.demo) return;
    getPlan().then(setPlanItems).catch(() => setPlanItems([]));
  }, [tab, report]);

  const closeAiModal = () => {
    setAiModalOpen(false);
    if (aiJob?.phase !== "running") setAiJob(null);
  };

  const aiRunning = aiJob?.phase === "running" ? aiJob.kind : null;

  const handleIdeas = async () => {
    setIdeating(true);
    setTranscribeMsg(tx("💡 Generando tu plan de contenido de 2 semanas con IA…", "💡 Generating your 2-week content plan with AI…"));
    try {
      const r = await generateIdeas({ limit: 50 });
      setTranscribeMsg(tx(`✅ Plan generado: ${r.calendario.length} ideas. Actualizando…`, `✅ Plan generated: ${r.calendario.length} ideas. Updating…`));
      await load({ refresh: true });
    } catch (err) {
      setTranscribeMsg(`⚠️ ${err.message}`);
    } finally {
      setIdeating(false);
    }
  };

  const handleSentiment = async () => {
    setSentimenting(true);
    setTranscribeMsg(tx("💬 Trayendo y analizando los comentarios de tu audiencia con IA…", "💬 Fetching and analyzing your audience's comments with AI…"));
    try {
      const r = await analyzeSentiment();
      setTranscribeMsg(tx(`✅ ${r.totalComentarios} comentarios analizados. Actualizando…`, `✅ ${r.totalComentarios} comments analyzed. Updating…`));
      await load({ refresh: true });
    } catch (err) {
      setTranscribeMsg(`⚠️ ${err.message}`);
    } finally {
      setSentimenting(false);
    }
  };

  // Para exportar a PDF renderizamos TODAS las pestañas (no solo la activa).
  const handlePrint = () => {
    setPrinting(true);
    setTimeout(() => {
      window.print();
      setPrinting(false);
    }, 400);
  };

  const a = report?.analysis;
  const profile = report?.account?.profile;

  const strongestFormat = a?.stats?.byFormat
    ? Object.entries(a.stats.byFormat).sort((x, y) => y[1].medianReach - x[1].medianReach)[0]?.[0]
    : null;
  const categorization = a?.contentIntelligence?.categorization;

  const goTo = (t) => {
    setTab(t);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const goToChat = (prompt) => {
    setChatPrefill(prompt);
    goTo("estrategia");
  };
  const goToPlan = (index) => {
    setPlanFocus(typeof index === "number" ? index : null);
    goTo("plan");
  };

  // Manda una recomendación (o una idea) al Planificador como pieza planeada.
  const addToPlanner = async (rec) => {
    if (report?.demo) {
      setToast({ type: "error", message: tx("En modo demo no se guarda en el Planificador.", "Demo mode doesn't save to the Planner.") });
      return;
    }
    try {
      const tema = categorization?.categorias?.find((c) => c.id === rec.temaId)?.nombre || "";
      await addPlanItem({
        titulo: rec.accion,
        concepto: rec.porQue || "",
        notas: rec.ejemplo || "",
        categoria: tema,
        semana: rec.prioridad === "alta" ? 1 : rec.prioridad === "media" ? 2 : 3,
        dia: "lunes",
      });
      setToast({ message: tx("Añadido al Planificador", "Added to Planner"), action: { label: tx("Abrir", "Open"), onClick: () => goTo("planificador") } });
      getPlan().then(setPlanItems).catch(() => {});
    } catch (err) {
      setToast({ type: "error", message: err.message || tx("No se pudo añadir al Planificador.", "Couldn't add to the Planner.") });
    }
  };

  // Header por pestaña.
  const lastAnalysis = formatLastRun(categorization?.generatedAt);
  const OVERVIEW_SEGMENTS = [{ id: "diagnostico", label: tx("Resumen", "Overview") }, { id: "formula", label: tx("Rendimiento", "Performance") }, { id: "audiencia", label: tx("Audiencia", "Audience") }];
  const PAGES = {
    formula: { title: tx("Fórmula y formatos", "Formula & formats"), subtitle: tx("Lo que mejor te rinde y cómo repetirlo.", "What performs best for you and how to repeat it."), segments: OVERVIEW_SEGMENTS, activeSegment: "formula", onSegment: goTo },
    audiencia: { title: tx("Audiencia", "Audience"), subtitle: tx("Quién te sigue y cómo crear contenido para ellos.", "Who follows you and how to create content for them."), segments: OVERVIEW_SEGMENTS, activeSegment: "audiencia", onSegment: goTo },
    que_publicar: { title: tx("Qué publicar", "What to post"), subtitle: tx("Ideas y guiones hechos con tus datos, las tendencias de tu nicho y tu voz.", "Ideas and scripts built from your data, your niche's trends and your voice.") },
    estrategia: { title: tx("Estrategia", "Strategy"), subtitle: tx("Tu copiloto de contenido, con todos tus datos a la mano.", "Your content copilot, with all your data at hand.") },
    diagnostico: {
      title: greeting(profile?.username),
      subtitle: tx("Esto es lo más importante de tu cuenta hoy.", "Here's what matters most for your account today."),
      segments: OVERVIEW_SEGMENTS,
      activeSegment: "diagnostico",
      onSegment: goTo,
    },
    diagnostico_ia: {
      title: tx("Diagnóstico IA", "AI Diagnosis"),
      subtitle: tx("Entiende qué está funcionando, qué está frenando tu cuenta y por qué", "Understand what's working, what's holding your account back, and why"),
      date: lastAnalysis?.absolute,
      primary: { label: aiRunning ? tx("Analizando…", "Analyzing…") : tx("Actualizar análisis", "Update analysis"), icon: RefreshCw, onClick: () => runAiJob("analysis"), busy: aiRunning === "analysis" || aiRunning === "monthly", disabled: !!aiRunning || demo },
      chip: categorization?.analyzedPosts ? `${categorization.analyzedPosts} posts · ${lastAnalysis?.relative || ""}` : null,
    },
    plan: {
      title: tx("Plan de acción", "Action plan"),
      subtitle: tx("Convierte el diagnóstico en resultados, paso a paso.", "Turn the diagnosis into results, step by step."),
      downloadLabel: tx("Descargar plan", "Download plan"),
      primary: { label: aiRunning ? tx("Analizando…", "Analyzing…") : tx("Actualizar desde diagnóstico", "Update from diagnosis"), icon: RefreshCw, onClick: () => runAiJob("analysis"), busy: aiRunning === "analysis" || aiRunning === "monthly", disabled: !!aiRunning || demo },
      segments: [{ id: "lista", label: tx("Lista", "List") }, { id: "semana", label: tx("Semana", "Week") }, { id: "calendario", label: tx("Calendario", "Calendar") }],
      activeSegment: planView,
      onSegment: (id) => (id === "calendario" ? goTo("planificador") : setPlanView(id)),
    },
  };

  // Paginas legales publicas (/privacidad, /terminos, /eliminar-datos):
  // Meta las pide para la revision de la app, asi que se ven sin sesion.
  const legalPath = routePath().replace(/\/$/, "");
  if (LEGAL_PATHS.includes(legalPath)) {
    return <LegalPage path={legalPath} />;
  }
  // Documento compartido publicamente (/r/, /p/, /c/): se renderiza solo,
  // sin sidebar ni auth — la validez la da el shareToken.
  const publicShare = parsePublicShare();
  if (publicShare) {
    return <PublicDocPage token={publicShare.token} autoPrint={publicShare.autoPrint} />;
  }
  // Link de bandeja "Me cobran" (/s/:token): pagina publica para enviar
  // una cuenta de cobro. Funciona con o sin sesion.
  const billingRequestToken = parseBillingRequest();
  if (billingRequestToken) {
    return <BillingRequestPage token={billingRequestToken} />;
  }
  // Flujo de cuentas de cobro (/send?company=TOKEN): wizard para crear
  // una cuenta de cobro sin estar logueado.
  const billingFlowToken = parseBillingFlow();
  if (billingFlowToken) {
    return <BillingFlowPage token={billingFlowToken} />;
  }

  if (!authed) {
    return (
      <LoginPage
        onLogin={handleLogin}
        onDemo={handleDemoFromLogin}
        oauthResult={oauthResult}
        oauthError={oauthError}
        entering={oauthPending}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <Sidebar activeTab={tab} onTabChange={setTab} username={profile?.username} onLogout={handleLogout} branding={demo ? null : branding} collapsed={navCollapsed} onToggle={toggleNav} />

      <div className={`transition-[padding] duration-200 ${navCollapsed ? "lg:pl-16" : "lg:pl-60"}`}>
        <Header
          profile={profile}
          isDemo={!!report?.demo}
          dateRangeLabel={dateRangeLabel(a?.posts)}
          range={range}
          onRangeChange={changeRange}
          postCount={a?.posts?.length}
          loading={loading || !!bgRefresh}
          onRefresh={() => load({ refresh: true })}
          plan={plan}
          demoChecked={demo}
          onToggleDemo={toggleDemo}
          categorizing={!!aiRunning}
          onCategorize={() => runAiJob("analysis")}
          ideating={ideating}
          onIdeas={handleIdeas}
          onPrint={handlePrint}
          page={PAGES[tab] || { title: navLabel(tab) || "Creator Pulse" }}
          banner={
            aiJob?.phase === "running" && !aiModalOpen ? (
              <AiRunningBanner job={aiJob} onOpen={() => setAiModalOpen(true)} onStop={stopAiJob} />
            ) : bgRefresh ? (
              <RefreshBanner startedAt={bgRefresh.startedAt} label={bgRefresh.label} />
            ) : null
          }
        />

        <MobileNav activeTab={tab} onTabChange={setTab} />
        <Toast toast={toast} onClose={() => setToast(null)} />
        {upgrade && <UpgradeModal plan={plan} reason={upgrade.reason} onClose={() => setUpgrade(null)} />}

        {aiJob && aiModalOpen && (
          <AiRunModal
            job={aiJob}
            lastRunAt={a?.aiStatus?.lastAnalysisAt}
            onStart={() => runAiJob(aiJob.kind)}
            onStop={stopAiJob}
            onSnooze={() => {
              snoozeMonthly(getStoredAuth()?.igUserId);
              closeAiModal();
            }}
            onClose={closeAiModal}
            onViewPlan={() => {
              closeAiModal();
              goToPlan();
            }}
            onViewResults={() => {
              closeAiModal();
              goTo("diagnostico_ia");
            }}
          />
        )}

        <main className="mx-auto max-w-[1600px] px-4 py-6 sm:px-6 lg:px-8">
          {transcribeMsg && (
            <div className="mb-4 rounded-lg border border-fuchsia-500/40 bg-fuchsia-500/10 px-4 py-2 text-sm text-slate-700 no-print">
              {transcribeMsg}
            </div>
          )}

          {/* Error */}
          {error && (
            <div className="mb-6 rounded-2xl border border-quemada/50 bg-quemada/10 p-5 no-print">
              <h2 className="text-lg font-bold text-quemada">{tx("No se pudieron cargar tus datos", "Couldn't load your data")}</h2>
              <p className="mt-1 text-slate-700">{error.message}</p>
              {error.hint && <p className="mt-1 text-sm text-slate-600">💡 {error.hint}</p>}
              <button onClick={toggleDemo} className="mt-3 rounded-lg bg-alerta px-3 py-2 text-sm font-bold text-slate-900">
                {tx("Ver el dashboard con datos de ejemplo (modo demo)", "View the dashboard with sample data (demo mode)")}
              </button>
            </div>
          )}

          {tab === "personalizar" && (
            <CustomizePage branding={branding} onSaved={setBranding} isDemo={demo} plan={plan} onPlanChanged={() => load({ refresh: false })} />
          )}

          {loading && !report && tab !== "personalizar" && <LoadingState />}

          {a && (
            <div className="space-y-6">
              {/* === RESUMEN (home) === */}
              {(tab === "diagnostico" || printing) && (
                <HomePage
                  a={a}
                  profile={profile}
                  isDemo={!!report.demo}
                  running={aiRunning}
                  onStop={stopAiJob}
                  onAnalyze={() => runAiJob("analysis")}
                  setTab={goTo}
                  range={range}
                />
              )}

              {/* === DIAGNOSTICO IA: el analisis profundo completo === */}
              {(tab === "diagnostico_ia" || printing) && (
                <AiDiagnosis
                  categorization={categorization}
                  posts={a.posts}
                  stats={a.stats}
                  deepContent={a.deepContent}
                  isDemo={!!report.demo}
                  onRun={aiRunning ? null : () => runAiJob("analysis")}
                  onGoToPlan={goToPlan}
                  onGoToPosts={() => goTo("publicaciones")}
                  onAddToPlanner={addToPlanner}
                  onGoToIdeas={() => goTo("que_publicar")}
                />
              )}

              {/* === PLAN DE ACCION: recomendaciones claras del analisis profundo === */}
              {(tab === "plan" || printing) && (
                <ActionPlanPage
                  categorization={categorization}
                  posts={a.posts}
                  username={profile?.username}
                  igUserId={getStoredAuth()?.igUserId}
                  isDemo={!!report.demo}
                  onRun={aiRunning ? null : () => runAiJob("analysis")}
                  view={planView}
                  planItems={planItems}
                  focusIndex={planFocus}
                  onGoToPlanner={() => goTo("planificador")}
                  onGoToDiagnosis={() => goTo("diagnostico_ia")}
                  onAddToPlanner={addToPlanner}
                />
              )}

              {/* === CATEGORIAS === */}
              {(tab === "categorias" || printing) && (
                <CategoriesPage categorization={a.contentIntelligence?.categorization} posts={a.posts} />
              )}

              {/* === HOOKS === */}
              {(tab === "hooks" || printing) && (
                <HooksPage categorization={a.contentIntelligence?.categorization} posts={a.posts} />
              )}

              {/* === FORMULA + FORMATOS/CAPTIONS/HASHTAGS === */}
              {(tab === "formula" || printing) && (
                <FormulaAndFormatsPage
                  winningFormula={a.winningFormula}
                  abTests={a.abTests}
                  categorization={categorization}
                  deepContent={a.deepContent}
                  timing={a.contentIntelligence?.timing}
                  stats={a.stats}
                  onCreate={goToChat}
                  onGoToPlanner={() => goTo("planificador")}
                  onGoToHooks={() => goTo("hooks")}
                  onGoToTimes={() => goTo("audiencia")}
                />
              )}

              {/* === QUE PUBLICAR: ideas + guiones === */}
              {tab === "que_publicar" && (
                <WhatToPostPage
                  posts={a.posts}
                  isDemo={!!report.demo}
                  hasAnalysis={!!categorization?.categorias?.length}
                  onRunAnalysis={() => runAiJob("analysis")}
                  onGoToPlanner={() => goTo("planificador")}
                />
              )}

              {/* === ESTRATEGIA: solo el chat con tu estratega IA === */}
              {(tab === "estrategia" || printing) && (
                <StrategyChat
                  demo={!!report.demo}
                  onGoToPlanner={() => goTo("planificador")}
                  prefill={chatPrefill}
                  onPrefillConsumed={() => setChatPrefill(null)}
                  knows={{
                    temas: categorization?.categorias?.length || 0,
                    hooks: categorization?.hooks?.length || 0,
                    diagnostico: !!categorization?.diagnostico,
                    formula: !!a.winningFormula?.ok,
                    audienciaOk: !!a.demographics?.ok,
                    audiencia: (() => {
                      const d = a.demographics;
                      if (!d?.ok) return null;
                      const age = [...(d.age || [])].sort((x, y) => y.value - x.value)[0];
                      return [age ? tx(`${age.key} años`, `ages ${age.key}`) : null, d.countries?.[0]?.label].filter(Boolean).join(tx(" en ", " in ")) || null;
                    })(),
                    comentarios: !!a.sentiment?.ok,
                    plan: planItems.length,
                    focoMes: categorization?.diagnostico?.proximoMes?.enfoque,
                    mejorTema: [...(categorization?.categorias || [])].sort((x, y) => y.lift - x.lift)[0]?.nombre,
                    mejorHook: [...(categorization?.hooks || [])].sort((x, y) => y.lift - x.lift)[0]?.nombre,
                    mejorHorario: (() => { const b = bestSlots(a.contentIntelligence?.timing, 1)[0]; return b ? `${b.day} ${b.hours.split(" – ")[0]}` : null; })(),
                    pregunta: a.sentiment?.preguntasFrecuentes?.[0]?.pregunta,
                  }}
                />
              )}

              {/* === PLANIFICADOR === */}
              {(tab === "planificador" || printing) && (
                <Planner demo={!!report.demo} posts={a.posts} timing={a.contentIntelligence?.timing} />
              )}

              {/* === AUDIENCIA === */}
              {(tab === "audiencia" || printing) && (
                <AudiencePage
                  demographics={a.demographics}
                  timing={a.contentIntelligence?.timing}
                  growth={a.growth}
                  sentiment={a.sentiment}
                  categorization={categorization}
                  followersCount={profile?.followersCount}
                  onAnalyzeSentiment={handleSentiment}
                  sentimenting={sentimenting}
                  demo={!!report.demo}
                  onCreate={goToChat}
                  onGoToPlanner={() => goTo("planificador")}
                />
              )}

              {/* === PUBLICACIONES === */}
              {(tab === "publicaciones" || printing) && (
                <PostsPage posts={a.posts} categorization={a.contentIntelligence?.categorization} />
              )}

              {/* === VIRAL RADAR ===
                  Fuera del `printing`: es una herramienta de investigacion,
                  no parte del informe exportable — y renderizarla dispararia
                  llamadas a la API en cada exportacion a PDF. */}
              {tab === "viral" && (
                <ViralRadarPage isDemo={!!report?.demo} timing={a.contentIntelligence?.timing} />
              )}

              {/* === SUITE CREADOR/AGENCIA === */}
              {tab === "reportes" && (
                <ReportsTab
                  posts={a.posts}
                  profile={profile}
                  stats={a.stats}
                  isDemo={!!report?.demo}
                  onCreateInvoiceFromReport={(r) => {
                    setInvoicePrefill({ fromLabel: tx(`Reporte "${r.name}"`, `Report "${r.name}"`), clientName: r.clientName, concept: r.name, reportId: r.id });
                    setTab("cobros");
                  }}
                />
              )}
              {tab === "cobros" && (
                <InvoicesTab
                  isDemo={!!report?.demo}
                  invoicePrefill={invoicePrefill}
                  onPrefillConsumed={() => setInvoicePrefill(null)}
                />
              )}
              {tab === "propuestas" && (
                <ProposalsTab
                  profile={profile}
                  stats={a.stats}
                  benchmark={a.benchmark}
                  strongestFormat={strongestFormat}
                  isDemo={!!report?.demo}
                  proposalPrefill={proposalPrefill}
                  onPrefillConsumed={() => setProposalPrefill(null)}
                  onCreateInvoiceFromProposal={(p) => {
                    const pkg = p.packages.find((x) => x.name === p.acceptedPackage) || p.packages[0];
                    setInvoicePrefill({
                      fromLabel: tx(`Propuesta aceptada de ${p.client}`, `Accepted proposal from ${p.client}`),
                      clientName: p.client,
                      concept: pkg ? `${pkg.name}: ${pkg.deliverables.join(", ")}` : "",
                      amount: pkg?.price ? String(pkg.price) : "",
                      proposalId: p.id,
                    });
                    setTab("cobros");
                  }}
                />
              )}
              {tab === "tarifas" && (
                <RatesTab
                  posts={a.posts}
                  stats={a.stats}
                  benchmark={a.benchmark}
                  isDemo={!!report?.demo}
                  onUseInProposal={(prefill) => {
                    setProposalPrefill(prefill);
                    setTab("propuestas");
                  }}
                />
              )}

              <footer className="pb-6 text-center text-xs text-slate-600 no-print">
                <p>{tx("Generado", "Generated")} {new Date(report.generatedAt).toLocaleString(locale())} · Creator Pulse</p>
                <p className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1">
                  <a href={appUrl("/privacidad")} className="font-semibold text-slate-500 hover:text-slate-900 hover:underline">{tx("Política de privacidad", "Privacy policy")}</a>
                  <a href={appUrl("/terminos")} className="font-semibold text-slate-500 hover:text-slate-900 hover:underline">{tx("Términos de servicio", "Terms of service")}</a>
                  <a href={appUrl("/eliminar-datos")} className="font-semibold text-slate-500 hover:text-slate-900 hover:underline">{tx("Eliminar mis datos", "Delete my data")}</a>
                </p>
              </footer>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
