// Pestaña "Plan de acción": las recomendaciones del análisis profundo en
// lenguaje simple, para que cualquiera (el creador o su cliente) sepa qué
// hacer. Sale del mismo diagnóstico (/api/categorize), sin llamadas nuevas.
// Las casillas de "hecho" viven en el navegador: son una ayuda personal, no
// un registro compartido.
import { useEffect, useState } from "react";
import { Target, CheckCircle2, Circle, Ban, Repeat, Lightbulb, Printer, Sparkles, Quote, TrendingUp } from "lucide-react";
import { formatLastRun } from "../../lib/aiSchedule.js";

const PRIORITY = {
  alta: { label: "Prioridad alta", chip: "bg-quemada/15 text-quemada", when: "Empieza esta semana" },
  media: { label: "Prioridad media", chip: "bg-ambar/20 text-ambar-dark", when: "En las próximas 2 semanas" },
  baja: { label: "Prioridad baja", chip: "bg-slate-100 text-slate-600", when: "Cuando lo anterior esté en marcha" },
};

function useDoneState(key) {
  const [done, setDone] = useState({});
  useEffect(() => {
    try {
      setDone(JSON.parse(localStorage.getItem(key) || "{}"));
    } catch {
      setDone({});
    }
  }, [key]);
  const toggle = (i) =>
    setDone((prev) => {
      const next = { ...prev, [i]: !prev[i] };
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        /* sin storage: la marca dura hasta recargar */
      }
      return next;
    });
  return [done, toggle];
}

