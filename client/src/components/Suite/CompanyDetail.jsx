// Detalle de una empresa emisora: su resumen, su catálogo de servicios, sus
// cotizaciones y su configuración. Todo lo de la empresa vive acá adentro.
import { useMemo, useState } from "react";
import { LayoutDashboard, Package, FileText, PenLine, Settings, Pencil, Plus, Search, Building2, TrendingUp, CheckCircle2, DollarSign, Clock } from "lucide-react";
import { proposalTotals, itemTotal } from "../../lib/money.js";
import { PROPOSAL_STATUS, STATUS_ORDER, EN_JUEGO, EN_NEGOCIACION, compactMoney, statusMeta } from "./proposalStatus.js";
import ProposalsTable, { SORT_OPTIONS, sortProposals } from "./ProposalsTable.jsx";
import ServicesCatalog from "./ServicesCatalog.jsx";
import CompanyEditor from "./CompanyEditor.jsx";
import { tx, locale } from "../../lib/i18n.js";

const money = (n) => new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(Number(n) || 0);
const fmtWhen = (iso) => (iso ? new Date(iso).toLocaleDateString(locale(), { day: "2-digit", month: "short", year: "numeric" }) : "—");

const getTabs = () => [
  { id: "resumen", label: tx("Resumen", "Overview"), icon: LayoutDashboard },
  { id: "servicios", label: tx("Servicios principales", "Main services"), icon: Package },
  { id: "cotizaciones", label: tx("Cotizaciones", "Quotes"), icon: FileText },
  { id: "identidad", label: tx("Identidad y firma", "Identity and signature"), icon: PenLine },
  { id: "config", label: tx("Configuración", "Settings"), icon: Settings },
];

