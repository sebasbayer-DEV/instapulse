// Vista de detalle a pantalla completa de una pieza del plan: contenido editable,
// programacion y resultado real vs estimado. Reemplaza la lista dentro del tab
// Planificador (con boton de volver), inspirada en el mockup de referencia.
import { useEffect, useState } from "react";
import { ArrowLeft, Copy, Check, Sparkles, Loader2, Link2, ExternalLink, Trash2, Files, Edit3 } from "lucide-react";
import { FORMATOS, formatStyle, fmtFecha, weekLabel } from "../../lib/plannerHelpers.js";
import HoraSugerida from "../HoraSugerida.jsx";
import ReferenceVideo from "./ReferenceVideo.jsx";

const FORMAT_ICON = { Reel: "🎬", Carrusel: "🖼️", Foto: "📷" };
const TABS = [
  { id: "contenido", label: "Contenido" },
  { id: "programacion", label: "Programación" },
  { id: "resultado", label: "Resultado" },
];

function fieldsFromItem(item) {
  return {
    titulo: item.titulo || "",
    formato: item.formato || "Reel",
    categoria: item.categoria || "",
    hook: item.hook || "",
    concepto: item.concepto || "",
    guion: item.guion || "",
    copy: item.copy || "",
    hashtags: item.hashtags || "",
    notas: item.notas || "",
    fecha: item.fecha || "",
    hora: item.hora || "",
  };
}

function CopyBtn({ text }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text || "");
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* sin permiso de clipboard */
    }
  };
  return (
    <button onClick={copy} className="no-print flex items-center gap-1 text-[11px] text-slate-500 hover:text-slate-600">
      {copied ? <Check size={12} /> : <Copy size={12} />} {copied ? "Copiado" : "Copiar"}
    </button>
  );
}

const pctDelta = (real, est) => (est > 0 ? Math.round(((real - est) / est) * 100) : null);
const DeltaChip = ({ delta }) =>
  delta == null ? null : (
    <span className={`ml-1 text-[11px] font-bold ${delta >= 0 ? "text-sana" : "text-quemada"}`}>
      ({delta >= 0 ? "+" : ""}{delta}%)
    </span>
  );

