// Elegir servicios del catálogo para meterlos en una cotización. Permite
// llevarse el servicio completo o solo algunos de sus ítems.
//
// Lo que entra a la cotización es siempre una COPIA: por eso el aviso de que
// tocar el catálogo después no cambia lo ya cotizado.
import { useState } from "react";
import { X, Search, ChevronDown, Package, Info, Check } from "lucide-react";
import { tx } from "../../lib/i18n.js";
import { catLabel } from "./ServicesCatalog.jsx";

const money = (n, cur = "COP") => new Intl.NumberFormat("es-CO", { style: "currency", currency: cur, maximumFractionDigits: 0 }).format(Number(n) || 0);

let seq = 0;
const uid = () => `cat${++seq}_${Math.random().toString(36).slice(2, 7)}`;

/** Servicio (o parte de él) → bloque de cotización. Siempre copia. */
function toBlock(service, itemIds) {
  const items = (service.items || []).filter((it) => !itemIds || itemIds.has(it.id));
  return {
    _uid: uid(),
    name: service.name,
    description: service.description || "",
    sourceServiceId: service.id,
    quantity: 1,
    unit: "unidad",
    months: 1,
    cost: "",
    unitPrice: service.variablePrice || items.length ? "" : Number(service.basePrice) || 0,
    priceOptions: items.map((it) => ({
      label: it.name,
      description: it.description || "",
      quantity: Number(it.defaultQuantity) || 1,
      unitPrice: Number(it.unitPrice) || 0,
      priceCop: (Number(it.defaultQuantity) || 1) * (Number(it.unitPrice) || 0),
    })),
  };
}

