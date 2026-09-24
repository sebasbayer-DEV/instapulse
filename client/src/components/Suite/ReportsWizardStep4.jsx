// Wizard Paso 2 (de 2): Personaliza tu informe — tipo, metadatos, marca
// (logo del cliente + color) y qué secciones incluir, con vista previa en vivo.
//
// Honestidad sobre qué queda realmente conectado hoy:
//  - Logo del cliente + Color principal + Tipografía → se aplican de verdad
//    al documento generado (branding real, no cosmético de esta pantalla).
//  - "Recomendaciones IA" y "Comparativo" → apagan/prenden secciones reales
//    del informe (conclusiones y el gráfico de comparación ya existían).
//  - "Análisis de audiencia" y "Benchmark" → todavía no hay esa data
//    conectada a los reportes, quedan marcadas "Próximamente" y solo se
//    guarda la preferencia para cuando se construya esa parte.
import { useMemo, useState } from "react";
import { Loader2, FileText, Zap, ChevronLeft, ArrowRight, Upload, X, Sun, Moon, Type, Trophy, Users, TrendingUp, Sparkles, Check, Info, Wand2, RefreshCw } from "lucide-react";
import { generateReportBackground } from "../../lib/suiteApi.js";

const BG_STYLES = [
  { value: "tech", label: "Tech" },
  { value: "gradient", label: "Degradé" },
  { value: "geometric", label: "Geométrico" },
];

// Los dos primeros son los de marca (manual v1); el resto queda porque los
// documentos se le entregan a clientes que pueden pedir su propio color.
const COLOR_PRESETS = [
  { value: "#202124", label: "Carbón (marca)" },
  { value: "#E8A33D", label: "Ámbar (marca)" },
  { value: "#1e40af", label: "Azul" },
  { value: "#06b6d4", label: "Cian" },
  { value: "#10b981", label: "Verde" },
  { value: "#ef4444", label: "Rojo" },
  { value: "#7c3aed", label: "Morado" },
];

const FONT_OPTIONS = [
  { value: "inter", label: "Inter", desc: "Moderna · Limpia · Profesional", stack: "'Inter', system-ui, sans-serif" },
  { value: "georgia", label: "Georgia", desc: "Clásica · Editorial · Seria", stack: "Georgia, 'Times New Roman', serif" },
  { value: "arial", label: "Arial", desc: "Neutra · Corporativa · Universal", stack: "Arial, Helvetica, sans-serif" },
];

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const defaultReportName = () => {
  const now = new Date();
  const month = MONTHS[now.getMonth()];
  return `Informe de Instagram - ${month.charAt(0).toUpperCase() + month.slice(1)} ${now.getFullYear()}`;
};

