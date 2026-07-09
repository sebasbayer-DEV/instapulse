// PESTAÑA REPORTES - Diseño nuevo: List view con KPIs, filtros, tabla, sidebar
import { useEffect, useState } from "react";
import { Plus, Search, Eye, Download, Trash2, MoreHorizontal, Zap } from "lucide-react";
import { getReports, deleteReport, getBranding } from "../../lib/suiteApi.js";
import ReportView from "./ReportView.jsx";
import ReportsWizardContainer from "./ReportsWizardContainer.jsx";
import { fmtNum } from "../../lib/money.js";

const fmtDate = (iso) => (iso ? new Date(iso).toLocaleDateString("es-CO", { day: "2-digit", month: "short", year: "2-digit" }) : "-");

const FMT_LABEL = { REELS: "Reels", FEED: "Post", CAROUSEL_ALBUM: "Carrusel", IGTV: "Video", STORY: "Historia" };

// Convierte un post del analisis del dashboard al snapshot que espera el
// backend de reportes (las metricas viven en p.insights, no en p.metrics).
function toSnapshot(p) {
  return {
    id: p.id,
    format: FMT_LABEL[p.mediaProductType] || "Publicación",
    timestamp: p.timestamp,
    caption: p.caption,
    permalink: p.permalink,
    thumbnailUrl: p.thumbnailUrl || null,
    metrics: {
      reach: p.insights?.reach || 0,
      views: p.insights?.views || 0,
      likes: p.insights?.likes ?? p.likeCount ?? 0,
      comments: p.insights?.comments ?? p.commentsCount ?? 0,
      saved: p.insights?.saved || 0,
      shares: p.insights?.shares || 0,
      engagementRate: typeof p.engagementRate === "number" ? p.engagementRate : null,
    },
  };
}

function DemoNotice() {
  return (
    <div className="rounded-2xl border border-alerta/30 bg-alerta/10 p-5 text-sm text-slate-700">
      Los módulos de la suite (reportes, cobros, propuestas, tarifas) trabajan sobre tu cuenta real — <b>no están disponibles en modo demo</b>. Iniciá sesión con Facebook para usarlos.
    </div>
  );
}

