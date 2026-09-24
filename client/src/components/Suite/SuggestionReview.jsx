// Revisión de una sugerencia de IA antes de que entre al catálogo.
//
// La IA propone, no guarda. Todo lo que sugiere llega editable, muestra de qué
// cotizaciones lo sacó y qué tan segura está, y avisa si se parece a un
// servicio que ya existe para poder unirlos en vez de duplicar.
import { useState } from "react";
import { X, Sparkles, Loader2, Trash2, Plus, FileText, AlertTriangle, Merge } from "lucide-react";
import { tx } from "../../lib/i18n.js";
import { catLabel } from "./ServicesCatalog.jsx";

const input = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-ambar";
const lbl = "block text-[11px] font-bold text-slate-600";
const money = (n) => new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(Number(n) || 0);

const CONF = (c) => (c >= 80 ? { label: tx("Alta", "High"), tone: "bg-sana/15 text-sana" } : c >= 55 ? { label: tx("Media", "Medium"), tone: "bg-ambar/15 text-ambar-dark" } : { label: tx("Baja", "Low"), tone: "bg-slate-200 text-slate-600" });

export default function SuggestionReview({ suggestion, categories, existingServices, proposals, onSaveNew, onMerge, onDiscard, onClose }) {
  const [f, setF] = useState(() => ({
    name: suggestion.suggestedName,
    description: suggestion.suggestedDescription,
    category: categories.includes(suggestion.suggestedCategory) ? suggestion.suggestedCategory : "Otro",
    basePrice: suggestion.estimatedPrice || "",
    variablePrice: !!suggestion.variablePrice,
    items: (suggestion.detectedItems || []).map((it, i) => ({ ...it, _k: `d${i}` })),
  }));
  const [mergeId, setMergeId] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const setItem = (i, patch) => set("items", f.items.map((x, j) => (j === i ? { ...x, ...patch } : x)));

  const sources = (suggestion.sourceProposalIds || []).map((id) => proposals.find((p) => p.id === id)).filter(Boolean);
  const dup = suggestion.duplicateOf && existingServices.find((s) => s.name.toLowerCase().trim() === String(suggestion.duplicateOf).toLowerCase().trim());
  const conf = CONF(suggestion.confidence);

  const run = async (which, fn) => {
    setBusy(which); setError("");
    try { await fn(); } catch (e) { setError(e.message); setBusy(""); }
  };

  const payload = () => ({
    name: f.name, description: f.description, category: f.category,
    basePrice: f.variablePrice ? 0 : Number(f.basePrice) || 0,
    variablePrice: f.variablePrice, currency: "COP", status: "activo",
    items: f.items.filter((it) => String(it.name || "").trim()).map(({ _k, ...it }) => it),
  });

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col rounded-2xl bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 p-5">
          <div>
            <h3 className="flex items-center gap-2 text-lg font-extrabold text-slate-900"><Sparkles size={18} className="text-violet-600" /> {tx("Revisar sugerencia", "Review suggestion")}</h3>
            <p className="text-xs text-slate-500">{tx("Nada se guarda hasta que lo confirmes. Puedes cambiar todo antes.", "Nothing is saved until you confirm. You can change everything first.")}</p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"><X size={18} /></button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className={`rounded-full px-2.5 py-1 font-bold ${conf.tone}`}>{tx(`Confianza ${conf.label}`, `${conf.label} confidence`)} · {suggestion.confidence}%</span>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 font-semibold text-slate-600">
              {suggestion.sourceFileName ? tx(`Extraída de ${suggestion.sourceFileName}`, `Extracted from ${suggestion.sourceFileName}`) : tx(`Encontrada en ${sources.length || suggestion.sourceProposalIds?.length || 0} ${(sources.length || 0) === 1 ? "cotización" : "cotizaciones"}`, `Found in ${sources.length || suggestion.sourceProposalIds?.length || 0} ${(sources.length || 0) === 1 ? "quote" : "quotes"}`)}
            </span>
          </div>

          {dup && (
            <div className="rounded-xl border border-alerta/40 bg-alerta/10 p-3.5">
              <div className="flex items-start gap-2">
                <AlertTriangle size={16} className="mt-0.5 shrink-0 text-alerta" />
                <div className="min-w-0 flex-1 text-sm text-slate-700">
                  <b>{tx("Se parece a un servicio que ya tienes:", "It looks like a service you already have:")}</b> “{dup.name}”. {tx("Puedes unirlas para no duplicar el catálogo.", "You can merge them to avoid duplicating the catalog.")}
                  <button onClick={() => setMergeId(dup.id)} className={`ml-2 rounded-lg border px-2 py-1 text-xs font-bold ${mergeId === dup.id ? "border-ambar bg-ambar text-white" : "border-slate-300 text-slate-700 hover:bg-white"}`}>
                    {mergeId === dup.id ? tx("Se unirá con este", "Will merge with this one") : tx("Unir con este", "Merge with this one")}
                  </button>
                </div>
              </div>
            </div>
          )}

          <label className="block"><span className={lbl}>{tx("Nombre", "Name")}</span><input className={`${input} mt-1 font-bold`} value={f.name} onChange={(e) => set("name", e.target.value)} /></label>
          <label className="block"><span className={lbl}>{tx("Descripción", "Description")}</span><textarea rows={2} className={`${input} mt-1 resize-y`} value={f.description} onChange={(e) => set("description", e.target.value)} /></label>

          <div className="grid gap-4 sm:grid-cols-3">
            <label className="block"><span className={lbl}>{tx("Categoría", "Category")}</span>
              <select className={`${input} mt-1`} value={f.category} onChange={(e) => set("category", e.target.value)}>{categories.map((c) => <option key={c} value={c}>{catLabel(c)}</option>)}</select>
            </label>
            <label className="block"><span className={lbl}>{tx("Precio base estimado", "Estimated base price")}</span>
              <input type="number" min="0" disabled={f.variablePrice} className={`${input} mt-1 disabled:bg-slate-50 disabled:text-slate-400`} value={f.variablePrice ? "" : f.basePrice} onChange={(e) => set("basePrice", e.target.value)} />
            </label>
            <label className="flex items-end gap-2 pb-2.5 text-sm text-slate-700">
              <input type="checkbox" checked={f.variablePrice} onChange={(e) => set("variablePrice", e.target.checked)} className="h-4 w-4 rounded border-slate-300 accent-[#E8A33D]" /> {tx("Precio variable", "Variable price")}
            </label>
          </div>

          <div className="border-t border-slate-200 pt-4">
            <div className="mb-2 text-sm font-bold text-slate-800">{tx("Ítems detectados", "Detected items")}</div>
            {!f.items.length ? <p className="text-xs text-slate-400">{tx("La IA no detectó ítems para este servicio.", "The AI didn't detect any items for this service.")}</p> : (
              <div className="space-y-2">
                {f.items.map((it, i) => (
                  <div key={it._k} className="flex items-start gap-2 rounded-xl border border-slate-200 p-2.5">
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <input className={`${input} py-1.5 font-semibold`} value={it.name} onChange={(e) => setItem(i, { name: e.target.value })} />
                      <input className={`${input} py-1.5 text-xs`} value={it.description || ""} onChange={(e) => setItem(i, { description: e.target.value })} placeholder={tx("Descripción (opcional)", "Description (optional)")} />
                    </div>
                    <div className="w-16 shrink-0"><span className="text-[10px] font-bold text-slate-400">{tx("Cant.", "Qty")}</span><input type="number" min="0" className={`${input} py-1.5`} value={it.defaultQuantity ?? 1} onChange={(e) => setItem(i, { defaultQuantity: e.target.value })} /></div>
                    <div className="w-28 shrink-0"><span className="text-[10px] font-bold text-slate-400">{tx("Valor", "Price")}</span><input type="number" min="0" className={`${input} py-1.5`} value={it.unitPrice ?? 0} onChange={(e) => setItem(i, { unitPrice: e.target.value })} /></div>
                    <button onClick={() => set("items", f.items.filter((_, j) => j !== i))} className="mt-4 shrink-0 text-slate-300 hover:text-quemada"><Trash2 size={15} /></button>
                  </div>
                ))}
              </div>
            )}
            <button onClick={() => set("items", [...f.items, { _k: `n${Date.now()}`, name: "", description: "", defaultQuantity: 1, unitPrice: 0 }])} className="mt-2 flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"><Plus size={13} /> {tx("Agregar ítem", "Add item")}</button>
          </div>

          <div className="border-t border-slate-200 pt-4">
            <div className="mb-2 text-sm font-bold text-slate-800">{suggestion.sourceFileName ? tx("Documento de origen", "Source document") : tx("Cotizaciones de origen", "Source quotes")}</div>
            {suggestion.sourceFileName ? (
              <p className="flex items-center gap-2 text-sm text-slate-600"><FileText size={14} className="shrink-0 text-slate-400" /> {suggestion.sourceFileName}</p>
            ) : !sources.length ? <p className="text-xs text-slate-400">{tx("Las cotizaciones que la originaron ya no están disponibles.", "The quotes it came from are no longer available.")}</p> : (
              <ul className="space-y-1.5">
                {sources.map((p) => (
                  <li key={p.id} className="flex items-center gap-2 text-sm text-slate-600">
                    <FileText size={14} className="shrink-0 text-slate-400" />
                    <span className="truncate">{p.title || tx("Sin título", "Untitled")}</span>
                    <span className="shrink-0 text-xs text-slate-400">· {p.client}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {existingServices.length > 0 && (
            <label className="block border-t border-slate-200 pt-4">
              <span className={lbl}>{tx("O unir con un servicio existente", "Or merge with an existing service")}</span>
              <select className={`${input} mt-1`} value={mergeId} onChange={(e) => setMergeId(e.target.value)}>
                <option value="">{tx("Guardar como servicio nuevo", "Save as new service")}</option>
                {existingServices.map((s) => <option key={s.id} value={s.id}>{tx("Unir con:", "Merge with:")} {s.name}</option>)}
              </select>
              {mergeId && <span className="mt-1 block text-[11px] text-slate-500">{tx("Se reemplazarán el nombre, la descripción, la categoría, el precio y los ítems del servicio elegido.", "The chosen service's name, description, category, price and items will be replaced.")}</span>}
            </label>
          )}

          {error && <p className="rounded-lg bg-quemada/10 p-3 text-sm text-quemada">{error}</p>}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 p-4">
          <button disabled={!!busy} onClick={() => run("discard", onDiscard)} className="flex items-center gap-1.5 rounded-lg px-3 py-2.5 text-sm font-bold text-slate-500 hover:bg-quemada/10 hover:text-quemada disabled:opacity-40">
            {busy === "discard" ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />} {tx("Descartar", "Discard")}
          </button>
          <div className="flex items-center gap-2">
            <button onClick={onClose} className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50">{tx("Cancelar", "Cancel")}</button>
            <button disabled={!f.name.trim() || !!busy} onClick={() => run("save", () => (mergeId ? onMerge(mergeId, payload()) : onSaveNew(payload())))}
              className="flex items-center gap-2 rounded-lg bg-ambar px-4 py-2.5 text-sm font-extrabold text-white hover:brightness-95 disabled:opacity-40">
              {busy === "save" ? <Loader2 size={15} className="animate-spin" /> : mergeId ? <Merge size={15} /> : <Plus size={15} />}
              {mergeId ? tx("Unir con el existente", "Merge with existing") : tx("Guardar como servicio nuevo", "Save as new service")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
