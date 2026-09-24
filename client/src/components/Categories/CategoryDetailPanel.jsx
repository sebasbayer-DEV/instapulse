// Panel lateral de detalle: categoria seleccionada con pestanas
// Resumen / Publicaciones / Analisis (analogo al panel derecho del mock).
import { useState } from "react";
import { AreaChart, Area, ResponsiveContainer } from "recharts";
import { Trophy } from "lucide-react";
import { categoryIcon, categoryColor } from "../../lib/categoryVisuals.js";
import { fmtNumber } from "../../lib/categoryStats.js";
import CategoryPostRow from "./CategoryPostRow.jsx";
import { tx } from "../../lib/i18n.js";

const getTabs = () => [
  { id: "resumen", label: tx("Resumen", "Overview") },
  { id: "publicaciones", label: tx("Publicaciones", "Posts") },
  { id: "analisis", label: tx("Análisis", "Analysis") },
];

function Stat({ value, label }) {
  return (
    <div>
      <div className="text-xl font-extrabold text-slate-900">{value}</div>
      <div className="text-xs text-slate-500">{label}</div>
    </div>
  );
}

function Sparkline({ posts }) {
  const data = [...posts]
    .filter((p) => p.timestamp && p.insights && typeof p.insights.reach === "number")
    .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp))
    .map((p, i) => ({ i, v: p.insights.reach }));

  if (data.length < 2) return null;

  return (
    <div className="h-16 w-28 shrink-0">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 4, right: 2, left: 2, bottom: 0 }}>
          <defs>
            <linearGradient id="cat-detail-spark" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3B82F6" stopOpacity={0.6} />
              <stop offset="100%" stopColor="#3B82F6" stopOpacity={0} />
            </linearGradient>
          </defs>
          <Area
            type="monotone"
            dataKey="v"
            stroke="#3B82F6"
            strokeWidth={2}
            fill="url(#cat-detail-spark)"
            dot={false}
            isAnimationActive
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export default function CategoryDetailPanel({ category, baselineER, onViewAll }) {
  const [tab, setTab] = useState("resumen");

  if (!category) {
    return (
      <div className="flex h-full items-center justify-center rounded-2xl border border-slate-200 bg-white shadow-sm p-8 text-center text-sm text-slate-500 print-card">
        {tx("Elige una categoría de la tabla para ver su detalle.", "Pick a category from the table to see its details.")}
      </div>
    );
  }

  const Icon = categoryIcon(category.nombre);
  const tone = categoryColor(category.id);
  const { posts, avgReach, totalInteractions, bestPosts } = category.stats;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm print-card">
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 p-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${tone.bg} ${tone.text}`}>
            <Icon size={17} />
          </span>
          <h3 className="truncate text-base font-bold text-slate-900">{category.nombre}</h3>
        </div>
        {category.lift >= 15 && (
          <span className="flex shrink-0 items-center gap-1 rounded-full bg-accent/15 px-2.5 py-1 text-[11px] font-bold text-accent-light">
            <Trophy size={12} /> {tx("Mejor categoría", "Top category")}
          </span>
        )}
      </div>

      <div className="flex gap-4 border-b border-slate-200 px-4">
        {getTabs().map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`border-b-2 py-2.5 text-sm font-semibold transition ${
              tab === t.id ? "border-accent text-accent-light" : "border-transparent text-slate-500 hover:text-slate-600"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="p-4">
        {tab === "resumen" && (
          <div className="space-y-5">
            <div>
              <div className="mb-2 text-sm font-semibold text-slate-600">{tx(`Rendimiento de ${category.nombre}`, `${category.nombre} performance`)}</div>
              <div className="flex items-center justify-between gap-3">
                <div className="grid flex-1 grid-cols-2 gap-3">
                  <Stat value={`${category.avgER}%`} label="Engagement Rate" />
                  <Stat value={fmtNumber(avgReach)} label={tx("Alcance promedio", "Avg. reach")} />
                  <Stat value={fmtNumber(totalInteractions)} label={tx("Interacciones totales", "Total interactions")} />
                  <Stat value={category.count} label={tx("Posts publicados", "Posts published")} />
                </div>
                <Sparkline posts={posts} />
              </div>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-600">{tx("Mejores publicaciones", "Top posts")}</span>
                <button onClick={() => setTab("publicaciones")} className="text-xs font-semibold text-accent-light hover:underline">
                  {tx("Ver todas >", "View all >")}
                </button>
              </div>
              <div className="space-y-1">
                {bestPosts.slice(0, 5).map((p) => (
                  <CategoryPostRow key={p.id} post={p} />
                ))}
                {!bestPosts.length && <p className="text-xs text-slate-500">{tx("Sin publicaciones con datos suficientes.", "No posts with enough data.")}</p>}
              </div>
            </div>
          </div>
        )}

        {tab === "publicaciones" && (
          <div className="space-y-1">
            {bestPosts.map((p) => (
              <CategoryPostRow key={p.id} post={p} />
            ))}
            {!bestPosts.length && <p className="text-xs text-slate-500">{tx("Sin publicaciones con datos suficientes.", "No posts with enough data.")}</p>}
          </div>
        )}

        {tab === "analisis" && (
          <div className="space-y-4 text-sm">
            {category.descripcion && <p className="text-slate-600">{category.descripcion}</p>}
            <div className="rounded-xl border border-slate-200 bg-slate-100 p-3 text-slate-600">
              {tx("Esta categoría tiene un ER de ", "This category has an ER of ")}
              <b className="text-slate-900">{category.avgER}%</b>
              {tx(" frente al promedio de tu cuenta de ", " vs. your account average of ")}
              <b className="text-slate-900">{baselineER}%</b>
              {tx(", es decir ", ", a ")}
              <b className={category.lift >= 0 ? "text-sana" : "text-quemada"}>
                {category.lift > 0 ? "+" : ""}
                {category.lift}%
              </b>{" "}
              {tx("de lift.", "lift.")}
            </div>
            {category.stats.trendPct != null && (
              <div className="rounded-xl border border-slate-200 bg-slate-100 p-3 text-slate-600">
                {tx(
                  "Comparando tus publicaciones más recientes de esta categoría contra las más antiguas, el ER",
                  "Comparing your most recent posts in this category with the older ones, ER",
                )}{" "}
                {category.stats.trendPct >= 0 ? tx("subió", "rose") : tx("bajó", "fell")}{" "}
                <b className={category.stats.trendPct >= 0 ? "text-sana" : "text-quemada"}>
                  {category.stats.trendPct > 0 ? "+" : ""}
                  {category.stats.trendPct}%
                </b>
                .
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
