// Personalizar: cada cuenta pone su logo, nombre y colores. Cambia el menú
// y los acentos de toda la app (y el nombre y logo de los documentos, que
// comparten el mismo branding). La firma "Creator Pulse by Sebas Bayer" no se
// puede quitar: va fija en el menú.
import { useEffect, useState } from "react";
import { Upload, X, Check, RotateCcw, Home, Sparkles, ListChecks, ShieldCheck } from "lucide-react";
import { appUrl } from "../../lib/basePath.js";
import { saveBranding } from "../../lib/suiteApi.js";
import { applyTheme, isDarkEnough, DEFAULT_ACCENT, DEFAULT_MENU } from "../../lib/theme.js";
import lockupBlanco from "../../assets/lockup-blanco.png";
import { tx } from "../../lib/i18n.js";
import PlanSection from "../Plans/PlanSection.jsx";
import DotReader from "./DotReader.jsx";

const ACCENTS = ["#E8A33D", "#E1306C", "#7C3AED", "#2563EB", "#0EA5E9", "#10B981", "#84CC16", "#F97316", "#EF4444"];
const MENUS = ["#202124", "#0F172A", "#1E1B4B", "#14532D", "#3B0764", "#450A0A", "#1C1917", "#0C4A6E"];

const fileToDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(new Error(tx("No se pudo leer el archivo.", "Couldn't read the file.")));
    r.readAsDataURL(file);
  });

function Swatches({ colors, value, onChange, custom, validate }) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        {colors.map((c) => (
          <button
            key={c}
            onClick={() => onChange(c)}
            aria-label={c}
            className="flex h-9 w-9 items-center justify-center rounded-full transition"
            style={{ background: c, boxShadow: value === c ? `0 0 0 2px white, 0 0 0 4px ${c}` : "none" }}
          >
            {value === c && <Check size={15} className="text-white" strokeWidth={3} />}
          </button>
        ))}
        {custom && (
          <label className="relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border-2 border-dashed border-slate-300 text-slate-400 hover:border-slate-400">
            +
            <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
          </label>
        )}
      </div>
      <div className="mt-2 flex items-center gap-2">
        <span className="h-6 w-6 shrink-0 rounded border border-slate-200" style={{ background: value }} />
        <input
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            if (/^#[0-9a-fA-F]{6}$/.test(e.target.value) && (!validate || validate(e.target.value))) onChange(e.target.value);
          }}
          className="w-28 rounded-lg border border-slate-300 bg-slate-50 px-2 py-1 font-mono text-xs uppercase"
        />
      </div>
    </div>
  );
}

// Vista previa del menú con los valores en edición (no toca el tema real).
function MenuPreview({ f }) {
  const items = [
    { icon: Home, label: tx("Resumen", "Overview"), active: true },
    { icon: Sparkles, label: tx("Diagnóstico IA", "AI Diagnosis") },
    { icon: ListChecks, label: tx("Plan de acción", "Action plan") },
  ];
  return (
    <div className="w-full max-w-[240px] overflow-hidden rounded-2xl shadow-lg" style={{ background: f.menuColor }}>
      <div className="px-5 py-5">
        <BrandMark logo={f.logoDataUrl} name={f.agencyName} />
      </div>
      <div className="space-y-1 px-3 pb-3">
        {items.map(({ icon: Icon, label, active }) => (
          <div
            key={label}
            className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold"
            style={active ? { background: `${f.accentColor}26`, color: f.accentColor } : { color: "rgba(247,244,238,.55)" }}
          >
            <Icon size={18} /> {label}
          </div>
        ))}
      </div>
      <div className="border-t border-white/10 px-5 py-3">
        <PoweredBy />
      </div>
    </div>
  );
}

/** Marca de la cuenta en el menú: su logo + nombre, o el lockup de Sebas Bayer. */
export function BrandMark({ logo, name }) {
  if (!logo && !name) return <img src={lockupBlanco} alt="Sebas Bayer" className="h-6 w-auto" />;
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      {logo && <img src={logo} alt="" className="h-8 w-8 shrink-0 rounded-lg bg-white object-contain p-0.5" />}
      {name && <span className="truncate text-sm font-extrabold text-marfil">{name}</span>}
    </div>
  );
}

/** Firma fija, no personalizable. */
export function PoweredBy() {
  return (
    <div className="text-[10px] leading-tight tracking-wide text-marfil/40">
      <span className="font-bold tracking-marca">CREATOR PULSE</span> <span className="italic">by Sebas Bayer</span>
    </div>
  );
}

