import { useEffect, useState, useCallback, useRef } from "react";
import { FileText, LayoutGrid, Sparkles } from "lucide-react";
import { fetchReport, transcribeReels, categorizeContent, generateIdeas, analyzeSentiment, completeOAuthLogin } from "./lib/api.js";
import { MOCK_REPORT } from "./lib/mock.js";
import { getStoredAuth, clearStoredAuth } from "./lib/auth.js";
import LoginPage from "./components/Auth/LoginPage.jsx";
import Sidebar, { MobileNav } from "./components/Layout/Sidebar.jsx";
import { routePath } from "./lib/basePath.js";
import Header from "./components/Layout/Header.jsx";
import LoadingState from "./components/Layout/LoadingState.jsx";
import Gauge from "./components/Gauge.jsx";
import MetricCard from "./components/Dashboard/MetricCard.jsx";
import HourlyHeatmap from "./components/Dashboard/HourlyHeatmap.jsx";
import InfoTooltip from "./components/Dashboard/InfoTooltip.jsx";
import ReachChart from "./components/ReachChart.jsx";
import PostsPage from "./components/Posts/PostsPage.jsx";
import Problems from "./components/Problems.jsx";
import RehabPlan from "./components/RehabPlan.jsx";
import DeepAnalysis from "./components/DeepAnalysis.jsx";
import AiActionsBar from "./components/AI/AiActionsBar.jsx";
import AiRunModal from "./components/AI/AiRunModal.jsx";
import AiDiagnosis from "./components/AI/AiDiagnosis.jsx";
import AiRunningBanner from "./components/AI/AiRunningBanner.jsx";
import ActionPlanPage from "./components/AI/ActionPlanPage.jsx";
import { isMonthlyDue, snoozeMonthly } from "./lib/aiSchedule.js";
import CategoriesPage from "./components/Categories/CategoriesPage.jsx";
import HooksPage from "./components/Hooks/HooksPage.jsx";
import FormulaAndFormatsPage from "./components/Formula/FormulaAndFormatsPage.jsx";
import GrowthTrajectory from "./components/GrowthTrajectory.jsx";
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

function Card({ title, children, className = "" }) {
  return (
    <section className={`rounded-2xl border border-slate-200 bg-white shadow-sm p-5 print-card ${className}`}>
      {title && <h2 className="mb-3 text-lg font-bold text-slate-900">{title}</h2>}
      {children}
    </section>
  );
}

// Chip de estado (bajo/sano/excelente) reusado en las metric cards de Resumen.
const STATUS_BADGE = {
  bajo: { label: "Bajo", chip: "bg-quemada/15 text-quemada" },
  sano: { label: "Sano", chip: "bg-sana/15 text-sana" },
  excelente: { label: "Excelente", chip: "bg-sky-500/15 text-sky-600" },
};

// Serie temporal (mas viejo -> mas nuevo) para los sparklines de las metric cards.
function seriesFrom(posts, mapFn) {
  return [...(posts || [])]
    .filter((p) => p.insights && typeof p.insights.reach === "number")
    .sort((x, y) => new Date(x.timestamp) - new Date(y.timestamp))
    .map(mapFn);
}

// Rango de fechas real cubierto por los posts analizados (para el header).
function dateRangeLabel(posts) {
  const times = (posts || []).filter((p) => p.timestamp).map((p) => new Date(p.timestamp).getTime());
  if (!times.length) return null;
  const fmt = (t) => new Date(t).toLocaleDateString("es", { day: "2-digit", month: "short" });
  return `${fmt(Math.min(...times))} - ${fmt(Math.max(...times))}`;
}