function Section({ icon: Icon, title, subtitle, tone = "text-slate-900", children }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm print-card">
      <h2 className={`flex items-center gap-2 text-lg font-extrabold ${tone}`}>
        <Icon size={19} /> {title}
      </h2>
      {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

export default function ActionPlanPage({ categorization, username, onRun, isDemo }) {
  const d = categorization?.diagnostico;
  const [done, toggle] = useDoneState(`instapulse:plan-done:${username || "demo"}:${categorization?.generatedAt || ""}`);

  if (!d) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center print-card">
        <Sparkles size={28} className="mx-auto text-ambar" />
        <p className="mt-3 text-lg font-extrabold text-slate-900">Tu plan de acción sale del análisis profundo</p>
        <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">
          Corre el análisis con IA y aquí verás, paso a paso y en lenguaje simple, qué hacer para que la cuenta crezca.
        </p>
        {onRun && !isDemo && (
          <button onClick={onRun} className="mt-4 inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-bold text-white hover:bg-accent-dark no-print">
            <Sparkles size={15} /> Correr análisis profundo
          </button>
        )}
      </div>
    );
  }

  const recs = d.recomendaciones || [];
  const doneCount = recs.filter((_, i) => done[i]).length;
  const last = formatLastRun(categorization.generatedAt);
  const catRecs = (categorization.categorias || []).filter((c) => c.recomendacion);
  const hookRecs = (categorization.hooks || []).filter((h) => h.recomendacion);

  return (
    <div className="space-y-6">
      {/* Portada: foco del mes y metas */}
      <section className="rounded-2xl bg-carbon p-6 text-white shadow-sm print-card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-marca text-ambar">Plan de acción{username ? ` · @${username}` : ""}</p>
            <h1 className="mt-2 max-w-3xl text-2xl font-extrabold leading-snug">{d.veredicto}</h1>
          </div>
          <button
            onClick={() => window.print()}
            className="flex items-center gap-2 rounded-lg bg-white/10 px-3 py-2 text-sm font-semibold text-white hover:bg-white/20 no-print"
          >
            <Printer size={15} /> Descargar / imprimir
          </button>
        </div>

        {d.proximoMes && (
          <div className="mt-5 grid gap-4 md:grid-cols-[1.4fr_1fr]">
            <div className="rounded-xl bg-white/5 p-4">
              <p className="flex items-center gap-1.5 text-xs font-bold text-ambar"><Target size={14} /> En qué enfocarse este mes</p>
              <p className="mt-1.5 text-sm leading-relaxed text-white/85">{d.proximoMes.enfoque}</p>
            </div>
            <div className="rounded-xl bg-white/5 p-4">
              <p className="flex items-center gap-1.5 text-xs font-bold text-ambar"><TrendingUp size={14} /> Metas para medir</p>
              <ul className="mt-1.5 space-y-1">
                {(d.proximoMes.metas || []).map((m) => (
                  <li key={m} className="flex gap-2 text-sm text-white/85"><span className="text-ambar">●</span>{m}</li>
                ))}
              </ul>
            </div>
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center gap-3 text-xs text-white/60">
          <span className="font-semibold text-white/85">{doneCount} de {recs.length} acciones hechas</span>
          <span className="h-1.5 w-40 overflow-hidden rounded-full bg-white/10">
            <span className="block h-full rounded-full bg-ambar transition-[width] duration-500" style={{ width: `${recs.length ? (doneCount / recs.length) * 100 : 0}%` }} />
          </span>
          {last && <span>Basado en el análisis del {last.absolute}</span>}
        </div>
      </section>

      {/* Qué hacer, paso a paso */}
      <Section icon={CheckCircle2} title="Qué hacer, en orden" subtitle="Empieza por arriba. Marca cada acción cuando la tengas en marcha.">
        <ol className="space-y-4">
          {recs.map((r, i) => {
            const p = PRIORITY[r.prioridad] || PRIORITY.baja;
            const isDone = !!done[i];
            return (
              <li key={r.accion} className={`rounded-xl border p-4 transition ${isDone ? "border-sana/40 bg-sana/5" : "border-slate-200"}`}>
                <div className="flex items-start gap-3">
                  <button onClick={() => toggle(i)} className="mt-0.5 shrink-0 no-print" aria-label={isDone ? "Marcar como pendiente" : "Marcar como hecha"}>
                    {isDone ? <CheckCircle2 size={24} className="text-sana" /> : <Circle size={24} className="text-slate-300 hover:text-slate-500" />}
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-slate-400">Paso {i + 1}</span>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${p.chip}`}>{p.label}</span>
                      <span className="text-[11px] text-slate-500">{p.when}</span>
                    </div>
                    <p className={`mt-1 text-base font-extrabold ${isDone ? "text-slate-500 line-through" : "text-slate-900"}`}>{r.accion}</p>
                    <p className="mt-1 text-sm leading-relaxed text-slate-600"><strong className="text-slate-800">Por qué: </strong>{r.porQue}</p>

                    {r.comoHacerlo?.length > 0 && (
                      <div className="mt-3">
                        <p className="text-xs font-bold text-slate-800">Cómo hacerlo</p>
                        <ol className="mt-1 list-decimal space-y-0.5 pl-5 text-sm text-slate-700">
                          {r.comoHacerlo.map((s) => <li key={s}>{s}</li>)}
                        </ol>
                      </div>
                    )}

                    {r.ejemplo && (
                      <p className="mt-3 flex gap-2 rounded-lg bg-marfil px-3 py-2 text-sm text-slate-700">
                        <Quote size={15} className="mt-0.5 shrink-0 text-ambar-dark" />
                        <span><strong className="text-slate-900">Ejemplo listo para usar: </strong>{r.ejemplo}</span>
                      </p>
                    )}

                    <p className="mt-2 text-sm font-semibold text-sana">→ {r.impactoEsperado}</p>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      </Section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section icon={Repeat} title="Sigue haciendo esto" subtitle="Lo que ya funciona. No lo cambies." tone="text-sana">
          <ul className="space-y-3">
            {[...(d.patronesGanadores || []), ...(d.fortalezas || [])].slice(0, 6).map((f) => (
              <li key={f.titulo}>
                <p className="text-sm font-bold text-slate-900">{f.titulo}</p>
                <p className="text-sm text-slate-600">{f.detalle}</p>
              </li>
            ))}
          </ul>
        </Section>

        <Section icon={Ban} title="Deja de hacer esto" subtitle="Lo que le está quitando alcance a la cuenta." tone="text-quemada">
          <ul className="space-y-3">
            {(d.debilidades || []).map((f) => (
              <li key={f.titulo}>
                <p className="text-sm font-bold text-slate-900">{f.titulo}</p>
                <p className="text-sm text-slate-600">{f.detalle}</p>
              </li>
            ))}
          </ul>
        </Section>
      </div>

      {d.oportunidades?.length > 0 && (
        <Section icon={Lightbulb} title="Ideas que todavía no estás aprovechando" tone="text-sky-700">
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {d.oportunidades.map((o) => (
              <div key={o.titulo} className="rounded-xl bg-sky-50 p-4">
                <p className="text-sm font-bold text-slate-900">{o.titulo}</p>
                <p className="mt-1 text-sm text-slate-600">{o.detalle}</p>
              </div>
            ))}
          </div>
        </Section>
      )}

      {(catRecs.length > 0 || hookRecs.length > 0) && (
        <div className="grid gap-6 lg:grid-cols-2">
          {catRecs.length > 0 && (
            <Section icon={Target} title="Qué hacer con cada tema">
              <ul className="space-y-3">
                {catRecs.map((c) => (
                  <li key={c.id} className="flex gap-3">
                    <span className={`mt-0.5 shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-bold ${c.lift >= 0 ? "bg-sana/15 text-sana" : "bg-quemada/15 text-quemada"}`}>
                      {c.lift >= 0 ? "+" : ""}{c.lift}%
                    </span>
                    <div>
                      <p className="text-sm font-bold text-slate-900">{c.nombre}</p>
                      <p className="text-sm text-slate-600">{c.recomendacion}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </Section>
          )}
          {hookRecs.length > 0 && (
            <Section icon={Quote} title="Cómo empezar tus videos">
              <ul className="space-y-3">
                {hookRecs.map((h) => (
                  <li key={h.id}>
                    <p className="text-sm font-bold text-slate-900">
                      {h.nombre}{" "}
                      <span className={`text-[11px] font-bold ${h.lift >= 0 ? "text-sana" : "text-quemada"}`}>({h.lift >= 0 ? "+" : ""}{h.lift}%)</span>
                    </p>
                    {h.ejemplo && <p className="text-sm italic text-slate-500">“{h.ejemplo}”</p>}
                    <p className="text-sm text-slate-600">{h.recomendacion}</p>
                  </li>
                ))}
              </ul>
            </Section>
          )}
        </div>
      )}
    </div>
  );
}
