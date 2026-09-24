// Heatmap dia x franja horaria (violeta -> rosa -> rojo segun engagement rate).
// Consume analysis.contentIntelligence.timing.heatmap (backend: content-intelligence.js).
import { Target } from "lucide-react";
import { tx } from "../../lib/i18n.js";

const DAY_ORDER = ["lunes", "martes", "miercoles", "jueves", "viernes", "sabado", "domingo"];
const DAY_LABEL_ES = { lunes: "Lun", martes: "Mar", miercoles: "Mié", jueves: "Jue", viernes: "Vie", sabado: "Sáb", domingo: "Dom" };
const DAY_LABEL_EN = { lunes: "Mon", martes: "Tue", miercoles: "Wed", jueves: "Thu", viernes: "Fri", sabado: "Sat", domingo: "Sun" };

// Escala de color por intensidad (0-1): indigo -> purpura -> fucsia -> rosa -> rojo.
const STOPS = [
  [0, [67, 56, 202]],
  [0.35, [126, 34, 206]],
  [0.6, [192, 38, 211]],
  [0.8, [219, 39, 119]],
  [1, [239, 68, 68]],
];

function intensityColor(t) {
  const x = Math.max(0, Math.min(1, t));
  for (let i = 0; i < STOPS.length - 1; i++) {
    const [t0, c0] = STOPS[i];
    const [t1, c1] = STOPS[i + 1];
    if (x >= t0 && x <= t1) {
      const local = (x - t0) / (t1 - t0 || 1);
      const rgb = c0.map((v, idx) => Math.round(v + (c1[idx] - v) * local));
      return `rgb(${rgb.join(",")})`;
    }
  }
  const last = STOPS.at(-1)[1];
  return `rgb(${last.join(",")})`;
}

export default function HourlyHeatmap({ timing }) {
  const heatmap = timing?.heatmap;
  if (!heatmap?.length) {
    return <p className="text-slate-600">{tx("No hay suficientes publicaciones para el heatmap horario.", "Not enough posts for the hourly heatmap.")}</p>;
  }
  const DAY_LABEL = tx(DAY_LABEL_ES, DAY_LABEL_EN);

  // Columnas (franjas horarias), en el orden en que llegan del backend (ya ordenadas por hora).
  const ranges = [];
  const seenRange = new Set();
  for (const c of heatmap) {
    if (!seenRange.has(c.rangeId)) {
      seenRange.add(c.rangeId);
      ranges.push({ id: c.rangeId, hourFrom: c.hourFrom });
    }
  }

  const byKey = new Map(heatmap.map((c) => [`${c.day}|${c.rangeId}`, c]));
  const maxER = Math.max(0.01, ...heatmap.map((c) => c.avgER));

  // Top 3 momentos mas confiables (prioriza celdas con >=2 posts, luego mayor ER):
  // se marcan con un anillo blanco ademas del color, para que no dependa solo de leer intensidad.
  const ranked = heatmap
    .filter((c) => c.count > 0)
    .sort((a, b) => {
      const ra = a.count >= 2 ? 1 : 0;
      const rb = b.count >= 2 ? 1 : 0;
      return rb - ra || b.avgER - a.avgER;
    });
  const bestKeys = new Set(ranked.slice(0, 3).map((c) => `${c.day}|${c.rangeId}`));

  const headerCells = [
    <div key="corner" />,
    ...ranges.map((r) => (
      <div key={`h-${r.id}`} className="text-center text-[10px] font-medium text-slate-500">
        {r.hourFrom}
      </div>
    )),
  ];

  const bodyCells = DAY_ORDER.flatMap((day, dayIdx) => [
    <div key={`d-${day}`} className="flex items-center text-[11px] font-medium text-slate-600">
      {DAY_LABEL[day]}
    </div>,
    ...ranges.map((r, rangeIdx) => {
      const key = `${day}|${r.id}`;
      const cell = byKey.get(key);
      const has = !!cell && cell.count > 0;
      const isBest = bestKeys.has(key);
      const t = has ? cell.avgER / maxER : 0;
      const delayMs = (dayIdx * ranges.length + rangeIdx) * 12;
      return (
        <div
          key={key}
          title={
            has
              ? `${isBest ? tx("🎯 Mejor momento — ", "🎯 Best time — ") : ""}${DAY_LABEL[day]} ${r.hourFrom}h: ER ${cell.avgER}% (${cell.count} post${cell.count > 1 ? "s" : ""})`
              : tx(`${DAY_LABEL[day]} ${r.hourFrom}h: sin publicaciones`, `${DAY_LABEL[day]} ${r.hourFrom}h: no posts`)
          }
          className={`relative aspect-square animate-fadein rounded-[3px] transition-transform ${
            isBest ? "z-10 scale-110 ring-2 ring-slate-900 shadow-[0_0_8px_rgba(15,23,42,0.45)]" : ""
          }`}
          style={{ background: has ? intensityColor(t) : "rgba(148,163,184,0.18)", animationDelay: `${delayMs}ms`, animationFillMode: "backwards" }}
        >
          {isBest && (
            <span className="absolute inset-0 flex items-center justify-center text-[8px] leading-none text-white">★</span>
          )}
        </div>
      );
    }),
  ]);

  return (
    <div>
      {timing.recommendation && (
        <div className="mb-3 flex items-start gap-2 rounded-lg border border-accent/40 bg-accent/10 px-3 py-2 text-sm text-slate-800">
          <Target size={16} className="mt-0.5 shrink-0 text-accent-light" />
          <span>{timing.recommendation}</span>
        </div>
      )}

      <div className="overflow-x-auto">
        <div
          className="inline-grid w-full gap-1"
          style={{ gridTemplateColumns: `28px repeat(${ranges.length}, minmax(20px, 1fr))` }}
        >
          {headerCells}
          {bodyCells}
        </div>
      </div>
      <p className="mt-3 text-xs text-slate-500">
        <span className="text-slate-900">★</span>{" "}
        {tx(
          `= tus momentos más confiables (mayor engagement, con más de una publicación). Basado en el engagement rate promedio por día y franja horaria (${timing.timeZone}). Celdas grises = sin publicaciones.`,
          `= your most reliable times (highest engagement, with more than one post). Based on average engagement rate by day and time slot (${timing.timeZone}). Gray cells = no posts.`
        )}
      </p>
    </div>
  );
}