// Cierre del ciclo: vincular la pieza publicada con el post real de IG y comparar.
function ResultSection({ item, posts, onPatch }) {
  const [selected, setSelected] = useState("");
  const pred = item.prediccion;
  const linked = item.publishedMediaId ? (posts || []).find((p) => p.id === item.publishedMediaId) : null;

  if (item.estado !== "publicado") {
    if (!pred) return <p className="text-sm text-slate-500">Aún no hay una predicción para esta pieza. Usa «Completar con IA» para generarla.</p>;
    return (
      <p className="text-sm text-slate-600">
        🔮 Estimado al planear: ~{pred.reach?.mid?.toLocaleString("es")} de alcance · ER {pred.er}% · score {pred.score}/100.
        Al marcarla como publicada podrás vincular el post real y comparar.
      </p>
    );
  }

  if (item.publishedMediaId && !linked) {
    return (
      <p className="text-sm text-slate-500">
        🔗 Vinculada a un post que no está entre los analizados (actualiza los datos para verlo).
        <button onClick={() => onPatch({ publishedMediaId: "" })} className="no-print ml-2 underline hover:text-slate-600">Desvincular</button>
      </p>
    );
  }

  if (linked) {
    const realReach = linked.insights?.reach;
    const realER = linked.engagementRate;
    return (
      <div className="rounded-lg border border-slate-200 bg-white shadow-sm p-4">
        <div className="mb-3 flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-wide text-slate-500">
          📊 Resultado real vs estimado
          {linked.permalink && (
            <a href={linked.permalink} target="_blank" rel="noreferrer" className="no-print flex items-center gap-1 normal-case text-accent-light hover:underline">
              Ver post <ExternalLink size={11} />
            </a>
          )}
          <button onClick={() => onPatch({ publishedMediaId: "" })} className="no-print normal-case text-slate-500 underline hover:text-slate-600">Desvincular</button>
        </div>
        <div className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
          <div>
            <div className="text-[11px] text-slate-500">Alcance real</div>
            <div className="font-bold text-slate-900">
              {realReach != null ? realReach.toLocaleString("es") : "—"}
              {pred?.reach?.mid != null && realReach != null && <DeltaChip delta={pctDelta(realReach, pred.reach.mid)} />}
            </div>
            {pred?.reach?.mid != null && <div className="text-[11px] text-slate-500">estimado ~{pred.reach.mid.toLocaleString("es")}</div>}
          </div>
          <div>
            <div className="text-[11px] text-slate-500">ER real</div>
            <div className="font-bold text-slate-900">
              {realER != null ? `${realER}%` : "—"}
              {pred?.er != null && realER != null && <DeltaChip delta={pctDelta(realER, pred.er)} />}
            </div>
            {pred?.er != null && <div className="text-[11px] text-slate-500">estimado {pred.er}%</div>}
          </div>
          <div>
            <div className="text-[11px] text-slate-500">Likes</div>
            <div className="font-bold text-slate-900">{linked.likeCount?.toLocaleString("es") ?? "—"}</div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500">Comentarios</div>
            <div className="font-bold text-slate-900">{linked.commentsCount?.toLocaleString("es") ?? "—"}</div>
          </div>
        </div>
      </div>
    );
  }

  const candidates = [...(posts || [])]
    .filter((p) => p.timestamp)
    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
    .slice(0, 15);
  if (!candidates.length) return <p className="text-sm text-slate-500">No hay posts recientes para vincular todavía.</p>;
  return (
    <div className="no-print flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-white shadow-sm p-3">
      <Link2 size={14} className="text-slate-500" />
      <span className="text-xs text-slate-600">¿Cuál post de Instagram es esta pieza?</span>
      <select value={selected} onChange={(e) => setSelected(e.target.value)}
        className="min-w-[220px] flex-1 rounded-lg border border-slate-300 bg-slate-100 px-2 py-1.5 text-xs text-slate-900">
        <option value="">Elige el post…</option>
        {candidates.map((p) => (
          <option key={p.id} value={p.id}>
            {new Date(p.timestamp).toLocaleDateString("es", { day: "2-digit", month: "short" })} · {(p.caption || "(sin caption)").replace(/\s+/g, " ").slice(0, 55)}
          </option>
        ))}
      </select>
      <button onClick={() => selected && onPatch({ publishedMediaId: selected })} disabled={!selected}
        className="rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-white hover:bg-accent-dark disabled:opacity-40">
        Vincular
      </button>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-500">{label}</label>
      </div>
      {children}
    </div>
  );
}

