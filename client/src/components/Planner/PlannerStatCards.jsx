// Fila de stat cards del Planificador (mismo patron visual que CategoryStatCards.jsx).
import { CheckCircle2, CalendarClock, Sparkles, Layers, TrendingUp } from "lucide-react";
import { todayStr, addDays, isBorrador } from "../../lib/plannerHelpers.js";
import { tx } from "../../lib/i18n.js";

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
        label={tx("Publicados", "Published")}
        value={publicados}
        sub={tx(`${pct}% del plan`, `${pct}% of the plan`)}
        icon={CheckCircle2}
        iconTone="bg-sana/15 text-sana"
      />
      <StatCard
        label={tx("Próximos a publicar", "Coming up")}
        value={proximos}
        sub={tx("En los próximos 7 días", "In the next 7 days")}
        icon={CalendarClock}
        iconTone="bg-accent/15 text-accent-light"
      />
      <StatCard
        label={tx("Pendientes", "Pending")}
        value={pendientes}
        sub={tx("Borradores por completar", "Drafts to complete")}
        icon={Sparkles}
        iconTone="bg-alerta/15 text-alerta"
      />
      <StatCard label={tx("Total en plan", "Total in plan")} value={plan.length} sub={tx("Piezas en el calendario", "Pieces on the calendar")} icon={Layers} iconTone="bg-sky-500/15 text-sky-600" />
      <StatCard
        label={tx("Mejor día para publicar", "Best day to post")}
        value={mejorDia ? capitalize(mejorDia.day) : "-"}
        sub={mejorDia ? tx(`ER prom. ${mejorDia.avgER}%`, `Avg. ER ${mejorDia.avgER}%`) : tx("Sin datos suficientes", "Not enough data")}
        icon={TrendingUp}
        iconTone="bg-fuchsia-500/15 text-fuchsia-600"
      />
    </div>
  );
}
