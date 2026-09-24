// Gestión del enlace público de una cotización: copiar, apagar, ponerle
// fecha de vencimiento o rotarlo. Rotar invalida el anterior, así que quien lo
// tenga deja de entrar — que es justamente el punto de revocarlo.
import { useState } from "react";
import { X, Link2, Copy, Check, RefreshCw, Loader2, Info, Eye, CalendarClock } from "lucide-react";
import { tx, locale } from "../../lib/i18n.js";

const fmt = (iso) => (iso ? new Date(iso).toLocaleString(locale(), { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : null);
const toInputDate = (iso) => (iso ? new Date(iso).toISOString().slice(0, 10) : "");

export default function ShareLinkModal({ proposal, url, onApply, onClose }) {
  const link = proposal.link || { enabled: true, expiresAt: null };
  const [enabled, setEnabled] = useState(link.enabled !== false);
  const [expires, setExpires] = useState(toInputDate(link.expiresAt));
  const [busy, setBusy] = useState("");
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  const expired = link.expiresAt && Date.parse(link.expiresAt) <= Date.now();
  const dirty = enabled !== (link.enabled !== false) || expires !== toInputDate(link.expiresAt);

  const copy = async () => {
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2000); }
    catch { setError(tx("El navegador no dejó copiar. Selecciona el enlace y cópialo a mano.", "The browser blocked copying. Select the link and copy it manually.")); }
  };

  const apply = async (extra = {}) => {
    const which = extra.rotate ? "rotate" : "apply";
    setBusy(which); setError("");
    try { await onApply({ enabled, expiresAt: expires ? new Date(`${expires}T23:59:59`).toISOString() : null, ...extra }); }
    catch (e) { setError(e.message); }
    finally { setBusy(""); }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 p-5">
          <div>
            <h3 className="flex items-center gap-2 text-lg font-extrabold text-slate-900"><Link2 size={18} className="text-ambar-dark" /> {tx("Enlace público", "Public link")}</h3>
            <p className="text-xs text-slate-500">{tx("Cualquiera con este enlace puede ver la cotización, sin cuenta.", "Anyone with this link can view the quote, no account needed.")}</p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"><X size={18} /></button>
        </div>

        <div className="space-y-4 p-5">
          <div className="flex items-center gap-2">
            <input readOnly value={url} onFocus={(e) => e.target.select()} className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2.5 text-xs text-slate-700 outline-none" />
            <button onClick={copy} className="flex shrink-0 items-center gap-1.5 rounded-lg bg-ambar px-3.5 py-2.5 text-sm font-extrabold text-white hover:brightness-95">
              {copied ? <><Check size={15} /> {tx("Copiado", "Copied")}</> : <><Copy size={15} /> {tx("Copiar", "Copy")}</>}
            </button>
          </div>

          {(!enabled || expired) && (
            <p className="rounded-lg bg-alerta/10 p-3 text-xs font-semibold text-slate-700">
              {expired ? tx("Este enlace ya venció: quien lo abra verá que no existe.", "This link has expired: anyone who opens it will see it doesn't exist.") : tx("El enlace está apagado: nadie puede abrirlo.", "The link is turned off: nobody can open it.")}
            </p>
          )}

          <label className="flex items-start gap-2.5">
            <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-[#E8A33D]" />
            <span>
              <span className="block text-sm font-semibold text-slate-800">{tx("Enlace activo", "Link active")}</span>
              <span className="block text-[11px] text-slate-500">{tx("Apágalo para cortar el acceso sin borrar la cotización.", "Turn it off to cut access without deleting the quote.")}</span>
            </span>
          </label>

          <label className="block">
            <span className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600"><CalendarClock size={13} /> {tx("Vence el", "Expires on")}</span>
            <div className="mt-1 flex items-center gap-2">
              <input type="date" value={expires} onChange={(e) => setExpires(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-ambar" />
              {expires && <button onClick={() => setExpires("")} className="text-xs font-semibold text-slate-500 hover:text-quemada">{tx("Sin vencimiento", "No expiration")}</button>}
            </div>
          </label>

          <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
            <div className="flex items-center gap-1.5 font-semibold text-slate-700"><Eye size={13} /> {tx("Actividad", "Activity")}</div>
            <div className="mt-1.5 space-y-0.5">
              <div>{tx("Abierto por primera vez:", "First opened:")} <b>{fmt(proposal.viewedAt) || tx("todavía no", "not yet")}</b></div>
              <div>{tx("Enviado por correo:", "Sent by email:")} <b>{fmt(proposal.sentAt) || tx("todavía no", "not yet")}</b></div>
              {link.expiresAt && <div>{tx("Vence:", "Expires:")} <b>{fmt(link.expiresAt)}</b></div>}
            </div>
          </div>

          <button disabled={!!busy} onClick={() => { if (confirm(tx("Al generar un enlace nuevo, el anterior deja de funcionar para siempre.\n\n¿Continuar?", "Generating a new link makes the previous one stop working forever.\n\nContinue?"))) apply({ rotate: true }); }}
            className="flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-900 disabled:opacity-40">
            {busy === "rotate" ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />} {tx("Generar un enlace nuevo e invalidar el actual", "Generate a new link and invalidate the current one")}
          </button>

          {error && <p className="rounded-lg bg-quemada/10 p-3 text-sm text-quemada">{error}</p>}

          <p className="flex items-start gap-2 text-[11px] text-slate-400">
            <Info size={12} className="mt-0.5 shrink-0" />
            {tx("El documento que ve el cliente no incluye tus notas internas ni los costos de cada bloque.", "The document the client sees doesn't include your internal notes or the cost of each block.")}
          </p>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-200 p-4">
          <button onClick={onClose} className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50">{tx("Cerrar", "Close")}</button>
          <button disabled={!dirty || !!busy} onClick={() => apply()} className="flex items-center gap-2 rounded-lg bg-ambar px-4 py-2.5 text-sm font-extrabold text-white hover:brightness-95 disabled:opacity-40">
            {busy === "apply" && <Loader2 size={15} className="animate-spin" />} {tx("Guardar cambios", "Save changes")}
          </button>
        </div>
      </div>
    </div>
  );
}
