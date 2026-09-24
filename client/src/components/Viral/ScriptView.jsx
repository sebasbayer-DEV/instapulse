// Render de una adaptacion: estructura extraida del viral + guion nuevo.
// Lo comparten la vista detalle del radar y la biblioteca de Ideas.
import { useState } from "react";
import { Copy, Check, Flame, Eye, AlertTriangle, Clock, Anchor, GitBranch, Megaphone, ListOrdered } from "lucide-react";
import ScriptEditor from "./ScriptEditor.jsx";
import { tx } from "../../lib/i18n.js";

function Field({ icon: Icon, label, children }) {
  return (
    <div className="flex gap-2">
      <Icon size={14} className="mt-0.5 shrink-0 text-slate-400" />
      <div className="min-w-0">
        <div className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{label}</div>
        <div className="text-sm text-slate-700">{children || "—"}</div>
      </div>
    </div>
  );
}

function Block({ label, text, tone = "slate" }) {
  const tones = {
    accent: "border-accent/30 bg-accent/5",
    slate: "border-slate-200 bg-slate-50",
    sana: "border-sana/30 bg-sana/5",
  };
  return (
    <div className={`rounded-xl border p-3 ${tones[tone]}`}>
      <div className="mb-1 text-[10px] font-extrabold uppercase tracking-widest text-slate-500">{label}</div>
      <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-800">{text || "—"}</p>
    </div>
  );
}

// Texto plano del guion, para pegarlo en el teleprompter/notas.
function plainScript(a) {
  const g = a.guion || {};
  return [
    g.titulo ? `${g.titulo}\n` : "",
    `HOOK\n${g.hook || ""}`,
    `\n${tx("DESARROLLO", "BODY")}\n${g.desarrollo || ""}`,
    `\n${tx("CIERRE", "CLOSING")}\n${g.cierre || ""}`,
    `\nCTA\n${g.cta || ""}`,
    g.duracionObjetivo ? tx(`\n(Duración objetivo: ${g.duracionObjetivo})`, `\n(Target length: ${g.duracionObjetivo})`) : "",
  ].join("\n");
}

/**
 * @param adaptation  la adaptación a mostrar (estructura + guion + notas)
 * @param idea        si viene, el guion se vuelve EDITABLE (necesita el id
 *                    guardado para poder revisar y planificar)
 * @param onUpdated   (patch, ideaYaActualizada) -> guarda o refresca
 */
