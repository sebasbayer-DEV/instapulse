// Landing de Creator Pulse: vende la suite completa (análisis + reportes +
// propuestas + cobros + tarifas) y mantiene el login con Facebook y el
// modo demo. Tono: español latinoamericano neutro (tú). El login entra
// directo al panel; STEP.CHOOSE solo aparece si la cuenta de Facebook
// tiene varias páginas de Instagram vinculadas.
import LangToggle from "../Shared/LangToggle.jsx";
import { useState, useEffect } from "react";
import {
  ChevronRight, ChevronDown, Loader2, ShieldCheck, HelpCircle, ArrowLeft,
  Aperture, Activity, Radar, FileText, FileSignature, Receipt, Calculator,
  Check, Plug, BarChart3, Send, User, Building2, Clock,
} from "lucide-react";
import { verifyIgAccount, findIgUserIdFromToken, apiUrl } from "../../lib/api.js";
import { setStoredAuth } from "../../lib/auth.js";
// Lockup preferente (monograma + nombre) sobre marfil, y el monograma solo
// para espacios chicos. Manual v1, p.03 y p.09.
import lockup from "../../assets/lockup.png";
import monograma from "../../assets/monograma.png";
import { appUrl } from "../../lib/basePath.js";
import { tx } from "../../lib/i18n.js";

const STEP = { HOME: "home", CHOOSE: "choose", TOKEN: "token" };
const DEV_MODE = typeof window !== "undefined" && new URLSearchParams(window.location.search).has("dev");

// lucide-react no incluye logos de marca (trademark); "f" generica.
function FacebookGlyph({ size = 18 }) {
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-full bg-white font-serif font-black italic"
      style={{ width: size, height: size, color: "#1877F2", fontSize: size * 0.75, lineHeight: 1 }}
    >
      f
    </span>
  );
}

// Funciones (no constantes): los textos se leen en el idioma actual en cada render.
const PAIN_POINTS = () => [
  tx("¿No sabes cuánto cobrar?", "Not sure how much to charge?"),
  tx("¿Haces los informes a mano en Canva?", "Still building reports by hand in Canva?"),
  tx("¿Te devuelven la cuenta de cobro porque está mal?", "Getting your invoices sent back because they're wrong?"),
];

const FEATURES = () => [
  { icon: Radar, title: tx("Análisis inteligente", "Smart analytics"), text: tx("Sabe qué contenido funciona, por qué, y qué hacer para crecer.", "Know what content works, why, and what to do to grow."), tone: "bg-accent/15 text-accent-light" },
  { icon: FileText, title: tx("Reportes para clientes en 1 clic", "One-click client reports"), text: tx("Informes profesionales con tu marca, listos para presentar.", "Professional, branded reports ready to present."), tone: "bg-ambar/15 text-ambar-dark" },
  { icon: FileSignature, title: tx("Propuestas que cierran ventas", "Proposals that close deals"), text: tx("Cotizaciones con tus métricas reales, no promesas.", "Quotes backed by your real metrics, not promises."), tone: "bg-sana/15 text-sana" },
  { icon: Receipt, title: tx("Cuentas de cobro sin errores", "Error-free invoices"), text: tx("Numeradas, con valor en letras y listas para enviar.", "Numbered, with the amount spelled out, and ready to send."), tone: "bg-alerta/15 text-alerta" },
  { icon: Calculator, title: tx("Calculadora de tarifas", "Rate calculator"), text: tx("Deja de adivinar: rangos sugeridos según tus números.", "Stop guessing: suggested ranges based on your numbers."), tone: "bg-sky-500/15 text-sky-600" },
];

const FOR_CREATORS = () => [
  tx("Conoce tu tarifa justa antes de negociar con una marca", "Know your fair rate before negotiating with a brand"),
  tx("Responde a las marcas con propuestas profesionales en minutos", "Answer brands with professional proposals in minutes"),
  tx("Entrega reportes de campaña que te hacen ver como agencia", "Deliver campaign reports that make you look like an agency"),
  tx("Genera tu cuenta de cobro sin pelear con Word", "Create your invoice without fighting with Word"),
];

