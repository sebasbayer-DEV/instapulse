// Tabla de cotizaciones. La usan la pantalla principal (dentro de cada
// carpeta de empresa) y la pestaña Cotizaciones del detalle de empresa, para
// que las acciones y los estados se vean igual en los dos lados.
import { useEffect, useRef, useState } from "react";
import { MoreHorizontal, Copy, Link2, Mail, Eye, Pencil, Printer, Archive, Trash2, ChevronUp, ChevronDown } from "lucide-react";
import { proposalTotals } from "../../lib/money.js";
import { statusMeta } from "./proposalStatus.js";
import { tx, locale } from "../../lib/i18n.js";

const money = (n) => new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(Number(n) || 0);
const fmtWhen = (iso) => {
  if (!iso) return "—";
  const d = new Date(iso);
  return `${d.toLocaleDateString(locale(), { day: "2-digit", month: "short", year: "numeric" })}, ${d.toLocaleTimeString(locale(), { hour: "2-digit", minute: "2-digit" })}`;
};

export function ActionsMenu({ items, label = tx("Más acciones", "More actions") }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open]);
  const usable = items.filter(Boolean);
  if (!usable.length) return null;
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((v) => !v)} title={label} className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"><MoreHorizontal size={16} /></button>
      {open && (
        <div className="absolute right-0 z-30 mt-1 w-56 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-lg">
          {usable.map((it, i) => (
            <button key={i} onClick={() => { setOpen(false); it.onClick(); }}
              className={`flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm transition hover:bg-slate-50 ${it.danger ? "text-quemada" : "text-slate-700"}`}>
              {it.icon} {it.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function StatusChip({ status }) {
  const meta = statusMeta(status);
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ${meta.chip}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} /> {meta.label}
    </span>
  );
}

const SORTS = {
  recientes: { get label() { return tx("Más recientes", "Most recent"); }, cmp: (a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt) },
  antiguas: { get label() { return tx("Más antiguas", "Oldest"); }, cmp: (a, b) => new Date(a.updatedAt || a.createdAt) - new Date(b.updatedAt || b.createdAt) },
  mayor: { get label() { return tx("Mayor valor", "Highest value"); }, cmp: (a, b) => proposalTotals(b).total - proposalTotals(a).total },
  menor: { get label() { return tx("Menor valor", "Lowest value"); }, cmp: (a, b) => proposalTotals(a).total - proposalTotals(b).total },
  cliente: { get label() { return tx("Cliente (A-Z)", "Client (A-Z)"); }, cmp: (a, b) => String(a.client || "").localeCompare(String(b.client || "")) },
};
export const SORT_OPTIONS = Object.entries(SORTS).map(([id, s]) => ({ id, get label() { return s.label; } }));
export const sortProposals = (list, sort) => [...list].sort((SORTS[sort] || SORTS.recientes).cmp);

export default function ProposalsTable({ proposals, actions, emptyText }) {
  if (!proposals.length) {
    return <div className="rounded-xl border-2 border-dashed border-slate-200 bg-white p-8 text-center text-sm text-slate-500">{emptyText ?? tx("Todavía no hay cotizaciones.", "No quotes yet.")}</div>;
  }
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
      <table className="w-full min-w-[860px] text-left text-sm">
        <thead>
          <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wide text-slate-400">
            <th className="p-3 font-bold">{tx("Cotización", "Quote")}</th>
            <th className="p-3 font-bold">{tx("Cliente", "Client")}</th>
            <th className="p-3 font-bold">{tx("Estado", "Status")}</th>
            <th className="p-3 text-right font-bold">Total</th>
            <th className="p-3 font-bold">{tx("Actualizada", "Updated")}</th>
            <th className="p-3 font-bold">{tx("Acciones", "Actions")}</th>
          </tr>
        </thead>
        <tbody>
          {proposals.map((p) => (
            <tr key={p.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/70">
              <td className="p-3">
                <button onClick={() => actions.onOpenProposal(p)} className="text-left font-bold text-slate-900 hover:text-ambar-dark">{p.title || tx("Sin título", "Untitled")}</button>
                {p.archived && <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500">{tx("Archivada", "Archived")}</span>}
              </td>
              <td className="p-3 text-slate-600">{p.client || "—"}</td>
              <td className="p-3"><StatusChip status={p.status} /></td>
              <td className="p-3 text-right font-bold text-slate-900">{money(proposalTotals(p).total)}</td>
              <td className="p-3 text-xs text-slate-500">{fmtWhen(p.updatedAt || p.createdAt)}</td>
              <td className="p-3">
                <div className="flex items-center gap-1">
                  <button onClick={() => actions.onDuplicate(p)} className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"><Copy size={14} /> {tx("Duplicar", "Duplicate")}</button>
                  <button onClick={() => actions.onShareLink(p)} className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"><Link2 size={14} /> {tx("Generar link", "Generate link")}</button>
                  <button onClick={() => actions.onSendPdf(p)} className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"><Mail size={14} /> {tx("Enviar PDF", "Send PDF")}</button>
                  <ActionsMenu items={[
                    { icon: <Eye size={15} />, label: tx("Ver cotización", "View quote"), onClick: () => actions.onOpenProposal(p) },
                    { icon: <Pencil size={15} />, label: tx("Editar", "Edit"), onClick: () => actions.onEditProposal(p) },
                    { icon: <Printer size={15} />, label: tx("Abrir PDF para imprimir", "Open PDF to print"), onClick: () => actions.onPrint(p) },
                    { icon: <Archive size={15} />, label: p.archived ? tx("Desarchivar", "Unarchive") : tx("Archivar", "Archive"), onClick: () => actions.onArchive(p) },
                    { icon: <Trash2 size={15} />, label: tx("Eliminar", "Delete"), onClick: () => actions.onDelete(p), danger: true },
                  ]} />
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