function ToggleCard({ icon: Icon, iconTone, title, desc, checked, onChange, comingSoon }) {
  return (
    <label className={`relative flex cursor-pointer flex-col gap-2 rounded-xl border-2 p-3.5 transition ${checked ? "border-accent bg-accent/5" : "border-slate-200 hover:border-slate-300"}`}>
      <div className="flex items-start justify-between">
        <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${iconTone}`}>
          <Icon size={16} />
        </span>
        <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4 accent-accent" />
      </div>
      <div>
        <div className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
          {title}
          {comingSoon && <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-slate-500">Próximamente</span>}
        </div>
        <p className="mt-0.5 text-[11px] leading-snug text-slate-500">{desc}</p>
      </div>
    </label>
  );
}

export default function ReportsWizardStep4({ initialData, onBack, onFinish, loading }) {
  const [type, setType] = useState(initialData?.type || "completo");
  const [name, setName] = useState(initialData?.name || defaultReportName());
  const [clientName, setClientName] = useState(initialData?.clientName || "");
  const [primaryColor, setPrimaryColor] = useState(initialData?.primaryColor || "#202124");
  const [clientLogoDataUrl, setClientLogoDataUrl] = useState(initialData?.clientLogoDataUrl || null);
  const [fontFamily, setFontFamily] = useState(initialData?.fontFamily || "inter");
  const [theme, setTheme] = useState(initialData?.theme || "light");
  const [logoError, setLogoError] = useState(null);

  const [coverBackgroundUrl, setCoverBackgroundUrl] = useState(initialData?.coverBackgroundUrl || null);
  const [coverImageDataUrl, setCoverImageDataUrl] = useState(initialData?.coverImageDataUrl || null);
  const [bgStyle, setBgStyle] = useState("tech");
  const [generatingBg, setGeneratingBg] = useState(false);
  const [bgError, setBgError] = useState(null);
  const [coverImageError, setCoverImageError] = useState(null);

  const [includeAI, setIncludeAI] = useState(initialData?.includeAI !== false);
  const [includeAudience, setIncludeAudience] = useState(initialData?.includeAudience !== false);
  const [includeComparative, setIncludeComparative] = useState(initialData?.includeComparative !== false);
  const [includeBenchmark, setIncludeBenchmark] = useState(initialData?.includeBenchmark !== false);

  const handleLogoFile = (file) => {
    if (!file) return;
    setLogoError(null);
    if (!["image/png", "image/jpeg", "image/jpg", "image/svg+xml"].includes(file.type)) {
      setLogoError("Formato no soportado — usá PNG, JPG o SVG.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setLogoError("El archivo pesa más de 2MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setClientLogoDataUrl(reader.result);
    reader.onerror = () => setLogoError("No se pudo leer el archivo.");
    reader.readAsDataURL(file);
  };

  const handleCoverImageFile = (file) => {
    if (!file) return;
    setCoverImageError(null);
    if (!["image/png", "image/jpeg", "image/jpg", "image/webp"].includes(file.type)) {
      setCoverImageError("Formato no soportado — usá PNG, JPG o WebP.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setCoverImageError("El archivo pesa más de 5MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setCoverImageDataUrl(reader.result);
    reader.onerror = () => setCoverImageError("No se pudo leer el archivo.");
    reader.readAsDataURL(file);
  };

  const handleGenerateBackground = async () => {
    setGeneratingBg(true);
    setBgError(null);
    try {
      setCoverBackgroundUrl(await generateReportBackground(primaryColor, bgStyle));
    } catch (err) {
      setBgError(err.message);
    } finally {
      setGeneratingBg(false);
    }
  };

  const handleFinish = () => {
    onFinish({
      type,
      name: name.trim(),
      clientName: clientName.trim(),
      primaryColor,
      clientLogoDataUrl,
      coverBackgroundUrl,
      coverImageDataUrl,
      fontFamily,
      theme,
      includeAI,
      includeAudience,
      includeComparative,
      includeBenchmark,
    });
  };

  const ownCount = initialData?.sources?.own?.length || 0;
  const externalCount = initialData?.sources?.external?.length || 0;
  const campaignsCount = initialData?.sources?.campaigns?.length || 0;

  const periodText = useMemo(() => {
    const { from, to } = initialData?.dateRange || {};
    if (!from) return "Historial completo";
    const fmt = (iso) => new Date(iso).toLocaleDateString("es-CO", { day: "2-digit", month: "short", year: "numeric" });
    return from === to || !to ? fmt(from) : `${fmt(from)} — ${fmt(to)}`;
  }, [initialData?.dateRange]);

  const previewChecklist = useMemo(
    () =>
      [
        "Resumen ejecutivo",
        type === "completo" && "Métricas y gráficos detallados",
        includeComparative && ownCount > 1 && "Comparación entre publicaciones",
        ownCount > 0 && "Detalle por publicación",
        externalCount > 0 && "Publicaciones externas por creador",
        campaignsCount > 0 && "Campañas digitales",
        includeAI && "Conclusiones y recomendaciones",
        includeAudience && "Análisis de audiencia (próximamente)",
        includeBenchmark && "Benchmark vs. industria (próximamente)",
      ].filter(Boolean),
    [type, includeComparative, includeAI, includeAudience, includeBenchmark, ownCount, externalCount, campaignsCount]
  );

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      {/* ---- Formulario ---- */}
      <div className="space-y-7 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
        {/* 1. Tipo de documento */}
        <div className="space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">1. Tipo de documento</h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              onClick={() => setType("completo")}
              className={`rounded-xl border-2 p-4 text-left transition ${type === "completo" ? "border-accent bg-accent/5" : "border-slate-200 hover:border-slate-300"}`}
            >
              <div className="mb-1 flex items-center gap-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent/10 text-accent-light">
                  <FileText size={17} />
                </span>
                <span className="text-sm font-bold text-slate-900">Informe Completo</span>
                {type === "completo" && <span className="rounded-full bg-accent/10 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-accent-light">Recomendado</span>}
              </div>
              <p className="text-[11px] text-slate-500">15-30 páginas con análisis profundo, insights y recomendaciones.</p>
            </button>
            <button
              onClick={() => setType("onepager")}
              className={`rounded-xl border-2 p-4 text-left transition ${type === "onepager" ? "border-accent bg-accent/5" : "border-slate-200 hover:border-slate-300"}`}
            >
              <div className="mb-1 flex items-center gap-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-ambar/10 text-ambar-dark">
                  <Zap size={17} />
                </span>
                <span className="text-sm font-bold text-slate-900">OnePager</span>
              </div>
              <p className="text-[11px] text-slate-500">1 página resumen ejecutivo con lo más importante.</p>
            </button>
          </div>
        </div>

        {/* 2. Información general */}
        <div className="space-y-3 border-t border-slate-100 pt-6">
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">2. Información general</h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-600">Nombre del informe *</label>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej. Informe de Instagram - Julio 2026" className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-600">Cliente / Marca (opcional)</label>
              <input value={clientName} onChange={(e) => setClientName(e.target.value)} placeholder="Ej. Marca XYZ SAS" className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-600">Período del análisis</label>
              <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-sm text-slate-600">
                {periodText}
              </div>
              <p className="text-[10px] text-slate-400">Calculado a partir de las publicaciones que elegiste en el paso anterior.</p>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-600">Idioma del informe</label>
              <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-sm text-slate-600">
                Español
              </div>
              <p className="text-[10px] text-slate-400">Más idiomas, próximamente.</p>
            </div>
          </div>
        </div>

        {/* 3. Personaliza la plantilla */}
        <div className="space-y-4 border-t border-slate-100 pt-6">
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">3. Personaliza la plantilla</h3>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            {/* Logo del cliente */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-600">Logo del cliente</label>
              {clientLogoDataUrl ? (
                <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <img src={clientLogoDataUrl} alt="" className="h-12 w-12 rounded-lg border border-slate-200 bg-white object-contain p-1" />
                  <div className="min-w-0 flex-1 text-xs text-slate-500">Logo cargado</div>
                  <button onClick={() => setClientLogoDataUrl(null)} className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-quemada">
                    <X size={15} />
                  </button>
                </div>
              ) : (
                <label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 py-6 text-center hover:border-accent/40 hover:bg-accent/5">
                  <Upload size={18} className="text-slate-400" />
                  <span className="text-xs font-semibold text-accent-light">Subir logo</span>
                  <span className="text-[10px] text-slate-400">PNG, JPG o SVG · Máx. 2MB</span>
                  <input type="file" accept="image/png,image/jpeg,image/jpg,image/svg+xml" className="hidden" onChange={(e) => handleLogoFile(e.target.files?.[0])} />
                </label>
              )}
              {logoError && <p className="text-[11px] text-quemada">{logoError}</p>}
            </div>

            {/* Color principal */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-600">Color principal</label>
              <div className="flex flex-wrap items-center gap-2">
                {COLOR_PRESETS.map((c) => (
                  <button
                    key={c.value}
                    onClick={() => setPrimaryColor(c.value)}
                    title={c.label}
                    className="flex h-8 w-8 items-center justify-center rounded-full ring-offset-2 transition"
                    style={{ background: c.value, boxShadow: primaryColor === c.value ? `0 0 0 2px white, 0 0 0 4px ${c.value}` : "none" }}
                  >
                    {primaryColor === c.value && <Check size={14} className="text-white" strokeWidth={3} />}
                  </button>
                ))}
                <label className="relative flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-2 border-dashed border-slate-300 text-slate-400 hover:border-slate-400">
                  +
                  <input type="color" value={primaryColor} onChange={(e) => setPrimaryColor(e.target.value)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
                </label>
              </div>
              <div className="mt-1.5 flex items-center gap-2">
                <span className="h-6 w-6 shrink-0 rounded border border-slate-200" style={{ background: primaryColor }} />
                <input value={primaryColor} onChange={(e) => setPrimaryColor(e.target.value)} className="w-28 rounded-lg border border-slate-300 bg-slate-50 px-2 py-1 font-mono text-xs uppercase" />
              </div>
            </div>
          </div>

          {/* Fondo de portada con IA */}
          <div className="space-y-2 border-t border-slate-100 pt-4">
            <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
              <Wand2 size={13} /> Fondo de portada con IA (opcional)
            </label>
            <p className="text-[10px] text-slate-400">
              Genera una imagen decorativa abstracta para la portada del OnePager. Nunca dibuja tus datos — los números siempre van encima como texto real.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {BG_STYLES.map((s) => (
                <button
                  key={s.value}
                  onClick={() => setBgStyle(s.value)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${bgStyle === s.value ? "bg-accent text-white" : "border border-slate-300 bg-white text-slate-600 hover:bg-slate-50"}`}
                >
                  {s.label}
                </button>
              ))}
              <button
                onClick={handleGenerateBackground}
                disabled={generatingBg}
                className="flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-white hover:bg-accent-dark disabled:opacity-40"
              >
                {generatingBg ? (
                  <>
                    <Loader2 size={13} className="animate-spin" /> Generando (~20s)...
                  </>
                ) : coverBackgroundUrl ? (
                  <>
                    <RefreshCw size={13} /> Regenerar
                  </>
                ) : (
                  <>
                    <Wand2 size={13} /> Generar fondo con IA
                  </>
                )}
              </button>
            </div>
            {bgError && <p className="text-[11px] text-quemada">{bgError}</p>}
            {coverBackgroundUrl && (
              <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 p-2">
                <img src={coverBackgroundUrl} alt="" className="h-16 w-16 rounded-lg object-cover" />
                <div className="min-w-0 flex-1 text-xs text-slate-500">Fondo generado — se ve en la vista previa</div>
                <button onClick={() => setCoverBackgroundUrl(null)} className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-quemada">
                  <X size={15} />
                </button>
              </div>
            )}
          </div>

          {/* Portada personalizada */}
          <div className="space-y-2 border-t border-slate-100 pt-4">
            <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
              <Upload size={13} /> Portada personalizada (opcional)
            </label>
            <p className="text-[10px] text-slate-400">
              Sube tu propia imagen para la portada del informe. Se mostrará como fondo principal.
            </p>
            {coverImageDataUrl ? (
              <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                <img src={coverImageDataUrl} alt="" className="h-20 w-20 rounded-lg object-cover" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-slate-900">Portada cargada</p>
                  <p className="text-[10px] text-slate-500 mt-0.5">Se mostrará en la vista previa</p>
                </div>
                <button onClick={() => setCoverImageDataUrl(null)} className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-quemada">
                  <X size={15} />
                </button>
              </div>
            ) : (
              <label className="block cursor-pointer rounded-lg border-2 border-dashed border-slate-300 bg-slate-50/50 p-4 text-center hover:border-accent hover:bg-accent/5 transition">
                <div className="flex flex-col items-center gap-1.5">
                  <Upload size={20} className="text-slate-400" />
                  <span className="text-xs font-semibold text-slate-900">Arrastra una imagen o haz click</span>
                  <span className="text-[10px] text-slate-500">JPG, PNG o WebP — máx 5MB</span>
                </div>
                <input type="file" onChange={(e) => handleCoverImageFile(e.target.files?.[0])} className="hidden" accept="image/*" />
              </label>
            )}
            {coverImageError && <p className="text-[11px] text-quemada">{coverImageError}</p>}
          </div>

          <div className="grid grid-cols-1 gap-5 border-t border-slate-100 pt-4 sm:grid-cols-2">
            {/* Tipografía */}
            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                <Type size={13} /> Tipografía
              </label>
              <select value={fontFamily} onChange={(e) => setFontFamily(e.target.value)} className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm">
                {FONT_OPTIONS.map((f) => (
                  <option key={f.value} value={f.value}>{f.label}</option>
                ))}
              </select>
              <p className="text-[10px] text-slate-400">{FONT_OPTIONS.find((f) => f.value === fontFamily)?.desc}</p>
            </div>

            {/* Tema */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-600">Tema</label>
              <div className="flex gap-2">
                <button
                  onClick={() => setTheme("light")}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg border-2 py-2 text-xs font-semibold transition ${theme === "light" ? "border-accent bg-accent/5 text-slate-900" : "border-slate-200 text-slate-500 hover:border-slate-300"}`}
                >
                  <Sun size={14} /> Claro
                </button>
                <button
                  onClick={() => setTheme("dark")}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg border-2 py-2 text-xs font-semibold transition ${theme === "dark" ? "border-accent bg-accent/5 text-slate-900" : "border-slate-200 text-slate-500 hover:border-slate-300"}`}
                >
                  <Moon size={14} /> Oscuro
                </button>
              </div>
              <p className="text-[10px] text-slate-400">Aplica al fondo y las tarjetas del OnePager (el Informe Completo por ahora sigue siempre en claro).</p>
            </div>
          </div>
        </div>

        {/* 4. Incluir en el informe */}
        <div className="space-y-3 border-t border-slate-100 pt-6">
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">4. Incluir en el informe</h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <ToggleCard icon={Sparkles} iconTone="bg-accent/10 text-accent-light" title="Recomendaciones IA" desc="Conclusiones y sugerencias accionables basadas en tus datos." checked={includeAI} onChange={setIncludeAI} />
            <ToggleCard icon={Users} iconTone="bg-ambar/10 text-ambar-dark" title="Análisis de audiencia" desc="Demografía, países, ciudades y horarios." checked={includeAudience} onChange={setIncludeAudience} comingSoon />
            <ToggleCard icon={TrendingUp} iconTone="bg-sana/10 text-sana" title="Comparativo" desc="Compara el rendimiento entre publicaciones." checked={includeComparative} onChange={setIncludeComparative} />
            <ToggleCard icon={Trophy} iconTone="bg-alerta/10 text-alerta" title="Benchmark" desc="Rendimiento vs. cuentas similares de la industria." checked={includeBenchmark} onChange={setIncludeBenchmark} comingSoon />
          </div>
          <p className="flex items-start gap-1.5 text-[11px] text-slate-500">
            <Info size={13} className="mt-0.5 shrink-0" /> Podés editar o excluir secciones después de generar el informe.
          </p>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-100 pt-6">
          <button onClick={onBack} disabled={loading} className="flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900 disabled:opacity-40">
            <ChevronLeft size={15} /> Atrás
          </button>
          <button
            onClick={handleFinish}
            disabled={loading || !name.trim()}
            className="flex items-center justify-center gap-2 rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-white hover:bg-accent-dark disabled:opacity-40"
          >
            {loading ? (
              <>
                <Loader2 size={14} className="animate-spin" /> Generando...
              </>
            ) : (
              <>
                Generar informe <ArrowRight size={14} />
              </>
            )}
          </button>
        </div>
      </div>

      {/* ---- Vista previa ---- */}
      <aside className="lg:col-span-1">
        <div className="sticky top-6 space-y-3">
          <h3 className="text-sm font-bold text-slate-900">Vista previa del informe</h3>
          <div
            className="overflow-hidden rounded-2xl bg-cover bg-center shadow-lg"
            style={{
              backgroundImage: coverBackgroundUrl
                ? `linear-gradient(160deg, ${primaryColor}4d, #0f172a66), url(${coverBackgroundUrl})`
                : `linear-gradient(160deg, ${primaryColor}, #0f172a 130%)`,
              fontFamily: FONT_OPTIONS.find((f) => f.value === fontFamily)?.stack,
            }}
          >
            <div className="flex items-start justify-between p-5 pb-0">
              {clientLogoDataUrl ? (
                <img src={clientLogoDataUrl} alt="" className="h-8 max-w-[110px] object-contain" />
              ) : (
                <span className="text-[10px] font-bold uppercase tracking-widest text-white/50">Sin logo de cliente</span>
              )}
              <div className="text-right text-[9px] font-bold uppercase leading-tight tracking-widest text-white/60">
                SEBASBAYER<br />
                <span className="font-normal normal-case tracking-normal">Creator Pulse</span>
              </div>
            </div>
            <div className="p-5 pt-4 text-white">
              <h4 className="text-xl font-extrabold leading-tight">{name || "Informe de Instagram"}</h4>
              {clientName && <p className="mt-1 text-sm text-white/80">{clientName}</p>}
              <p className="mt-3 text-[11px] text-white/60">{periodText}</p>
            </div>
            {/* Debajo de la portada (siempre oscura), el resto del OnePager real
                es blanco en tema Claro y slate-800 en tema Oscuro — el
                preview refleja ese mismo contraste, no un color fijo. */}
            <div className={`space-y-1.5 p-5 ${theme === "dark" ? "bg-slate-800" : "bg-white"}`}>
              <p className={`mb-2 text-[10px] font-bold uppercase tracking-wide ${theme === "dark" ? "text-slate-400" : "text-slate-500"}`}>Este informe incluirá:</p>
              {previewChecklist.map((item) => (
                <div key={item} className={`flex items-center gap-2 text-[11px] ${theme === "dark" ? "text-slate-300" : "text-slate-700"}`}>
                  <Check size={11} className="shrink-0 text-sana" strokeWidth={3} /> {item}
                </div>
              ))}
            </div>
          </div>
          <p className="rounded-lg bg-slate-50 px-3 py-2 text-[11px] text-slate-500">Formato: PDF · Se genera al instante desde el link compartible.</p>
        </div>
      </aside>
    </div>
  );
}
