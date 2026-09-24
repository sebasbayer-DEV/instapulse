// Pantalla principal de Propuestas: las cotizaciones viven DENTRO de la
// empresa que las emite, no en una lista aparte. Cada empresa es una carpeta
// que se despliega y muestra solo lo suyo.
import { useEffect, useRef, useState } from "react";
import { Search, Plus, Building2, Pencil, MoreHorizontal, ChevronDown, Copy, Link2, Mail, Trash2, Eye, Archive, Printer, FileText, Send, DollarSign, Calendar, Package } from "lucide-react";
import { proposalTotals } from "../../lib/money.js";
import { PROPOSAL_STATUS, STATUS_ORDER, EN_JUEGO, EN_NEGOCIACION, SIN_ENVIAR, statusMeta, compactMoney } from "./proposalStatus.js";
import { tx, locale } from "../../lib/i18n.js";

const money = (n) => new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(Number(n) || 0);
const fmtWhen = (iso) => {
  if (!iso) return "—";
  const d = new Date(iso);
  return `${d.toLocaleDateString(locale(), { day: "2-digit", month: "short", year: "numeric" })}, ${d.toLocaleTimeString(locale(), { hour: "2-digit", minute: "2-digit" })}`;
};
const DATE_RANGES = [
  { id: "all", get label() { return tx("Cualquier fecha", "Any date"); }, days: null },
  { id: "7", get label() { return tx("Últimos 7 días", "Last 7 days"); }, days: 7 },
  { id: "30", get label() { return tx("Últimos 30 días", "Last 30 days"); }, days: 30 },
  { id: "90", get label() { return tx("Últimos 90 días", "Last 90 days"); }, days: 90 },
];