export default function App() {
  const [authed, setAuthed] = useState(() => !!getStoredAuth());
  const [oauthResult, setOauthResult] = useState(null); // {accessToken, pages} tras login con Facebook
  const [oauthError, setOauthError] = useState(null);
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
  const [ideating, setIdeating] = useState(false);
  const [sentimenting, setSentimenting] = useState(false);
  const [tab, setTab] = useState("diagnostico");
  const [printing, setPrinting] = useState(false);
  // Prefills entre modulos de la suite (reporte -> cobro, propuesta -> cobro, tarifas -> propuesta).
  const [invoicePrefill, setInvoicePrefill] = useState(null);
  const [proposalPrefill, setProposalPrefill] = useState(null);

  const load = useCallback(async ({ refresh = false, useDemo = demo } = {}) => {
    setError(null);
    if (useDemo) {
      setReport(MOCK_REPORT);
      return;
    }
    setLoading(true);
    try {
      const data = await fetchReport({ limit: 50, refresh });
      setReport(data);
    } catch (err) {
      setError(err.details || { message: err.message, hint: "Revisa que el backend este corriendo en el puerto 3001." });
    } finally {
      setLoading(false);
    }
  }, [demo]);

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

  const handleLogout = () => {
    clearStoredAuth();
    setAuthed(false);
    setDemo(false);
    setReport(null);
  };

  // Recarga el reporte tras una corrida de IA, con reintentos silenciosos.
  const reloadWithRetry = useCallback(async () => {
    for (let i = 0; i < 3; i++) {
      try {
        setReport(await fetchReport({ limit: 50, refresh: i === 0 }));
        setError(null);
        return true;
      } catch {
        await new Promise((r) => setTimeout(r, 5000));
      }
    }
    return false;
  }, []);

  // Transcribir, analizar o ambos (mensual). El modal muestra el avance;
  // si el usuario lo cierra, la corrida sigue y el modal vuelve al terminar.
  const runAiJob = useCallback(async (kind) => {
    setAiJob({ kind, phase: "running", minStep: 0, startedAt: Date.now() });
    setAiModalOpen(true);
    const lines = [];
    try {
      if (kind === "transcribe" || kind === "monthly") {
        try {
          const r = await transcribeReels({ limit: 50 });
          lines.push(`${r.transcritos}/${r.totalReels} Reels transcritos (${r.nuevos} nuevos)`);
        } catch (err) {
          // En el mensual, sin Deepgram igual se corre el analisis (con captions).
          if (kind === "transcribe") throw err;
          lines.push(`Transcripción omitida: ${err.message}`);
        }
        setAiJob((j) => ({ ...j, minStep: 1 }));
      }
      if (kind === "analysis" || kind === "monthly") {
        const r = await categorizeContent({ limit: 50, force: true });
        lines.push(`${r.analyzedPosts} publicaciones analizadas con ${r.model}`);
        lines.push(`${r.categorias.length} temas y ${r.hooks.length} tipos de hook`);
        if (r.diagnostico?.recomendaciones?.length) lines.push(`${r.diagnostico.recomendaciones.length} recomendaciones priorizadas`);
      }
      setAiJob((j) => ({ ...j, minStep: 99 })); // ultimo paso: actualizar el dashboard
      // El resultado ya quedo guardado en el servidor; si la recarga falla
      // (ej. un redeploy justo en ese momento) se reintenta sin refrescar Meta.
      if (!(await reloadWithRetry())) lines.push("Tus resultados quedaron guardados; si no los ves, pulsa «Actualizar datos».");
      setAiJob((j) => ({ ...j, phase: "done", result: lines }));
    } catch (err) {
      setAiJob((j) => ({ ...j, phase: "error", error: err.message }));
    }
    setAiModalOpen(true);
  }, [reloadWithRetry]);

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

  const closeAiModal = () => {
    setAiModalOpen(false);
    if (aiJob?.phase !== "running") setAiJob(null);
  };

  const aiRunning = aiJob?.phase === "running" ? aiJob.kind : null;

  const handleIdeas = async () => {
    setIdeating(true);
    setTranscribeMsg("💡 Generando tu plan de contenido de 2 semanas con IA…");
    try {
      const r = await generateIdeas({ limit: 50 });
      setTranscribeMsg(`✅ Plan generado: ${r.calendario.length} ideas. Actualizando…`);
      await load({ refresh: true });
    } catch (err) {
      setTranscribeMsg(`⚠️ ${err.message}`);
    } finally {
      setIdeating(false);
    }
  };

  const handleSentiment = async () => {
    setSentimenting(true);
    setTranscribeMsg("💬 Trayendo y analizando los comentarios de tu audiencia con IA…");
    try {
      const r = await analyzeSentiment();
      setTranscribeMsg(`✅ ${r.totalComentarios} comentarios analizados. Actualizando…`);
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

  // Derivados para la fila de metric cards de "Resumen" (todos a partir de datos reales ya presentes en el reporte).
  const erIndicator = a?.deepAnalysis?.find((d) => d.key === "engagementRate");
  const reachIndicator = a?.deepAnalysis?.find((d) => d.key === "reachRate");
  const erSeries = seriesFrom(a?.posts, (p) => p.engagementRate ?? 0);
  const reachSeries = seriesFrom(a?.posts, (p) => p.insights.reach);
  const reachRateSeries = profile?.followersCount
    ? seriesFrom(a?.posts, (p) => Number(((p.insights.reach / profile.followersCount) * 100).toFixed(2)))
    : [];
  const strongestFormat = a?.stats?.byFormat
    ? Object.entries(a.stats.byFormat).sort((x, y) => y[1].medianReach - x[1].medianReach)[0]?.[0]
    : null;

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
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <Sidebar activeTab={tab} onTabChange={setTab} username={profile?.username} onLogout={handleLogout} />

      <div className="lg:pl-60">
        <Header
          profile={profile}
          isDemo={!!report?.demo}
          dateRangeLabel={dateRangeLabel(a?.posts)}
          loading={loading}
          onRefresh={() => load({ refresh: true })}
          demoChecked={demo}
          onToggleDemo={toggleDemo}
          transcribing={!!aiRunning}
          onTranscribe={() => runAiJob("transcribe")}
          categorizing={!!aiRunning}
          onCategorize={() => runAiJob("analysis")}
          ideating={ideating}
          onIdeas={handleIdeas}
          onPrint={handlePrint}
          banner={
            aiJob?.phase === "running" && !aiModalOpen ? (
              <AiRunningBanner job={aiJob} onOpen={() => setAiModalOpen(true)} />
            ) : null
          }
        />

        <MobileNav activeTab={tab} onTabChange={setTab} />

        {aiJob && aiModalOpen && (
          <AiRunModal
            job={aiJob}
            lastRunAt={aiJob.kind === "transcribe" ? a?.aiStatus?.lastTranscribeAt : a?.aiStatus?.lastAnalysisAt}
            onStart={() => runAiJob(aiJob.kind)}
            onSnooze={() => {
              snoozeMonthly(getStoredAuth()?.igUserId);
              closeAiModal();
            }}
            onClose={closeAiModal}
            onViewPlan={() => {
              closeAiModal();
              setTab("plan");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            onViewResults={() => {
              closeAiModal();
              setTab("diagnostico_ia");
              window.scrollTo({ top: 0, behavior: "smooth" });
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
              <h2 className="text-lg font-bold text-quemada">No se pudieron cargar tus datos</h2>
              <p className="mt-1 text-slate-700">{error.message}</p>
              {error.hint && <p className="mt-1 text-sm text-slate-600">💡 {error.hint}</p>}
              <button onClick={toggleDemo} className="mt-3 rounded-lg bg-alerta px-3 py-2 text-sm font-bold text-slate-900">
                Ver el dashboard con datos de ejemplo (modo demo)
              </button>
            </div>
          )}

          {loading && !report && <LoadingState />}

          {a && (
            <div className="space-y-6">
              {/* === RESUMEN === */}
              {(tab === "diagnostico" || printing) && (
                <div className="space-y-6">
                  {/* Acciones de IA a la mano, con la fecha de la ultima corrida */}
                  <AiActionsBar
                    aiStatus={a.aiStatus}
                    isDemo={!!report.demo}
                    running={aiRunning}
                    onTranscribe={() => runAiJob("transcribe")}
                    onAnalyze={() => runAiJob("analysis")}
                  />

                  {/* Fila 1: salud de la cuenta + metric cards */}
                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-7">
                    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-5 print-card lg:col-span-2">
                      <div className="mb-2 flex items-center gap-1.5 text-sm font-bold text-slate-600">
                        Salud de tu cuenta
                        <InfoTooltip text="Índice 0-100 calculado con tu engagement rate, reach rate, guardados y compartidos, comparados contra cuentas de tu tamaño. Más bajo es más sano." />
                      </div>
                      <Gauge value={a.burnIndex} zone={a.zone} diagnosis={a.diagnosis} />
                      {/* El medidor dice cómo está la cuenta (números); el
                          veredicto de la IA, por qué. */}
                      {a.contentIntelligence?.categorization?.diagnostico?.veredicto && (
                        <button
                          onClick={() => {
                            setTab("diagnostico_ia");
                            window.scrollTo({ top: 0, behavior: "smooth" });
                          }}
                          className="mt-4 block w-full rounded-xl bg-marfil p-3 text-left transition hover:bg-ambar/10"
                        >
                          <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-marca text-ambar-dark">
                            <Sparkles size={11} /> Por qué, según la IA
                          </span>
                          <span className="mt-1 block text-xs font-semibold leading-snug text-slate-800">
                            {a.contentIntelligence.categorization.diagnostico.veredicto}
                          </span>
                          <span className="mt-1 block text-[11px] font-semibold text-ambar-dark no-print">Ver diagnóstico completo →</span>
                        </button>
                      )}
                    </div>

                    <MetricCard
                      label="Engagement rate"
                      info="Engagement = likes + comentarios + guardados + compartidos. Rate = ese total ÷ alcance × 100. Mide qué tan bien conecta tu contenido con quien lo ve."
                      countTo={a.stats.avgEngagementRate}
                      countDecimals={2}
                      countSuffix="%"
                      badge={STATUS_BADGE[a.benchmark?.erStatus]}
                      sub={`Rango sano: ${a.benchmark?.engagementRange?.join("-") || "-"}%`}
                      deltaPct={erIndicator?.trendPct}
                      sparkline={erSeries}
                      sparklineColor="#3B82F6"
                    />
                    <MetricCard
                      label="Reach rate"
                      info="Alcance ÷ seguidores × 100. Qué porcentaje de tu audiencia vio cada publicación (no cuántas veces la vio, sino cuántas cuentas distintas)."
                      countTo={a.stats.reachRate * 100}
                      countDecimals={1}
                      countSuffix="%"
                      badge={STATUS_BADGE[reachIndicator?.status]}
                      sub="de tus seguidores"
                      deltaPct={reachIndicator?.trendPct}
                      sparkline={reachRateSeries}
                      sparklineColor="#38bdf8"
                    />
                    <MetricCard
                      label="Alcance medio"
                      info="Promedio de cuentas únicas que vieron cada publicación analizada (no incluye repeticiones de la misma cuenta)."
                      countTo={a.stats.meanReach}
                      countFormat={(n) => Math.round(n).toLocaleString("es")}
                      sub="por publicación"
                      sparkline={reachSeries}
                      sparklineColor="#22c55e"
                    />
                    <MetricCard
                      label="Posts analizados"
                      info="Publicaciones con datos de Instagram Insights disponibles para este análisis."
                      countTo={a.stats.analyzedPosts}
                      sub="con insights"
                      icon={FileText}
                    />
                    <MetricCard
                      label="Formato más fuerte"
                      info="El formato (Reels, Feed o Carrusel) con mayor mediana de alcance en tus publicaciones."
                      value={strongestFormat || "-"}
                      sub="por mediana de alcance"
                      icon={LayoutGrid}
                      iconTone="bg-sky-500/15 text-sky-600"
                    />
                  </div>

                  {/* Fila 2: crecimiento + alcance + indicadores clave */}
                  <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:col-span-2">
                      {a.growth && (
                        <Card title="📈 Crecimiento de seguidores">
                          <GrowthTrajectory growth={a.growth} />
                        </Card>
                      )}
                      <Card title="📉 Evolución del alcance">
                        <ReachChart posts={a.posts} />
                      </Card>
                    </div>
                    <Card title="🔬 Indicadores clave">
                      <DeepAnalysis indicators={a.deepAnalysis} />
                    </Card>
                  </div>

                  {/* Fila 3: problemas + plan + heatmap horario */}
                  <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                    <Card title="⚠️ Problemas detectados">
                      <Problems problems={a.problems} />
                    </Card>
                    <Card title="💪 Plan de rehabilitación">
                      <RehabPlan plan={a.rehabPlan} />
                    </Card>
                    <Card title="🗓️ Mejores horarios para publicar">
                      <HourlyHeatmap timing={a.contentIntelligence?.timing} />
                    </Card>
                  </div>
                </div>
              )}

              {/* === DIAGNOSTICO IA: el analisis profundo completo === */}
              {(tab === "diagnostico_ia" || printing) && (
                <AiDiagnosis
                  categorization={a.contentIntelligence?.categorization}
                  posts={a.posts}
                  isDemo={!!report.demo}
                  onRun={aiRunning ? null : () => runAiJob("analysis")}
                  onGoToPlan={() => {
                    setTab("plan");
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                />
              )}

              {/* === PLAN DE ACCION: recomendaciones claras del analisis profundo === */}
              {(tab === "plan" || printing) && (
                <ActionPlanPage
                  categorization={a.contentIntelligence?.categorization}
                  username={profile?.username}
                  isDemo={!!report.demo}
                  onRun={aiRunning ? null : () => runAiJob("analysis")}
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
                  categorization={a.contentIntelligence?.categorization}
                  deepContent={a.deepContent}
                  timing={a.contentIntelligence?.timing}
                  onGoToIdeas={() => setTab("planificador")}
                  onGoToHooks={() => setTab("hooks")}
                  onGoToTimes={() => setTab("audiencia")}
                />
              )}

              {/* === ESTRATEGIA: solo el chat con tu estratega IA === */}
              {(tab === "estrategia" || printing) && (
                <Card title="✨ Tu estratega de contenido">
                  <StrategyChat demo={!!report.demo} onGoToPlanner={() => setTab("planificador")} />
                </Card>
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
                  followersCount={profile?.followersCount}
                  onAnalyzeSentiment={handleSentiment}
                  sentimenting={sentimenting}
                  demo={!!report.demo}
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
                    setInvoicePrefill({ fromLabel: `Reporte "${r.name}"`, clientName: r.clientName, concept: r.name, reportId: r.id });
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
                      fromLabel: `Propuesta aceptada de ${p.client}`,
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

              <p className="pb-6 text-center text-xs text-slate-600">
                Generado {new Date(report.generatedAt).toLocaleString("es")} · InstaPulse
              </p>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
