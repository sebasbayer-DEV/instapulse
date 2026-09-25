// "Tu plan" en Personalizar: plan actual, estado de la suscripción de
// Mercado Pago y cancelar (sigue Pro hasta el final de lo ya pagado).
// Solo aparece cuando los planes están encendidos (PLANS_ENABLED en el servidor).
import { useState } from "react";
import { Sparkles, Loader2 } from "lucide-react";
import { cancelPro } from "../../lib/api.js";
import { openUpgrade } from "../../lib/upgrade.js";
import { tx, locale } from "../../lib/i18n.js";

const fmtDate = (d) => (d ? new Date(d).toLocaleDateString(locale(), { day: "numeric", month: "long", year: "numeric" }) : null);

export default function PlanSection({ plan, onChanged }) {
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  if (!plan?.enabled) return null;
  const sub = plan.subscription;
  const pro = plan.tier === "pro";
  const active = sub?.status === "authorized";

  const cancel = async () => {
    setBusy(true);
    setError(null);
    try {
      await cancelPro();
      setConfirm(false);
      onChanged?.();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900"><Sparkles size={17} /> {tx("Tu plan", "Your plan")}</h2>
      <p className="mt-1 text-sm text-slate-700">
        {pro ? <b>Creator Pulse Pro</b> : <b>Creator Pulse Free</b>}
        {active && sub.nextPaymentDate && tx(` · próximo cobro el ${fmtDate(sub.nextPaymentDate)}`, ` · next charge on ${fmtDate(sub.nextPaymentDate)}`)}
        {!active && pro && sub?.paidUntil && tx(` · cancelado, sigue activo hasta el ${fmtDate(sub.paidUntil)}`, ` · cancelled, active until ${fmtDate(sub.paidUntil)}`)}
      </p>
      {sub?.payerEmail && <p className="text-xs text-slate-500">{tx("Mercado Pago", "Mercado Pago")}: {sub.payerEmail}</p>}
      {error && <p className="mt-2 rounded-lg bg-quemada/10 px-3 py-2 text-sm text-slate-700">{error}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        {!active && (
          <button onClick={() => openUpgrade()} className="rounded-lg bg-ambar px-3 py-2 text-sm font-extrabold text-carbon hover:brightness-95">
            {pro ? tx("Renovar Pro", "Renew Pro") : tx("Mejorar a Pro", "Upgrade to Pro")}
          </button>
        )}
        {active && !confirm && (
          <button onClick={() => setConfirm(true)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
            {tx("Cancelar suscripción", "Cancel subscription")}
          </button>
        )}
        {active && confirm && (
          <>
            <button onClick={cancel} disabled={busy} className="flex items-center gap-2 rounded-lg border border-quemada/40 px-3 py-2 text-sm font-semibold text-quemada hover:bg-red-50 disabled:opacity-50">
              {busy && <Loader2 size={14} className="animate-spin" />}
              {tx("Sí, cancelar", "Yes, cancel")}
            </button>
            <button onClick={() => setConfirm(false)} className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50">{tx("No", "No")}</button>
            <p className="basis-full text-xs text-slate-500">{tx("No se te vuelve a cobrar y sigues con Pro hasta el final del mes que ya pagaste.", "You won't be charged again and keep Pro until the end of the month you already paid.")}</p>
          </>
        )}
      </div>
    </section>
  );
}