export default function ReportsTab({ posts, profile, stats, isDemo, onCreateInvoiceFromReport }) {
  const [reports, setReports] = useState(null);
  const [branding, setBranding] = useState(null);
  const [current, setCurrent] = useState(null);
  const [view, setView] = useState("list"); // list | detail | wizard
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterType, setFilterType] = useState("all");
  const [sortBy, setSortBy] = useState("recent");

  useEffect(() => {
    if (isDemo) return;
    Promise.all([getReports(), getBranding()])
      .then(([r, b]) => {
        setReports(r);
        setBranding(b);
      })
      .catch((e) => setError(e.message));
  }, [isDemo]);

  if (isDemo) return <DemoNotice />;

  const handleWizardClose = () => setView("list");
  const handleWizardSuccess = (report) => {
    setReports([report, ...(reports || [])]);
    setCurrent(report);
    setView("detail");
  };

  const remove = async (id) => {
    setReports(await deleteReport(id));
  };

  const shareUrl = (r) => `${window.location.origin}/r/${r.id}/${r.shareToken}`;

  // Filtrar y ordenar
  const filtered = (reports || [])
    .filter(r => {
      if (searchTerm && !r.name.toLowerCase().includes(searchTerm.toLowerCase())) return false;
      if (filterType !== "all" && r.type !== filterType) return false;
      return true;
    })
    .sort((a, b) => {
      if (sortBy === "recent") return new Date(b.createdAt) - new Date(a.createdAt);
      if (sortBy === "name") return a.name.localeCompare(b.name);
      return 0;
    });

  // Stats
  const stats_data = {
    completos: reports?.filter(r => r.type === "completo").length || 0,
    onepagers: reports?.filter(r => r.type === "onepager").length || 0,
    borradores: 0, // TODO: agregar estado "borrador"
    descargas: reports?.length || 0,
  };

  // ---- WIZARD VIEW ----
  if (view === "wizard") {
    return (
      <ReportsWizardContainer
        posts={(posts || []).map(toSnapshot)}
        profile={profile}
        stats={stats}
        onClose={handleWizardClose}
        onSuccess={handleWizardSuccess}
      />
    );
  }

  // ---- DETAIL VIEW ----
  if (view === "detail" && current) {
    return (
      <div className="space-y-4">
        <button onClick={() => setView("list")} className="text-xs font-semibold text-slate-500 hover:text-slate-700">
          ← Volver a reportes
        </button>
        <div className="rounded-2xl bg-slate-100 p-6">
          <ReportView report={current} />
        </div>
      </div>
    );
  }

  // ---- LIST VIEW (DEFAULT) ----
  return (
    <>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-2xl font-extrabold text-slate-900">Tus informes ⚡</h2>
            <p className="mt-1 text-sm text-slate-600">Crea, gestiona y descarga todos tus análisis profesionales.</p>
          </div>
          <div className="relative">
            <button onClick={() => setView("wizard")} className="flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:bg-accent-dark">
              <Plus size={16} /> Crear informe
            </button>
          </div>
        </div>

        {/* KPI Stats */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <div className="text-2xl font-extrabold text-slate-900">{stats_data.completos}</div>
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Informes completos</div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <div className="text-2xl font-extrabold text-slate-900">{stats_data.onepagers}</div>
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Onepagers</div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <div className="text-2xl font-extrabold text-slate-900">{stats_data.borradores}</div>
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Borradores</div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <div className="text-2xl font-extrabold text-slate-900">{stats_data.descargas}</div>
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Descargas</div>
          </div>
        </div>

        {/* Filtros */}
        <div className="flex flex-wrap gap-3 items-center">
          <div className="flex-1 min-w-64 relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar informes..."
              className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm"
            />
          </div>
          <select value={filterType} onChange={(e) => setFilterType(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
            <option value="all">Todos los tipos</option>
            <option value="completo">Informe completo</option>
            <option value="onepager">OnePager</option>
          </select>
          <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
            <option value="recent">Más recientes primero</option>
            <option value="name">A-Z</option>
          </select>
        </div>

        {error && <p className="text-sm text-quemada">⚠️ {error}</p>}

        {/* Tabla de reportes */}
        {reports === null ? (
          <div className="flex justify-center py-10">Cargando...</div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center">
            <p className="text-sm font-semibold text-slate-600">No hay reportes</p>
            <p className="text-xs text-slate-500">Crea tu primer informe haciendo click en "+ Crear informe"</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50">
                  <th className="px-4 py-2 text-left font-semibold text-slate-600">Nombre</th>
                  <th className="px-4 py-2 text-left font-semibold text-slate-600">Tipo</th>
                  <th className="px-4 py-2 text-left font-semibold text-slate-600">Cliente</th>
                  <th className="px-4 py-2 text-left font-semibold text-slate-600">Período</th>
                  <th className="px-4 py-2 text-left font-semibold text-slate-600">Fecha</th>
                  <th className="px-4 py-2 text-left font-semibold text-slate-600">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr key={r.id} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <button onClick={() => { setCurrent(r); setView("detail"); }} className="font-semibold text-slate-900 hover:text-accent">
                        {r.name}
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2 py-1 text-xs font-semibold ${r.type === "completo" ? "bg-blue-100 text-blue-700" : "bg-purple-100 text-purple-700"}`}>
                        {r.type === "completo" ? "Completo" : "OnePager"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{r.clientName || "-"}</td>
                    <td className="px-4 py-3 text-slate-600">{r.dateRange?.from ? `${fmtDate(r.dateRange.from)} → ${fmtDate(r.dateRange.to)}` : "Historial completo"}</td>
                    <td className="px-4 py-3 text-slate-600">{fmtDate(r.createdAt)}</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <button onClick={() => { setCurrent(r); setView("detail"); }} title="Ver" className="text-slate-400 hover:text-slate-600">
                          <Eye size={16} />
                        </button>
                        <button onClick={() => navigator.clipboard?.writeText(shareUrl(r))} title="Copiar link" className="text-slate-400 hover:text-slate-600">
                          <Download size={16} />
                        </button>
                        <button onClick={() => remove(r.id)} title="Eliminar" className="text-slate-400 hover:text-quemada">
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

    </>
  );
}
