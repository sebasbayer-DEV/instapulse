// Heatmap compacto día × franja horaria (violeta según engagement). Marca
// con estrella los dos momentos más confiables. Lo usan el home y Audiencia.
// Con onSelect, cada cuadro se puede tocar (el home muestra el detalle).
import { Star } from "lucide-react";
import { tx } from "../../lib/i18n.js";

const DAY_ORDER = ["lunes", "martes", "miercoles", "jueves", "viernes", "sabado", "domingo"];
const DAY_LABEL_ES = { lunes: "Lun", martes: "Mar", miercoles: "Mié", jueves: "Jue", viernes: "Vie", sabado: "Sáb", domingo: "Dom" };
const DAY_LABEL_EN = { lunes: "Mon", martes: "Tue", miercoles: "Wed", jueves: "Thu", viernes: "Fri", sabado: "Sat", domingo: "Sun" };

export default function MiniHeatmap({ timing, cell = "h-5", selected, onSelect }) {
  const DAY_LABEL = tx(DAY_LABEL_ES, DAY_LABEL_EN);
  const heatmap = timing?.heatmap || [];
  if (!heatmap.length) return <p className="text-xs text-slate-500">{tx("Sin datos de horarios todavía.", "No timing data yet.")}</p>;
  const ranges = [];
  const seen = new Set();
  for (const c of heatmap) if (!seen.has(c.rangeId)) { seen.add(c.rangeId); ranges.push(c); }
  const byKey = new Map(heatmap.map((c) => [`${c.day}|${c.rangeId}`, c]));
  const max = Math.max(0.01, ...heatmap.map((c) => c.avgER));
  const best = new Set(heatmap.filter((c) => c.count > 0).sort((a, b) => (b.count >= 2) - (a.count >= 2) || b.avgER - a.avgER).slice(0, 2).map((c) => `${c.day}|${c.rangeId}`));
  return (
    <div className="grid gap-1" style={{ gridTemplateColumns: `30px repeat(${ranges.length}, minmax(0, 1fr))` }}>
      <div />
      {ranges.map((r) => <div key={r.rangeId} className="text-center text-[9px] font-semibold text-slate-400">{r.hourFrom}</div>)}
      {DAY_ORDER.flatMap((d) => [
        <div key={d} className="text-[10px] font-semibold text-slate-500">{DAY_LABEL[d]}</div>,
        ...ranges.map((r) => {
          const c = byKey.get(`${d}|${r.rangeId}`);
          const t = c && c.count ? c.avgER / max : 0;
          const isBest = best.has(`${d}|${r.rangeId}`);
          const key = `${d}|${r.rangeId}`;
          const isSel = selected === key;
          const Tag = onSelect ? "button" : "div";
          return (
            <Tag
              key={`${d}-${r.rangeId}`}
              {...(onSelect ? { type: "button", onClick: () => onSelect(isSel ? null : key), "aria-pressed": isSel, "aria-label": `${DAY_LABEL[d]} ${r.hourFrom}h` } : {})}
              title={c && c.count ? `${DAY_LABEL[d]} ${r.hourFrom}h · engagement ${c.avgER}%` : ""}
              className={`relative ${cell} rounded-[3px] transition ${isSel ? "z-10 scale-125 ring-2 ring-ambar shadow-md" : isBest ? "ring-2 ring-carbon" : ""} ${onSelect ? "cursor-pointer hover:scale-110 hover:shadow" : ""}`}
              style={{ background: t ? `rgba(124,58,237,${0.15 + t * 0.85})` : "#F1F5F9" }}
            >
              {isBest && <Star size={9} className="absolute inset-0 m-auto text-white" fill="white" />}
            </Tag>
          );
        }),
      ])}
    </div>
  );
}
