import { useState } from "react";
import { Upload, X, Check } from "lucide-react";
import { saveBranding } from "../../lib/suiteApi.js";
import { tx } from "../../lib/i18n.js";

const getColorPresets = () => [
  { value: "#202124", label: tx("Carbón", "Charcoal") },
  { value: "#1e40af", label: tx("Azul", "Blue") },
  { value: "#059669", label: tx("Verde", "Green") },
  { value: "#dc2626", label: tx("Rojo", "Red") },
  { value: "#7c3aed", label: tx("Púrpura", "Purple") },
];

const inputCls = "rounded-lg border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm";

const fileToDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(new Error(tx("No se pudo leer el archivo.", "Could not read the file.")));
    r.readAsDataURL(file);
  });

export default function BrandingForm({ initial, onSaved }) {
  const [f, setF] = useState({
    agencyName: initial?.agencyName || "",
    color: initial?.color || "#202124",
    logoDataUrl: initial?.logoDataUrl || null,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState(false);

  const set = (k, v) => {
    setF({ ...f, [k]: v });
    setSaved(false);
  };

  const handleLogoFile = async (file) => {
    if (!file) return;
    try {
      const url = await fileToDataUrl(file);
      if (url.length > 700_000) {
        setError(tx("El logo es muy grande (máx. 500KB).", "The logo is too large (max. 500KB)."));
        return;
      }
      set("logoDataUrl", url);
    } catch (e) {
      setError(tx("No se pudo cargar el logo.", "Could not load the logo."));
    }
  };

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      onSaved(await saveBranding(f));
      setSaved(true);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h3 className="text-base font-extrabold text-slate-900">{tx("Mi marca", "My brand")}</h3>
      <p className="mt-1 text-sm text-slate-600">{tx("Logo, nombre y color principal. Se aplica automáticamente a tus cuentas de cobro nuevas.", "Logo, name and main color. Automatically applied to your new invoices.")}</p>

      <div className="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-2">
        {/* Logo */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-600">{tx("Logo (opcional)", "Logo (optional)")}</label>
          {f.logoDataUrl ? (
            <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
              <img src={f.logoDataUrl} alt="" className="h-12 w-12 rounded-lg border border-slate-200 bg-white object-contain p-1" />
              <div className="min-w-0 flex-1 text-xs text-slate-500">{tx("Logo cargado", "Logo uploaded")}</div>
              <button onClick={() => set("logoDataUrl", null)} className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-quemada">
                <X size={15} />
              </button>
            </div>
          ) : (
            <label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 py-6 text-center hover:border-accent/40 hover:bg-accent/5">
              <Upload size={18} className="text-slate-400" />
              <span className="text-xs font-semibold text-accent-light">{tx("Subir logo", "Upload logo")}</span>
              <span className="text-[10px] text-slate-400">{tx("PNG, JPG o SVG · Máx. 500KB", "PNG, JPG or SVG · Max. 500KB")}</span>
              <input type="file" accept="image/png,image/jpeg,image/jpg,image/svg+xml" className="hidden" onChange={(e) => handleLogoFile(e.target.files?.[0])} />
            </label>
          )}
        </div>

        {/* Color */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-600">{tx("Color principal", "Main color")}</label>
          <div className="flex flex-wrap items-center gap-2">
            {getColorPresets().map((c) => (
              <button
                key={c.value}
                onClick={() => set("color", c.value)}
                title={c.label}
                className="flex h-8 w-8 items-center justify-center rounded-full ring-offset-2 transition"
                style={{ background: c.value, boxShadow: f.color === c.value ? `0 0 0 2px white, 0 0 0 4px ${c.value}` : "none" }}
              >
                {f.color === c.value && <Check size={14} className="text-white" strokeWidth={3} />}
              </button>
            ))}
            <label className="relative flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-2 border-dashed border-slate-300 text-slate-400 hover:border-slate-400">
              +
              <input type="color" value={f.color} onChange={(e) => set("color", e.target.value)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
            </label>
          </div>
          <div className="mt-1.5 flex items-center gap-2">
            <span className="h-6 w-6 shrink-0 rounded border border-slate-200" style={{ background: f.color }} />
            <input value={f.color} onChange={(e) => set("color", e.target.value)} className="w-28 rounded-lg border border-slate-300 bg-slate-50 px-2 py-1 font-mono text-xs uppercase" />
          </div>
        </div>
      </div>

      <div className="mt-4 space-y-1.5">
        <label className="text-xs font-semibold text-slate-600">{tx("Nombre de marca o agencia (opcional)", "Brand or agency name (optional)")}</label>
        <input value={f.agencyName} onChange={(e) => set("agencyName", e.target.value)} placeholder={tx("Ej. Mi Agencia Digital", "e.g. My Digital Agency")} className={`${inputCls} w-full`} />
      </div>

      {error && <p className="mt-2 text-sm text-quemada">⚠️ {error}</p>}
      <div className="mt-4 flex items-center gap-3">
        <button onClick={save} disabled={busy} className="rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:bg-accent-dark disabled:opacity-40">
          {busy ? tx("Guardando…", "Saving…") : tx("Guardar marca", "Save brand")}
        </button>
        {saved && <span className="flex items-center gap-1 text-xs font-semibold text-sana"><Check size={13} /> {tx("Guardado", "Saved")}</span>}
      </div>
    </div>
  );
}
