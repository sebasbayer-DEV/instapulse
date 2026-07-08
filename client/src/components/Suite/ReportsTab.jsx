// MODULO 1+2 — Pestaña "Reportes": lista, wizard multi-paso, y detalle con link
// compartible + PDF. Recibe los posts ya cargados del dashboard.
import { useEffect, useMemo, useState } from "react";
import { Plus, Trash2, Link2, Printer, FileText, Loader2, ArrowLeft, Receipt, Check, Upload, X } from "lucide-react";
import { getReports, deleteReport, getBranding, saveBranding } from "../../lib/suiteApi.js";
import ReportView from "./ReportView.jsx";
import ReportsWizardContainer from "./ReportsWizardContainer.jsx";
import { fmtNum } from "../../lib/money.js";

const FMT_LABEL = { REELS: "Reels", FEED: "Post", CAROUSEL_ALBUM: "Carrusel", IGTV: "Video", STORY: "Historia" };
const fmtDate = (iso) => (iso ? new Date(iso).toLocaleDateString("es-CO", { day: "2-digit", month: "short" }) : "-");

// Convierte un post del analisis del dashboard al snapshot del reporte.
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
      Los módulos de la suite (reportes, cobros, propuestas, tarifas) trabajan sobre tu cuenta real —{" "}
      <b>no están disponibles en modo demo</b>. Iniciá sesión con Facebook para usarlos.
    </div>
  );
}

// ---- Editor de branding compartido (logo, color, nombre) ----
function BrandingEditor({ branding, onChange }) {
  const [saving, setSaving] = useState(false);

  const save = async (patch) => {
    setSaving(true);
    try {
      onChange(await saveBranding(patch));
    } finally {
      setSaving(false);
    }
  };

  const onLogo = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 500_000) {
      alert("El logo debe pesar menos de 500KB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => save({ logoDataUrl: reader.result });
    reader.readAsDataURL(file);
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-xs font-bold uppercase tracking-wide text-slate-500">Branding de tus documentos</span>
        {saving && <Loader2 size={13} className="animate-spin text-slate-400" />}
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <label className="flex cursor-pointer items-center gap-2">
          {branding?.logoDataUrl ? (
            <img src={branding.logoDataUrl} alt="logo" className="h-11 w-11 rounded-lg border border-slate-200 bg-white object-contain" />
          ) : (
            <span className="flex h-11 w-11 items-center justify-center rounded-lg border border-dashed border-slate-300 text-slate-400">
              <Upload size={16} />
            </span>
          )}
          <span className="text-xs font-semibold text-accent-light hover:underline">{branding?.logoDataUrl ? "Cambiar logo" : "Subir logo"}</span>
          <input type="file" accept="image/*" className="hidden" onChange={onLogo} />
        </label>
        {branding?.logoDataUrl && (
          <button onClick={() => save({ logoDataUrl: null })} className="text-xs text-slate-400 hover:text-quemada">Quitar</button>
        )}
        <label className="flex items-center gap-2 text-xs font-semibold text-slate-600">
          Color
          <input type="color" value={branding?.color || "#1e40af"} onChange={(e) => save({ color: e.target.value })} className="h-8 w-12 cursor-pointer rounded border border-slate-300 bg-white" />
        </label>
        <input
          defaultValue={branding?.agencyName || ""}
          onBlur={(e) => e.target.value !== (branding?.agencyName || "") && save({ agencyName: e.target.value })}
          placeholder="Nombre de tu agencia o marca personal"
          className="min-w-52 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400"
        />
      </div>
      <p className="mt-2 text-[10px] text-slate-400">Se aplica a reportes, propuestas y cuentas de cobro. Se guarda automáticamente.</p>
    </div>
  );
}