export default function ScriptView({ adaptation, idea, onUpdated, onSentToPlanner, timing, compact = false }) {
  const [copied, setCopied] = useState(false);
  if (!adaptation) return null;

  const { estructura = {}, guion = {}, porQueFueViral, sugerenciaVisual, datosAVerificar = [] } = adaptation;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(plainScript(adaptation));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard bloqueado: no es critico */
    }
  };

  return (
    <div className="space-y-4">
      {/* Por qué fue viral */}
      {porQueFueViral && (
        <div className="rounded-xl border border-alerta/30 bg-alerta/10 p-3">
          <div className="mb-1 flex items-center gap-1.5 text-xs font-bold text-amber-700">
            <Flame size={13} /> {tx("Por qué esto fue viral", "Why this went viral")}
          </div>
          <p className="whitespace-pre-wrap text-sm leading-snug text-slate-700">{porQueFueViral}</p>
        </div>
      )}

      {/* La cadena de ideas del original: es el checklist contra el que se
          puede verificar que el guion no se saltó ningún eslabón. */}
      {estructura.cadenaDeIdeas?.length > 0 && (
        <div className="rounded-xl border border-accent/30 bg-accent/5 p-3">
          <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-accent">
            <ListOrdered size={13} />{" "}
            {tx(
              `La cadena del original (${estructura.cadenaDeIdeas.length} eslabones)`,
              `The original's chain of ideas (${estructura.cadenaDeIdeas.length} beats)`
            )}
          </div>
          <ol className="space-y-1 text-sm text-slate-700">
            {estructura.cadenaDeIdeas.map((idea, i) => (
              <li key={i} className="flex gap-2">
                <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-accent/15 text-[10px] font-bold text-accent">
                  {i + 1}
                </span>
                <span className="leading-snug">{idea}</span>
              </li>
            ))}
          </ol>
          <p className="mt-2 text-[11px] text-slate-500">
            {tx(
              "El guion de abajo tiene que recorrerlos todos, en orden. Si falta alguno, el video pierde el sentido.",
              "The script below has to cover all of them, in order. If one is missing, the video stops making sense."
            )}
          </p>
        </div>
      )}

      {/* Estructura extraída */}
      {!compact && (
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="mb-3 text-xs font-bold uppercase tracking-wide text-slate-500">{tx("Estructura del original", "Original structure")}</div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field icon={Anchor} label={tx("Tipo de hook", "Hook type")}>
              <span className="font-semibold capitalize">{estructura.tipoHook}</span>
              {estructura.hookOriginal && (
                <div className="mt-0.5 text-xs italic text-slate-500">“{estructura.hookOriginal}”</div>
              )}
            </Field>
            <Field icon={GitBranch} label={tx("Arco narrativo", "Narrative arc")}>{estructura.arcoNarrativo}</Field>
            <Field icon={Clock} label={tx("Momento del giro", "Turning point")}>{estructura.momentoDelGiro}</Field>
            <Field icon={Megaphone} label={tx("Tipo de CTA", "CTA type")}>{estructura.tipoCTA}</Field>
            <Field icon={Clock} label={tx("Duración", "Length")}>{estructura.duracionEstimada}</Field>
            <Field icon={AlertTriangle} label={tx("¿Se apoya en datos?", "Relies on data?")}>
              {estructura.usaDatos ? tx("Sí", "Yes") : tx("No", "No")}
            </Field>
          </div>
        </div>
      )}

      {/* Guion: editable si la idea ya está guardada (tiene id), de sólo
          lectura si es una vista previa. */}
      {idea?.id ? (
        <ScriptEditor idea={idea} onUpdated={onUpdated} onSentToPlanner={onSentToPlanner} timing={timing} />
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="mb-3 flex items-start justify-between gap-3">
            <div>
              <div className="text-xs font-bold uppercase tracking-wide text-slate-500">{tx("Tu guion", "Your script")}</div>
              {guion.titulo && <h4 className="mt-0.5 text-base font-extrabold text-slate-900">{guion.titulo}</h4>}
              {guion.duracionObjetivo && (
                <div className="text-xs text-slate-500">{tx("Duración objetivo:", "Target length:")} {guion.duracionObjetivo}</div>
              )}
            </div>
            <button
              onClick={copy}
              className="flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
            >
              {copied ? <Check size={13} className="text-sana" /> : <Copy size={13} />}
              {copied ? tx("Copiado", "Copied") : tx("Copiar", "Copy")}
            </button>
          </div>

          <div className="space-y-2">
            <Block label="Hook" text={guion.hook} tone="accent" />
            <Block label={tx("Desarrollo", "Body")} text={guion.desarrollo} />
            <Block label={tx("Cierre", "Closing")} text={guion.cierre} />
            <Block label="CTA" text={guion.cta} tone="sana" />
            {/* Lo que va debajo del video: también sale adaptado. */}
            {(guion.copy || guion.hashtags) && (
              <Block
                label={tx("Copy del post + hashtags", "Post caption + hashtags")}
                text={[guion.copy || "", guion.hashtags || ""].filter(Boolean).join("\n\n")}
              />
            )}
          </div>
        </div>
      )}

      {/* Notas de producción */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {sugerenciaVisual && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="mb-1 flex items-center gap-1.5 text-xs font-bold text-slate-600">
              <Eye size={13} /> {tx("Qué adaptar visualmente", "What to adapt visually")}
            </div>
            <p className="text-sm leading-snug text-slate-600">{sugerenciaVisual}</p>
          </div>
        )}
        {datosAVerificar.length > 0 && (
          <div className="rounded-xl border border-quemada/30 bg-quemada/5 p-3">
            <div className="mb-1 flex items-center gap-1.5 text-xs font-bold text-quemada">
              <AlertTriangle size={13} /> {tx("Verificá antes de grabar", "Check before shooting")}
            </div>
            <ul className="list-disc space-y-0.5 pl-4 text-sm text-slate-600">
              {datosAVerificar.map((d, i) => (
                <li key={i}>{d}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