export default function PlannerDetail({ item, posts, onBack, onPatch, onDelete, onDuplicate, onCompleteWithAI, timing, onItemPatched }) {
  const [tab, setTab] = useState(item.estado === "publicado" ? "resultado" : "contenido");
  const [draft, setDraft] = useState(fieldsFromItem(item));
  const [saving, setSaving] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [duplicating, setDuplicating] = useState(false);
  const [msg, setMsg] = useState(null);

  // Al cambiar de pieza (no en cada re-render por autosave) se resetea el draft y el tab.
  useEffect(() => {
    setTab(item.estado === "publicado" ? "resultado" : "contenido");
    setDraft(fieldsFromItem(item));
    setMsg(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.id]);

  const original = fieldsFromItem(item);
  const dirty = JSON.stringify(draft) !== JSON.stringify(original);

  const set = (k) => (e) => setDraft((d) => ({ ...d, [k]: e.target.value }));

  const save = async () => {
    setSaving(true);
    setMsg(null);
    try {
      await onPatch(item.id, draft);
      setMsg("✅ Cambios guardados.");
    } catch (e) {
      setMsg(`⚠️ ${e.message}`);
    } finally {
      setSaving(false);
    }
  };

  const changeEstado = async (estado) => {
    try {
      await onPatch(item.id, { estado });
      if (estado === "publicado") setTab("resultado");

      // Auto-completar con IA cuando pasa a "planeado" si no tiene estimación
      if (estado === "planeado" && !item.prediccion) {
        setCompleting(true);
        setMsg(null);
        try {
          if (dirty) await onPatch(item.id, draft);
          const { completed, item: updated } = await onCompleteWithAI(item.id);
          if (updated) {
            setDraft((d) => {
              const next = { ...d };
              for (const k of completed || []) if (k in next && updated[k] != null) next[k] = updated[k];
              return next;
            });
          }
          setMsg("✨ IA estimó métricas automáticamente al pasar a planeado.");
        } catch (err) {
          // Error silencioso: no interrumpir el cambio de estado
          console.error("Auto-complete failed:", err);
        } finally {
          setCompleting(false);
        }
      }
    } catch (e) {
      setMsg(`⚠️ ${e.message}`);
    }
  };

  const missingFields = () => {
    const f = [["guion", "guion"], ["copy", "copy"], ["hashtags", "hashtags"], ["fecha", "fecha"], ["hora", "hora"]]
      .filter(([k]) => !String(draft[k] || "").trim())
      .map(([, label]) => label);
    if (!item.prediccion) f.push("estimación");
    return f;
  };

  // Completar con IA rellena SOLO los campos vacíos — pero "vacío" lo decide
  // el backend leyendo la pieza del disco, no lo que hay en pantalla. Si el
  // creador acaba de escribir un guion y todavía no guardó, el disco lo ve
  // vacío, la IA escribe uno, y al refrescar el borrador se perdía lo suyo.
  //
  // Por eso: lo que está en pantalla se guarda PRIMERO, y después la IA
  // completa. Y al volver se aplican únicamente los campos que la IA reporta
  // haber completado, en vez de reemplazar el borrador entero.
  const completeWithAI = async () => {
    setCompleting(true);
    setMsg(null);
    try {
      if (dirty) await onPatch(item.id, draft);
      const { completed, item: updated } = await onCompleteWithAI(item.id);
      if (updated) {
        setDraft((d) => {
          const next = { ...d };
          for (const k of completed || []) if (k in next && updated[k] != null) next[k] = updated[k];
          return next;
        });
      }
      setMsg(
        completed?.length
          ? `✨ IA completó: ${completed.join(", ")}. Lo que ya estaba escrito quedó intacto.`
          : "La pieza ya estaba completa: no toqué nada."
      );
    } catch (e) {
      setMsg(`⚠️ ${e.message}`);
    } finally {
      setCompleting(false);
    }
  };

  const duplicate = async () => {
    setDuplicating(true);
    try {
      await onDuplicate(item);
      onBack();
    } catch (e) {
      setMsg(`⚠️ ${e.message}`);
    } finally {
      setDuplicating(false);
    }
  };

  const remove = async () => {
    await onDelete(item.id);
    onBack();
  };

  const inputCls = "w-full rounded-lg border border-slate-300 bg-slate-100 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500";
  const areaCls = `${inputCls} resize-y leading-relaxed`;

  const linked = item.publishedMediaId ? (posts || []).find((p) => p.id === item.publishedMediaId) : null;

  return (
    <div className="space-y-4">
      {/* Header / breadcrumb */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <button onClick={onBack} className="no-print mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-600">
            <ArrowLeft size={14} /> Planificador
          </button>
          <h2 className="truncate text-xl font-extrabold text-slate-900">{item.titulo || "Sin título"}</h2>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${formatStyle(item.formato).chip}`}>
              {FORMAT_ICON[item.formato] || "📄"} {item.formato}
            </span>
            {item.categoria && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">{item.categoria}</span>}
            {item.hook && <span className="rounded-full bg-indigo-500/15 px-2 py-0.5 text-[11px] text-indigo-600">🪝 {item.hook}</span>}
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
              {item.fecha ? fmtFecha(item.fecha) : "Sin fecha"} {item.hora}
            </span>
            {linked?.permalink && (
              <a href={linked.permalink} target="_blank" rel="noreferrer" className="no-print flex items-center gap-1 text-[11px] text-accent-light hover:underline">
                Ver post publicado <ExternalLink size={11} />
              </a>
            )}
          </div>
        </div>
        <div className="no-print flex flex-wrap gap-2 shrink-0">
          <button
            onClick={() => window.open("https://www.canva.com", "_blank")}
            title="Abrir Canva para editar el video"
            className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
          >
            <Edit3 size={13} /> Canva
          </button>
          <button
            onClick={completeWithAI}
            disabled={completing || missingFields().length === 0}
            className="flex items-center gap-1.5 rounded-lg border border-accent/40 bg-accent/10 px-3 py-1.5 text-xs font-semibold text-accent-light transition hover:bg-accent/20 disabled:opacity-40"
          >
            {completing ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
            {completing ? "La IA está escribiendo…" : missingFields().length ? `Completar con IA (${missingFields().join(", ")})` : "Pieza completa"}
          </button>
        </div>
      </div>

      {msg && <p className="text-xs text-slate-600">{msg}</p>}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1fr_320px] xl:items-start">
        {/* Columna principal: tabs */}
        <div className="min-w-0 space-y-4 rounded-2xl border border-slate-200 bg-white shadow-sm p-4">
          <div className="flex gap-1 border-b border-slate-200 pb-2">
            {TABS.map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition ${tab === t.id ? "bg-accent text-white" : "text-slate-600 hover:text-slate-700"}`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {tab === "contenido" && (
            <div className="space-y-4">
              <Field label="Título de la pieza">
                <input value={draft.titulo} onChange={set("titulo")} className={inputCls} placeholder="Título" />
              </Field>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Field label="Formato">
                  <select value={draft.formato} onChange={set("formato")} className={inputCls}>
                    {FORMATOS.map((f) => <option key={f} value={f}>{f}</option>)}
                  </select>
                </Field>
                <Field label="Categoría">
                  <input value={draft.categoria} onChange={set("categoria")} className={inputCls} placeholder="Categoría" />
                </Field>
                <Field label="Hook">
                  <input value={draft.hook} onChange={set("hook")} className={inputCls} placeholder="Gancho" />
                </Field>
              </div>
              <Field label="Concepto">
                <textarea rows={2} value={draft.concepto} onChange={set("concepto")} className={areaCls} placeholder="Idea/concepto de la pieza…" />
              </Field>
              {/* De acá puede salir el guion: se transcribe el video que el
                  creador encontró y se adapta a su voz. */}
              <ReferenceVideo
                item={item}
                onItemUpdated={(actualizado) => {
                  onItemPatched?.(actualizado);
                  setDraft(fieldsFromItem(actualizado));
                }}
              />
              <Field label="🎬 Guion">
                <textarea rows={8} value={draft.guion} onChange={set("guion")} className={areaCls} placeholder="Guion completo: hook, desarrollo, cierre con CTA…" />
                <div className="mt-1 flex justify-end"><CopyBtn text={draft.guion} /></div>
              </Field>
              <Field label="✍️ Copy del post">
                <textarea rows={4} value={draft.copy} onChange={set("copy")} className={areaCls} placeholder="Copy listo para pegar en Instagram…" />
                <div className="mt-1 flex justify-end"><CopyBtn text={draft.copy} /></div>
              </Field>
              <Field label="# Hashtags">
                <textarea rows={2} value={draft.hashtags} onChange={set("hashtags")} className={areaCls} placeholder="#hashtag1 #hashtag2 …" />
                <div className="mt-1 flex justify-end"><CopyBtn text={draft.hashtags} /></div>
              </Field>
              <Field label="📝 Notas">
                <textarea rows={2} value={draft.notas} onChange={set("notas")} className={areaCls} placeholder="Notas de producción, cambios, resultados…" />
              </Field>
            </div>
          )}

          {tab === "programacion" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="Fecha">
                  <input type="date" value={draft.fecha} onChange={set("fecha")} className={inputCls} />
                </Field>
                <Field label="Hora">
                  <input value={draft.hora} onChange={set("hora")} className={inputCls} placeholder="HH:MM" />
                </Field>
              </div>
              {/* Acá la hora NO se autocompleta: esta pieza ya tiene una
                  decisión tomada y pisarla sería corregir al creador. Se
                  propone y él aplica. */}
              {draft.fecha && (
                <HoraSugerida
                  timing={timing}
                  fecha={draft.fecha}
                  hora={draft.hora}
                  onPick={(h) => setDraft((d) => ({ ...d, hora: h }))}
                />
              )}
              {draft.fecha && <p className="text-xs text-slate-500">{weekLabel(draft.fecha)}</p>}
              <Field label="Pipeline de producción">
                <div className="flex flex-wrap gap-2">
                  {[
                    { id: "planeado", label: "📋 Planeado" },
                    { id: "grabado", label: "🎥 Grabado" },
                    { id: "editado", label: "✏️ Editado" },
                    { id: "publicado", label: "✅ Publicado" },
                    { id: "descartado", label: "🚫 Descartado" },
                  ].map((o) => (
                    <button
                      key={o.id}
                      onClick={() => changeEstado(o.id)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                        item.estado === o.id ? "border-accent bg-accent/15 text-accent-light" : "border-slate-300 text-slate-600 hover:bg-slate-100"
                      }`}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
              </Field>
            </div>
          )}

          {tab === "resultado" && <ResultSection item={item} posts={posts} onPatch={(patch) => onPatch(item.id, patch)} />}

          {tab !== "resultado" && (
            <div className="flex items-center gap-2 border-t border-slate-200 pt-3">
              <button
                onClick={save}
                disabled={!dirty || saving}
                className="no-print rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white hover:bg-accent-dark disabled:opacity-40"
              >
                {saving ? "Guardando…" : "Guardar cambios"}
              </button>
              {dirty && <span className="text-xs text-alerta">Cambios sin guardar</span>}
            </div>
          )}
        </div>

        {/* Columna derecha: vista previa + prediccion */}
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-4">
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wide text-slate-500">Vista previa</h3>
            {linked ? (
              <div className="overflow-hidden rounded-xl border border-slate-200">
                {linked.thumbnailUrl && <img src={linked.thumbnailUrl} alt="" className="aspect-square w-full object-cover" />}
                <div className="space-y-1 bg-slate-50 p-3">
                  <p className="line-clamp-3 text-xs text-slate-600">{linked.caption}</p>
                </div>
              </div>
            ) : (
              <div className="overflow-hidden rounded-xl border border-slate-200">
                <div className={`flex aspect-square w-full items-center justify-center text-5xl ${formatStyle(draft.formato).solid}`}>
                  {FORMAT_ICON[draft.formato] || "📄"}
                </div>
                <div className="space-y-2 bg-slate-50 p-3">
                  {draft.copy ? (
                    <p className="line-clamp-4 whitespace-pre-wrap text-xs text-slate-600">{draft.copy}</p>
                  ) : (
                    <p className="text-xs italic text-slate-500">Sin copy todavía.</p>
                  )}
                  {draft.hashtags && <p className="truncate text-[11px] text-accent-light">{draft.hashtags}</p>}
                </div>
              </div>
            )}
          </div>

          {item.prediccion && (
            <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-4">
              <h3 className="mb-3 text-xs font-bold uppercase tracking-wide text-slate-500">Predicción al planear</h3>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-lg bg-slate-100 p-2">
                  <div className="text-sm font-extrabold text-slate-900">{item.prediccion.reach?.mid?.toLocaleString("es") ?? "—"}</div>
                  <div className="text-[10px] text-slate-500">Alcance est.</div>
                </div>
                <div className="rounded-lg bg-slate-100 p-2">
                  <div className="text-sm font-extrabold text-slate-900">{item.prediccion.er != null ? `${item.prediccion.er}%` : "—"}</div>
                  <div className="text-[10px] text-slate-500">ER est.</div>
                </div>
                <div className="rounded-lg bg-slate-100 p-2">
                  <div className="text-sm font-extrabold text-slate-900">{item.prediccion.score ?? "—"}</div>
                  <div className="text-[10px] text-slate-500">Score/100</div>
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white shadow-sm p-4">
            <button
              onClick={duplicate}
              disabled={duplicating}
              className="no-print flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
            >
              <Files size={14} /> {duplicating ? "Duplicando…" : "Duplicar pieza"}
            </button>
            <button
              onClick={remove}
              className="no-print flex items-center justify-center gap-1.5 rounded-lg border border-quemada/40 px-3 py-2 text-sm font-semibold text-quemada hover:bg-quemada/10"
            >
              <Trash2 size={14} /> Eliminar pieza
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