export default function CustomizePage({ branding, onSaved, isDemo, plan, onPlanChanged }) {
  const init = () => ({
    agencyName: branding?.agencyName || "",
    logoDataUrl: branding?.logoDataUrl || null,
    accentColor: branding?.accentColor || DEFAULT_ACCENT,
    menuColor: branding?.menuColor || DEFAULT_MENU,
  });
  const [f, setF] = useState(init);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState(false);
  useEffect(() => setF(init()), [branding]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k, v) => {
    setF((prev) => ({ ...prev, [k]: v }));
    setSaved(false);
    setError(null);
  };

  const handleLogo = async (file) => {
    if (!file) return;
    try {
      const url = await fileToDataUrl(file);
      if (url.length > 700_000) return setError(tx("El logo es muy grande (máx. 500 KB).", "The logo is too large (max. 500 KB)."));
      set("logoDataUrl", url);
    } catch {
      setError(tx("No se pudo cargar el logo.", "Couldn't upload the logo."));
    }
  };

  const save = async (values = f) => {
    setBusy(true);
    setError(null);
    try {
      const next = await saveBranding({
        agencyName: values.agencyName.trim(),
        logoDataUrl: values.logoDataUrl,
        // Guardar el color por defecto como null: si mañana cambia la paleta
        // de Creator Pulse, las cuentas sin personalizar la heredan.
        accentColor: values.accentColor === DEFAULT_ACCENT ? null : values.accentColor,
        menuColor: values.menuColor === DEFAULT_MENU ? null : values.menuColor,
      });
      applyTheme(next);
      onSaved(next);
      setSaved(true);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    const def = { agencyName: "", logoDataUrl: null, accentColor: DEFAULT_ACCENT, menuColor: DEFAULT_MENU };
    setF(def);
    save(def);
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_280px]">
      <div className="space-y-5">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-extrabold text-slate-900">{tx("Tu marca", "Your brand")}</h2>
          <p className="mt-1 text-sm text-slate-600">
            {tx("Aparece en el menú de Creator Pulse y en tus reportes, propuestas y cuentas de cobro.", "Shows up in the Creator Pulse menu and on your reports, proposals and invoices.")}
          </p>

          <div className="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-600">Logo</label>
              {f.logoDataUrl ? (
                <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <img src={f.logoDataUrl} alt="" className="h-12 w-12 rounded-lg border border-slate-200 bg-white object-contain p-1" />
                  <div className="min-w-0 flex-1 text-xs text-slate-500">{tx("Logo cargado", "Logo uploaded")}</div>
                  <button onClick={() => set("logoDataUrl", null)} aria-label={tx("Quitar logo", "Remove logo")} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-quemada">
                    <X size={15} />
                  </button>
                </div>
              ) : (
                <label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 py-6 text-center hover:border-slate-400">
                  <Upload size={18} className="text-slate-400" />
                  <span className="text-xs font-semibold text-slate-700">{tx("Subir logo", "Upload logo")}</span>
                  <span className="text-[10px] text-slate-400">{tx("PNG, JPG o SVG · cuadrado · máx. 500 KB", "PNG, JPG or SVG · square · max. 500 KB")}</span>
                  <input type="file" accept="image/png,image/jpeg,image/svg+xml" className="hidden" onChange={(e) => handleLogo(e.target.files?.[0])} />
                </label>
              )}
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-600">{tx("Nombre", "Name")}</label>
              <input
                value={f.agencyName}
                onChange={(e) => set("agencyName", e.target.value)}
                maxLength={40}
                placeholder={tx("Ej. Estudio Luna", "e.g. Luna Studio")}
                className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm"
              />
              <p className="text-[11px] text-slate-400">{tx("Si lo dejas vacío y sin logo, se ve la marca de Creator Pulse.", "If you leave it empty with no logo, the Creator Pulse brand is shown.")}</p>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-extrabold text-slate-900">{tx("Colores", "Colors")}</h2>
          <div className="mt-4 grid grid-cols-1 gap-6 sm:grid-cols-2">
            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-600">{tx("Color de énfasis", "Accent color")}</label>
              <p className="text-[11px] text-slate-400">{tx("Pestaña activa, destacados e indicadores.", "Active tab, highlights and indicators.")}</p>
              <Swatches colors={ACCENTS} value={f.accentColor} onChange={(v) => set("accentColor", v)} custom />
            </div>
            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-600">{tx("Color del menú", "Menu color")}</label>
              <p className="text-[11px] text-slate-400">{tx("Solo tonos oscuros, para que el texto se lea bien.", "Dark shades only, so text stays readable.")}</p>
              <Swatches colors={MENUS} value={f.menuColor} onChange={(v) => set("menuColor", v)} validate={isDarkEnough} />
            </div>
          </div>
        </section>

        {error && <p className="text-sm text-quemada">⚠️ {error}</p>}
        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => save()}
            disabled={busy || isDemo}
            className="rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-white hover:bg-accent-dark disabled:opacity-40"
          >
            {busy ? tx("Guardando…", "Saving…") : tx("Guardar cambios", "Save changes")}
          </button>
          <button onClick={reset} disabled={busy || isDemo} className="flex items-center gap-1.5 rounded-lg px-3 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-40">
            <RotateCcw size={14} /> {tx("Volver a Creator Pulse", "Reset to Creator Pulse")}
          </button>
          {saved && (
            <span className="flex items-center gap-1 text-xs font-semibold text-sana">
              <Check size={13} /> {tx("Guardado", "Saved")}
            </span>
          )}
          {isDemo && <span className="text-xs text-slate-500">{tx("En modo demo no se guarda.", "Changes aren't saved in demo mode.")}</span>}
        </div>

        <PlanSection plan={plan} onChanged={onPlanChanged} />
        {!isDemo && <DotReader />}

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900"><ShieldCheck size={17} /> {tx("Tus datos", "Your data")}</h2>
          <p className="mt-1 text-sm text-slate-600">{tx("Qué datos usamos, cómo los cuidamos y cómo borrarlos cuando quieras.", "What data we use, how we protect it, and how to delete it whenever you want.")}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <a href={appUrl("/privacidad")} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">{tx("Política de privacidad", "Privacy policy")}</a>
            <a href={appUrl("/terminos")} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">{tx("Términos de servicio", "Terms of service")}</a>
            <a href={appUrl("/eliminar-datos")} className="rounded-lg border border-quemada/40 px-3 py-2 text-sm font-semibold text-quemada hover:bg-red-50">{tx("Eliminar mis datos", "Delete my data")}</a>
          </div>
        </section>
      </div>

      <aside className="lg:sticky lg:top-24 lg:self-start">
        <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">{tx("Vista previa", "Preview")}</div>
        <MenuPreview f={f} />
      </aside>
    </div>
  );
}