/** Menú "…" con cierre al hacer clic afuera o con Escape. */
function ActionsMenu({ items, label = tx("Más acciones", "More actions") }) {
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
      <button onClick={() => setOpen((v) => !v)} title={label} className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700">
        <MoreHorizontal size={16} />
      </button>
      {open && (
        <div className="absolute right-0 z-30 mt-1 w-56 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-lg">
          {usable.map((it, i) => (
            <button
              key={i}
              onClick={() => { setOpen(false); it.onClick(); }}
              className={`flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm transition hover:bg-slate-50 ${it.danger ? "text-quemada" : "text-slate-700"}`}
            >
              {it.icon} {it.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Metric({ icon: Icon, tone, label, value, hint }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4" title={hint}>
      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${tone}`}><Icon size={20} /></span>
      <div className="min-w-0">
        <div className="truncate text-xs text-slate-500">{label}</div>
        <div className="text-2xl font-extrabold text-slate-900">{value}</div>
      </div>
    </div>
  );
}

function StatusChip({ status }) {
  const meta = statusMeta(status);
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ${meta.chip}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} /> {meta.label}
    </span>
  );
}

function CompanyFolder({ company, proposals, open, onToggle, actions }) {
  const [showAll, setShowAll] = useState(false);
  const total = proposals.reduce((s, p) => s + proposalTotals(p).total, 0);
  const visible = showAll ? proposals : proposals.slice(0, 5);

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center gap-3 p-4">
        {company.logoDataUrl
          ? <img src={company.logoDataUrl} alt="" className="h-12 w-12 shrink-0 rounded-xl object-contain" />
          : <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-sm font-black text-slate-500">{(company.name || "?").slice(0, 2).toUpperCase()}</span>}

        <button onClick={onToggle} className="min-w-0 flex-1 text-left">
          <div className="truncate text-lg font-extrabold text-slate-900">{company.name}</div>
          <div className="truncate text-xs text-slate-500">
            {[company.taxId && `NIT ${company.taxId}`, company.email, `${proposals.length} ${proposals.length === 1 ? tx("cotización", "quote") : tx("cotizaciones", "quotes")}`, `Total ${compactMoney(total)}`].filter(Boolean).join("  ·  ")}
          </div>
        </button>

        <div className="flex shrink-0 items-center gap-2">
          {/* "Ver empresa" es la puerta al catálogo y a la configuración: va a la
              vista, no escondida en el menú de tres puntos. */}
          <button onClick={() => actions.onOpenCompany(company)} className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-slate-700 transition hover:bg-slate-50">
            <Building2 size={15} /> {tx("Ver empresa", "View company")}
          </button>
          <button onClick={() => actions.onNewProposal(company)} className="flex items-center gap-1.5 rounded-lg border-2 border-ambar px-3 py-2 text-sm font-extrabold text-ambar-dark transition hover:bg-ambar/10">
            <Plus size={15} /> {tx("Nueva cotización", "New quote")}
          </button>
          <button onClick={() => actions.onEditCompany(company)} title={tx("Editar empresa", "Edit company")} className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"><Pencil size={16} /></button>
          <ActionsMenu items={[
            { icon: <Package size={15} />, label: tx("Servicios principales", "Main services"), onClick: () => actions.onOpenCompany(company, "servicios") },
            { icon: <Trash2 size={15} />, label: tx("Eliminar empresa", "Delete company"), onClick: () => actions.onDeleteCompany(company), danger: true },
          ]} />
          <button onClick={onToggle} title={open ? tx("Contraer", "Collapse") : tx("Expandir", "Expand")} className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100">
            <ChevronDown size={18} className={`transition ${open ? "rotate-180" : ""}`} />
          </button>
        </div>
      </div>

      {open && (
        <div className="border-t border-slate-200 bg-slate-50/60 p-4">
          <div className="mb-2 text-sm font-bold text-slate-700">{tx(`Cotizaciones de ${company.name}`, `Quotes from ${company.name}`)}</div>

          {!proposals.length ? (
            <div className="rounded-xl border-2 border-dashed border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              {tx("Esta empresa todavía no tiene cotizaciones.", "This company has no quotes yet.")}
              <button onClick={() => actions.onNewProposal(company)} className="ml-1 font-bold text-ambar-dark hover:underline">{tx("Crear la primera", "Create the first one")}</button>
            </div>
          ) : (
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
                  {visible.map((p) => (
                    <tr key={p.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/70">
                      <td className="p-3">
                        <button onClick={() => actions.onOpenProposal(p)} className="text-left font-bold text-slate-900 hover:text-ambar-dark">
                          {p.title || tx("Sin título", "Untitled")}
                        </button>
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
          )}

          {proposals.length > 5 && (
            <button onClick={() => setShowAll((v) => !v)} className="mt-3 flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50">
              <Eye size={14} /> {showAll ? tx("Ver solo las 5 recientes", "Show only the 5 most recent") : tx(`Ver todas las cotizaciones (${proposals.length})`, `View all quotes (${proposals.length})`)}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export default function ProposalsHome({ companies, proposals, actions }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [range, setRange] = useState("all");
  const [openIds, setOpenIds] = useState(() => new Set(companies[0] ? [companies[0].id] : []));

  const q = query.trim().toLowerCase();
  const rangeDays = DATE_RANGES.find((r) => r.id === range)?.days;
  const cutoff = rangeDays ? Date.now() - rangeDays * 86400000 : null;

  const matchesProposal = (p, company) => {
    if (status !== "all" && p.status !== status) return false;
    if (cutoff && new Date(p.updatedAt || p.createdAt).getTime() < cutoff) return false;
    if (!q) return true;
    return [p.title, p.client, company?.name].filter(Boolean).join(" ").toLowerCase().includes(q);
  };

  // Cada cotizacion cuelga de su empresa. Las que quedaron sin empresa (o cuya
  // empresa se borro) se agrupan aparte para que no desaparezcan de la vista.
  const byCompany = companies.map((c) => ({
    company: c,
    items: proposals.filter((p) => p.issuerCompanyId === c.id && matchesProposal(p, c)),
  }));
  const orphans = proposals.filter((p) => !companies.some((c) => c.id === p.issuerCompanyId) && matchesProposal(p, null));

  const filtering = !!q || status !== "all" || range !== "all";
  const shownCompanies = filtering
    ? byCompany.filter(({ company, items }) => items.length || company.name.toLowerCase().includes(q))
    : byCompany;

  // Indicadores: se calculan sobre TODAS las cotizaciones, no sobre el filtro,
  // para que no cambien de valor al escribir en el buscador.
  const vivas = proposals.filter((p) => !p.archived);
  const activas = vivas.filter((p) => EN_JUEGO.includes(p.status));
  const pendientes = vivas.filter((p) => SIN_ENVIAR.includes(p.status));
  const negociacion = vivas.filter((p) => EN_NEGOCIACION.includes(p.status)).reduce((s, p) => s + proposalTotals(p).total, 0);

  const toggle = (id) => setOpenIds((prev) => { const next = new Set(prev); next.has(id) ? next.delete(id) : next.add(id); return next; });

  return (
    <div className="space-y-5">
      {/* Encabezado */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900">{tx("Propuestas y cotizaciones", "Proposals and quotes")}</h2>
          <p className="text-sm text-slate-500">{tx("Gestiona cada cotización desde la empresa que la emite.", "Manage each quote from the company that issues it.")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={query} onChange={(e) => setQuery(e.target.value)}
              placeholder={tx("Buscar por empresa, cliente o cotización", "Search by company, client or quote")}
              className="w-64 rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-ambar"
            />
          </div>
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm">
            <option value="all">{tx("Estado", "Status")}</option>
            {STATUS_ORDER.map((s) => <option key={s} value={s}>{PROPOSAL_STATUS[s].label}</option>)}
          </select>
          <select value={range} onChange={(e) => setRange(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm">
            {DATE_RANGES.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
          </select>
          <button onClick={actions.onNewCompany} className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-50">
            <Building2 size={15} /> {tx("Nueva empresa", "New company")}
          </button>
          <button
            disabled={!companies.length}
            onClick={() => actions.onNewProposal(companies[0])}
            title={companies.length ? "" : tx("Crea primero una empresa emisora", "Create an issuing company first")}
            className="flex items-center gap-1.5 rounded-lg bg-ambar px-4 py-2.5 text-sm font-extrabold text-white transition hover:brightness-95 disabled:opacity-40"
          >
            <Plus size={16} /> {tx("Nueva propuesta", "New proposal")}
          </button>
        </div>
      </div>

      {/* Indicadores */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric icon={Building2} tone="bg-ambar/15 text-ambar-dark" label={tx("Empresas emisoras", "Issuing companies")} value={companies.length} hint={tx("Empresas que pueden emitir cotizaciones.", "Companies that can issue quotes.")} />
        <Metric icon={FileText} tone="bg-amber-100 text-amber-700" label={tx("Cotizaciones activas", "Active quotes")} value={activas.length} hint={tx("Sin archivar y todavía en juego: borrador, en revisión, enviada o vista.", "Not archived and still open: draft, in review, sent or viewed.")} />
        <Metric icon={Send} tone="bg-sky-100 text-sky-700" label={tx("Pendientes de envío", "Pending to send")} value={pendientes.length} hint={tx("Ya creadas pero todavía sin enviar: borrador o en revisión.", "Created but not sent yet: draft or in review.")} />
        <Metric icon={DollarSign} tone="bg-sana/15 text-sana" label={tx("Valor en negociación", "Value in negotiation")} value={compactMoney(negociacion)} hint={tx("Suma de las cotizaciones en revisión, enviadas o vistas. No incluye borradores ni cerradas.", "Sum of quotes in review, sent or viewed. Excludes drafts and closed ones.")} />
      </div>

      {/* Empresas */}
      <div>
        <h3 className="mb-2 text-sm font-extrabold text-slate-700">{tx("Empresas emisoras", "Issuing companies")}</h3>

        {!companies.length ? (
          <div className="rounded-2xl border-2 border-dashed border-slate-200 p-10 text-center">
            <Building2 size={28} className="mx-auto text-slate-300" />
            <p className="mt-2 text-sm font-semibold text-slate-700">{tx("Todavía no hay empresas emisoras", "No issuing companies yet")}</p>
            <p className="mt-1 text-sm text-slate-500">{tx("Toda cotización se emite desde una empresa: su logo, su firma y sus condiciones.", "Every quote is issued from a company: its logo, signature and terms.")}</p>
            <button onClick={actions.onNewCompany} className="mx-auto mt-4 flex items-center gap-1.5 rounded-lg bg-ambar px-4 py-2.5 text-sm font-extrabold text-white hover:brightness-95">
              <Plus size={16} /> {tx("Crear la primera empresa", "Create the first company")}
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {shownCompanies.map(({ company, items }) => (
              <CompanyFolder
                key={company.id}
                company={company}
                proposals={items}
                open={openIds.has(company.id) || (filtering && !!items.length)}
                onToggle={() => toggle(company.id)}
                actions={actions}
              />
            ))}
            {filtering && !shownCompanies.length && (
              <p className="rounded-2xl border-2 border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">{tx("Ninguna cotización coincide con la búsqueda.", "No quotes match your search.")}</p>
            )}
            {!!orphans.length && (
              <CompanyFolder
                company={{ id: "__sin_empresa__", name: tx("Sin empresa emisora", "No issuing company"), email: tx("Cotizaciones cuya empresa fue eliminada", "Quotes whose company was deleted") }}
                proposals={orphans}
                open={openIds.has("__sin_empresa__")}
                onToggle={() => toggle("__sin_empresa__")}
                actions={{ ...actions, onNewProposal: () => actions.onNewCompany(), onEditCompany: () => {}, onDeleteCompany: () => {}, onOpenCompany: () => {} }}
              />
            )}
          </div>
        )}
      </div>

      <p className="flex items-start gap-2 rounded-xl bg-ambar/[0.07] p-3.5 text-sm text-slate-600">
        <Calendar size={15} className="mt-0.5 shrink-0 text-ambar-dark" />
        {tx("Cada cotización pertenece a una empresa emisora y conserva su identidad, firma y condiciones predeterminadas.", "Each quote belongs to an issuing company and keeps its identity, signature and default terms.")}
      </p>
    </div>
  );
}
