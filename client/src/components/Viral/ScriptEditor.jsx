// ============================================================
//  Editor del guion generado: editar a mano, pedirle otra pasada a la
//  IA, y mandarlo al planificador cuando está listo.
//
//  Principio del flujo: lo que el creador escribe a mano manda. La
//  revisión con IA sólo toca lo que él pide — el backend tiene esa regla
//  como innegociable — y acá se le muestra qué cambió para que lo audite.
// ============================================================
import { useState } from "react";
import {
  Pencil, Save, X, Sparkles, Loader2, CalendarPlus, Check,
  AlertTriangle, Copy, RotateCcw, MessageSquare, Hash,
} from "lucide-react";
import { reviseIdea, ideaToPlanner } from "../../lib/viralApi.js";
import HoraSugerida from "../HoraSugerida.jsx";
import { bestHourFor } from "../../lib/bestTime.js";

const CAMPOS = [
  { key: "hook", label: "Hook", rows: 2, tone: "accent" },
  { key: "desarrollo", label: "Desarrollo", rows: 8, tone: "slate" },
  { key: "cierre", label: "Cierre", rows: 3, tone: "slate" },
  { key: "cta", label: "CTA", rows: 2, tone: "sana" },
];

const TONOS = {
  accent: "border-accent/30 bg-accent/5",
  slate: "border-slate-200 bg-slate-50",
  sana: "border-sana/30 bg-sana/5",
};

const FORMATOS = ["Reel", "Carrusel", "Foto"];

function plainScript(g = {}) {
  return [
    g.titulo ? `${g.titulo}\n` : "",
    `HOOK\n${g.hook || ""}`,
    `\nDESARROLLO\n${g.desarrollo || ""}`,
    `\nCIERRE\n${g.cierre || ""}`,
    `\nCTA\n${g.cta || ""}`,
  ].join("\n");
}

// Lo que se pega al publicar: copy + hashtags juntos, en el orden en que
// van en el post.
function textoPublicacion(g = {}) {
  return [g.copy || "", g.hashtags || ""].filter(Boolean).join("\n\n");
}

