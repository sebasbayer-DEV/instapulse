// Catalogo de servicios principales de una empresa emisora.
//
// Un servicio principal es un bloque reutilizable con sus items adentro. Al
// usarlo en una cotizacion se copia: por eso el aviso de que tocar el catalogo
// no cambia lo ya cotizado — no es una advertencia decorativa, es como funciona.
import { useMemo, useState } from "react";
import { Search, Plus, Sparkles, ChevronDown, Pencil, Copy, Trash2, Loader2, X, FileText, CheckSquare, Clock, Package, Info, ArrowRight, FileUp } from "lucide-react";
import { tx } from "../../lib/i18n.js";

const input = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-ambar";
const lbl = "block text-[11px] font-bold text-slate-600";
const money = (n, cur = "COP") => new Intl.NumberFormat("es-CO", { style: "currency", currency: cur, maximumFractionDigits: 0 }).format(Number(n) || 0);

export const CATEGORIES = ["Estrategia", "Contenido", "Publicidad", "Eventos", "Producción", "Consultoría", "Otro"];
// Las categorias se guardan en español (son el valor); solo se traduce lo que se muestra.
const CAT_EN = { Estrategia: "Strategy", Contenido: "Content", Publicidad: "Advertising", Eventos: "Events", Producción: "Production", Consultoría: "Consulting", Otro: "Other" };
export const catLabel = (c) => tx(c, CAT_EN[c]);
const CAT_TONE = {
  Estrategia: "bg-ambar/15 text-ambar-dark",
  Contenido: "bg-sana/15 text-sana",
  Publicidad: "bg-sky-100 text-sky-700",
  Eventos: "bg-violet-100 text-violet-700",
  Producción: "bg-amber-100 text-amber-700",
  Consultoría: "bg-slate-200 text-slate-700",
  Otro: "bg-slate-100 text-slate-600",
};

const emptyItem = () => ({ _k: Math.random().toString(36).slice(2), name: "", description: "", defaultQuantity: 1, unitPrice: "", status: "activo" });
export const emptyService = (companyId) => ({
  companyId, name: "", description: "", category: "Estrategia",
  basePrice: "", currency: "COP", variablePrice: false, status: "activo", items: [emptyItem()],
});

