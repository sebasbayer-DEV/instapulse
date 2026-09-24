// ============================================================
//  Sugerencia de hora de publicación, atada a la fecha elegida.
//
//  Vive fuera de Planner/ y de Viral/ porque la usan los dos: elegir un día
//  y no saber a qué hora publicar es el mismo problema en el planificador y
//  en el radar. Una sola implementación = una sola respuesta.
//
//  No decide por el creador: propone, explica de dónde sale y deja el
//  botón para aplicarla. Si ya tiene esa hora puesta, se calla el botón.
// ============================================================
import { Clock, Check } from "lucide-react";
import { bestHourFor } from "../lib/bestTime.js";
import { tx } from "../lib/i18n.js";

export default function HoraSugerida({ timing, fecha, hora, onPick, className = "" }) {
  const sug = bestHourFor(timing, fecha);
  if (!sug) return null;

  const yaPuesta = (hora || "").slice(0, 5) === sug.hora;
  // Una sola publicación en la celda no alcanza para hablar de medición:
  // se muestra igual, pero en gris y avisando (el porQué lo aclara).
  const firme = sug.count >= 2;

  return (
    <div
      className={`flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg px-2.5 py-1.5 text-[11px] leading-snug ${
        firme ? "bg-sana/10 text-emerald-800" : "bg-slate-50 text-slate-500"
      } ${className}`}
    >
      <Clock size={12} className="shrink-0" />
      <span>
        {tx("Mejor hora", "Best time")}: <b>{sug.hora}</b>
        {sug.alcance === "general" && <span className="font-normal"> {tx("(en general)", "(overall)")}</span>}
      </span>
      <span className={firme ? "text-emerald-700/80" : "text-slate-400"}>{sug.porQue}</span>
      {yaPuesta ? (
        <span className="ml-auto flex items-center gap-1 font-semibold">
          <Check size={12} /> {tx("puesta", "set")}
        </span>
      ) : (
        <button
          type="button"
          onClick={() => onPick(sug.hora)}
          className="ml-auto shrink-0 rounded-md border border-current px-1.5 py-0.5 font-bold transition hover:bg-white/60"
        >
          {tx("Usar", "Use")} {sug.hora}
        </button>
      )}
    </div>
  );
}