export default function ScriptEditor({ idea, onUpdated, onSentToPlanner, timing }) {
  const [editando, setEditando] = useState(false);
  const [borrador, setBorrador] = useState(idea.guion || {});
  const [guardando, setGuardando] = useState(false);

  const [instrucciones, setInstrucciones] = useState("");
  const [revisando, setRevisando] = useState(false);
  const [ultimaRevision, setUltimaRevision] = useState(null);

  const [planificando, setPlanificando] = useState(false);
  const [planData, setPlanData] = useState({ fecha: "", hora: "", formato: "Reel" });
  const [mostrarPlan, setMostrarPlan] = useState(false);
  const [planListo, setPlanListo] = useState(false);

  const [error, setError] = useState(null);
  const [copiado, setCopiado] = useState(false);
  const [copiadoPost, setCopiadoPost] = useState(false);

  const g = editando ? borrador : idea.guion || {};
  const sucio = editando && JSON.stringify(borrador) !== JSON.stringify(idea.guion || {});

  const empezarEdicion = () => {
    setBorrador(idea.guion || {});
    setEditando(true);
    setError(null);
  };

  const cancelar = () => {
    setBorrador(idea.guion || {});
    setEditando(false);
  };

  const guardar = async () => {
    setGuardando(true);
    setError(null);
    try {
      await onUpdated({ guion: borrador });
      setEditando(false);
    } catch (e) {
      setError(e.message);
    } finally {
      setGuardando(false);
    }
  };

  // Revisar manda también las ediciones sin guardar: pedir una revisión no
  // debería obligar a guardar primero.
  const revisar = async () => {
    if (!instrucciones.trim()) return;
    setRevisando(true);
    setError(null);
    try {
      const r = await reviseIdea(idea.id, {
        instrucciones,
        guion: editando ? borrador : undefined,
      });
      setUltimaRevision({
        queCambie: r.queCambie,
        campos: r.camposTocados || [],
        faltantes: r.eslabonesFaltantes || [],
      });
      setBorrador(r.idea.guion);
      setInstrucciones("");
      setEditando(false);
      onUpdated?.(null, r.idea); // refresca sin re-guardar
    } catch (e) {
      setError(e.message);
    } finally {
      setRevisando(false);
    }
  };

  const enviarAlPlanificador = async () => {
    setPlanificando(true);
    setError(null);
    try {
      const r = await ideaToPlanner(idea.id, planData);
      setPlanListo(true);
      setMostrarPlan(false);
      onSentToPlanner?.(r);
    } catch (e) {
      setError(e.message);
    } finally {
      setPlanificando(false);
    }
  };

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(plainScript(g));
      setCopiado(true);
      setTimeout(() => setCopiado(false), 1800);
    } catch {
      /* clipboard bloqueado: no es crítico */
    }
  };

  const copiarPost = async () => {
    try {
      await navigator.clipboard.writeText(textoPublicacion(g));
      setCopiadoPost(true);
      setTimeout(() => setCopiadoPost(false), 1800);
    } catch {
      /* clipboard bloqueado: no es crítico */
    }
  };

  // Elegir día y quedarse pensando la hora es fricción evitable: si la
  // cuenta ya tiene métricas, la fecha trae su hora puesta. Es una
  // propuesta, no una imposición — el campo sigue siendo editable y la
  // línea de abajo explica de dónde salió.
  const elegirFecha = (fecha) => {
    const sug = bestHourFor(timing, fecha);
    setPlanData((d) => ({ ...d, fecha, hora: d.hora || (sug ? sug.hora : "") }));
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      {/* Encabezado + acciones */}
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="text-xs font-bold uppercase tracking-wide text-slate-500">Tu guion</div>
          {editando ? (
            <input
              value={borrador.titulo || ""}
              onChange={(e) => setBorrador({ ...borrador, titulo: e.target.value })}
              placeholder="Título"
              className="mt-0.5 w-full rounded-lg border border-slate-200 px-2 py-1 text-base font-extrabold text-slate-900 outline-none focus:border-accent-light"
            />
          ) : (
            g.titulo && <h4 className="mt-0.5 text-base font-extrabold text-slate-900">{g.titulo}</h4>
          )}
          {g.duracionObjetivo && <div className="text-xs text-slate-500">Duración objetivo: {g.duracionObjetivo}</div>}
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
          {editando ? (
            <>
              <button
                onClick={guardar}
                disabled={guardando || !sucio}
                className="flex items-center gap-1.5 rounded-lg bg-accent px-2.5 py-1.5 text-xs font-bold text-white transition hover:bg-accent-dark disabled:opacity-40"
              >
                {guardando ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />} Guardar
              </button>
              <button
                onClick={cancelar}
                className="flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
              >
                <X size={13} /> Cancelar
              </button>
            </>
          ) : (
            <>
              <button
                onClick={empezarEdicion}
                className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
              >
                <Pencil size={13} /> Editar
              </button>
              <button
                onClick={copiar}
                className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
              >
                {copiado ? <Check size={13} className="text-sana" /> : <Copy size={13} />} {copiado ? "Copiado" : "Copiar"}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Campos del guion */}
      <div className="space-y-2">
        {CAMPOS.map((c) => (
          <div key={c.key} className={`rounded-xl border p-3 ${TONOS[c.tone]}`}>
            <div className="mb-1 text-[10px] font-extrabold uppercase tracking-widest text-slate-500">{c.label}</div>
            {editando ? (
              <textarea
                value={borrador[c.key] || ""}
                onChange={(e) => setBorrador({ ...borrador, [c.key]: e.target.value })}
                rows={c.rows}
                className="w-full resize-y rounded-lg border border-slate-200 bg-white p-2 text-sm leading-relaxed text-slate-800 outline-none focus:border-accent-light"
              />
            ) : (
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-800">{g[c.key] || "—"}</p>
            )}
          </div>
        ))}
      </div>

      {/* Publicación: lo que va DEBAJO del video. Se genera adaptado igual
          que el guion, y se edita acá mismo — separado, porque no se dice
          en cámara: se pega al publicar. */}
      <div className="mt-3 rounded-xl border border-brand-purple/25 bg-brand-purple/5 p-3">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <span className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-widest text-violet-700">
            <MessageSquare size={12} /> Copy del post
          </span>
          <span className="text-[11px] text-slate-500">Adaptado a tu voz desde el caption del original.</span>
          {!editando && (g.copy || g.hashtags) && (
            <button
              onClick={copiarPost}
              className="ml-auto flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-50"
            >
              {copiadoPost ? <Check size={12} className="text-sana" /> : <Copy size={12} />}
              {copiadoPost ? "Copiado" : "Copiar copy + hashtags"}
            </button>
          )}
        </div>

        {editando ? (
          <textarea
            value={borrador.copy || ""}
            onChange={(e) => setBorrador({ ...borrador, copy: e.target.value })}
            rows={3}
            placeholder="El texto que va debajo del video al publicarlo."
            className="w-full resize-y rounded-lg border border-slate-200 bg-white p-2 text-sm leading-relaxed text-slate-800 outline-none focus:border-accent-light"
          />
        ) : (
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-800">
            {g.copy || "— (este guion se generó antes de que existiera el copy: pedile una pasada a la IA abajo)"}
          </p>
        )}

        <div className="mt-2 flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-widest text-violet-700">
          <Hash size={12} /> Hashtags
        </div>
        {editando ? (
          <textarea
            value={borrador.hashtags || ""}
            onChange={(e) => setBorrador({ ...borrador, hashtags: e.target.value })}
            rows={2}
            placeholder="#uno #dos #tres"
            className="mt-1 w-full resize-y rounded-lg border border-slate-200 bg-white p-2 text-sm text-slate-800 outline-none focus:border-accent-light"
          />
        ) : (
          <p className="mt-1 flex flex-wrap gap-1">
            {(g.hashtags || "")
              .split(/\s+/)
              .filter(Boolean)
              .map((h, i) => (
                <span key={`${h}-${i}`} className="rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-violet-700">
                  {h}
                </span>
              ))}
            {!g.hashtags && <span className="text-sm text-slate-500">—</span>}
          </p>
        )}
        {/* La mezcla no es decorativa: los del tema del original ya
            probaron alcance, los propios son la audiencia que ya lo sigue. */}
        <p className="mt-1.5 text-[11px] leading-snug text-slate-500">
          Mezcla los hashtags de tema del video original con los que mejor te rinden a vos.
        </p>
      </div>

      {error && (
        <div className="mt-3 rounded-lg border border-quemada/40 bg-quemada/10 px-3 py-2 text-xs text-slate-700">{error}</div>
      )}

      {/* Resultado de la última revisión */}
      {ultimaRevision && (
        <div className="mt-3 rounded-xl border border-accent/30 bg-accent/5 p-3">
          <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-accent">
            <RotateCcw size={13} /> Qué cambió la IA
            {/* Los campos tocados son la garantía visible: lo que no está
                acá quedó byte por byte como estaba. */}
            {ultimaRevision.campos.length > 0 ? (
              ultimaRevision.campos.map((c) => (
                <span key={c} className="rounded-full bg-accent/15 px-2 py-0.5 text-[10px] uppercase">
                  {c}
                </span>
              ))
            ) : (
              <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                nada
              </span>
            )}
          </div>
          <p className="mt-0.5 text-sm text-slate-700">{ultimaRevision.queCambie}</p>
          {ultimaRevision.campos.length > 0 && (
            <p className="mt-0.5 text-[11px] text-slate-500">
              El resto del guion quedó intacto, palabra por palabra.
            </p>
          )}
          {ultimaRevision.faltantes.length > 0 && (
            <div className="mt-2 flex items-start gap-1.5 rounded-lg bg-alerta/10 p-2 text-xs text-amber-800">
              <AlertTriangle size={12} className="mt-0.5 shrink-0" />
              <span>
                <b>Ojo:</b> el guion ya no cubre {ultimaRevision.faltantes.length} eslabón(es) del original:{" "}
                {ultimaRevision.faltantes.join(" · ")}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Pedir revisión */}
      <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
        <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-slate-600">
          <Sparkles size={13} className="text-accent" /> Pedirle otra pasada a la IA
        </div>
        <textarea
          value={instrucciones}
          onChange={(e) => setInstrucciones(e.target.value)}
          rows={2}
          placeholder="Ej: el cierre me quedó largo, cortalo a una frase. Y en el desarrollo usá un ejemplo de Bogotá."
          className="w-full resize-y rounded-lg border border-slate-200 bg-white p-2 text-sm text-slate-800 outline-none focus:border-accent-light"
        />
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button
            onClick={revisar}
            disabled={revisando || !instrucciones.trim()}
            className="flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs font-bold text-white transition hover:bg-accent-dark disabled:opacity-40"
          >
            {revisando ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
            {revisando ? "Revisando…" : "Revisar guion"}
          </button>
          <span className="text-[11px] text-slate-400">
            Sólo toca lo que le pidas. Lo que editaste a mano se respeta.
          </span>
        </div>
      </div>

      {/* Al planificador */}
      <div className="mt-3 border-t border-slate-100 pt-3">
        {planListo ? (
          <div className="flex items-center gap-2 rounded-lg border border-sana/40 bg-sana/10 px-3 py-2 text-sm text-emerald-800">
            <Check size={15} /> Agregado al planificador. La idea pasó a <b>En producción</b>.
          </div>
        ) : mostrarPlan ? (
          <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="text-xs font-bold text-slate-600">¿Cuándo lo grabás?</div>
            <div className="flex flex-wrap items-end gap-2">
              <label className="text-[11px] font-semibold text-slate-500">
                Fecha
                <input
                  type="date"
                  value={planData.fecha}
                  onChange={(e) => elegirFecha(e.target.value)}
                  className="mt-0.5 block rounded-lg border border-slate-200 px-2 py-1.5 text-sm text-slate-800 outline-none focus:border-accent-light"
                />
              </label>
              <label className="text-[11px] font-semibold text-slate-500">
                Hora
                <input
                  type="time"
                  value={planData.hora}
                  onChange={(e) => setPlanData({ ...planData, hora: e.target.value })}
                  className="mt-0.5 block rounded-lg border border-slate-200 px-2 py-1.5 text-sm text-slate-800 outline-none focus:border-accent-light"
                />
              </label>
              <label className="text-[11px] font-semibold text-slate-500">
                Formato
                <select
                  value={planData.formato}
                  onChange={(e) => setPlanData({ ...planData, formato: e.target.value })}
                  className="mt-0.5 block rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm text-slate-800 outline-none"
                >
                  {FORMATOS.map((f) => (
                    <option key={f}>{f}</option>
                  ))}
                </select>
              </label>
              <button
                onClick={enviarAlPlanificador}
                disabled={planificando}
                className="flex items-center gap-1.5 rounded-lg bg-sana px-3 py-2 text-xs font-bold text-white transition hover:brightness-95 disabled:opacity-40"
              >
                {planificando ? <Loader2 size={13} className="animate-spin" /> : <CalendarPlus size={13} />} Agregar
              </button>
              <button
                onClick={() => setMostrarPlan(false)}
                className="rounded-lg px-2 py-2 text-xs font-semibold text-slate-500 transition hover:bg-slate-100"
              >
                Cancelar
              </button>
            </div>
            {planData.fecha && (
              <HoraSugerida
                timing={timing}
                fecha={planData.fecha}
                hora={planData.hora}
                onPick={(h) => setPlanData((d) => ({ ...d, hora: h }))}
              />
            )}
            <p className="text-[11px] text-slate-400">
              Sin fecha también se puede: queda en el planificador sin agendar.
            </p>
          </div>
        ) : (
          <button
            onClick={() => setMostrarPlan(true)}
            disabled={editando}
            title={editando ? "Guardá o cancelá los cambios primero" : ""}
            className="flex items-center gap-1.5 rounded-lg border border-sana/50 bg-sana/10 px-3 py-2 text-sm font-bold text-emerald-700 transition hover:bg-sana/20 disabled:opacity-40"
          >
            <CalendarPlus size={15} /> Está listo — mandar al planificador
          </button>
        )}
      </div>
    </div>
  );
}
