// PESTAÑA REPORTES - Diseño nuevo: List view con KPIs, filtros, tabla, sidebar
import { useEffect, useRef, useState } from "react";
import { Plus, Search, Eye, Download, Trash2, MoreHorizontal, Zap, RefreshCw, Link2, Printer, Camera, Loader2, Wand2, ListPlus, Pencil, Check, X } from "lucide-react";
import { getReports, deleteReport, getBranding, refreshReport, duplicateReportAs, updateReport, updateReportSources, generateReportBackground } from "../../lib/suiteApi.js";
import ReportView from "./ReportView.jsx";
import OnePagerView from "./OnePagerView.jsx";
import ReportsWizardContainer from "./ReportsWizardContainer.jsx";
import ReportsWizardStep2 from "./ReportsWizardStep2.jsx";
import { fmtNum } from "../../lib/money.js";
import { captureDocAsJpg } from "../../lib/captureImage.js";
import { appUrl } from "../../lib/basePath.js";
import { tx, locale } from "../../lib/i18n.js";

const fmtDate = (iso) => (iso ? new Date(iso).toLocaleDateString(locale(), { day: "2-digit", month: "short", year: "2-digit" }) : "-");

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
      {tx("Los módulos de la suite (reportes, cobros, propuestas, tarifas) trabajan sobre tu cuenta real — ", "The suite modules (reports, invoicing, proposals, rates) work on your real account — ")}<b>{tx("no están disponibles en modo demo", "they are not available in demo mode")}</b>{tx(". Iniciá sesión con Facebook para usarlos.", ". Log in with Facebook to use them.")}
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
  const [busyAction, setBusyAction] = useState(null); // "refresh" | "duplicate" | null
  const [selectedIds, setSelectedIds] = useState(() => new Set()); // selección múltiple en la tabla
  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState("");
  const [clientInput, setClientInput] = useState("");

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
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    if (current?.id === id) {
      setCurrent(null);
      setView("list");
    }
  };

  const toggleSelected = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const removeSelected = async () => {
    if (!selectedIds.size) return;
    if (!window.confirm(tx(`¿Eliminar ${selectedIds.size} informe${selectedIds.size === 1 ? "" : "s"}? Sus links compartidos dejarán de funcionar.`, `Delete ${selectedIds.size} report${selectedIds.size === 1 ? "" : "s"}? Their share links will stop working.`))) return;
    setBusyAction("bulk-delete");
    try {
      let list = reports;
      for (const id of selectedIds) list = await deleteReport(id);
      setReports(list);
      setSelectedIds(new Set());
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyAction(null);
    }
  };

  const shareUrl = (r) => appUrl(`/r/${r.id}/${r.shareToken}`);

  // Actualiza las métricas del informe con los datos frescos del dashboard.
  const handleRefresh = async () => {
    if (!current) return;
    setBusyAction("refresh");
    setError(null);
    try {
      const fresh = (posts || []).map(toSnapshot);
      const newMetrics = (current.sources?.own || [])
        .map((p) => fresh.find((f) => f.id === p.id))
        .filter(Boolean)
        .map((f) => ({ id: f.id, ...f.metrics }));
      const updated = await refreshReport(current.id, newMetrics);
      setCurrent(updated);
      setReports((prev) => (prev || []).map((r) => (r.id === updated.id ? updated : r)));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyAction(null);
    }
  };

  // Genera la contraparte (completo ↔ onepager) con los mismos datos.
  const handleDuplicateAs = async () => {
    if (!current) return;
    setBusyAction("duplicate");
    setError(null);
    try {
      const clone = await duplicateReportAs(current.id);
      setReports((prev) => [clone, ...(prev || [])]);
      setCurrent(clone);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyAction(null);
    }
  };

  // Captura el documento tal cual se ve en pantalla como JPG — mas rapido
  // que el PDF (sin dialogo de impresion) para compartir algo "soft" y
  // liviano por WhatsApp/redes.
  const docRef = useRef(null);
  const handleCapture = async () => {
    if (!current || !docRef.current) return;
    setBusyAction("capture");
    setError(null);
    try {
      await captureDocAsJpg(docRef.current, current.name);
    } catch (e) {
      setError(tx("No se pudo capturar el informe como imagen.", "Could not capture the report as an image."));
    } finally {
      setBusyAction(null);
    }
  };

  // Genera (o regenera) el fondo decorativo con IA para un OnePager ya creado.
  const [bgStyle, setBgStyle] = useState("tech");
  const handleGenerateBackground = async () => {
    if (!current) return;
    setBusyAction("background");
    setError(null);
    try {
      const coverBackgroundUrl = await generateReportBackground(current.branding?.color, bgStyle);
      const updated = await updateReport(current.id, { coverBackgroundUrl });
      setCurrent(updated);
      setReports((prev) => (prev || []).map((r) => (r.id === updated.id ? updated : r)));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyAction(null);
    }
  };

  // Guarda el contenido editado (agregado/quitado de último momento) de un
  // informe ya creado: nombre, cliente, tipo y marca no se tocan.
  const handleSaveContentEdit = async (data) => {
    if (!current) return;
    setBusyAction("edit-content");
    setError(null);
    try {
      const updated = await updateReportSources(current.id, data.sources, data.accountSnapshot, {
        meanReach: stats?.meanReach || 0,
        avgER: stats?.avgEngagementRate || 0,
      });
      setCurrent(updated);
      setReports((prev) => (prev || []).map((r) => (r.id === updated.id ? updated : r)));
      setView("detail");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyAction(null);
    }
  };

  const startEditingName = () => {
    setNameInput(current.name || "");
    setClientInput(current.clientName || "");
    setEditingName(true);
  };

  const handleSaveNames = async () => {
    if (!nameInput.trim()) return;
    setBusyAction("rename");
    setError(null);
    try {
      const updated = await updateReport(current.id, { name: nameInput.trim(), clientName: clientInput.trim() });
      setCurrent(updated);
      setReports((prev) => (prev || []).map((r) => (r.id === updated.id ? updated : r)));
      setEditingName(false);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyAction(null);
    }
  };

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

  // ---- EDIT CONTENT VIEW: agregar/quitar contenido de un informe ya creado ----
  if (view === "edit-content" && current) {
    return (
      <div className="space-y-4">
        <button onClick={() => setView("detail")} className="text-xs font-semibold text-slate-500 hover:text-slate-700">
          ← {tx("Volver al informe", "Back to report")}
        </button>
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">{tx("Editar contenido del informe", "Edit report content")}</h2>
          <p className="mt-1 text-sm text-slate-600">
            {tx("Agregá o quitá publicaciones, enlaces externos o campañas de ", "Add or remove posts, external links or campaigns from ")}<b>{current.name}</b>{tx(". El nombre, cliente, tipo y personalización de marca no cambian.", ". The name, client, type and brand customization stay the same.")}
          </p>
        </div>
        {error && <div className="rounded-lg bg-quemada/10 p-3 text-sm text-quemada">{error}</div>}
        <ReportsWizardStep2
          initialData={{ sources: current.sources, accountSnapshot: current.accountSnapshot }}
          posts={(posts || []).map(toSnapshot)}
          profile={profile}
          submitLabel={tx("Guardar cambios", "Save changes")}
          onCancel={() => setView("detail")}
          onSave={handleSaveContentEdit}
        />
      </div>
    );
  }

  // ---- DETAIL VIEW ----
  if (view === "detail" && current) {
    const counterpart = current.type === "onepager" ? tx("Informe completo", "Full report") : "OnePager";
    return (
      <div className="space-y-4">
        <button onClick={() => setView("list")} className="text-xs font-semibold text-slate-500 hover:text-slate-700">
          ← {tx("Volver a reportes", "Back to reports")}
        </button>

        {editingName ? (
          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-accent/30 bg-accent/5 p-3">
            <input
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder={tx("Nombre del informe", "Report name")}
              className="min-w-48 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold"
              autoFocus
            />
            <input
              value={clientInput}
              onChange={(e) => setClientInput(e.target.value)}
              placeholder={tx("Cliente / marca (opcional)", "Client / brand (optional)")}
              className="min-w-40 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
            />
            <button
              onClick={handleSaveNames}
              disabled={busyAction !== null || !nameInput.trim()}
              className="flex items-center gap-1 rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-white hover:bg-accent-dark disabled:opacity-40"
            >
              {busyAction === "rename" ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />} {tx("Guardar", "Save")}
            </button>
            <button onClick={() => setEditingName(false)} disabled={busyAction !== null} className="flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50">
              <X size={13} /> {tx("Cancelar", "Cancel")}
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-extrabold text-slate-900">{current.name}</h2>
            {current.clientName && <span className="text-sm text-slate-500">· {current.clientName}</span>}
            <button onClick={startEditingName} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600" title={tx("Editar nombre / cliente", "Edit name / client")}>
              <Pencil size={13} />
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setView("edit-content")}
              disabled={busyAction !== null}
              className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-40"
              title={tx("Agregar o quitar publicaciones, enlaces externos o campañas de este informe", "Add or remove posts, external links or campaigns from this report")}
            >
              <ListPlus size={13} /> {tx("Editar contenido", "Edit content")}
            </button>
            <button
              onClick={handleRefresh}
              disabled={busyAction !== null}
              className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-40"
              title={tx("Vuelve a tomar las métricas actuales de tus publicaciones y regenera el análisis", "Re-pulls your posts' current metrics and regenerates the analysis")}
            >
              {busyAction === "refresh" ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />}
              {tx("Actualizar datos", "Refresh data")}
            </button>
            <button
              onClick={handleDuplicateAs}
              disabled={busyAction !== null}
              className="flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-white hover:bg-accent-dark disabled:opacity-40"
              title={tx(`Genera el ${counterpart} con los mismos datos de este informe`, `Generates the ${counterpart} with the same data as this report`)}
            >
              {busyAction === "duplicate" ? <Loader2 size={13} className="animate-spin" /> : <Zap size={13} />}
              {tx("Generar", "Generate")} {counterpart}
            </button>
            {current.type === "onepager" && (
              <>
                <select
                  value={bgStyle}
                  onChange={(e) => setBgStyle(e.target.value)}
                  disabled={busyAction !== null}
                  className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-semibold text-slate-600 disabled:opacity-40"
                  title={tx("Estilo del fondo de portada generado con IA", "Style of the AI-generated cover background")}
                >
                  <option value="tech">Tech</option>
                  <option value="gradient">{tx("Degradé", "Gradient")}</option>
                  <option value="geometric">{tx("Geométrico", "Geometric")}</option>
                </select>
                <button
                  onClick={handleGenerateBackground}
                  disabled={busyAction !== null}
                  className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-40"
                  title={tx("Genera una imagen de fondo abstracta para la portada (nunca dibuja datos, solo atmósfera)", "Generates an abstract background image for the cover (never draws data, just atmosphere)")}
                >
                  {busyAction === "background" ? (
                    <>
                      <Loader2 size={13} className="animate-spin" /> {tx("Generando (~20s)...", "Generating (~20s)...")}
                    </>
                  ) : (
                    <>
                      <Wand2 size={13} /> {current.coverBackgroundUrl ? tx("Regenerar fondo IA", "Regenerate AI background") : tx("Generar fondo con IA", "Generate AI background")}
                    </>
                  )}
                </button>
              </>
            )}
            <button
              onClick={() => navigator.clipboard?.writeText(shareUrl(current))}
              className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
              title={tx("Copiar el link compartible del reporte", "Copy the report's share link")}
            >
              <Link2 size={13} /> {tx("Copiar link", "Copy link")}
            </button>
            <button
              onClick={() => window.open(`${shareUrl(current)}?print=1`, "_blank")}
              className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
            >
              <Printer size={13} /> {tx("Descargar PDF", "Download PDF")}
            </button>
            <button
              onClick={handleCapture}
              disabled={busyAction !== null}
              className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-40"
              title={tx("Descarga una foto JPG del informe — más rápida que el PDF, ideal para compartir por WhatsApp", "Downloads a JPG image of the report — faster than the PDF, ideal for sharing on WhatsApp")}
            >
              {busyAction === "capture" ? <Loader2 size={13} className="animate-spin" /> : <Camera size={13} />}
              {tx("Capturar informe", "Capture report")}
            </button>
            <button
              onClick={() => remove(current.id)}
              className="flex items-center gap-1 rounded-lg border border-quemada/30 px-3 py-1.5 text-xs font-semibold text-quemada hover:bg-quemada/10"
            >
              <Trash2 size={13} /> {tx("Eliminar", "Delete")}
            </button>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <span className={`rounded-full px-2 py-0.5 font-semibold ${current.type === "completo" ? "bg-blue-100 text-blue-700" : "bg-purple-100 text-purple-700"}`}>
            {current.type === "completo" ? tx("Informe completo", "Full report") : "OnePager"}
          </span>
          {current.lastRefreshed && <span>{tx("Datos actualizados", "Data updated")}: {new Date(current.lastRefreshed).toLocaleString(locale(), { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</span>}
        </div>
        {error && <p className="text-sm text-quemada">⚠️ {error}</p>}
        {(busyAction === "background" || busyAction === "refresh") && (
          <p className="flex items-center gap-2 rounded-lg bg-accent/10 px-3 py-2 text-sm font-semibold text-accent-light">
            <Loader2 size={14} className="animate-spin" />
            {busyAction === "background"
              ? tx("Generando fondo con IA — esto tarda unos 20 segundos, no cierres esta pantalla...", "Generating AI background — this takes about 20 seconds, don't close this screen...")
              : tx("Actualizando métricas — si el informe tiene enlaces externos se re-consultan uno a uno, puede tardar hasta 1 minuto. No cierres esta pantalla...", "Refreshing metrics — if the report has external links they are re-fetched one by one, this can take up to 1 minute. Don't close this screen...")}
          </p>
        )}
        <div className="relative rounded-2xl bg-slate-100 p-6">
          {(busyAction === "background" || busyAction === "refresh") && (
            <div className="absolute inset-0 z-10 flex items-center justify-center rounded-2xl bg-white/70 backdrop-blur-sm">
              <div className="flex flex-col items-center gap-2 text-slate-500">
                <Loader2 size={28} className="animate-spin" />
                <span className="text-xs font-semibold">{busyAction === "background" ? tx("Generando fondo con IA...", "Generating AI background...") : tx("Actualizando métricas...", "Refreshing metrics...")}</span>
              </div>
            </div>
          )}
          <div ref={docRef}>
            {current.type === "onepager" ? <OnePagerView report={current} /> : <ReportView report={current} />}
          </div>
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
            <h2 className="text-2xl font-extrabold text-slate-900">{tx("Tus informes", "Your reports")} ⚡</h2>
            <p className="mt-1 text-sm text-slate-600">{tx("Crea, gestiona y descarga todos tus análisis profesionales.", "Create, manage and download all your professional analyses.")}</p>
          </div>
          <div className="relative">
            <button onClick={() => setView("wizard")} className="flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:bg-accent-dark">
              <Plus size={16} /> {tx("Crear informe", "Create report")}
            </button>
          </div>
        </div>

        {/* KPI Stats */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <div className="text-2xl font-extrabold text-slate-900">{stats_data.completos}</div>
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{tx("Informes completos", "Full reports")}</div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <div className="text-2xl font-extrabold text-slate-900">{stats_data.onepagers}</div>
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Onepagers</div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <div className="text-2xl font-extrabold text-slate-900">{stats_data.borradores}</div>
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{tx("Borradores", "Drafts")}</div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <div className="text-2xl font-extrabold text-slate-900">{stats_data.descargas}</div>
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{tx("Descargas", "Downloads")}</div>
          </div>
        </div>

        {/* Filtros */}
        <div className="flex flex-wrap gap-3 items-center">
          <div className="flex-1 min-w-64 relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={tx("Buscar informes...", "Search reports...")}
              className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm"
            />
          </div>
          <select value={filterType} onChange={(e) => setFilterType(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
            <option value="all">{tx("Todos los tipos", "All types")}</option>
            <option value="completo">{tx("Informe completo", "Full report")}</option>
            <option value="onepager">OnePager</option>
          </select>
          <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
            <option value="recent">{tx("Más recientes primero", "Most recent first")}</option>
            <option value="name">A-Z</option>
          </select>
        </div>

        {error && <p className="text-sm text-quemada">⚠️ {error}</p>}

        {/* Barra de selección múltiple */}
        {selectedIds.size > 0 && (
          <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-4 py-2">
            <span className="text-sm font-semibold text-slate-700">{tx(`${selectedIds.size} seleccionado${selectedIds.size === 1 ? "" : "s"}`, `${selectedIds.size} selected`)}</span>
            <div className="flex items-center gap-3">
              <button onClick={() => setSelectedIds(new Set())} className="text-xs font-semibold text-slate-500 hover:text-slate-700">
                {tx("Deseleccionar", "Deselect")}
              </button>
              <button
                onClick={removeSelected}
                disabled={busyAction !== null}
                className="flex items-center gap-1.5 rounded-lg border border-quemada/30 px-3 py-1.5 text-xs font-semibold text-quemada hover:bg-quemada/10 disabled:opacity-40"
              >
                {busyAction === "bulk-delete" ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
                {tx("Eliminar seleccionados", "Delete selected")}
              </button>
            </div>
          </div>
        )}

        {/* Tabla de reportes */}
        {reports === null ? (
          <div className="flex justify-center py-10">{tx("Cargando...", "Loading...")}</div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center">
            <p className="text-sm font-semibold text-slate-600">{tx("No hay reportes", "No reports")}</p>
            <p className="text-xs text-slate-500">{tx('Crea tu primer informe haciendo click en "+ Crear informe"', 'Create your first report by clicking "+ Create report"')}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50">
                  <th className="w-10 px-4 py-2">
                    <input
                      type="checkbox"
                      className="accent-accent cursor-pointer"
                      checked={filtered.length > 0 && filtered.every((r) => selectedIds.has(r.id))}
                      onChange={(e) => setSelectedIds(e.target.checked ? new Set(filtered.map((r) => r.id)) : new Set())}
                      title={tx("Seleccionar todos", "Select all")}
                    />
                  </th>
                  <th className="px-4 py-2 text-left font-semibold text-slate-600">{tx("Nombre", "Name")}</th>
                  <th className="px-4 py-2 text-left font-semibold text-slate-600">{tx("Tipo", "Type")}</th>
                  <th className="px-4 py-2 text-left font-semibold text-slate-600">{tx("Cliente", "Client")}</th>
                  <th className="px-4 py-2 text-left font-semibold text-slate-600">{tx("Período", "Period")}</th>
                  <th className="px-4 py-2 text-left font-semibold text-slate-600">{tx("Fecha", "Date")}</th>
                  <th className="px-4 py-2 text-left font-semibold text-slate-600">{tx("Acciones", "Actions")}</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr key={r.id} className={`border-b border-slate-100 hover:bg-slate-50 ${selectedIds.has(r.id) ? "bg-accent/5" : ""}`}>
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        className="accent-accent cursor-pointer"
                        checked={selectedIds.has(r.id)}
                        onChange={() => toggleSelected(r.id)}
                      />
                    </td>
                    <td className="px-4 py-3">
                      <button onClick={() => { setCurrent(r); setView("detail"); }} className="font-semibold text-slate-900 hover:text-accent">
                        {r.name}
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2 py-1 text-xs font-semibold ${r.type === "completo" ? "bg-blue-100 text-blue-700" : "bg-purple-100 text-purple-700"}`}>
                        {r.type === "completo" ? tx("Completo", "Full") : "OnePager"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{r.clientName || "-"}</td>
                    <td className="px-4 py-3 text-slate-600">{r.dateRange?.from ? `${fmtDate(r.dateRange.from)} → ${fmtDate(r.dateRange.to)}` : tx("Historial completo", "Full history")}</td>
                    <td className="px-4 py-3 text-slate-600">{fmtDate(r.createdAt)}</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <button onClick={() => { setCurrent(r); setView("detail"); }} title={tx("Ver", "View")} className="text-slate-400 hover:text-slate-600">
                          <Eye size={16} />
                        </button>
                        <button onClick={() => navigator.clipboard?.writeText(shareUrl(r))} title={tx("Copiar link", "Copy link")} className="text-slate-400 hover:text-slate-600">
                          <Download size={16} />
                        </button>
                        <button onClick={() => remove(r.id)} title={tx("Eliminar", "Delete")} className="text-slate-400 hover:text-quemada">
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
