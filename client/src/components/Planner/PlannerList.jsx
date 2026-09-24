// Vista de lista del Planificador: tabs Planeados/Publicados, alta rapida y
// tarjetas agrupadas por semana calendario.
import { useState } from "react";
import { ChevronRight, Sparkles } from "lucide-react";
import HoraSugerida from "../HoraSugerida.jsx";
import { bestHourFor } from "../../lib/bestTime.js";
import {
  FORMATOS,
  ESTADO_STYLE,
  formatStyle,
  fmtFecha,
  weekLabel,
  todayStr,
  isBorrador,
  formatoLabel,
  estadoLabel,
  ESTADOS_PLAN,
} from "../../lib/plannerHelpers.js";
import { tx, locale } from "../../lib/i18n.js";

const FORMAT_ICON = { Reel: "🎬", Carrusel: "🖼️", Foto: "📷" };

const EMPTY_FORM = { titulo: "", fecha: todayStr(), hora: "19:00", formato: "Reel" };

function EstadoPill({ item }) {
  const estilos = {
    publicado: "bg-sana/15 text-sana",
    grabado: "bg-amber-500/15 text-amber-600",
    editado: "bg-sky-500/15 text-sky-600",
    descartado: "bg-slate-100 text-slate-500 line-through",
  };

  const borrador = isBorrador(item);
  const clase = estilos[item.estado] || "bg-accent/15 text-accent-light";
  const label = borrador ? tx("Borrador", "Draft") : ESTADOS_PLAN.includes(item.estado) ? estadoLabel(item.estado) : estadoLabel("planeado");

  return <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${clase}`}>{label}</span>;
}

function Metrics({ item, posts }) {
  if (item.estado === "publicado") {
    const linked = item.publishedMediaId ? (posts || []).find((p) => p.id === item.publishedMediaId) : null;
    if (!linked) return <span className="text-xs text-slate-500">{tx("Sin vincular a un post", "Not linked to a post")}</span>;
    return (
      <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-xs">
        <span><span className="text-slate-500">{tx("Alcance ", "Reach ")}</span><b className="text-slate-900">{linked.insights?.reach?.toLocaleString(locale()) ?? "—"}</b></span>
        <span><span className="text-slate-500">ER </span><b className="text-slate-900">{linked.engagementRate != null ? `${linked.engagementRate}%` : "—"}</b></span>
        <span><span className="text-slate-500">Likes </span><b className="text-slate-900">{linked.likeCount?.toLocaleString(locale()) ?? "—"}</b></span>
        <span><span className="text-slate-500">{tx("Comentarios ", "Comments ")}</span><b className="text-slate-900">{linked.commentsCount?.toLocaleString(locale()) ?? "—"}</b></span>
      </div>
    );
  }
  if (item.prediccion) {
    return (
      <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-xs">
        <span><span className="text-slate-500">{tx("Alcance est. ", "Est. reach ")}</span><b className="text-slate-900">{item.prediccion.reach?.mid?.toLocaleString(locale()) ?? "—"}</b></span>
        <span><span className="text-slate-500">{tx("ER est. ", "Est. ER ")}</span><b className="text-slate-900">{item.prediccion.er != null ? `${item.prediccion.er}%` : "—"}</b></span>
        <span><span className="text-slate-500">Score </span><b className="text-slate-900">{item.prediccion.score}/100</b></span>
      </div>
    );
  }
  return <span className="text-xs text-slate-500">{tx("Sin estimación todavía", "No estimate yet")}</span>;
}

export default function PlannerList({ plan, posts, onAdd, onImportIdeas, onCycle, onDelete, onSelect, msg, timing }) {
  const [tab, setTab] = useState("planeados");
  const [form, setForm] = useState(EMPTY_FORM);

  const filtered = plan.filter((p) => (tab === "publicados" ? p.estado === "publicado" : p.estado !== "publicado"));
  const planeadosCount = plan.filter((p) => p.estado !== "publicado").length;
  const publicadosCount = plan.filter((p) => p.estado === "publicado").length;

  const groups = [];
  for (const item of filtered) {
    const label = item.fecha ? weekLabel(item.fecha) : tx("Sin fecha", "No date");
    const g = groups.find((x) => x.label === label);
    if (g) g.items.push(item);
    else groups.push({ label, items: [item] });
  }

  const inputCls = "rounded-lg border border-slate-300 bg-slate-100 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500";

  // Elegir el día ya trae la hora que mejor rinde ESE día. Se pisa la hora
  // por defecto (19:00) porque es un placeholder, no una decisión del
  // creador; si él ya la tocó a mano, no se toca.
  const elegirFecha = (fecha) => {
    const sug = bestHourFor(timing, fecha);
    setForm((f) => ({ ...f, fecha, hora: f.horaTocada ? f.hora : sug?.hora || f.hora }));
  };

  const add = async () => {
    if (!form.titulo.trim()) return;
    // `horaTocada` es estado de la UI, no del plan: no viaja al backend.
    const { horaTocada, ...payload } = form;
    await onAdd(payload);
    setForm({ ...form, titulo: "" });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 rounded-xl border border-slate-200 bg-white shadow-sm p-1">
          <button
            onClick={() => setTab("planeados")}
            className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition ${tab === "planeados" ? "bg-accent text-white" : "text-slate-600 hover:text-slate-700"}`}
          >
            {tx("Planeados", "Planned")} <span className="ml-1 opacity-70">{planeadosCount}</span>
          </button>
          <button
            onClick={() => setTab("publicados")}
            className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition ${tab === "publicados" ? "bg-accent text-white" : "text-slate-600 hover:text-slate-700"}`}
          >
            {tx("Publicados", "Published")} <span className="ml-1 opacity-70">{publicadosCount}</span>
          </button>
        </div>
        <button onClick={onImportIdeas} className="no-print flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-white hover:bg-accent-dark">
          <Sparkles size={13} /> {tx("Importar ideas de IA", "Import AI ideas")}
        </button>
      </div>

      {msg && <p className="text-xs text-slate-600">{msg}</p>}

      {/* Alta rapida */}
      <div className="flex flex-wrap items-end gap-2 rounded-xl border border-slate-200 bg-white shadow-sm p-3 no-print">
        <input value={form.titulo} onChange={(e) => setForm({ ...form, titulo: e.target.value })} placeholder={tx("Título de la pieza", "Piece title")}
          className={`min-w-[180px] flex-1 ${inputCls}`} />
        <input type="date" value={form.fecha} onChange={(e) => elegirFecha(e.target.value)} className={inputCls} />
        <input
          value={form.hora}
          onChange={(e) => setForm({ ...form, hora: e.target.value, horaTocada: true })}
          className={`w-20 ${inputCls}`}
        />
        <select value={form.formato} onChange={(e) => setForm({ ...form, formato: e.target.value })} className={inputCls}>
          {FORMATOS.map((f) => <option key={f} value={f}>{formatoLabel(f)}</option>)}
        </select>
        <button onClick={add} className="rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-white hover:bg-accent-dark">+ {tx("Añadir", "Add")}</button>
        <HoraSugerida
          timing={timing}
          fecha={form.fecha}
          hora={form.hora}
          onPick={(h) => setForm((f) => ({ ...f, hora: h, horaTocada: true }))}
          className="w-full"
        />
      </div>

      {filtered.length === 0 ? (
        <p className="text-slate-600">
          {tab === "publicados"
            ? tx("Todavía no marcaste ninguna pieza como publicada.", "You haven't marked any piece as published yet.")
            : tx(
                "Tu plan está vacío. Agenda ideas desde el chat de Estrategia (botón «Al planificador»), impórtalas de las ideas con IA o añádelas a mano.",
                "Your plan is empty. Schedule ideas from the Strategy chat (the “To planner” button), import them from the AI ideas or add them by hand."
              )}
        </p>
      ) : (
        groups.map((group) => (
          <div key={group.label}>
            <div className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">{group.label}</div>
            <div className="space-y-2">
              {group.items.map((item) => (
                <div key={item.id} className={`flex items-center gap-3 rounded-xl border p-3 print-card ${ESTADO_STYLE[item.estado]}`}>
                  <select
                    value={item.estado}
                    onChange={(e) => onCycle({ ...item, estado: e.target.value })}
                    className="no-print shrink-0 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-700 hover:border-accent"
                  >
                    {ESTADOS_PLAN.map((e) => (
                      <option key={e} value={e}>{estadoLabel(e)}</option>
                    ))}
                  </select>
                  <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-lg ${formatStyle(item.formato).solid}`}>
                    {FORMAT_ICON[item.formato] || "📄"}
                  </span>
                  <button onClick={() => onSelect(item)} className="min-w-0 flex-1 text-left">
                    <div className="mb-1 flex flex-wrap items-center gap-1.5">
                      <EstadoPill item={item} />
                      <span className="text-[11px] text-slate-500">{item.fecha ? fmtFecha(item.fecha) : tx("Sin fecha", "No date")} {item.hora}</span>
                      {item.categoria && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">{item.categoria}</span>}
                      {item.hook && <span className="rounded-full bg-indigo-500/15 px-2 py-0.5 text-[11px] text-indigo-600">🪝 {item.hook}</span>}
                    </div>
                    <div className="truncate text-sm font-semibold text-slate-900">{item.titulo}</div>
                    <div className="mt-1"><Metrics item={item} posts={posts} /></div>
                  </button>
                  <button
                    onClick={() => onSelect(item)}
                    className="no-print flex shrink-0 items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    {item.estado === "publicado" ? tx("Ver análisis", "View analysis") : tx("Editar", "Edit")} <ChevronRight size={13} />
                  </button>
                  <button onClick={() => onDelete(item.id)} className="no-print shrink-0 text-xs text-slate-500 hover:text-quemada">✕</button>
                </div>
              ))}
            </div>
          </div>
        ))
      )}
    </div>
  );
}
