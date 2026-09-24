// Demografia de la audiencia: paises, ciudades, edad (barras) y genero (dona).
import { Globe2, Building2, CalendarRange, Users } from "lucide-react";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";
import { tx } from "../../lib/i18n.js";

// Validado con el validador de paletas (dataviz skill) contra superficie oscura:
// lightness/chroma/CVD/contraste OK. Evita el par azul+fucsia (falla separacion CVD).
const GENDER_COLOR = { M: "#0284c7", F: "#e11d48", U: "#6366f1" };

function Panel({ title, icon: Icon, children }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-sm p-4 print-card">
      <h3 className="mb-3 flex items-center gap-1.5 text-sm font-bold text-slate-600">
        <Icon size={15} className="text-slate-500" /> {title}
      </h3>
      {children}
    </div>
  );
}

function BarRow({ label, pct, color }) {
  return (
    <div className="flex items-center gap-2 text-xs">
      <span className="w-28 shrink-0 truncate text-slate-700">{label}</span>
      <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-100">
        <div className="h-full rounded-full" style={{ width: `${Math.min(100, pct)}%`, background: color }} />
      </div>
      <span className="w-12 shrink-0 text-right font-semibold text-slate-600">{pct}%</span>
    </div>
  );
}

function GenderDonut({ gender }) {
  const data = gender.map((g) => ({ ...g, fill: GENDER_COLOR[g.key] || "#64748b" }));
  return (
    <div className="flex items-center gap-4">
      <div className="h-32 w-32 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="pct" nameKey="label" innerRadius={38} outerRadius={58} paddingAngle={2} stroke="none">
              {data.map((d) => <Cell key={d.key} fill={d.fill} />)}
            </Pie>
            <Tooltip
              contentStyle={{ background: "#ffffff", border: "1px solid #e2e8f0", borderRadius: 8, color: "#0f172a" }}
              formatter={(v, name) => [`${v}%`, name]}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <div className="space-y-1.5 text-xs">
        {data.map((g) => (
          <div key={g.key} className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: g.fill }} />
            <span className="text-slate-600">{g.label}</span>
            <span className="font-semibold text-slate-900">{g.pct}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Demographics({ demographics }) {
  if (!demographics || !demographics.ok) {
    return (
      <p className="text-slate-600">
        {tx("No hay datos demográficos disponibles. Requiere una cuenta con 100+ seguidores y el permiso de insights.", "No demographic data available. Requires an account with 100+ followers and the insights permission.")}
      </p>
    );
  }
  const { countries = [], cities = [], age = [], gender = [], insights = [] } = demographics;

  return (
    <div className="space-y-4">
      {insights.length > 0 && (
        <ul className="space-y-1 text-sm">
          {insights.map((t, i) => (
            <li key={i} className="flex gap-2 text-slate-700">
              <span className="text-sky-600">→</span>
              <span>{t}</span>
            </li>
          ))}
        </ul>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-4">
        {countries.length > 0 && (
          <Panel title={tx("Top países", "Top countries")} icon={Globe2}>
            <div className="space-y-1.5">
              {countries.map((c) => <BarRow key={c.key} label={c.label} pct={c.pct} color="#10b981" />)}
            </div>
          </Panel>
        )}
        {cities.length > 0 && (
          <Panel title={tx("Top ciudades", "Top cities")} icon={Building2}>
            <div className="space-y-1.5">
              {cities.map((c) => <BarRow key={c.key} label={c.label} pct={c.pct} color="#0ea5e9" />)}
            </div>
          </Panel>
        )}
        {age.length > 0 && (
          <Panel title={tx("Rango de edad", "Age range")} icon={CalendarRange}>
            <div className="space-y-1.5">
              {age.map((a) => <BarRow key={a.key} label={tx(`${a.key} años`, `${a.key} yrs`)} pct={a.pct} color="#6366f1" />)}
            </div>
          </Panel>
        )}
        {gender.length > 0 && (
          <Panel title={tx("Género", "Gender")} icon={Users}>
            <GenderDonut gender={gender} />
          </Panel>
        )}
      </div>
    </div>
  );
}
