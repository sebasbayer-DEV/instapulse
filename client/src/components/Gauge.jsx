// Termometro/gauge semicircular con 3 zonas (rojo/amarillo/verde) y aguja animada.
// value: salud 0-100 (0 = quemada, 100 = muy sana). El backend calcula el
// "indice de quemado" al reves; quien usa el Gauge le pasa 100 - burnIndex.
import { useCountUp } from "../lib/useCountUp.js";

const R = 120; // radio
const CX = 150;
const CY = 150;

// Convierte un valor 0-100 a un angulo (180deg izquierda -> 0deg derecha).
function valueToAngle(v) {
  return 180 - (Math.max(0, Math.min(100, v)) / 100) * 180;
}

function polar(angleDeg) {
  const a = (angleDeg * Math.PI) / 180;
  return { x: CX + R * Math.cos(a), y: CY - R * Math.sin(a) };
}

// Describe un arco entre dos valores 0-100.
function arcPath(fromValue, toValue) {
  const start = polar(valueToAngle(fromValue));
  const end = polar(valueToAngle(toValue));
  const largeArc = Math.abs(valueToAngle(toValue) - valueToAngle(fromValue)) > 180 ? 1 : 0;
  // sweep=1 dibuja en sentido horario (de izquierda a derecha).
  return `M ${start.x} ${start.y} A ${R} ${R} 0 ${largeArc} 1 ${end.x} ${end.y}`;
}

const ZONE_LABEL = {
  verde: { text: "SANA", color: "text-sana", glow: "#22c55e" },
  amarillo: { text: "EN ALERTA", color: "text-alerta", glow: "#f59e0b" },
  rojo: { text: "QUEMADA", color: "text-quemada", glow: "#ef4444" },
};

export default function Gauge({ value = 0, zone = "verde", diagnosis = "", compact = false }) {
  const animated = useCountUp(value, { duration: 1400, decimals: 1 });
  const needle = polar(valueToAngle(animated));
  const label = ZONE_LABEL[zone] || ZONE_LABEL.verde;

  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 300 205" className={`w-full overflow-visible ${compact ? "max-w-[240px]" : "max-w-md"}`}>
        {/* Zonas */}
        <path d={arcPath(0, 33)} fill="none" stroke="#ef4444" strokeWidth="22" strokeLinecap="round" />
        <path d={arcPath(34, 66)} fill="none" stroke="#f59e0b" strokeWidth="22" />
        <path d={arcPath(67, 100)} fill="none" stroke="#22c55e" strokeWidth="22" strokeLinecap="round" />

        {/* Aguja */}
        <line
          x1={CX}
          y1={CY}
          x2={needle.x}
          y2={needle.y}
          stroke="#0f172a"
          strokeWidth="4"
          strokeLinecap="round"
          style={{ filter: `drop-shadow(0 0 6px ${label.glow}99)` }}
        />
        <circle cx={CX} cy={CY} r="9" fill="#0f172a" />

        {/* Numero grande: debajo del eje, para que la aguja nunca lo tape. */}
        <text x={CX} y={196} textAnchor="middle" className="fill-slate-900" fontSize="34" fontWeight="800">
          {Math.round(animated)}
          <tspan className="fill-slate-400" fontSize="13" fontWeight="600" dx="3">/100</tspan>
        </text>
      </svg>

      <div className={`mt-1 animate-fadein font-extrabold tracking-wide ${compact ? "text-lg" : "text-2xl"} ${label.color}`}>{label.text}</div>
      {diagnosis && <p className={`mt-2 max-w-lg animate-fadein text-center text-slate-600 ${compact ? "text-xs leading-relaxed" : ""}`}>{diagnosis}</p>}
    </div>
  );
}