export default function CatalogPicker({ services, onAdd, onClose }) {
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState(null);
  // servicio -> Set de ids de ítems elegidos. Set vacío = servicio completo.
  const [picked, setPicked] = useState(() => new Map());

  const q = query.trim().toLowerCase();
  const shown = services.filter((s) => !q || [s.name, s.description, ...(s.items || []).map((i) => i.name)].filter(Boolean).join(" ").toLowerCase().includes(q));

  const toggleService = (s) => setPicked((prev) => {
    const next = new Map(prev);
    if (next.has(s.id)) next.delete(s.id);
    else next.set(s.id, new Set((s.items || []).map((i) => i.id)));
    return next;
  });

  const toggleItem = (s, itemId) => setPicked((prev) => {
    const next = new Map(prev);
    const set = new Set(next.get(s.id) || []);
    set.has(itemId) ? set.delete(itemId) : set.add(itemId);
    if (!set.size && !(s.items || []).length) next.delete(s.id);
    else next.set(s.id, set);
    return next;
  });

  const totalBlocks = picked.size;
  const confirm = () => {
    const blocks = [...picked.entries()].map(([id, itemIds]) => {
      const s = services.find((x) => x.id === id);
      const all = new Set((s.items || []).map((i) => i.id));
      const isAll = itemIds.size === all.size;
      return toBlock(s, isAll ? null : itemIds);
    });
    if (blocks.length) onAdd(blocks);
  };

  return (
    <div className="fixed inset-0 z-[95] flex justify-end bg-slate-950/40 backdrop-blur-sm" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="flex h-full w-full max-w-xl flex-col bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 p-5">
          <div>
            <h3 className="text-lg font-extrabold text-slate-900">{tx("Añadir del catálogo", "Add from catalog")}</h3>
            <p className="text-xs text-slate-500">{tx("Servicios guardados de esta empresa. Puedes llevarte el servicio completo o solo algunos ítems.", "This company's saved services. You can add the whole service or just some of its items.")}</p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"><X size={18} /></button>
        </div>

        <div className="border-b border-slate-200 p-4">
          <div className="relative">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder={tx("Buscar servicio guardado…", "Search saved services…")} className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-ambar" />
          </div>
        </div>

        <div className="flex-1 space-y-2 overflow-y-auto p-4">
          {!shown.length && <p className="rounded-xl border-2 border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">{services.length ? tx("Ningún servicio coincide.", "No services match.") : tx("Esta empresa todavía no tiene servicios guardados.", "This company has no saved services yet.")}</p>}
          {shown.map((s) => {
            const chosen = picked.get(s.id);
            const items = s.items || [];
            const allChosen = chosen && items.length && chosen.size === items.length;
            return (
              <div key={s.id} className={`rounded-xl border transition ${chosen ? "border-ambar bg-ambar/[0.05]" : "border-slate-200"}`}>
                <div className="flex items-center gap-3 p-3">
                  <button onClick={() => toggleService(s)} title={chosen ? tx("Quitar", "Remove") : tx("Añadir servicio completo", "Add whole service")}
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border-2 transition ${chosen ? "border-ambar bg-ambar text-white" : "border-slate-300"}`}>
                    {chosen && <Check size={13} />}
                  </button>
                  <button onClick={() => setOpenId(openId === s.id ? null : s.id)} className="min-w-0 flex-1 text-left">
                    <div className="truncate font-bold text-slate-900">{s.name}</div>
                    <div className="truncate text-xs text-slate-500">
                      {[s.category && catLabel(s.category), `${items.length} ${items.length === 1 ? tx("ítem", "item") : tx("ítems", "items")}`, s.variablePrice ? tx("Precio variable", "Variable price") : tx(`Desde ${money(s.basePrice, s.currency)}`, `From ${money(s.basePrice, s.currency)}`)].filter(Boolean).join("  ·  ")}
                    </div>
                  </button>
                  {chosen && !allChosen && items.length > 0 && <span className="shrink-0 rounded-full bg-ambar/15 px-2 py-0.5 text-[10px] font-bold text-ambar-dark">{tx(`${chosen.size} de ${items.length}`, `${chosen.size} of ${items.length}`)}</span>}
                  {!!items.length && (
                    <button onClick={() => setOpenId(openId === s.id ? null : s.id)} className="shrink-0 rounded p-1 text-slate-400 hover:bg-slate-100">
                      <ChevronDown size={16} className={`transition ${openId === s.id ? "rotate-180" : ""}`} />
                    </button>
                  )}
                </div>

                {openId === s.id && !!items.length && (
                  <div className="space-y-1 border-t border-slate-100 p-3">
                    <div className="mb-1 text-[11px] font-bold text-slate-500">{tx("Elige qué ítems llevar", "Choose which items to add")}</div>
                    {items.map((it) => {
                      const on = chosen?.has(it.id);
                      return (
                        <button key={it.id} onClick={() => toggleItem(s, it.id)} className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition hover:bg-white">
                          <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border-2 transition ${on ? "border-ambar bg-ambar text-white" : "border-slate-300"}`}>{on && <Check size={11} />}</span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm text-slate-800">{it.name}</span>
                            {it.description && <span className="block truncate text-[11px] text-slate-500">{it.description}</span>}
                          </span>
                          <span className="shrink-0 text-xs font-bold text-slate-600">{it.defaultQuantity} × {money(it.unitPrice, s.currency)}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="border-t border-slate-200 p-4">
          <p className="mb-3 flex items-start gap-2 text-[11px] text-slate-500">
            <Info size={13} className="mt-0.5 shrink-0 text-slate-400" />
            {tx("Se añade una copia: los cambios que hagas aquí no modifican el catálogo, y los del catálogo no modifican esta cotización.", "A copy is added: changes you make here don't affect the catalog, and catalog changes don't affect this quote.")}
          </p>
          <div className="flex items-center justify-end gap-2">
            <button onClick={onClose} className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50">{tx("Cancelar", "Cancel")}</button>
            <button disabled={!totalBlocks} onClick={confirm} className="flex items-center gap-2 rounded-lg bg-ambar px-4 py-2.5 text-sm font-extrabold text-white hover:brightness-95 disabled:opacity-40">
              <Package size={15} /> {tx("Añadir", "Add")} {totalBlocks ? `(${totalBlocks})` : ""}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
