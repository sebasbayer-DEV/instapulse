export default function CompanyCard({ icon: Icon, label, value, unit, color = "sana", onClick, isActive }) {
  const colorMap = {
    sana: "bg-sana/10 text-sana border-sana/20",
    accent: "bg-accent/10 text-accent border-accent/20",
    quemada: "bg-quemada/10 text-quemada border-quemada/20",
    slate: "bg-slate-100 text-slate-600 border-slate-200",
  };

  return (
    <button
      onClick={onClick}
      className={`rounded-lg border border-slate-200 p-4 text-left transition ${
        isActive
          ? `bg-white border-t-4 border-t-ambar shadow-sm`
          : "bg-white hover:border-slate-300 hover:shadow-sm"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className={`rounded-lg p-2 ${colorMap[color]}`}>
          <Icon size={20} />
        </div>
      </div>
      <p className="mt-3 text-xs font-medium text-slate-600">{label}</p>
      <p className="mt-1 text-2xl font-bold text-slate-900">
        {value}
        {unit && <span className="ml-1 text-sm font-normal text-slate-500">{unit}</span>}
      </p>
    </button>
  );
}
