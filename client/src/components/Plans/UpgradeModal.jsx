// Invitación a Creator Pulse Pro: qué incluye, el precio y el paso a
// Mercado Pago (la suscripción se autoriza allá y se cobra sola cada mes).
import { useState } from "react";
import { X, Sparkles, Check, Loader2, Lock } from "lucide-react";
import { subscribePro } from "../../lib/api.js";
import { tx, locale } from "../../lib/i18n.js";

const FEATURES = () => [
  tx("Los 4 sub-índices de salud: distribución, audiencia, contenido y constancia", "All 4 health sub-indices: distribution, audience, content and consistency"),
  tx("Todos los factores de tu salud, no solo los 3 principales", "Every health factor, not just the top 3"),
  tx("Temas gastados: qué tema se está cansando tu audiencia de ver", "Worn-out topics: which topic your audience is tiring of"),
  tx("«Te estás repitiendo»: Reels que repiten idea o arranque", "“You're repeating yourself”: Reels that repeat an idea or opening"),
  tx("Retención por tipo de hook", "Retention by hook type"),
  tx("Alertas de caída brusca del alcance", "Sudden reach-drop alerts"),
  tx("Historial completo de tu salud y rangos de más de 50 publicaciones", "Full health history and ranges beyond 50 posts"),
];

export default function UpgradeModal({ plan, reason, onClose }) {
  const [email, setEmail] = useState(plan?.subscription?.payerEmail || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const price = (plan?.priceCOP || 39900).toLocaleString(locale());
  const pending = plan?.subscription?.status === "pending";

  const go = async () => {
    setBusy(true);
    setError(null);
    try {
      window.location.href = await subscribePro(email.trim());
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm no-print" onClick={onClose}>
      <div className="animate-fadein w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="relative bg-carbon px-6 pb-5 pt-6 text-white">
          <button onClick={onClose} className="absolute right-3 top-3 rounded-lg p-1.5 text-white/50 hover:bg-white/10 hover:text-white" aria-label={tx("Cerrar", "Close")}>
            <X size={18} />
          </button>
          <span className="inline-flex items-center gap-1 rounded-full bg-ambar/15 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-ambar">
            <Sparkles size={11} /> Creator Pulse Pro
          </span>
          <h3 className="mt-2 text-xl font-extrabold leading-tight">{tx("Entiende a fondo por qué tu cuenta crece o se quema", "Understand exactly why your account grows or burns out")}</h3>
          <p className="mt-1 text-sm text-white/70">
            <b className="text-2xl font-extrabold text-white">COP {price}</b> {tx("/ mes · cancelas cuando quieras", "/ month · cancel anytime")}
          </p>
        </div>
        <div className="space-y-4 p-6">
          {reason && (
            <p className="flex items-start gap-2 rounded-lg bg-ambar/10 px-3 py-2 text-xs font-semibold text-slate-700">
              <Lock size={13} className="mt-0.5 shrink-0 text-ambar-dark" /> {reason}
            </p>
          )}
          <ul className="space-y-1.5">
            {FEATURES().map((f) => (
              <li key={f} className="flex gap-2 text-sm text-slate-700">
                <Check size={15} className="mt-0.5 shrink-0 text-sana" /> {f}
              </li>
            ))}
          </ul>
          <div>
            <label className="text-xs font-bold text-slate-700" htmlFor="mp-email">{tx("Correo de tu cuenta de Mercado Pago", "Your Mercado Pago account email")}</label>
            <input
              id="mp-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="tu@correo.com"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            {pending && <p className="mt-1 text-[11px] text-slate-500">{tx("Tienes una suscripción sin terminar: vuelve a Mercado Pago para completarla.", "You have an unfinished subscription: go back to Mercado Pago to complete it.")}</p>}
          </div>
          {error && <p className="rounded-lg bg-quemada/10 px-3 py-2 text-sm text-slate-700">{error}</p>}
          <button
            onClick={go}
            disabled={busy || !email.includes("@")}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-ambar px-4 py-3 text-sm font-extrabold text-carbon hover:brightness-95 disabled:opacity-50"
          >
            {busy && <Loader2 size={16} className="animate-spin" />}
            {tx("Suscribirme con Mercado Pago", "Subscribe with Mercado Pago")}
          </button>
          <p className="text-center text-[11px] text-slate-500">
            {tx("El pago se hace en Mercado Pago; Creator Pulse no ve ni guarda tu tarjeta.", "Payment happens on Mercado Pago; Creator Pulse never sees or stores your card.")}
          </p>
        </div>
      </div>
    </div>
  );
}