// ---- Formulario de publicaciones externas (metricas publicas, manual) ----
function ExternalPostForm({ onAdd }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ url: "", type: "reel", accountName: "", likes: "", comments: "", views: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const post = await addExternalPost({
        url: form.url,
        type: form.type,
        accountName: form.accountName,
        metrics: { likes: Number(form.likes) || 0, comments: Number(form.comments) || 0, views: Number(form.views) || 0 },
      });
      onAdd(post);
      setForm({ url: "", type: "reel", accountName: "", likes: "", comments: "", views: "" });
      setOpen(false);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className="flex items-center gap-1.5 text-xs font-semibold text-accent-light hover:underline">
        <Plus size={14} /> Agregar publicación externa (de otra cuenta)
      </button>
    );
  }
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-xs font-bold text-slate-700">Publicación externa</span>
        <button onClick={() => setOpen(false)} className="text-slate-400 hover:text-slate-600"><X size={14} /></button>
      </div>
      <p className="mb-3 text-[11px] leading-relaxed text-slate-500">
        Para posts de otras cuentas solo existen las <b>métricas públicas</b> (likes, comentarios y views en reels) — el alcance y los
        guardados son privados del dueño. Copiá los números visibles en Instagram:
      </p>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <input value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} placeholder="https://www.instagram.com/reel/…" className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm sm:col-span-2" />
        <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
          <option value="reel">Reel</option>
          <option value="post">Post</option>
          <option value="carrusel">Carrusel</option>
          <option value="historia">Historia</option>
        </select>
        <input value={form.accountName} onChange={(e) => setForm({ ...form, accountName: e.target.value.replace(/^@/, "") })} placeholder="usuario de la cuenta (opcional)" className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" />
        <input value={form.likes} onChange={(e) => setForm({ ...form, likes: e.target.value })} placeholder="Likes" type="number" min="0" className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" />
        <input value={form.comments} onChange={(e) => setForm({ ...form, comments: e.target.value })} placeholder="Comentarios" type="number" min="0" className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" />
        <input value={form.views} onChange={(e) => setForm({ ...form, views: e.target.value })} placeholder="Views (solo reels)" type="number" min="0" className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" />
      </div>
      {error && <p className="mt-2 text-xs text-quemada">⚠️ {error}</p>}
      <button onClick={submit} disabled={busy || !form.url.trim()} className="mt-3 rounded-lg bg-accent px-3.5 py-2 text-xs font-semibold text-white hover:bg-accent-dark disabled:opacity-40">
        {busy ? "Validando…" : "Agregar al reporte"}
      </button>
    </div>
  );
}