const FOR_AGENCIES = () => [
  tx("Reportes con el branding de tu agencia para cada cliente", "Reports with your agency's branding for every client"),
  tx("Métricas reales de Instagram sin pedir capturas a nadie", "Real Instagram metrics without asking anyone for screenshots"),
  tx("Cotiza, factura y reporta desde un solo lugar", "Quote, invoice and report from one place"),
  tx("Detecta a tiempo cuándo una cuenta pierde alcance", "Spot early when an account is losing reach"),
];

const HOW_IT_WORKS = () => [
  { icon: Plug, title: tx("Conecta tu Instagram", "Connect your Instagram"), text: tx("Inicia sesión con Facebook. Sin tokens, sin configuración técnica.", "Log in with Facebook. No tokens, no technical setup.") },
  { icon: BarChart3, title: tx("Creator Pulse analiza", "Creator Pulse analyzes"), text: tx("Salud de la cuenta, formatos, horarios, audiencia y contenido que funciona.", "Account health, formats, timing, audience and the content that works.") },
  { icon: Send, title: tx("Genera y envía", "Create and send"), text: tx("Reportes, propuestas y cuentas de cobro con tu marca, en PDF o por link.", "Branded reports, proposals and invoices, as PDF or via link.") },
];

const FAQ = () => [
  {
    q: tx("¿Necesito una cuenta Business o Creator?", "Do I need a Business or Creator account?"),
    a: tx(
      "Sí. Instagram solo entrega métricas (alcance, guardados, audiencia) de cuentas Business o Creator vinculadas a una página de Facebook. Cambiar tu cuenta a Creator es gratis y toma 2 minutos desde la app de Instagram.",
      "Yes. Instagram only provides metrics (reach, saves, audience) for Business or Creator accounts linked to a Facebook Page. Switching to a Creator account is free and takes 2 minutes in the Instagram app."
    ),
  },
  {
    q: tx("¿Pueden ver mis mensajes o mis datos privados?", "Can you see my messages or private data?"),
    a: tx(
      "No. Creator Pulse solo lee las métricas y publicaciones que Instagram expone por su API oficial: alcance, interacciones, audiencia. Nunca vemos tus mensajes ni tu contraseña.",
      "No. Creator Pulse only reads the metrics and posts Instagram exposes through its official API: reach, interactions, audience. We never see your messages or your password."
    ),
  },
  {
    q: tx("¿Publican algo en mi nombre?", "Do you post anything on my behalf?"),
    a: tx(
      "Nunca. Creator Pulse es de solo lectura: analiza y genera documentos. No puede publicar, comentar ni seguir a nadie desde tu cuenta.",
      "Never. Creator Pulse is read-only: it analyzes and generates documents. It can't post, comment or follow anyone from your account."
    ),
  },
  {
    q: tx("¿Funciona en mi país?", "Does it work in my country?"),
    a: tx(
      "El análisis funciona en cualquier país. Las cuentas de cobro están optimizadas para Colombia (declaración juramentada, retención, valor en letras en pesos) y pronto sumaremos más países.",
      "Analytics work in any country. Invoices are optimized for Colombia (sworn statement, withholding, amount spelled out in pesos), and we'll add more countries soon."
    ),
  },
  {
    q: tx("¿Cuánto cuesta?", "How much does it cost?"),
    a: tx(
      "Por ahora nada: los planes todavía no están publicados. Cuando los definamos van a aparecer en esta misma página, y no hay permanencia mínima de por medio. Podés desconectar tu cuenta de Instagram cuando quieras.",
      "Nothing for now: plans haven't been published yet. When we define them they'll appear on this page, with no minimum commitment. You can disconnect your Instagram account at any time."
    ),
  },
  {
    q: tx("¿Qué pasa con mis datos si me voy?", "What happens to my data if I leave?"),
    a: tx(
      "Tu sesión vive en tu navegador y los datos analizados se pueden eliminar cuando lo pidas. No vendemos ni compartimos tu información.",
      "Your session lives in your browser, and the analyzed data can be deleted whenever you ask. We don't sell or share your information."
    ),
  },
];

