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

const STEP = { HOME: "home", CHOOSE: "choose", TOKEN: "token" };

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

const PAIN_POINTS = [
  "¿No sabes cuánto cobrar?",
  "¿Haces los informes a mano en Canva?",
  "¿Te devuelven la cuenta de cobro porque está mal?",
];

const FEATURES = [
  { icon: Radar, title: "Análisis inteligente", text: "Sabe qué contenido funciona, por qué, y qué hacer para crecer.", tone: "bg-accent/15 text-accent-light" },
  { icon: FileText, title: "Reportes para clientes en 1 clic", text: "Informes profesionales con tu marca, listos para presentar.", tone: "bg-ambar/15 text-ambar-dark" },
  { icon: FileSignature, title: "Propuestas que cierran ventas", text: "Cotizaciones con tus métricas reales, no promesas.", tone: "bg-sana/15 text-sana" },
  { icon: Receipt, title: "Cuentas de cobro sin errores", text: "Numeradas, con valor en letras y listas para enviar.", tone: "bg-alerta/15 text-alerta" },
  { icon: Calculator, title: "Calculadora de tarifas", text: "Deja de adivinar: rangos sugeridos según tus números.", tone: "bg-sky-500/15 text-sky-600" },
];

const FOR_CREATORS = [
  "Conoce tu tarifa justa antes de negociar con una marca",
  "Responde a las marcas con propuestas profesionales en minutos",
  "Entrega reportes de campaña que te hacen ver como agencia",
  "Genera tu cuenta de cobro sin pelear con Word",
];

const FOR_AGENCIES = [
  "Reportes con el branding de tu agencia para cada cliente",
  "Métricas reales de Instagram sin pedir capturas a nadie",
  "Cotiza, factura y reporta desde un solo lugar",
  "Detecta a tiempo cuándo una cuenta pierde alcance",
];

const HOW_IT_WORKS = [
  { icon: Plug, title: "Conecta tu Instagram", text: "Inicia sesión con Facebook. Sin tokens, sin configuración técnica." },
  { icon: BarChart3, title: "Creator Pulse analiza", text: "Salud de la cuenta, formatos, horarios, audiencia y contenido que funciona." },
  { icon: Send, title: "Genera y envía", text: "Reportes, propuestas y cuentas de cobro con tu marca, en PDF o por link." },
];

