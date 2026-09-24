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
import { tx, locale } from "../../lib/i18n.js";

const BG_STYLES = [
  { value: "tech", label: "Tech" },
  { value: "gradient", get label() { return tx("Degradé", "Gradient"); } },
  { value: "geometric", get label() { return tx("Geométrico", "Geometric"); } },
];

// Los dos primeros son los de marca (manual v1); el resto queda porque los
// documentos se le entregan a clientes que pueden pedir su propio color.
const COLOR_PRESETS = [
  { value: "#202124", get label() { return tx("Carbón (marca)", "Charcoal (brand)"); } },
  { value: "#E8A33D", get label() { return tx("Ámbar (marca)", "Amber (brand)"); } },
  { value: "#1e40af", get label() { return tx("Azul", "Blue"); } },
  { value: "#06b6d4", get label() { return tx("Cian", "Cyan"); } },
  { value: "#10b981", get label() { return tx("Verde", "Green"); } },
  { value: "#ef4444", get label() { return tx("Rojo", "Red"); } },
  { value: "#7c3aed", get label() { return tx("Morado", "Purple"); } },
];

const FONT_OPTIONS = [
  { value: "inter", label: "Inter", get desc() { return tx("Moderna · Limpia · Profesional", "Modern · Clean · Professional"); }, stack: "'Inter', system-ui, sans-serif" },
  { value: "georgia", label: "Georgia", get desc() { return tx("Clásica · Editorial · Seria", "Classic · Editorial · Serious"); }, stack: "Georgia, 'Times New Roman', serif" },
  { value: "arial", label: "Arial", get desc() { return tx("Neutra · Corporativa · Universal", "Neutral · Corporate · Universal"); }, stack: "Arial, Helvetica, sans-serif" },
];

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const defaultReportName = () => {
  const now = new Date();
  const month = MONTHS[now.getMonth()];
  return tx(
    `Informe de Instagram - ${month.charAt(0).toUpperCase() + month.slice(1)} ${now.getFullYear()}`,
    `Instagram Report - ${now.toLocaleDateString("en-US", { month: "long" })} ${now.getFullYear()}`
  );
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
          {comingSoon && <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-slate-500">{tx("Próximamente", "Coming soon")}</span>}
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
      setLogoError(tx("Formato no soportado — usá PNG, JPG o SVG.", "Unsupported format — use PNG, JPG or SVG."));
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setLogoError(tx("El archivo pesa más de 2MB.", "The file is larger than 2MB."));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setClientLogoDataUrl(reader.result);
    reader.onerror = () => setLogoError(tx("No se pudo leer el archivo.", "Couldn't read the file."));
    reader.readAsDataURL(file);
  };

  const handleCoverImageFile = (file) => {
    if (!file) return;
    setCoverImageError(null);
    if (!["image/png", "image/jpeg", "image/jpg", "image/webp"].includes(file.type)) {
      setCoverImageError(tx("Formato no soportado — usá PNG, JPG o WebP.", "Unsupported format — use PNG, JPG or WebP."));
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setCoverImageError(tx("El archivo pesa más de 5MB.", "The file is larger than 5MB."));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setCoverImageDataUrl(reader.result);
    reader.onerror = () => setCoverImageError(tx("No se pudo leer el archivo.", "Couldn't read the file."));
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
    if (!from) return tx("Historial completo", "Full history");
    const fmt = (iso) => new Date(iso).toLocaleDateString(locale(), { day: "2-digit", month: "short", year: "numeric" });
    return from === to || !to ? fmt(from) : `${fmt(from)} — ${fmt(to)}`;
  }, [initialData?.dateRange]);

  const previewChecklist = useMemo(
    () =>
      [
        tx("Resumen ejecutivo", "Executive summary"),
        type === "completo" && tx("Métricas y gráficos detallados", "Detailed metrics and charts"),
        includeComparative && ownCount > 1 && tx("Comparación entre publicaciones", "Post comparison"),
        ownCount > 0 && tx("Detalle por publicación", "Per-post breakdown"),
        externalCount > 0 && tx("Publicaciones externas por creador", "External posts by creator"),
        campaignsCount > 0 && tx("Campañas digitales", "Digital campaigns"),
        includeAI && tx("Conclusiones y recomendaciones", "Conclusions and recommendations"),
        includeAudience && tx("Análisis de audiencia (próximamente)", "Audience analysis (coming soon)"),
        includeBenchmark && tx("Benchmark vs. industria (próximamente)", "Industry benchmark (coming soon)"),
      ].filter(Boolean),
    [type, includeComparative, includeAI, includeAudience, includeBenchmark, ownCount, externalCount, campaignsCount]
  );

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      {/* ---- Formulario ---- */}
      <div className="space-y-7 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
        {/* 1. Tipo de documento */}
        <div className="space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">{tx("1. Tipo de documento", "1. Document type")}</h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              onClick={() => setType("completo")}
              className={`rounded-xl border-2 p-4 text-left transition ${type === "completo" ? "border-accent bg-accent/5" : "border-slate-200 hover:border-slate-300"}`}
            >
              <div className="mb-1 flex items-center gap-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent/10 text-accent-light">
                  <FileText size={17} />
                </span>
                <span className="text-sm font-bold text-slate-900">{tx("Informe Completo", "Full Report")}</span>
                {type === "completo" && <span className="rounded-full bg-accent/10 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-accent-light">{tx("Recomendado", "Recommended")}</span>}
              </div>
              <p className="text-[11px] text-slate-500">{tx("15-30 páginas con análisis profundo, insights y recomendaciones.", "15-30 pages with in-depth analysis, insights and recommendations.")}</p>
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
              <p className="text-[11px] text-slate-500">{tx("1 página resumen ejecutivo con lo más importante.", "1-page executive summary with the key highlights.")}</p>
            </button>
          </div>
        </div>

        {/* 2. Información general */}
        <div className="space-y-3 border-t border-slate-100 pt-6">
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">{tx("2. Información general", "2. General information")}</h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-600">{tx("Nombre del informe *", "Report name *")}</label>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder={tx("Ej. Informe de Instagram - Julio 2026", "E.g. Instagram Report - July 2026")} className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-600">{tx("Cliente / Marca (opcional)", "Client / Brand (optional)")}</label>
              <input value={clientName} onChange={(e) => setClientName(e.target.value)} placeholder={tx("Ej. Marca XYZ SAS", "E.g. XYZ Brand Inc.")} className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-600">{tx("Período del análisis", "Analysis period")}</label>
              <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-sm text-slate-600">
                {periodText}
              </div>
              <p className="text-[10px] text-slate-400">{tx("Calculado a partir de las publicaciones que elegiste en el paso anterior.", "Calculated from the posts you chose in the previous step.")}</p>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-600">{tx("Idioma del informe", "Report language")}</label>
              <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-sm text-slate-600">
                {tx("Español", "English")}
              </div>
              <p className="text-[10px] text-slate-400">{tx("Más idiomas, próximamente.", "More languages coming soon.")}</p>
            </div>
          </div>
        </div>

        {/* 3. Personaliza la plantilla */}
        <div className="space-y-4 border-t border-slate-100 pt-6">
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">{tx("3. Personaliza la plantilla", "3. Customize the template")}</h3>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            {/* Logo del cliente */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-600">{tx("Logo del cliente", "Client logo")}</label>
              {clientLogoDataUrl ? (
                <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <img src={clientLogoDataUrl} alt="" className="h-12 w-12 rounded-lg border border-slate-200 bg-white object-contain p-1" />
                  <div className="min-w-0 flex-1 text-xs text-slate-500">{tx("Logo cargado", "Logo uploaded")}</div>
                  <button onClick={() => setClientLogoDataUrl(null)} className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-quemada">
                    <X size={15} />
                  </button>
                </div>
              ) : (
                <label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 py-6 text-center hover:border-accent/40 hover:bg-accent/5">
                  <Upload size={18} className="text-slate-400" />
                  <span className="text-xs font-semibold text-accent-light">{tx("Subir logo", "Upload logo")}</span>
                  <span className="text-[10px] text-slate-400">{tx("PNG, JPG o SVG · Máx. 2MB", "PNG, JPG or SVG · Max. 2MB")}</span>
                  <input type="file" accept="image/png,image/jpeg,image/jpg,image/svg+xml" className="hidden" onChange={(e) => handleLogoFile(e.target.files?.[0])} />
                </label>
              )}
              {logoError && <p className="text-[11px] text-quemada">{logoError}</p>}
            </div>

            {/* Color principal */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-600">{tx("Color principal", "Primary color")}</label>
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
              <Wand2 size={13} /> {tx("Fondo de portada con IA (opcional)", "AI cover background (optional)")}
            </label>
            <p className="text-[10px] text-slate-400">
              {tx("Genera una imagen decorativa abstracta para la portada del OnePager. Nunca dibuja tus datos — los números siempre van encima como texto real.", "Generates an abstract decorative image for the OnePager cover. It never draws your data — the numbers always go on top as real text.")}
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
                    <Loader2 size={13} className="animate-spin" /> {tx("Generando (~20s)...", "Generating (~20s)...")}
                  </>
                ) : coverBackgroundUrl ? (
                  <>
                    <RefreshCw size={13} /> {tx("Regenerar", "Regenerate")}
                  </>
                ) : (
                  <>
                    <Wand2 size={13} /> {tx("Generar fondo con IA", "Generate AI background")}
                  </>
                )}
              </button>
            </div>
            {bgError && <p className="text-[11px] text-quemada">{bgError}</p>}
            {coverBackgroundUrl && (
              <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 p-2">
                <img src={coverBackgroundUrl} alt="" className="h-16 w-16 rounded-lg object-cover" />
                <div className="min-w-0 flex-1 text-xs text-slate-500">{tx("Fondo generado — se ve en la vista previa", "Background generated — shown in the preview")}</div>
                <button onClick={() => setCoverBackgroundUrl(null)} className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-quemada">
                  <X size={15} />
                </button>
              </div>
            )}
          </div>

          {/* Portada personalizada */}
          <div className="space-y-2 border-t border-slate-100 pt-4">
            <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
              <Upload size={13} /> {tx("Portada personalizada (opcional)", "Custom cover (optional)")}
            </label>
            <p className="text-[10px] text-slate-400">
              {tx("Sube tu propia imagen para la portada del informe. Se mostrará como fondo principal.", "Upload your own image for the report cover. It will be shown as the main background.")}
            </p>
            {coverImageDataUrl ? (
              <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                <img src={coverImageDataUrl} alt="" className="h-20 w-20 rounded-lg object-cover" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-slate-900">{tx("Portada cargada", "Cover uploaded")}</p>
                  <p className="text-[10px] text-slate-500 mt-0.5">{tx("Se mostrará en la vista previa", "It will appear in the preview")}</p>
                </div>
                <button onClick={() => setCoverImageDataUrl(null)} className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-quemada">
                  <X size={15} />
                </button>
              </div>
            ) : (
              <label className="block cursor-pointer rounded-lg border-2 border-dashed border-slate-300 bg-slate-50/50 p-4 text-center hover:border-accent hover:bg-accent/5 transition">
                <div className="flex flex-col items-center gap-1.5">
                  <Upload size={20} className="text-slate-400" />
                  <span className="text-xs font-semibold text-slate-900">{tx("Arrastra una imagen o haz click", "Drag an image or click")}</span>
                  <span className="text-[10px] text-slate-500">{tx("JPG, PNG o WebP — máx 5MB", "JPG, PNG or WebP — max 5MB")}</span>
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
                <Type size={13} /> {tx("Tipografía", "Typography")}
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
              <label className="text-xs font-semibold text-slate-600">{tx("Tema", "Theme")}</label>
              <div className="flex gap-2">
                <button
                  onClick={() => setTheme("light")}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg border-2 py-2 text-xs font-semibold transition ${theme === "light" ? "border-accent bg-accent/5 text-slate-900" : "border-slate-200 text-slate-500 hover:border-slate-300"}`}
                >
                  <Sun size={14} /> {tx("Claro", "Light")}
                </button>
                <button
                  onClick={() => setTheme("dark")}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg border-2 py-2 text-xs font-semibold transition ${theme === "dark" ? "border-accent bg-accent/5 text-slate-900" : "border-slate-200 text-slate-500 hover:border-slate-300"}`}
                >
                  <Moon size={14} /> {tx("Oscuro", "Dark")}
                </button>
              </div>
              <p className="text-[10px] text-slate-400">{tx("Aplica al fondo y las tarjetas del OnePager (el Informe Completo por ahora sigue siempre en claro).", "Applies to the OnePager background and cards (the Full Report always stays light for now).")}</p>
            </div>
          </div>
        </div>

        {/* 4. Incluir en el informe */}
        <div className="space-y-3 border-t border-slate-100 pt-6">
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">{tx("4. Incluir en el informe", "4. Include in the report")}</h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <ToggleCard icon={Sparkles} iconTone="bg-accent/10 text-accent-light" title={tx("Recomendaciones IA", "AI recommendations")} desc={tx("Conclusiones y sugerencias accionables basadas en tus datos.", "Conclusions and actionable suggestions based on your data.")} checked={includeAI} onChange={setIncludeAI} />
            <ToggleCard icon={Users} iconTone="bg-ambar/10 text-ambar-dark" title={tx("Análisis de audiencia", "Audience analysis")} desc={tx("Demografía, países, ciudades y horarios.", "Demographics, countries, cities and times.")} checked={includeAudience} onChange={setIncludeAudience} comingSoon />
            <ToggleCard icon={TrendingUp} iconTone="bg-sana/10 text-sana" title={tx("Comparativo", "Comparison")} desc={tx("Compara el rendimiento entre publicaciones.", "Compare performance across posts.")} checked={includeComparative} onChange={setIncludeComparative} />
            <ToggleCard icon={Trophy} iconTone="bg-alerta/10 text-alerta" title="Benchmark" desc={tx("Rendimiento vs. cuentas similares de la industria.", "Performance vs. similar accounts in the industry.")} checked={includeBenchmark} onChange={setIncludeBenchmark} comingSoon />
          </div>
          <p className="flex items-start gap-1.5 text-[11px] text-slate-500">
            <Info size={13} className="mt-0.5 shrink-0" /> {tx("Podés editar o excluir secciones después de generar el informe.", "You can edit or exclude sections after generating the report.")}
          </p>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-100 pt-6">
          <button onClick={onBack} disabled={loading} className="flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900 disabled:opacity-40">
            <ChevronLeft size={15} /> {tx("Atrás", "Back")}
          </button>
          <button
            onClick={handleFinish}
            disabled={loading || !name.trim()}
            className="flex items-center justify-center gap-2 rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-white hover:bg-accent-dark disabled:opacity-40"
          >
            {loading ? (
              <>
                <Loader2 size={14} className="animate-spin" /> {tx("Generando...", "Generating...")}
              </>
            ) : (
              <>
                {tx("Generar informe", "Generate report")} <ArrowRight size={14} />
              </>
            )}
          </button>
        </div>
      </div>

      {/* ---- Vista previa ---- */}
      <aside className="lg:col-span-1">
        <div className="sticky top-6 space-y-3">
          <h3 className="text-sm font-bold text-slate-900">{tx("Vista previa del informe", "Report preview")}</h3>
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
                <span className="text-[10px] font-bold uppercase tracking-widest text-white/50">{tx("Sin logo de cliente", "No client logo")}</span>
              )}
              <div className="text-right text-[9px] font-bold uppercase leading-tight tracking-widest text-white/60">
                SEBASBAYER<br />
                <span className="font-normal normal-case tracking-normal">Creator Pulse</span>
              </div>
            </div>
            <div className="p-5 pt-4 text-white">
              <h4 className="text-xl font-extrabold leading-tight">{name || tx("Informe de Instagram", "Instagram Report")}</h4>
              {clientName && <p className="mt-1 text-sm text-white/80">{clientName}</p>}
              <p className="mt-3 text-[11px] text-white/60">{periodText}</p>
            </div>
            {/* Debajo de la portada (siempre oscura), el resto del OnePager real
                es blanco en tema Claro y slate-800 en tema Oscuro — el
                preview refleja ese mismo contraste, no un color fijo. */}
            <div className={`space-y-1.5 p-5 ${theme === "dark" ? "bg-slate-800" : "bg-white"}`}>
              <p className={`mb-2 text-[10px] font-bold uppercase tracking-wide ${theme === "dark" ? "text-slate-400" : "text-slate-500"}`}>{tx("Este informe incluirá:", "This report will include:")}</p>
              {previewChecklist.map((item) => (
                <div key={item} className={`flex items-center gap-2 text-[11px] ${theme === "dark" ? "text-slate-300" : "text-slate-700"}`}>
                  <Check size={11} className="shrink-0 text-sana" strokeWidth={3} /> {item}
                </div>
              ))}
            </div>
          </div>
          <p className="rounded-lg bg-slate-50 px-3 py-2 text-[11px] text-slate-500">{tx("Formato: PDF · Se genera al instante desde el link compartible.", "Format: PDF · Generated instantly from the share link.")}</p>
        </div>
      </aside>
    </div>
  );
}