function Stat({ icon: Icon, tone, label, value }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4">
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tone}`}><Icon size={18} /></span>
      <div className="min-w-0"><div className="truncate text-xs text-slate-500">{label}</div><div className="text-xl font-extrabold text-slate-900">{value}</div></div>
    </div>
  );
}

export default function CompanyDetail({ company, proposals, services, suggestions, aiBusy, initialTab, actions, onSaveCompany }) {
  const [tab, setTab] = useState(initialTab || "resumen");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [sort, setSort] = useState("recientes");

  const mine = proposals.filter((p) => p.issuerCompanyId === company.id);
  const activas = mine.filter((p) => !p.archived && EN_JUEGO.includes(p.status));
  const aprobadas = mine.filter((p) => p.status === "aceptada");
  const negociado = mine.filter((p) => EN_NEGOCIACION.includes(p.status)).reduce((s, p) => s + proposalTotals(p).total, 0);

  // Servicios más usados: se cuenta por el id que quedó grabado al copiarlos.
  const topServices = useMemo(() => {
    const count = new Map();
    for (const p of mine) for (const id of new Set((p.items || []).map((i) => i.sourceServiceId).filter(Boolean))) count.set(id, (count.get(id) || 0) + 1);
    return [...count.entries()]
      .map(([id, n]) => ({ service: services.find((s) => s.id === id), n }))
      .filter((x) => x.service)
      .sort((a, b) => b.n - a.n).slice(0, 5);
  }, [mine, services]);

  const recent = [...mine].sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt)).slice(0, 6);

  const q = query.trim().toLowerCase();
  const filtered = sortProposals(
    mine.filter((p) => {
      if (status !== "all" && p.status !== status) return false;
      if (!q) return true;
      return [p.title, p.client].filter(Boolean).join(" ").toLowerCase().includes(q);
    }), sort);

  return (
    <div className="space-y-5">
      {/* Encabezado */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          {company.logoDataUrl
            ? <img src={company.logoDataUrl} alt="" className="h-14 w-14 rounded-xl object-contain" />
            : <span className="flex h-14 w-14 items-center justify-center rounded-xl bg-slate-100 text-base font-black text-slate-500">{(company.name || "?").slice(0, 2).toUpperCase()}</span>}
          <div>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-400">
              <button onClick={actions.onBack} className="hover:text-slate-700">{tx("Empresas emisoras", "Issuing companies")}</button> / <span className="text-slate-600">{company.name}</span>
            </div>
            <h2 className="mt-0.5 text-2xl font-extrabold text-slate-900">{company.name}</h2>
            <div className="flex flex-wrap items-center gap-2 text-sm text-slate-500">
              {company.taxId && <span>NIT {company.taxId}</span>}
              <span className="flex items-center gap-1.5">
                <span className={`h-1.5 w-1.5 rounded-full ${company.status === "inactiva" ? "bg-slate-400" : "bg-sana"}`} />
                {company.status === "inactiva" ? tx("Inactiva", "Inactive") : tx("Activa", "Active")}
              </span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setTab("identidad")} className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-50"><Pencil size={15} /> {tx("Editar empresa", "Edit company")}</button>
          <button onClick={() => actions.onNewProposal(company)} className="flex items-center gap-1.5 rounded-lg bg-ambar px-4 py-2.5 text-sm font-extrabold text-white transition hover:brightness-95"><Plus size={16} /> {tx("Nueva cotización", "New quote")}</button>
        </div>
      </div>

      {/* Pestañas */}
      <div className="flex flex-wrap gap-1 border-b border-slate-200">
        {getTabs().map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`-mb-px flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-bold transition ${tab === t.id ? "border-ambar text-ambar-dark" : "border-transparent text-slate-500 hover:text-slate-800"}`}>
            <t.icon size={15} /> {t.label}
          </button>
        ))}
      </div>

      {tab === "resumen" && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Stat icon={FileText} tone="bg-ambar/15 text-ambar-dark" label={tx("Cotizaciones", "Quotes")} value={mine.length} />
            <Stat icon={TrendingUp} tone="bg-sky-100 text-sky-700" label={tx("Activas", "Active")} value={activas.length} />
            <Stat icon={CheckCircle2} tone="bg-sana/15 text-sana" label={tx("Aprobadas", "Approved")} value={aprobadas.length} />
            <Stat icon={DollarSign} tone="bg-amber-100 text-amber-700" label={tx("Valor negociado", "Negotiated value")} value={compactMoney(negociado)} />
          </div>

          <div className="grid items-start gap-4 lg:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-1">
              <div className="mb-3 flex items-center gap-2 font-bold text-slate-900"><Building2 size={16} className="text-ambar-dark" /> {tx("Datos de la empresa", "Company details")}</div>
              <dl className="space-y-2 text-sm">
                {[[tx("Razón social", "Legal name"), company.legalName], ["NIT", company.taxId], [tx("Correo", "Email"), company.email], [tx("Teléfono", "Phone"), company.phone],
                  [tx("Sitio web", "Website"), company.website], [tx("Dirección", "Address"), company.address], [tx("Ciudad", "City"), [company.city, company.country].filter(Boolean).join(", ")],
                  [tx("Firma", "Signature"), [company.signerName, company.signerRole].filter(Boolean).join(" · ")]].filter(([, v]) => v).map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-3">
                    <dt className="shrink-0 text-slate-500">{k}</dt><dd className="truncate text-right font-semibold text-slate-800">{v}</dd>
                  </div>
                ))}
              </dl>
              <button onClick={() => setTab("identidad")} className="mt-3 text-xs font-bold text-ambar-dark hover:underline">{tx("Editar empresa →", "Edit company →")}</button>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="mb-3 flex items-center gap-2 font-bold text-slate-900"><Package size={16} className="text-ambar-dark" /> {tx("Servicios más utilizados", "Most used services")}</div>
              {!topServices.length ? (
                <p className="text-sm text-slate-500">{tx("Todavía no hay servicios del catálogo usados en cotizaciones.", "No catalog services have been used in quotes yet.")}
                  <button onClick={() => setTab("servicios")} className="ml-1 font-bold text-ambar-dark hover:underline">{tx("Ver catálogo", "View catalog")}</button>
                </p>
              ) : (
                <ul className="space-y-2 text-sm">
                  {topServices.map(({ service, n }) => (
                    <li key={service.id} className="flex items-center justify-between gap-3">
                      <span className="truncate text-slate-700">{service.name}</span>
                      <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600">{n} {n === 1 ? tx("vez", "time") : tx("veces", "times")}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="mb-3 flex items-center gap-2 font-bold text-slate-900"><Clock size={16} className="text-ambar-dark" /> {tx("Actividad reciente", "Recent activity")}</div>
              {!recent.length ? <p className="text-sm text-slate-500">{tx("Sin movimientos todavía.", "No activity yet.")}</p> : (
                <ul className="space-y-2.5 text-sm">
                  {recent.map((p) => (
                    <li key={p.id} className="flex items-start justify-between gap-3">
                      <button onClick={() => actions.onOpenProposal(p)} className="min-w-0 text-left">
                        <span className="block truncate font-semibold text-slate-800 hover:text-ambar-dark">{p.title || tx("Sin título", "Untitled")}</span>
                        <span className="block text-[11px] text-slate-500">{statusMeta(p.status).label} · {fmtWhen(p.updatedAt || p.createdAt)}</span>
                      </button>
                      <span className="shrink-0 text-xs font-bold text-slate-700">{money(proposalTotals(p).total)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {tab === "servicios" && (
        <ServicesCatalog
          company={company} services={services.filter((s) => s.companyId === company.id)}
          proposals={mine} suggestions={suggestions} aiBusy={aiBusy}
          onCreate={actions.onCreateService} onUpdate={actions.onUpdateService}
          onDuplicate={actions.onDuplicateService} onDelete={actions.onDeleteService}
          onUse={(s) => actions.onUseService(company, s)}
          onImportAi={() => actions.onImportServicesAi(company)}
          onImportFile={(file) => actions.onImportServicesFile(company, file)}
          onReviewSuggestion={actions.onReviewSuggestion} onSeeAllSuggestions={actions.onSeeAllSuggestions}
        />
      )}

      {tab === "cotizaciones" && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[220px] flex-1">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={tx("Buscar cotización o cliente…", "Search quote or client…")} className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-ambar" />
            </div>
            <select value={status} onChange={(e) => setStatus(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm">
              <option value="all">{tx("Estado", "Status")}</option>
              {STATUS_ORDER.map((s) => <option key={s} value={s}>{PROPOSAL_STATUS[s].label}</option>)}
            </select>
            <select value={sort} onChange={(e) => setSort(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm">
              {SORT_OPTIONS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
            <button onClick={() => actions.onNewProposal(company)} className="flex items-center gap-1.5 rounded-lg bg-ambar px-4 py-2.5 text-sm font-extrabold text-white hover:brightness-95"><Plus size={16} /> {tx("Nueva cotización", "New quote")}</button>
          </div>
          <ProposalsTable proposals={filtered} actions={actions} emptyText={mine.length ? tx("Ninguna cotización coincide con la búsqueda.", "No quote matches your search.") : tx("Esta empresa todavía no tiene cotizaciones.", "This company has no quotes yet.")} />
        </div>
      )}

      {(tab === "identidad" || tab === "config") && (
        <CompanyEditor
          key={tab}
          initial={company}
          embedded
          only={tab === "identidad" ? ["fiscales", "identidad", "textos"] : ["envio"]}
          onSave={onSaveCompany}
          onCancel={() => setTab("resumen")}
        />
      )}
    </div>
  );
}