export default function ReportsTab({ posts, profile, stats, isDemo, onCreateInvoiceFromReport }) {
  const [view, setView] = useState("list"); // list | detail
  const [reports, setReports] = useState(null);
  const [branding, setBranding] = useState(null);
  const [current, setCurrent] = useState(null);
  const [error, setError] = useState(null);
  const [wizardOpen, setWizardOpen] = useState(false);

  useEffect(() => {
    if (isDemo) return;
    Promise.all([getReports(), getBranding()])
      .then(([r, b]) => {
        setReports(r);
        setBranding(b);
      })
      .catch((e) => setError(e.message));
  }, [isDemo]);

  const visiblePosts = useMemo(() => {
    let list = posts || [];
    if (from) list = list.filter((p) => new Date(p.timestamp) >= new Date(from));
    if (to) list = list.filter((p) => new Date(p.timestamp) <= new Date(`${to}T23:59:59`));
    return list;
  }, [posts, from, to]);

  if (isDemo) return <DemoNotice />;

  const handleWizardClose = () => {
    setWizardOpen(false);
  };

  const handleWizardSuccess = (report) => {
    setReports([report, ...(reports || [])]);
    setCurrent(report);
    setView("detail");
    setWizardOpen(false);
  };

  const remove = async (id) => {
    setReports(await deleteReport(id));
    setView("list");
    setCurrent(null);
  };

  const shareUrl = (r) => `${window.location.origin}/r/${r.id}/${r.shareToken}`;

  // ---- Lista ----
  if (view === "list") {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">Reportes para clientes</h2>
            <p className="text-sm text-slate-600">Informes profesionales de campaña, listos para presentar a una marca.</p>
          </div>
          <button onClick={() => setWizardOpen(true)} className="flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-sm font-semibold text-white hover:bg-accent-dark">
            <Plus size={15} /> Crear informe
          </button>
        </div>
        {error && <p className="text-sm text-quemada">⚠️ {error}</p>}
        {reports === null ? (
          <div className="flex justify-center py-10"><Loader2 size={22} className="animate-spin text-slate-400" /></div>
        ) : reports.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center">
            <FileText size={28} className="mx-auto text-slate-300" />
            <p className="mt-2 text-sm font-semibold text-slate-600">Todavía no tenés reportes</p>
            <p className="text-xs text-slate-500">Creá el primero: seleccioná publicaciones y generá un informe con tu marca.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {reports.map((r) => (
              <button key={r.id} onClick={() => { setCurrent(r); setView("detail"); }} className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-accent/40">
                <div className="min-w-0">
                  <div className="truncate text-sm font-bold text-slate-900">{r.name}</div>
                  <div className="text-xs text-slate-500">
                    {r.clientName && `${r.clientName} · `}{(r.sources?.own?.length || 0) + (r.sources?.external?.length || 0)} publicaciones · {fmtNum(r.aggregates?.totalReach)} alcance · {fmtDate(r.createdAt)}
                  </div>
                </div>
                <FileText size={16} className="shrink-0 text-slate-400" />
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  // ---- Detalle ----
  if (view === "detail" && current) {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button onClick={() => setView("list")} className="flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-700">
            <ArrowLeft size={13} /> Volver a reportes
          </button>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => { navigator.clipboard?.writeText(shareUrl(current)); }}
              className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
              title="Copiar el link compartible del reporte"
            >
              <Link2 size={13} /> Copiar link
            </button>
            <button onClick={() => window.open(`${shareUrl(current)}?print=1`, "_blank")} className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50">
              <Printer size={13} /> Descargar PDF
            </button>
            {onCreateInvoiceFromReport && (
              <button onClick={() => onCreateInvoiceFromReport(current)} className="flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-white hover:bg-accent-dark">
                <Receipt size={13} /> Generar cuenta de cobro
              </button>
            )}
            <button onClick={() => remove(current.id)} className="flex items-center gap-1 rounded-lg border border-quemada/30 px-3 py-1.5 text-xs font-semibold text-quemada hover:bg-quemada/10">
              <Trash2 size={13} /> Eliminar
            </button>
          </div>
        </div>
        <div className="rounded-2xl bg-slate-100 p-3 sm:p-6">
          <ReportView report={current} />
        </div>
      </div>
    );
  }

  // Wizard siempre disponible
  return (
    <>
      {/* Vista "list" por default */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">Reportes para clientes</h2>
            <p className="text-sm text-slate-600">Informes profesionales de campaña, listos para presentar a una marca.</p>
          </div>
          <button onClick={() => setWizardOpen(true)} className="flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-sm font-semibold text-white hover:bg-accent-dark">
            <Plus size={15} /> Crear informe
          </button>
        </div>
        {error && <p className="text-sm text-quemada">⚠️ {error}</p>}
        {reports === null ? (
          <div className="flex justify-center py-10"><Loader2 size={22} className="animate-spin text-slate-400" /></div>
        ) : reports.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center">
            <FileText size={28} className="mx-auto text-slate-300" />
            <p className="mt-2 text-sm font-semibold text-slate-600">Todavía no tenés reportes</p>
            <p className="text-xs text-slate-500">Creá el primero: seleccioná publicaciones y generá un informe con tu marca.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {reports.map((r) => (
              <button key={r.id} onClick={() => { setCurrent(r); setView("detail"); }} className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-accent/40">
                <div className="min-w-0">
                  <div className="truncate text-sm font-bold text-slate-900">{r.name}</div>
                  <div className="text-xs text-slate-500">
                    {r.clientName && `${r.clientName} · `}{(r.sources?.own?.length || 0) + (r.sources?.external?.length || 0)} publicaciones · {fmtNum(r.aggregates?.totalReach)} alcance · {fmtDate(r.createdAt)}
                  </div>
                </div>
                <FileText size={16} className="shrink-0 text-slate-400" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Wizard modal */}
      {wizardOpen && (
        <ReportsWizardContainer
          posts={posts?.map(toSnapshot) || []}
          onClose={handleWizardClose}
          onSuccess={handleWizardSuccess}
        />
      )}
    </>
  );
}
