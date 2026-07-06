// Fila de stat cards de Audiencia (mismo patron visual que CategoryStatCards/PlannerStatCards).
import { UsersRound, Mars, Venus, CircleHelp, Cake } from "lucide-react";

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

const findGender = (gender, key) => gender?.find((g) => g.key === key);

export default function AudienceStatCards({ demographics, followersCount, growth }) {
  const gender = demographics?.ok ? demographics.gender : [];
  const age = demographics?.ok ? demographics.age : [];

  const hombres = findGender(gender, "M");
  const mujeres = findGender(gender, "F");
  const sinEspecificar = findGender(gender, "U");
  const topAge = age.length ? [...age].sort((a, b) => b.value - a.value)[0] : null;

  const last30 = growth?.ok ? growth.totals?.last30 : null;

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
      <StatCard
        label="Seguidores totales"
        value={followersCount != null ? followersCount.toLocaleString("es") : "-"}
        sub={last30 != null ? `${last30 >= 0 ? "+" : ""}${last30.toLocaleString("es")} (últimos 30 días)` : null}
        icon={UsersRound}
        iconTone="bg-accent/15 text-accent-light"
      />
      <StatCard label="Hombres" value={hombres ? `${hombres.pct}%` : "-"} icon={Mars} iconTone="bg-sky-500/15 text-sky-600" />
      <StatCard label="Mujeres" value={mujeres ? `${mujeres.pct}%` : "-"} icon={Venus} iconTone="bg-rose-500/15 text-rose-600" />
      <StatCard label="Sin especificar" value={sinEspecificar ? `${sinEspecificar.pct}%` : "-"} icon={CircleHelp} iconTone="bg-indigo-500/15 text-indigo-600" />
      <StatCard
        label="Edad principal"
        value={topAge ? `${topAge.key} años` : "-"}
        sub={topAge ? `${topAge.pct}% del total` : null}
        icon={Cake}
        iconTone="bg-fuchsia-500/15 text-fuchsia-600"
      />
    </div>
  );
}
