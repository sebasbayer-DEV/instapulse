// Fila de stat cards del Planificador (mismo patron visual que CategoryStatCards.jsx).
import { CheckCircle2, CalendarClock, Sparkles, Layers, TrendingUp } from "lucide-react";
import { todayStr, addDays, isBorrador } from "../../lib/plannerHelpers.js";

function StatCard({ label, value, sub, icon: Icon, iconTone }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white shadow-sm p-4 print-card">
      <div className="min-w-0">
        <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">{label}</div>
        <div className="mt-1 truncate text-2xl font-extrabold text-slate-900">{value}</div>
        {sub && <div className="mt-1 truncate text-xs text-slate-500">{sub}</div>}
      </div>
      {Icon && (
        <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${iconTone}`}>
          <Icon size={20} />
        </span>
      )}
    </div>
  );
}

function capitalize(s = "") {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export default function PlannerStatCards({ plan, timing }) {
  const publicados = plan.filter((p) => p.estado === "publicado").length;
  const pct = plan.length ? Math.round((publicados / plan.length) * 100) : 0;

  const hoy = todayStr();
  const limite = addDays(hoy, 6);
  const proximos = plan.filter((p) => p.estado === "planeado" && p.fecha && p.fecha >= hoy && p.fecha <= limite).length;

  const pendientes = plan.filter(isBorrador).length;

  const mejorDia = timing?.bestDays?.[0];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
      <StatCard
        label="Publicados"
        value={publicados}
        sub={`${pct}% del plan`}
        icon={CheckCircle2}
        iconTone="bg-sana/15 text-sana"
      />
      <StatCard
        label="Próximos a publicar"
        value={proximos}
        sub="En los próximos 7 días"
        icon={CalendarClock}
        iconTone="bg-accent/15 text-accent-light"
      />
      <StatCard
        label="Pendientes"
        value={pendientes}
        sub="Borradores por completar"
        icon={Sparkles}
        iconTone="bg-alerta/15 text-alerta"
      />
      <StatCard label="Total en plan" value={plan.length} sub="Piezas en el calendario" icon={Layers} iconTone="bg-sky-500/15 text-sky-600" />
      <StatCard
        label="Mejor día para publicar"
        value={mejorDia ? capitalize(mejorDia.day) : "-"}
        sub={mejorDia ? `ER prom. ${mejorDia.avgER}%` : "Sin datos suficientes"}
        icon={TrendingUp}
        iconTone="bg-fuchsia-500/15 text-fuchsia-600"
      />
    </div>
  );
}