function Metric({ icon: Icon, tone, label, value }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4">
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tone}`}><Icon size={18} /></span>
      <div className="min-w-0">
        <div className="truncate text-xs text-slate-500">{label}</div>
        <div className="text-xl font-extrabold text-slate-900">{value}</div>
      </div>
    </div>
  );
}

/** Alta y edicion de un servicio principal con sus items. */
function ServiceDrawer({ service, onSave, onClose }) {
  const [f, setF] = useState(() => ({ ...service, items: (service.items?.length ? service.items : [emptyItem()]).map((x) => ({ ...x, _k: x._k || x.id || Math.random().toString(36).slice(2) })) }));
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const setItem = (i, patch) => set("items", f.items.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const itemsTotal = f.items.reduce((s, it) => s + (Number(it.defaultQuantity) || 1) * (Number(it.unitPrice) || 0), 0);

  const save = async (status) => {
    setBusy(status); setError("");
    try { await onSave({ ...f, status, items: f.items.filter((it) => String(it.name || "").trim()) }); }
    catch (e) { setError(e.message); setBusy(""); }
  };

  return (
    <div className="fixed inset-0 z-[90] flex justify-end bg-slate-950/40 backdrop-blur-sm" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 p-5">
          <div>
            <h3 className="text-lg font-extrabold text-slate-900">{service.id ? tx("Editar servicio principal", "Edit main service") : tx("Nuevo servicio principal", "New main service")}</h3>
            <p className="text-xs text-slate-500">{tx("Se guarda en el catálogo de esta empresa para reutilizarlo en cotizaciones.", "It is saved to this company's catalog to reuse in quotes.")}</p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"><X size={18} /></button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          <label className="block"><span className={lbl}>{tx("Nombre", "Name")} <span className="text-quemada">*</span></span>
            <input autoFocus className={`${input} mt-1 font-bold`} value={f.name} onChange={(e) => set("name", e.target.value)} placeholder={tx("Consultoría para TikTok e Instagram", "TikTok and Instagram consulting")} />
          </label>
          <label className="block"><span className={lbl}>{tx("Descripción", "Description")}</span>
            <textarea rows={2} className={`${input} mt-1 resize-y`} value={f.description} onChange={(e) => set("description", e.target.value)} placeholder={tx("Qué incluye y para quién es", "What it includes and who it's for")} />
          </label>

          <div className="grid gap-4 sm:grid-cols-3">
            <label className="block"><span className={lbl}>{tx("Categoría", "Category")}</span>
              <select className={`${input} mt-1`} value={f.category} onChange={(e) => set("category", e.target.value)}>{CATEGORIES.map((c) => <option key={c} value={c}>{catLabel(c)}</option>)}</select>
            </label>
            <label className="block"><span className={lbl}>{tx("Moneda", "Currency")}</span>
              <select className={`${input} mt-1`} value={f.currency} onChange={(e) => set("currency", e.target.value)}><option>COP</option><option>USD</option><option>EUR</option></select>
            </label>
            <label className="block"><span className={lbl}>{tx("Precio base", "Base price")}</span>
              <input type="number" min="0" disabled={f.variablePrice} className={`${input} mt-1 disabled:bg-slate-50 disabled:text-slate-400`} value={f.variablePrice ? "" : f.basePrice} onChange={(e) => set("basePrice", e.target.value)} placeholder={f.variablePrice ? tx("Variable", "Variable") : "0"} />
            </label>
          </div>

          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={!!f.variablePrice} onChange={(e) => set("variablePrice", e.target.checked)} className="h-4 w-4 rounded border-slate-300 accent-[#E8A33D]" />
            {tx("Precio variable", "Variable price")} <span className="text-xs text-slate-400">{tx("— se define en cada cotización", "— set in each quote")}</span>
          </label>

          <div className="border-t border-slate-200 pt-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm font-bold text-slate-800">{tx("Ítems incluidos", "Included items")}</span>
              {!f.variablePrice && itemsTotal > 0 && <span className="text-xs text-slate-500">{tx("Suman", "Total")} {money(itemsTotal, f.currency)}</span>}
            </div>
            <div className="space-y-2">
              {f.items.map((it, i) => (
                <div key={it._k} className="rounded-xl border border-slate-200 p-2.5">
                  <div className="flex items-start gap-2">
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <input className={`${input} py-1.5 font-semibold`} value={it.name} onChange={(e) => setItem(i, { name: e.target.value })} placeholder={tx("Nombre del ítem", "Item name")} />
                      <input className={`${input} py-1.5 text-xs`} value={it.description || ""} onChange={(e) => setItem(i, { description: e.target.value })} placeholder={tx("Descripción (opcional)", "Description (optional)")} />
                    </div>
                    <div className="w-20 shrink-0">
                      <span className="text-[10px] font-bold text-slate-400">{tx("Cant.", "Qty")}</span>
                      <input type="number" min="0" className={`${input} py-1.5`} value={it.defaultQuantity ?? 1} onChange={(e) => setItem(i, { defaultQuantity: e.target.value })} />
                    </div>
                    <div className="w-32 shrink-0">
                      <span className="text-[10px] font-bold text-slate-400">{tx("Valor unitario", "Unit price")}</span>
                      <input type="number" min="0" className={`${input} py-1.5`} value={it.unitPrice ?? ""} onChange={(e) => setItem(i, { unitPrice: e.target.value })} placeholder="0" />
                    </div>
                    <button onClick={() => set("items", f.items.filter((_, j) => j !== i))} title={tx("Eliminar ítem", "Delete item")} className="mt-4 shrink-0 text-slate-300 hover:text-quemada"><Trash2 size={15} /></button>
                  </div>
                </div>
              ))}
            </div>
            <button onClick={() => set("items", [...f.items, emptyItem()])} className="mt-2 flex items-center gap-1 rounded-lg border-2 border-ambar px-3 py-2 text-xs font-extrabold text-ambar-dark hover:bg-ambar/10"><Plus size={14} /> {tx("Agregar ítem", "Add item")}</button>
          </div>

          {error && <p className="rounded-lg bg-quemada/10 p-3 text-sm text-quemada">{error}</p>}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 p-4">
          <button onClick={onClose} className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50">{tx("Cancelar", "Cancel")}</button>
          <button disabled={!f.name.trim() || !!busy} onClick={() => save("borrador")} className="flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40">
            {busy === "borrador" && <Loader2 size={14} className="animate-spin" />} {tx("Guardar borrador", "Save draft")}
          </button>
          <button disabled={!f.name.trim() || !!busy} onClick={() => save("activo")} className="flex items-center gap-2 rounded-lg bg-ambar px-4 py-2.5 text-sm font-extrabold text-white hover:brightness-95 disabled:opacity-40">
            {busy === "activo" && <Loader2 size={14} className="animate-spin" />} {tx("Guardar servicio principal", "Save main service")}
          </button>
        </div>
      </div>
    </div>
  );
}

function ServiceCard({ service, usedIn, open, onToggle, onUse, onEdit, onDuplicate, onDelete }) {
  const tone = CAT_TONE[service.category] || CAT_TONE.Otro;
  const items = service.items || [];
  return (
    <div className="rounded-2xl border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center gap-3 p-4">
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tone}`}><Package size={18} /></span>
        <button onClick={onToggle} className="min-w-0 flex-1 text-left">
          <div className="flex flex-wrap items-center gap-2">
            <span className="truncate font-extrabold text-slate-900">{service.name}</span>
            {service.status === "borrador" && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500">{tx("Borrador", "Draft")}</span>}
          </div>
          <div className="truncate text-xs text-slate-500">{service.description || tx("Sin descripción", "No description")}</div>
        </button>
        <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${tone}`}>{catLabel(service.category)}</span>
        <span className="shrink-0 text-xs text-slate-500">{items.length} {items.length === 1 ? tx("ítem", "item") : tx("ítems", "items")}</span>
        <div className="shrink-0 text-right">
          {service.variablePrice
            ? <div className="text-sm font-extrabold text-slate-900">{tx("Precio variable", "Variable price")}</div>
            : <><div className="text-[10px] text-slate-400">{tx("Desde", "From")}</div><div className="text-sm font-extrabold text-slate-900">{money(service.basePrice, service.currency)} <span className="text-[10px] text-slate-400">{service.currency}</span></div></>}
        </div>
        <div className="shrink-0 text-right">
          <div className="text-[10px] text-slate-400">{tx("Usado en", "Used in")}</div>
          <div className="text-sm font-bold text-slate-700">{usedIn} {usedIn === 1 ? tx("cotización", "quote") : tx("cotizaciones", "quotes")}</div>
        </div>
        <button onClick={onToggle} className="shrink-0 rounded-lg border border-slate-200 p-1.5 text-slate-400 hover:bg-slate-50">
          <ChevronDown size={17} className={`transition ${open ? "rotate-180" : ""}`} />
        </button>
      </div>

      {open && (
        <div className="border-t border-slate-100 p-4">
          {items.length > 0 ? (
            <>
              <div className="mb-2 text-[11px] font-bold text-slate-500">{tx("Ítems incluidos", "Included items")}</div>
              <div className="flex flex-wrap gap-2">
                {items.map((it) => (
                  <span key={it.id} title={[it.description, `${it.defaultQuantity} × ${money(it.unitPrice, service.currency)}`].filter(Boolean).join(" · ")}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-700">
                    <span className="h-1.5 w-1.5 rounded-full bg-ambar" /> {it.name}
                  </span>
                ))}
              </div>
            </>
          ) : <p className="text-xs text-slate-400">{tx("Este servicio todavía no tiene ítems.", "This service has no items yet.")}</p>}

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button onClick={onUse} className="flex items-center gap-1.5 rounded-lg bg-ambar px-3.5 py-2 text-xs font-extrabold text-white hover:brightness-95"><FileText size={14} /> {tx("Usar en cotización", "Use in quote")}</button>
            <button onClick={onEdit} className="flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"><Pencil size={14} /> {tx("Editar", "Edit")}</button>
            <button onClick={onDuplicate} className="flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"><Copy size={14} /> {tx("Duplicar", "Duplicate")}</button>
            <button onClick={onDelete} className="ml-auto flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold text-slate-400 hover:bg-quemada/10 hover:text-quemada"><Trash2 size={14} /> {tx("Eliminar", "Delete")}</button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ServicesCatalog({ company, services, proposals, suggestions = [], aiBusy, onCreate, onUpdate, onDuplicate, onDelete, onUse, onImportAi, onImportFile, onReviewSuggestion, onSeeAllSuggestions }) {
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState("all");
  const [openId, setOpenId] = useState(null);
  const [drawer, setDrawer] = useState(null);
  const [noticeOpen, setNoticeOpen] = useState(true);

  // "Usado en N cotizaciones" sale del id que quedó grabado al copiar el
  // servicio, no de comparar nombres parecidos.
  const usage = useMemo(() => {
    const map = new Map();
    const thisMonth = new Set();
    const now = new Date();
    for (const p of proposals) {
      const ids = new Set((p.items || []).map((it) => it.sourceServiceId).filter(Boolean));
      const d = new Date(p.updatedAt || p.createdAt);
      const sameMonth = d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
      for (const id of ids) {
        map.set(id, (map.get(id) || 0) + 1);
        if (sameMonth) thisMonth.add(id);
      }
    }
    return { map, thisMonth };
  }, [proposals]);

  const q = query.trim().toLowerCase();
  const shown = services.filter((s) => {
    if (cat !== "all" && s.category !== cat) return false;
    if (!q) return true;
    return [s.name, s.description, ...(s.items || []).map((i) => i.name)].filter(Boolean).join(" ").toLowerCase().includes(q);
  });

  const pendientes = suggestions.filter((s) => s.status !== "descartada" && s.status !== "guardada").length;

  const save = async (payload) => {
    if (payload.id) await onUpdate(payload.id, payload);
    else await onCreate({ ...payload, companyId: company.id });
    setDrawer(null);
  };

  return (
    <div className="space-y-4">
      {noticeOpen && (
        <div className="flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50 p-3.5 text-sm text-slate-700">
          <Info size={16} className="mt-0.5 shrink-0 text-sky-600" />
          <span className="flex-1">{tx("Los cambios en este catálogo no modifican cotizaciones ya creadas.", "Changes to this catalog don't modify quotes already created.")}</span>
          <button onClick={() => setNoticeOpen(false)} className="shrink-0 text-slate-400 hover:text-slate-700"><X size={16} /></button>
        </div>
      )}

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-xl font-extrabold text-slate-900">{tx("Servicios principales", "Main services")}</h3>
          <p className="text-sm text-slate-500">{tx("Crea un catálogo reutilizable para añadir servicios completos a nuevas cotizaciones.", "Build a reusable catalog to add complete services to new quotes.")}</p>
        </div>
        <div className="flex flex-wrap items-start gap-2">
          <div className="relative">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={tx("Buscar servicio principal…", "Search main service…")} className="w-56 rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-ambar" />
          </div>
          <select value={cat} onChange={(e) => setCat(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm">
            <option value="all">{tx("Categoría", "Category")}</option>
            {CATEGORIES.map((c) => <option key={c} value={c}>{catLabel(c)}</option>)}
          </select>
          <div className="text-center">
            <div className="flex items-center gap-2">
              <button disabled={!!aiBusy} onClick={onImportAi} className="flex items-center gap-1.5 rounded-lg border border-violet-300 px-3 py-2.5 text-sm font-bold text-violet-700 transition hover:bg-violet-50 disabled:opacity-50">
                {aiBusy === "quotes" ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />} {tx("Importar con IA desde cotizaciones", "Import from quotes with AI")}
              </button>
              <label className={`flex cursor-pointer items-center gap-1.5 rounded-lg border border-violet-300 px-3 py-2.5 text-sm font-bold text-violet-700 transition hover:bg-violet-50 ${aiBusy ? "pointer-events-none opacity-50" : ""}`}>
                {aiBusy === "file" ? <Loader2 size={15} className="animate-spin" /> : <FileUp size={15} />} {tx("Subir PDF", "Upload PDF")}
                <input hidden type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  onChange={(e) => { const f = e.target.files?.[0]; if (f) onImportFile(f); e.target.value = ""; }} />
              </label>
            </div>
            <p className="mt-1 max-w-[330px] text-[11px] leading-tight text-slate-400">{tx("La IA agrupa servicios similares de tus cotizaciones anteriores, o los lee de un PDF que subas.", "AI groups similar services from your past quotes, or reads them from a PDF you upload.")}</p>
          </div>
          <button onClick={() => setDrawer(emptyService(company.id))} className="flex items-center gap-1.5 rounded-lg bg-ambar px-4 py-2.5 text-sm font-extrabold text-white transition hover:brightness-95">
            <Plus size={16} /> {tx("Nuevo servicio principal", "New main service")}
          </button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric icon={Package} tone="bg-ambar/15 text-ambar-dark" label={tx("Servicios guardados", "Saved services")} value={services.length} />
        <Metric icon={CheckSquare} tone="bg-sana/15 text-sana" label={tx("Usados este mes", "Used this month")} value={usage.thisMonth.size} />
        <Metric icon={Sparkles} tone="bg-violet-100 text-violet-700" label={tx("Detectados por IA", "Detected by AI")} value={suggestions.length} />
        <Metric icon={Clock} tone="bg-amber-100 text-amber-700" label={tx("Pendientes de revisar", "Pending review")} value={pendientes} />
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-3">
        <div className="space-y-3 xl:col-span-2">
          {!services.length ? (
            <div className="rounded-2xl border-2 border-dashed border-slate-200 p-10 text-center">
              <Package size={28} className="mx-auto text-slate-300" />
              <p className="mt-2 text-sm font-semibold text-slate-700">{tx("Todavía no hay servicios en el catálogo", "No services in the catalog yet")}</p>
              <p className="mt-1 text-sm text-slate-500">{tx("Guarda los bloques que repites y añádelos completos a cada cotización.", "Save the blocks you repeat and add them whole to each quote.")}</p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                <button onClick={() => setDrawer(emptyService(company.id))} className="flex items-center gap-1.5 rounded-lg bg-ambar px-4 py-2.5 text-sm font-extrabold text-white hover:brightness-95"><Plus size={16} /> {tx("Crear el primero", "Create the first one")}</button>
                <label className={`flex cursor-pointer items-center gap-1.5 rounded-lg border border-violet-300 px-4 py-2.5 text-sm font-bold text-violet-700 hover:bg-violet-50 ${aiBusy ? "pointer-events-none opacity-50" : ""}`}>
                  {aiBusy === "file" ? <Loader2 size={15} className="animate-spin" /> : <FileUp size={15} />} {tx("Subir un PDF y que la IA los lea", "Upload a PDF and let AI read them")}
                  <input hidden type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                    onChange={(e) => { const f = e.target.files?.[0]; if (f) onImportFile(f); e.target.value = ""; }} />
                </label>
              </div>
              <p className="mt-2 text-xs text-slate-400">{tx("Si ya tienes una cotización o lista de precios en PDF, es la forma más rápida de empezar.", "If you already have a quote or price list as a PDF, it's the fastest way to start.")}</p>
            </div>
          ) : !shown.length ? (
            <p className="rounded-2xl border-2 border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">{tx("Ningún servicio coincide con la búsqueda.", "No service matches your search.")}</p>
          ) : shown.map((s) => (
            <ServiceCard
              key={s.id} service={s} usedIn={usage.map.get(s.id) || 0}
              open={openId === s.id} onToggle={() => setOpenId(openId === s.id ? null : s.id)}
              onUse={() => onUse(s)} onEdit={() => setDrawer(s)} onDuplicate={() => onDuplicate(s.id)}
              onDelete={() => { if (confirm(tx(`¿Eliminar "${s.name}" del catálogo?\n\nLas cotizaciones que ya lo usan no se modifican.`, `Delete "${s.name}" from the catalog?\n\nQuotes that already use it won't be modified.`))) onDelete(s.id); }}
            />
          ))}
        </div>

        <aside className="rounded-2xl border border-violet-200 bg-violet-50/50 p-4">
          <div className="flex items-center gap-1.5 font-bold text-slate-900"><Sparkles size={16} className="text-violet-600" /> {tx("Sugerencias de IA", "AI suggestions")}</div>
          <p className="mt-1 text-xs text-slate-500">{tx("Servicios detectados en tus cotizaciones que puedes guardar y reutilizar.", "Services detected in your quotes that you can save and reuse.")}</p>

          {!suggestions.length ? (
            <p className="mt-4 rounded-xl border border-dashed border-violet-200 bg-white p-4 text-center text-xs text-slate-500">
              {tx("Todavía no hay sugerencias. Usa ", "No suggestions yet. Use ")}<b>{tx("Importar con IA", "Import with AI")}</b>{tx(" para analizar tus cotizaciones anteriores.", " to analyze your past quotes.")}
            </p>
          ) : (
            <div className="mt-3 space-y-2">
              {suggestions.slice(0, 4).map((s) => (
                <div key={s.id} className="flex items-center gap-2.5 rounded-xl border border-violet-200 bg-white p-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-violet-100 text-violet-700"><Sparkles size={15} /></span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-bold text-slate-900">{s.suggestedName}</div>
                    <div className="truncate text-[11px] text-slate-500">
                      {s.sourceFileName ? tx(`De ${s.sourceFileName}`, `From ${s.sourceFileName}`) : tx(`Encontrada en ${s.sourceProposalIds?.length || 0} ${(s.sourceProposalIds?.length || 0) === 1 ? "cotización" : "cotizaciones"}`, `Found in ${s.sourceProposalIds?.length || 0} ${(s.sourceProposalIds?.length || 0) === 1 ? "quote" : "quotes"}`)}
                      {s.confidence ? tx(` · ${s.confidence}% de confianza`, ` · ${s.confidence}% confidence`) : ""}
                    </div>
                  </div>
                  <button onClick={() => onReviewSuggestion(s)} className="shrink-0 rounded-lg border border-violet-300 bg-white px-3 py-1.5 text-xs font-bold text-violet-700 hover:bg-violet-50">{tx("Revisar", "Review")}</button>
                </div>
              ))}
              {suggestions.length > 4 && (
                <button onClick={onSeeAllSuggestions} className="flex w-full items-center justify-center gap-1.5 pt-1 text-xs font-bold text-violet-700 hover:underline">
                  {tx("Ver todas las sugerencias", "See all suggestions")} ({suggestions.length}) <ArrowRight size={13} />
                </button>
              )}
            </div>
          )}
        </aside>
      </div>

      {drawer && <ServiceDrawer service={drawer} onSave={save} onClose={() => setDrawer(null)} />}
    </div>
  );
}
