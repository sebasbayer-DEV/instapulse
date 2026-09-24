// Lado "Me cobran": bandeja de cuentas de cobro que le mandan al usuario
// para revisar, aprobar y pagar, con trazabilidad. Entran por el link
// publico (/s/:token) o desde otra cuenta Creator Pulse.
import { useEffect, useMemo, useRef, useState } from "react";
import { Loader2, Link2, RefreshCw, Inbox, ArrowLeft, Check, X, Clock, FileText, Eye, Trash2, DollarSign, Search, Building2 } from "lucide-react";
import { getInbox, regenerateInboxLink, setIncomingStatus, deleteIncoming } from "../../lib/suiteApi.js";
import IncomingCompanies from "./IncomingCompanies.jsx";
import { getStoredAuth } from "../../lib/auth.js";
import { apiUrl } from "../../lib/api.js";
import { fmtNum } from "../../lib/money.js";
import { appUrl } from "../../lib/basePath.js";
import { tx, locale } from "../../lib/i18n.js";

const fmtDateTime = (iso) => (iso ? new Date(iso).toLocaleString(locale(), { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "-");

// Labels como getters: se evalúan al renderizar, en el idioma actual.
const STATUS = {
  recibida: { get label() { return tx("Recibida", "Received"); }, cls: "bg-sky-500/15 text-sky-600" },
  en_revision: { get label() { return tx("En revisión", "In review"); }, cls: "bg-alerta/15 text-alerta" },
  aprobada: { get label() { return tx("Aprobada", "Approved"); }, cls: "bg-sana/15 text-sana" },
  rechazada: { get label() { return tx("Rechazada", "Rejected"); }, cls: "bg-quemada/15 text-quemada" },
  pagada: { get label() { return tx("Pagada", "Paid"); }, cls: "bg-sana/25 text-sana" },
};
const EVENT_LABEL = {
  get recibida() { return tx("Recibida", "Received"); },
  get en_revision() { return tx("Puesta en revisión", "Put in review"); },
  get aprobada() { return tx("Aprobada", "Approved"); },
  get rechazada() { return tx("Rechazada", "Rejected"); },
  get pagada() { return tx("Marcada como pagada", "Marked as paid"); },
};

function authHeadersLite() {
  const a = getStoredAuth();
  return a ? { "X-IG-Access-Token": a.accessToken, "X-IG-User-Id": a.igUserId } : {};
}

// Los endpoints de archivo piden headers de auth, asi que un <img src> pelado
// no sirve: bajamos los bytes y abrimos un blob URL.
async function openDoc(recordId, docId) {
  const res = await fetch(apiUrl(`/api/inbox/${recordId}/documents/${docId}/file`), { headers: authHeadersLite() });
  if (!res.ok) throw new Error(tx("No se pudo abrir el documento.", "Could not open the document."));
  const url = URL.createObjectURL(await res.blob());
  window.open(url, "_blank");
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export default function InboxView() {
  const [data, setData] = useState(null); // { link, incoming }
  const [error, setError] = useState(null);
  const [openId, setOpenId] = useState(null);
  const [copied, setCopied] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [tab, setTab] = useState("cuentas"); // cuentas | empresas

  useEffect(() => {
    getInbox().then(setData).catch((e) => setError(e.message));
  }, []);

  const linkUrl = useMemo(() => (data?.link ? appUrl(`/s/${data.link}`) : ""), [data]);

  if (error && !data) return <p className="text-sm text-quemada">⚠️ {error}</p>;
  if (!data) return <div className="flex justify-center py-10"><Loader2 size={22} className="animate-spin text-slate-400" /></div>;

  const copy = () => { navigator.clipboard?.writeText(linkUrl); setCopied(true); setTimeout(() => setCopied(false), 1800); };
  const regenerate = async () => {
    if (!window.confirm(tx("El link actual dejará de funcionar y tendrás que compartir el nuevo. ¿Seguir?", "The current link will stop working and you'll have to share the new one. Continue?"))) return;
    try { setData({ ...data, link: await regenerateInboxLink() }); } catch (e) { setError(e.message); }
  };

  const patch = async (id, status, note) => {
    const updated = await setIncomingStatus(id, status, note);
    setData({ ...data, incoming: data.incoming.map((x) => (x.id === updated.id ? updated : x)) });
    return updated;
  };
  const remove = async (id) => {
    if (!window.confirm(tx("¿Eliminar esta cuenta recibida? No se puede deshacer.", "Delete this received invoice? This can't be undone."))) return;
    setData({ ...data, incoming: await deleteIncoming(id) });
    setOpenId(null);
  };

  const open = data.incoming.find((x) => x.id === openId) || null;
  if (open) return <IncomingDetail record={open} onBack={() => setOpenId(null)} onPatch={patch} onRemove={remove} error={error} setError={setError} />;

  const filtered = data.incoming.filter((r) => {
    if (filter !== "all" && r.status !== filter) return false;
    if (query && !`${r.from.name} ${r.concept}`.toLowerCase().includes(query.toLowerCase())) return false;
    return true;
  });
  const pendientes = data.incoming.filter((r) => ["recibida", "en_revision"].includes(r.status));
  const totalPorPagar = data.incoming.filter((r) => r.status === "aprobada").reduce((s, r) => s + r.amount, 0);

  return (
    <div className="space-y-4">
      {/* Tabs */}
      <div className="flex gap-1 rounded-xl border border-slate-200 bg-white shadow-sm p-1">
        <button
          onClick={() => setTab("cuentas")}
          className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
            tab === "cuentas" ? "bg-accent text-white" : "text-slate-600 hover:text-slate-700"
          }`}
        >
          <Inbox size={14} /> {tx("Cuentas recibidas", "Received invoices")}
        </button>
        <button
          onClick={() => setTab("empresas")}
          className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
            tab === "empresas" ? "bg-accent text-white" : "text-slate-600 hover:text-slate-700"
          }`}
        >
          <Building2 size={14} /> {tx("Empresas", "Companies")}
        </button>
      </div>

      {error && (
        <p className="flex items-start justify-between gap-2 rounded-lg bg-quemada/10 px-3 py-2 text-sm text-quemada">
          <span>⚠️ {error}</span><button onClick={() => setError(null)}><X size={14} /></button>
        </p>
      )}

      {/* Tab: Cuentas recibidas */}
      {tab === "cuentas" && (
        <>
          {/* Link para compartir */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="text-base font-extrabold text-slate-900">{tx("Tu link para recibir cuentas de cobro", "Your link to receive invoices")}</h3>
            <p className="mt-1 text-sm text-slate-600">{tx("Pasáselo a tus creadores o proveedores. Suben su cuenta y sus documentos, y caen acá para que las revises.", "Share it with your creators or vendors. They upload their invoice and documents, and they land here for you to review.")}</p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <code className="min-w-0 flex-1 truncate rounded-lg bg-slate-100 px-3 py-2 text-xs text-slate-700">{linkUrl}</code>
              <button onClick={copy} className="flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-sm font-semibold text-white hover:bg-accent-dark">
                {copied ? <><Check size={14} /> {tx("Copiado", "Copied")}</> : <><Link2 size={14} /> {tx("Copiar", "Copy")}</>}
              </button>
              <button onClick={regenerate} title={tx("Generar un link nuevo e invalidar el actual", "Generate a new link and invalidate the current one")} className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50">
                <RefreshCw size={14} /> {tx("Regenerar", "Regenerate")}
              </button>
            </div>
          </div>

          {/* Resumen */}
          {data.incoming.length > 0 && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <Kpi label={tx("Por revisar", "To review")} value={pendientes.length} tone="text-alerta" />
              <Kpi label={tx("Por pagar", "To pay")} value={`$${fmtNum(totalPorPagar)}`} tone="text-sana" />
              <Kpi label={tx("Total recibidas", "Total received")} value={data.incoming.length} tone="text-slate-900" />
            </div>
          )}

      {/* Lista */}
      {data.incoming.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center">
          <Inbox size={28} className="mx-auto text-slate-300" />
          <p className="mt-2 text-sm font-semibold text-slate-600">{tx("Todavía no recibiste cuentas de cobro", "You haven't received any invoices yet")}</p>
          <p className="text-xs text-slate-500">{tx("Compartí tu link y lo que te manden aparecerá acá.", "Share your link and whatever they send will show up here.")}</p>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1">
              <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={tx("Buscar por creador o concepto…", "Search by creator or concept…")} className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm" />
            </div>
            <select value={filter} onChange={(e) => setFilter(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2 py-2 text-sm text-slate-700">
              <option value="all">{tx("Todas", "All")}</option>
              {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </div>
          <div className="space-y-2">
            {filtered.map((r) => (
              <button key={r.id} onClick={() => setOpenId(r.id)} className="flex w-full flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-accent/40">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-extrabold text-slate-900">{r.from.name}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${STATUS[r.status]?.cls}`}>{STATUS[r.status]?.label}</span>
                    {r.source === "instapulse" && <span className="rounded-full bg-accent/10 px-2 py-0.5 text-[10px] font-bold text-accent-light">Creator Pulse</span>}
                  </div>
                  <div className="mt-0.5 truncate text-xs text-slate-500">{r.concept} · {r.documents.length} doc{r.documents.length === 1 ? "" : "s"} · {fmtDateTime(r.receivedAt)}</div>
                </div>
                <div className="shrink-0 text-sm font-extrabold text-slate-900">${fmtNum(r.amount)}</div>
              </button>
            ))}
            {filtered.length === 0 && <p className="rounded-xl bg-slate-50 p-4 text-center text-xs text-slate-500">{tx("Nada coincide con el filtro.", "Nothing matches the filter.")}</p>}
          </div>
        </>
      )}
        </>
      )}

      {/* Tab: Empresas */}
      {tab === "empresas" && <IncomingCompanies />}
    </div>
  );
}

function Kpi({ label, value, tone }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 text-center shadow-sm">
      <div className={`text-lg font-extrabold ${tone}`}>{value}</div>
      <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">{label}</div>
    </div>
  );
}

// ---- Detalle de una cuenta recibida ----
function IncomingDetail({ record: r, onBack, onPatch, onRemove, error, setError }) {
  const [busy, setBusy] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const rejectRef = useRef(null);

  const act = async (status, note) => {
    setBusy(true);
    try { await onPatch(r.id, status, note); setRejecting(false); setReason(""); }
    catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };

  const view = async (docId) => {
    try { await openDoc(r.id, docId); } catch (e) { setError(e.message); }
  };

  return (
    <div className="space-y-4">
      <button onClick={onBack} className="flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-700">
        <ArrowLeft size={13} /> {tx("Volver a la bandeja", "Back to inbox")}
      </button>
      {error && (
        <p className="flex items-start justify-between gap-2 rounded-lg bg-quemada/10 px-3 py-2 text-sm text-quemada">
          <span>⚠️ {error}</span><button onClick={() => setError(null)}><X size={14} /></button>
        </p>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_260px]">
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-extrabold text-slate-900">{r.from.name}</h2>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${STATUS[r.status]?.cls}`}>{STATUS[r.status]?.label}</span>
                </div>
                <p className="text-xs text-slate-500">{[r.from.doc, r.from.city, r.from.email].filter(Boolean).join(" · ") || tx("Sin datos de contacto", "No contact details")}</p>
              </div>
              <div className="text-right">
                <div className="text-2xl font-extrabold text-slate-900">${fmtNum(r.amount)}</div>
                <div className="text-[11px] text-slate-400">COP</div>
              </div>
            </div>
            <div className="mt-4 border-t border-slate-100 pt-3">
              <div className="text-[11px] font-bold uppercase tracking-wide text-slate-400">{tx("Concepto", "Concept")}</div>
              <p className="mt-0.5 whitespace-pre-line text-sm text-slate-800">{r.concept}</p>
            </div>
            {r.status === "rechazada" && r.rejectionReason && (
              <div className="mt-3 rounded-xl bg-quemada/10 p-3 text-xs text-quemada"><b>{tx("Motivo del rechazo:", "Rejection reason:")}</b> {r.rejectionReason}</div>
            )}
          </div>

          {/* Documentos adjuntos */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="text-sm font-extrabold text-slate-900">{tx("Documentos", "Documents")} ({r.documents.length})</h3>
            {r.documents.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500">{tx("No adjuntó documentos.", "No documents attached.")}</p>
            ) : (
              <div className="mt-3 space-y-1.5">
                {r.documents.map((d) => (
                  <div key={d.id} className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 p-2.5">
                    <span className="flex min-w-0 items-center gap-2 text-sm text-slate-700"><FileText size={14} className="shrink-0 text-slate-400" /><span className="truncate">{d.label}</span><span className="shrink-0 text-[10px] text-slate-400">{Math.round(d.size / 1024)}KB</span></span>
                    <button onClick={() => view(d.id)} className="flex shrink-0 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"><Eye size={12} /> {tx("Ver", "View")}</button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Acciones + trazabilidad */}
        <div className="space-y-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h4 className="text-xs font-extrabold uppercase tracking-wide text-slate-500">{tx("Acciones", "Actions")}</h4>
            <div className="mt-3 space-y-2">
              {r.status === "recibida" && (
                <button disabled={busy} onClick={() => act("en_revision")} className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40">
                  <Clock size={14} /> {tx("Poner en revisión", "Put in review")}
                </button>
              )}
              {r.status !== "aprobada" && r.status !== "pagada" && (
                <button disabled={busy} onClick={() => act("aprobada")} className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-sana px-3 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-40">
                  <Check size={14} /> {tx("Aprobar", "Approve")}
                </button>
              )}
              {r.status === "aprobada" && (
                <button disabled={busy} onClick={() => act("pagada")} className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-sana px-3 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-40">
                  <DollarSign size={14} /> {tx("Marcar como pagada", "Mark as paid")}
                </button>
              )}
              {r.status !== "rechazada" && r.status !== "pagada" && !rejecting && (
                <button disabled={busy} onClick={() => { setRejecting(true); setTimeout(() => rejectRef.current?.focus(), 0); }} className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-quemada/30 px-3 py-2 text-sm font-semibold text-quemada hover:bg-quemada/10 disabled:opacity-40">
                  <X size={14} /> {tx("Rechazar", "Reject")}
                </button>
              )}
              {rejecting && (
                <div className="rounded-xl border border-quemada/30 p-2.5">
                  <textarea ref={rejectRef} value={reason} onChange={(e) => setReason(e.target.value)} rows={2} placeholder={tx("Motivo del rechazo (obligatorio)", "Rejection reason (required)")} className="w-full rounded-lg border border-slate-300 bg-slate-50 px-2 py-1.5 text-xs" />
                  <div className="mt-2 flex gap-2">
                    <button disabled={busy || !reason.trim()} onClick={() => act("rechazada", reason)} className="flex-1 rounded-lg bg-quemada px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-40">{tx("Confirmar rechazo", "Confirm rejection")}</button>
                    <button onClick={() => { setRejecting(false); setReason(""); }} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-600">{tx("Cancelar", "Cancel")}</button>
                  </div>
                </div>
              )}
            </div>
            <button onClick={() => onRemove(r.id)} className="mt-3 flex w-full items-center justify-center gap-1 border-t border-slate-100 pt-3 text-xs font-semibold text-slate-400 hover:text-quemada">
              <Trash2 size={12} /> {tx("Eliminar", "Delete")}
            </button>
          </div>

          <Timeline events={r.events} />
        </div>
      </div>
    </div>
  );
}

function Timeline({ events = [] }) {
  if (!events.length) return null;
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <h4 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-slate-500"><Clock size={13} /> {tx("Trazabilidad", "Activity log")}</h4>
      <ol className="mt-3 space-y-2.5">
        {[...events].reverse().map((e, i) => (
          <li key={i} className="flex gap-2.5">
            <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-800">{EVENT_LABEL[e.type] || e.type}</div>
              {e.note && <div className="text-[11px] text-slate-500">{e.note}</div>}
              <div className="text-[10px] text-slate-400">{fmtDateTime(e.at)}{e.actor ? ` · ${e.actor}` : ""}</div>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