const FAQ = [
  {
    q: "¿Necesito una cuenta Business o Creator?",
    a: "Sí. Instagram solo entrega métricas (alcance, guardados, audiencia) de cuentas Business o Creator vinculadas a una página de Facebook. Cambiar tu cuenta a Creator es gratis y toma 2 minutos desde la app de Instagram.",
  },
  {
    q: "¿Pueden ver mis mensajes o mis datos privados?",
    a: "No. Creator Pulse solo lee las métricas y publicaciones que Instagram expone por su API oficial: alcance, interacciones, audiencia. Nunca vemos tus mensajes ni tu contraseña.",
  },
  {
    q: "¿Publican algo en mi nombre?",
    a: "Nunca. Creator Pulse es de solo lectura: analiza y genera documentos. No puede publicar, comentar ni seguir a nadie desde tu cuenta.",
  },
  {
    q: "¿Funciona en mi país?",
    a: "El análisis funciona en cualquier país. Las cuentas de cobro están optimizadas para Colombia (declaración juramentada, retención, valor en letras en pesos) y pronto sumaremos más países.",
  },
  {
    q: "¿Cuánto cuesta?",
    a: "Por ahora nada: los planes todavía no están publicados. Cuando los definamos van a aparecer en esta misma página, y no hay permanencia mínima de por medio. Podés desconectar tu cuenta de Instagram cuando quieras.",
  },
  {
    q: "¿Qué pasa con mis datos si me voy?",
    a: "Tu sesión vive en tu navegador y los datos analizados se pueden eliminar cuando lo pidas. No vendemos ni compartimos tu información.",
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
        setLocalError("El token no tiene ninguna cuenta de Instagram vinculada.");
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
        placeholder="Pega aquí tu access token (long-lived, 60+ días)"
        rows={4}
        className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2.5 font-mono text-xs"
      />
      <p className="text-[11px] text-slate-500">
        💡 <b>¿Dónde conseguir el token?</b> Meta Developers → tu app → Instagram Graph API → Graph API Explorer → instrucciones en el tutorial (abajo del login).
      </p>
      {displayError && <p className="text-xs text-quemada">⚠️ {displayError}</p>}
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={busy || !token.trim()}
          className="flex-1 rounded-lg bg-accent px-4 py-2 text-sm font-bold text-white hover:bg-accent-dark disabled:opacity-40"
        >
          {busy ? "Verificando…" : "Conectar"}
        </button>
        <button
          type="button"
          onClick={onBack}
          className="flex-1 rounded-lg border border-slate-300 px-4 py-2 text-sm font-bold text-slate-600 hover:bg-slate-50"
        >
          Volver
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
            <div className="text-[9px] text-slate-500">Seguidores</div>
            <div className="text-sm font-bold text-slate-900">31.5K</div>
          </div>
          <div className="rounded-lg bg-slate-50 p-2">
            <div className="text-[9px] text-slate-500">Alcance</div>
            <div className="text-sm font-bold text-slate-900">374.2K</div>
          </div>
          <div className="rounded-lg bg-slate-50 p-2">
            <div className="text-[9px] text-slate-500">Tarifa reel</div>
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
            <span className="text-[9px] font-semibold text-slate-600">📄 Reporte "Campaña Junio"</span>
            <span className="rounded bg-sana/15 px-1.5 text-[8px] font-bold text-sana">LISTO</span>
          </div>
          <div className="flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-1.5">
            <span className="text-[9px] font-semibold text-slate-600">🧾 Cuenta de cobro N° 004</span>
            <span className="rounded bg-sky-500/15 px-1.5 text-[8px] font-bold text-sky-600">ENVIADA</span>
          </div>
          <div className="flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-1.5">
            <span className="text-[9px] font-semibold text-slate-600">✍️ Propuesta Marca ABC</span>
            <span className="rounded bg-sana/15 px-1.5 text-[8px] font-bold text-sana">ACEPTADA</span>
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
const ENTERING_STEPS = ["Conectando con Instagram…", "Verificando tu cuenta…", "Preparando tu panel…"];

function EnteringScreen() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setI((v) => Math.min(v + 1, ENTERING_STEPS.length - 1)), 1600);
    return () => clearInterval(id);
  }, []);
  return (
    <div role="status" className="flex min-h-screen flex-col items-center justify-center gap-5 bg-marfil px-4 text-center">
      <div className="relative">
        <span className="absolute inset-0 animate-ping rounded-2xl bg-ambar/30" />
        <img src={monograma} alt="" className="relative h-16 w-16 rounded-2xl shadow-lg" />
      </div>
      <div>
        <p className="text-xl font-extrabold text-carbon">Entrando a tu cuenta</p>
        <p key={i} className="mt-1 animate-fadein text-sm text-slate-500">{ENTERING_STEPS[i]}</p>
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

  const LoginButton = ({ className = "", label = "Conectar mi Instagram gratis" }) => (
    <a
      href={apiUrl("/api/auth/login")}
      aria-disabled={loading}
      className={`flex items-center justify-center gap-2.5 rounded-xl bg-accent px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-accent-dark ${loading ? "pointer-events-none opacity-60" : ""} ${className}`}
    >
      {loading ? <Loader2 size={16} className="animate-spin" /> : <FacebookGlyph size={16} />}
      {loading ? "Conectando…" : label}
    </a>
  );

  // Form de token manual (para testing/desarrollo).
  if (step === STEP.TOKEN) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-marfil px-4">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-sm p-6">
          <p className="text-base font-semibold text-slate-900">Conectar con token</p>
          <p className="mt-1 text-xs text-slate-500">Para desarrollo/testing: pega tu access token de Instagram Graph API.</p>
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
          <p className="text-sm font-semibold text-slate-900">¿Cuál cuenta de Instagram quieres analizar?</p>
          <p className="mt-1 text-xs text-slate-500">Tu cuenta de Facebook tiene varias páginas vinculadas.</p>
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
            <ArrowLeft size={12} /> Volver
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
          <HelpCircle size={14} /> ¿Necesitas ayuda?
        </a>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 pb-16 lg:px-10">
        {/* 1. Hero */}
        <div className="grid grid-cols-1 items-center gap-10 py-8 lg:grid-cols-2 lg:py-14">
          <div>
            <h1 className="text-3xl font-extrabold leading-tight text-slate-900 sm:text-4xl">
              Deja de adivinar.
              <br />
              <span className="text-carbon">
                Empieza a cobrar como profesional.
              </span>
            </h1>
            <p className="mt-4 max-w-md text-sm text-slate-600 sm:text-base">
              Creator Pulse analiza tu Instagram, te dice qué funciona, y te genera los reportes, propuestas y cuentas de cobro que tu trabajo merece.
            </p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <LoginButton />
              <button
                onClick={onDemo}
                className="rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-bold text-slate-700 shadow-sm transition hover:bg-slate-50"
              >
                Ver demo
              </button>
            </div>
            <button
              onClick={() => setStep(STEP.TOKEN)}
              className="mt-2 text-xs font-semibold text-slate-500 hover:text-slate-700"
            >
              ¿Tenés un token? Conecta aquí
            </button>
            {error && <p className="mt-3 text-xs text-quemada">⚠️ {error}</p>}
          </div>
          <DashboardPreview />
        </div>

        {/* 2. Barra de dolor */}
        <div className="grid grid-cols-1 gap-3 rounded-2xl bg-carbon p-6 sm:grid-cols-3">
          {PAIN_POINTS.map((p) => (
            <p key={p} className="text-center text-sm font-bold text-white">{p}</p>
          ))}
        </div>

        {/* 3. Features */}
        <div className="mt-16">
          <h2 className="text-center text-2xl font-extrabold text-slate-900">Todo lo que necesitas para vivir de crear contenido</h2>
          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {FEATURES.map((f) => (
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
              <h3 className="text-lg font-extrabold text-slate-900">Para creadores</h3>
            </div>
            <ul className="mt-4 space-y-2.5">
              {FOR_CREATORS.map((b) => (
                <li key={b} className="flex gap-2 text-sm text-slate-700">
                  <Check size={16} className="mt-0.5 shrink-0 text-sana" /> {b}
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-ambar/15 text-ambar-dark"><Building2 size={20} /></span>
              <h3 className="text-lg font-extrabold text-slate-900">Para agencias</h3>
            </div>
            <ul className="mt-4 space-y-2.5">
              {FOR_AGENCIES.map((b) => (
                <li key={b} className="flex gap-2 text-sm text-slate-700">
                  <Check size={16} className="mt-0.5 shrink-0 text-sana" /> {b}
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* 5. Como funciona */}
        <div className="mt-16">
          <h2 className="text-center text-2xl font-extrabold text-slate-900">Cómo funciona</h2>
          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
            {HOW_IT_WORKS.map((s, i) => (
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
              <Clock size={12} /> Disponible muy pronto
            </span>
            <h2 className="mt-4 text-2xl font-extrabold text-carbon">Planes y precios</h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-600">
              Todavía estamos afinando el producto antes de ponerle precio. Cuando los planes estén listos, los vas a
              ver acá.
            </p>
            <a
              href={apiUrl("/api/auth/login")}
              className="mt-6 inline-block rounded-lg bg-carbon px-5 py-2.5 text-sm font-bold text-white transition hover:bg-accent-light"
            >
              Entrar y probarlo
            </a>
          </div>
        </div>

        {/* 7. FAQ */}
        <div className="mt-16">
          <h2 className="text-center text-2xl font-extrabold text-slate-900">Preguntas frecuentes</h2>
          <div className="mx-auto mt-8 max-w-2xl space-y-2">
            {FAQ.map((item) => (
              <FaqItem key={item.q} {...item} />
            ))}
          </div>
        </div>

        {/* CTA final */}
        <div className="mt-16 rounded-2xl bg-carbon p-8 text-center">
          <h2 className="text-xl font-extrabold text-white sm:text-2xl">Tu trabajo vale. Cóbralo como profesional.</h2>
          <p className="mt-1 text-sm text-white/80">Conecta tu Instagram y genera tu primer reporte hoy mismo.</p>
          <div className="mt-5 flex justify-center">
            <a
              href={apiUrl("/api/auth/login")}
              className="flex items-center gap-2.5 rounded-xl bg-white px-6 py-3 text-sm font-bold text-accent shadow-lg transition hover:scale-105"
            >
              <FacebookGlyph size={16} /> Conectar mi Instagram gratis
            </a>
          </div>
        </div>

        <p className="mt-10 flex items-center justify-center gap-1.5 text-center text-xs text-slate-500">
          <ShieldCheck size={13} /> Tus datos están 100% seguros. Nunca publicaremos contenido en tu nombre.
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
            <a href={appUrl("/privacidad")} className="hover:text-slate-700">Política de privacidad</a>
            <a href={appUrl("/terminos")} className="hover:text-slate-700">Términos de servicio</a>
            <a href={appUrl("/eliminar-datos")} className="hover:text-slate-700">Eliminar mis datos</a>
            <a href="mailto:hola@sebasbayer.com" className="hover:text-slate-700">Contacto</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