function FaqItem({ q, a }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-xl border border-slate-200 bg-white">
      <button onClick={() => setOpen((v) => !v)} className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left text-sm font-semibold text-slate-900">
        {q}
        <ChevronDown size={16} className={`shrink-0 text-slate-400 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && <p className="px-4 pb-4 text-sm leading-relaxed text-slate-600">{a}</p>}
    </div>
  );
}

// Ilustracion decorativa del dashboard para el hero (no son datos reales).
// Form para pegar token manualmente (testing/dev).
function TokenForm({ onVerify, loading, error, onBack }) {
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    if (!token.trim()) return;
    setBusy(true);
    setLocalError(null);
    try {
      // Resuelve el igUserId a partir del token.
      const { pages } = await findIgUserIdFromToken(token.trim());
      if (!pages || pages.length === 0) {
        setLocalError(tx("El token no tiene ninguna cuenta de Instagram vinculada.", "This token has no linked Instagram account."));
        return;
      }
      // Si hay una sola cuenta, conecta directo; si hay varias, pide que elija.
      if (pages.length === 1) {
        await onVerify(token.trim(), pages[0].igUserId);
      } else {
        // En este caso, podrías mostrar otra pantalla de elección.
        // Por ahora, usamos la primera.
        await onVerify(token.trim(), pages[0].igUserId);
      }
    } catch (e) {
      setLocalError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const displayError = localError || error;

  return (
    <form onSubmit={submit} className="mt-4 space-y-3">
      <textarea
        value={token}
        onChange={(e) => setToken(e.target.value)}
        placeholder={tx("Pega aquí tu access token (long-lived, 60+ días)", "Paste your access token here (long-lived, 60+ days)")}
        rows={4}
        className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2.5 font-mono text-xs"
      />
      <p className="text-[11px] text-slate-500">
        💡 <b>{tx("¿Dónde conseguir el token?", "Where do I get the token?")}</b>{" "}
        {tx(
          "Meta Developers → tu app → Instagram Graph API → Graph API Explorer → instrucciones en el tutorial (abajo del login).",
          "Meta Developers → your app → Instagram Graph API → Graph API Explorer → instructions in the tutorial (below the login)."
        )}
      </p>
      {displayError && <p className="text-xs text-quemada">⚠️ {displayError}</p>}
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={busy || !token.trim()}
          className="flex-1 rounded-lg bg-accent px-4 py-2 text-sm font-bold text-white hover:bg-accent-dark disabled:opacity-40"
        >
          {busy ? tx("Verificando…", "Verifying…") : tx("Conectar", "Connect")}
        </button>
        <button
          type="button"
          onClick={onBack}
          className="flex-1 rounded-lg border border-slate-300 px-4 py-2 text-sm font-bold text-slate-600 hover:bg-slate-50"
        >
          {tx("Volver", "Back")}
        </button>
      </div>
    </form>
  );
}

function DashboardPreview() {
  return (
    <div className="relative hidden lg:block">
      <div className="pointer-events-none absolute -left-10 top-6 h-40 w-40 rounded-full bg-accent/20 blur-3xl" />
      <div className="pointer-events-none absolute right-4 top-40 h-32 w-32 rounded-full bg-ambar/20 blur-3xl" />

      <div className="relative rotate-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl transition hover:rotate-0">
        <div className="mb-3 flex items-center justify-between">
          <span className="text-xs font-extrabold tracking-wide text-carbon">Creator Pulse</span>
          <span className="h-2 w-2 rounded-full bg-sana" />
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-lg bg-slate-50 p-2">
            <div className="text-[9px] text-slate-500">{tx("Seguidores", "Followers")}</div>
            <div className="text-sm font-bold text-slate-900">31.5K</div>
          </div>
          <div className="rounded-lg bg-slate-50 p-2">
            <div className="text-[9px] text-slate-500">{tx("Alcance", "Reach")}</div>
            <div className="text-sm font-bold text-slate-900">374.2K</div>
          </div>
          <div className="rounded-lg bg-slate-50 p-2">
            <div className="text-[9px] text-slate-500">{tx("Tarifa reel", "Reel rate")}</div>
            <div className="text-sm font-bold text-sana">$450K</div>
          </div>
        </div>
        <svg viewBox="0 0 200 50" className="mt-3 w-full">
          <polyline
            points="0,42 20,38 40,40 60,25 80,30 100,16 120,20 140,8 160,13 180,6 200,10"
            fill="none" stroke="#202124" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
          />
        </svg>
        <div className="mt-3 space-y-1.5">
          <div className="flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-1.5">
            <span className="text-[9px] font-semibold text-slate-600">{tx('📄 Reporte "Campaña Junio"', '📄 Report "June Campaign"')}</span>
            <span className="rounded bg-sana/15 px-1.5 text-[8px] font-bold text-sana">{tx("LISTO", "READY")}</span>
          </div>
          <div className="flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-1.5">
            <span className="text-[9px] font-semibold text-slate-600">{tx("🧾 Cuenta de cobro N° 004", "🧾 Invoice No. 004")}</span>
            <span className="rounded bg-sky-500/15 px-1.5 text-[8px] font-bold text-sky-600">{tx("ENVIADA", "SENT")}</span>
          </div>
          <div className="flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-1.5">
            <span className="text-[9px] font-semibold text-slate-600">{tx("✍️ Propuesta Marca ABC", "✍️ Proposal: ABC Brand")}</span>
            <span className="rounded bg-sana/15 px-1.5 text-[8px] font-bold text-sana">{tx("ACEPTADA", "ACCEPTED")}</span>
          </div>
        </div>
      </div>

      <div className="absolute -right-4 -top-4 flex h-14 w-14 rotate-6 items-center justify-center rounded-2xl bg-ambar shadow-lg">
        <Aperture size={26} className="text-white" />
      </div>
      <div className="absolute -left-6 top-1/2 flex h-14 w-14 -translate-y-1/2 -rotate-6 items-center justify-center rounded-2xl border border-slate-200 bg-white shadow-lg">
        <Activity size={26} className="text-ambar-dark" strokeWidth={2.5} />
      </div>
    </div>
  );
}

// Pantalla de transicion al volver de Facebook: sin esto se veia la landing
// unos segundos mientras se verificaba la cuenta, y parecia que el login
// habia fallado.
const ENTERING_STEPS = () => [
  tx("Conectando con Instagram…", "Connecting to Instagram…"),
  tx("Verificando tu cuenta…", "Verifying your account…"),
  tx("Preparando tu panel…", "Preparing your dashboard…"),
];

function EnteringScreen() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setI((v) => Math.min(v + 1, ENTERING_STEPS().length - 1)), 1600);
    return () => clearInterval(id);
  }, []);
  return (
    <div role="status" className="flex min-h-screen flex-col items-center justify-center gap-5 bg-marfil px-4 text-center">
      <div className="relative">
        <span className="absolute inset-0 animate-ping rounded-2xl bg-ambar/30" />
        <img src={monograma} alt="" className="relative h-16 w-16 rounded-2xl shadow-lg" />
      </div>
      <div>
        <p className="text-xl font-extrabold text-carbon">{tx("Entrando a tu cuenta", "Signing you in")}</p>
        <p key={i} className="mt-1 animate-fadein text-sm text-slate-500">{ENTERING_STEPS()[i]}</p>
      </div>
      <Loader2 size={20} className="animate-spin text-ambar-dark" />
    </div>
  );
}

export default function LoginPage({ onLogin, onDemo, oauthResult, oauthError, entering = false }) {
  const [step, setStep] = useState(STEP.HOME);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(oauthError || null);
  const [accounts, setAccounts] = useState([]);

  const verify = async (token, igUserId) => {
    setLoading(true);
    setError(null);
    try {
      const acc = await verifyIgAccount(token, igUserId);
      setStoredAuth({ accessToken: token, igUserId, username: acc.username });
      onLogin();
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!oauthResult) return;
    if (oauthResult.pages.length === 1) {
      verify(oauthResult.accessToken, oauthResult.pages[0].igUserId);
    } else {
      setAccounts(oauthResult.pages.map((p) => ({ ...p, accessToken: oauthResult.accessToken })));
      setStep(STEP.CHOOSE);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [oauthResult]);

  useEffect(() => {
    if (oauthError) setError(oauthError);
  }, [oauthError]);

  // Mientras llega la respuesta de Facebook, o se verifica la unica cuenta,
  // se muestra la transicion. Con varias cuentas sigue el selector normal.
  const waitingOAuth = entering && !oauthResult && !error;
  const verifyingSingle = !!oauthResult && oauthResult.pages.length === 1 && !error;
  if (waitingOAuth || verifyingSingle) return <EnteringScreen />;

  const LoginButton = ({ className = "", label = tx("Conectar mi Instagram gratis", "Connect my Instagram for free") }) => (
    <a
      href={apiUrl("/api/auth/login")}
      aria-disabled={loading}
      className={`flex items-center justify-center gap-2.5 rounded-xl bg-accent px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-accent-dark ${loading ? "pointer-events-none opacity-60" : ""} ${className}`}
    >
      {loading ? <Loader2 size={16} className="animate-spin" /> : <FacebookGlyph size={16} />}
      {loading ? tx("Conectando…", "Connecting…") : label}
    </a>
  );

  // Form de token manual (para testing/desarrollo).
  if (step === STEP.TOKEN) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-marfil px-4">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-sm p-6">
          <p className="text-base font-semibold text-slate-900">{tx("Conectar con token", "Connect with a token")}</p>
          <p className="mt-1 text-xs text-slate-500">{tx("Para desarrollo/testing: pega tu access token de Instagram Graph API.", "For development/testing: paste your Instagram Graph API access token.")}</p>
          <TokenForm onVerify={verify} loading={loading} error={error} onBack={() => { setStep(STEP.HOME); setError(null); }} />
        </div>
      </div>
    );
  }

  // Seleccion de cuenta (solo si el login resolvio varias paginas).
  if (step === STEP.CHOOSE) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-marfil px-4">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-sm p-5">
          <p className="text-sm font-semibold text-slate-900">{tx("¿Cuál cuenta de Instagram quieres analizar?", "Which Instagram account do you want to analyze?")}</p>
          <p className="mt-1 text-xs text-slate-500">{tx("Tu cuenta de Facebook tiene varias páginas vinculadas.", "Your Facebook account has several linked Pages.")}</p>
          <div className="mt-3 space-y-2">
            {accounts.map((a) => (
              <button
                key={a.igUserId}
                onClick={() => verify(a.accessToken, a.igUserId)}
                disabled={loading}
                className="flex w-full items-center justify-between rounded-lg border border-slate-300 px-3 py-2.5 text-left text-sm text-slate-700 hover:bg-slate-100 disabled:opacity-40"
              >
                <span>
                  <span className="font-semibold">{a.pageName}</span>
                  <span className="ml-2 text-xs text-slate-500">IG {a.igUserId}</span>
                </span>
                <ChevronRight size={15} className="text-slate-500" />
              </button>
            ))}
          </div>
          {error && <p className="mt-2 text-xs text-quemada">⚠️ {error}</p>}
          <button onClick={() => { setStep(STEP.HOME); setError(null); }} className="mt-3 flex items-center gap-1 text-xs text-slate-500 hover:text-slate-600">
            <ArrowLeft size={12} /> {tx("Volver", "Back")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-marfil">
      {/* Header */}
      <header className="flex items-center justify-between px-6 py-5 lg:px-10">
        <div className="flex items-center gap-2.5">
          <img src={lockup} alt="Sebas Bayer" className="h-7 w-auto" />
        </div>
        <div className="flex items-center gap-2">
        <LangToggle />
        <a
          href="mailto:hola@sebasbayer.com"
          className="flex items-center gap-1.5 rounded-full border border-accent/30 bg-accent/10 px-3.5 py-1.5 text-xs font-semibold text-accent-light hover:bg-accent/15"
        >
          <HelpCircle size={14} /> {tx("¿Necesitas ayuda?", "Need help?")}
        </a>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 pb-16 lg:px-10">
        {/* 1. Hero */}
        <div className="grid grid-cols-1 items-center gap-10 py-8 lg:grid-cols-2 lg:py-14">
          <div>
            <h1 className="text-3xl font-extrabold leading-tight text-slate-900 sm:text-4xl">
              {tx("Deja de adivinar.", "Stop guessing.")}
              <br />
              <span className="text-carbon">
                {tx("Empieza a cobrar como profesional.", "Start charging like a pro.")}
              </span>
            </h1>
            <p className="mt-4 max-w-md text-sm text-slate-600 sm:text-base">
              {tx(
                "Creator Pulse analiza tu Instagram, te dice qué funciona, y te genera los reportes, propuestas y cuentas de cobro que tu trabajo merece.",
                "Creator Pulse analyzes your Instagram, tells you what works, and creates the reports, proposals and invoices your work deserves."
              )}
            </p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <LoginButton />
              <button
                onClick={onDemo}
                className="rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-bold text-slate-700 shadow-sm transition hover:bg-slate-50"
              >
                {tx("Ver demo", "View demo")}
              </button>
            </div>
            {/* Login con token pegado a mano: solo para pruebas (?dev=1). El
                publico entra siempre con "Conectar mi Instagram". */}
            {DEV_MODE && (
              <button
                onClick={() => setStep(STEP.TOKEN)}
                className="mt-2 text-xs font-semibold text-slate-500 hover:text-slate-700"
              >
                {tx("¿Tenés un token? Conecta aquí", "Have a token? Connect here")}
              </button>
            )}
            {error && <p className="mt-3 text-xs text-quemada">⚠️ {error}</p>}
          </div>
          <DashboardPreview />
        </div>

        {/* 2. Barra de dolor */}
        <div className="grid grid-cols-1 gap-3 rounded-2xl bg-carbon p-6 sm:grid-cols-3">
          {PAIN_POINTS().map((p) => (
            <p key={p} className="text-center text-sm font-bold text-white">{p}</p>
          ))}
        </div>

        {/* 3. Features */}
        <div className="mt-16">
          <h2 className="text-center text-2xl font-extrabold text-slate-900">{tx("Todo lo que necesitas para vivir de crear contenido", "Everything you need to make a living creating content")}</h2>
          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {FEATURES().map((f) => (
              <div key={f.title} className="rounded-2xl border border-slate-200 bg-white shadow-sm p-4">
                <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${f.tone}`}>
                  <f.icon size={20} />
                </span>
                <div className="mt-3 text-sm font-bold text-slate-900">{f.title}</div>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">{f.text}</p>
              </div>
            ))}
          </div>
        </div>

        {/* 4. Para creadores / Para agencias */}
        <div className="mt-16 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent/15 text-accent-light"><User size={20} /></span>
              <h3 className="text-lg font-extrabold text-slate-900">{tx("Para creadores", "For creators")}</h3>
            </div>
            <ul className="mt-4 space-y-2.5">
              {FOR_CREATORS().map((b) => (
                <li key={b} className="flex gap-2 text-sm text-slate-700">
                  <Check size={16} className="mt-0.5 shrink-0 text-sana" /> {b}
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-ambar/15 text-ambar-dark"><Building2 size={20} /></span>
              <h3 className="text-lg font-extrabold text-slate-900">{tx("Para agencias", "For agencies")}</h3>
            </div>
            <ul className="mt-4 space-y-2.5">
              {FOR_AGENCIES().map((b) => (
                <li key={b} className="flex gap-2 text-sm text-slate-700">
                  <Check size={16} className="mt-0.5 shrink-0 text-sana" /> {b}
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* 5. Como funciona */}
        <div className="mt-16">
          <h2 className="text-center text-2xl font-extrabold text-slate-900">{tx("Cómo funciona", "How it works")}</h2>
          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
            {HOW_IT_WORKS().map((s, i) => (
              <div key={s.title} className="relative rounded-2xl border border-slate-200 bg-white p-5 text-center shadow-sm">
                <span className="absolute -top-3 left-1/2 flex h-7 w-7 -translate-x-1/2 items-center justify-center rounded-full bg-accent text-xs font-extrabold text-white">
                  {i + 1}
                </span>
                <span className="mx-auto mt-2 flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
                  <s.icon size={22} />
                </span>
                <div className="mt-3 text-sm font-bold text-slate-900">{s.title}</div>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">{s.text}</p>
              </div>
            ))}
          </div>
        </div>

        {/* 6. Planes — todavía sin publicar.
            Se anuncian como "muy pronto" en vez de esconder la sección: que
            no haya precios es una respuesta, y ocultarla dejaría la duda de
            si esto se cobra o no. */}
        <div className="mt-16">
          <div className="mx-auto max-w-2xl rounded-2xl border border-ambar/30 bg-ambar/5 p-8 text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-ambar/20 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wide text-ambar-dark">
              <Clock size={12} /> {tx("Disponible muy pronto", "Coming very soon")}
            </span>
            <h2 className="mt-4 text-2xl font-extrabold text-carbon">{tx("Planes y precios", "Plans and pricing")}</h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-600">
              {tx(
                "Todavía estamos afinando el producto antes de ponerle precio. Cuando los planes estén listos, los vas a ver acá.",
                "We're still fine-tuning the product before pricing it. When plans are ready, you'll see them here."
              )}
            </p>
            <a
              href={apiUrl("/api/auth/login")}
              className="mt-6 inline-block rounded-lg bg-carbon px-5 py-2.5 text-sm font-bold text-white transition hover:bg-accent-light"
            >
              {tx("Entrar y probarlo", "Sign in and try it")}
            </a>
          </div>
        </div>

        {/* 7. FAQ */}
        <div className="mt-16">
          <h2 className="text-center text-2xl font-extrabold text-slate-900">{tx("Preguntas frecuentes", "Frequently asked questions")}</h2>
          <div className="mx-auto mt-8 max-w-2xl space-y-2">
            {FAQ().map((item) => (
              <FaqItem key={item.q} {...item} />
            ))}
          </div>
        </div>

        {/* CTA final */}
        <div className="mt-16 rounded-2xl bg-carbon p-8 text-center">
          <h2 className="text-xl font-extrabold text-white sm:text-2xl">{tx("Tu trabajo vale. Cóbralo como profesional.", "Your work has value. Charge for it like a pro.")}</h2>
          <p className="mt-1 text-sm text-white/80">{tx("Conecta tu Instagram y genera tu primer reporte hoy mismo.", "Connect your Instagram and create your first report today.")}</p>
          <div className="mt-5 flex justify-center">
            <a
              href={apiUrl("/api/auth/login")}
              className="flex items-center gap-2.5 rounded-xl bg-white px-6 py-3 text-sm font-bold text-accent shadow-lg transition hover:scale-105"
            >
              <FacebookGlyph size={16} /> {tx("Conectar mi Instagram gratis", "Connect my Instagram for free")}
            </a>
          </div>
        </div>

        <p className="mt-10 flex items-center justify-center gap-1.5 text-center text-xs text-slate-500">
          <ShieldCheck size={13} /> {tx("Tus datos están 100% seguros. Nunca publicaremos contenido en tu nombre.", "Your data is 100% secure. We'll never post content on your behalf.")}
        </p>
      </main>

      {/* 8. Footer */}
      <footer className="border-t border-slate-200 bg-white px-6 py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 sm:flex-row">
          <div className="flex items-center gap-2">
            <img src={monograma} alt="" className="h-6 w-6 rounded" />
            <span className="text-xs font-bold tracking-marca text-carbon/70">CREATOR PULSE</span>
          </div>
          <div className="flex gap-5 text-xs text-slate-500">
            <a href={appUrl("/privacidad")} className="hover:text-slate-700">{tx("Política de privacidad", "Privacy policy")}</a>
            <a href={appUrl("/terminos")} className="hover:text-slate-700">{tx("Términos de servicio", "Terms of service")}</a>
            <a href={appUrl("/eliminar-datos")} className="hover:text-slate-700">{tx("Eliminar mis datos", "Delete my data")}</a>
            <a href="mailto:hola@sebasbayer.com" className="hover:text-slate-700">{tx("Contacto", "Contact")}</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
