// Diagnóstico profundo de la cuenta (salida de /api/categorize v2): veredicto,
// fortalezas/debilidades/patrones con posts de evidencia, oportunidades,
// recomendaciones priorizadas y el foco del próximo mes.
import { ThumbsUp, ThumbsDown, Trophy, Compass, ListChecks, Target, Mic2, Users, Sparkles, ArrowRight } from "lucide-react";
import { formatLastRun } from "../../lib/aiSchedule.js";

const PRIORITY = {
  alta: "bg-quemada/15 text-quemada",
  media: "bg-ambar/20 text-ambar-dark",
  baja: "bg-slate-100 text-slate-600",
};

function Evidence({ ids, postsById }) {
  const posts = (ids || []).map((id) => postsById[id]).filter(Boolean).slice(0, 4);
  if (!posts.length) return null;
  return (
    <div className="mt-2 flex gap-1.5">
      {posts.map((p) => (
        <a
          key={p.id}
          href={p.permalink}
          target="_blank"
          rel="noreferrer"
          title={(p.caption || "").slice(0, 120)}
          className="block h-10 w-10 overflow-hidden rounded-md bg-slate-100 ring-1 ring-slate-200 transition hover:ring-2 hover:ring-ambar"
        >
          {/* Los videos traen miniatura aparte; en fotos la media_url es la imagen. */}
          {(p.thumbnailUrl || (p.mediaType !== "VIDEO" && p.mediaUrl)) && (
            <img src={p.thumbnailUrl || p.mediaUrl} alt="" className="h-full w-full object-cover" loading="lazy" />
          )}
        </a>
      ))}
    </div>
  );
}

function FindingList({ icon: Icon, title, tone, items, postsById }) {
  if (!items?.length) return null;
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 print-card">
      <h3 className={`mb-3 flex items-center gap-2 text-sm font-extrabold ${tone}`}>
        <Icon size={16} /> {title}
      </h3>
      <ul className="space-y-3">
        {items.map((f) => (
          <li key={f.titulo}>
            <p className="text-sm font-bold text-slate-900">{f.titulo}</p>
            <p className="mt-0.5 text-xs leading-relaxed text-slate-600">{f.detalle}</p>
            <Evidence ids={f.postIds} postsById={postsById} />
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function AiDiagnosis({ categorization, posts = [], onRun, isDemo, onGoToPlan }) {
  const d = categorization?.diagnostico;

  if (!d) {
    const outdated = categorization?.ok;
    return (
      <div className="flex flex-col items-start gap-3 rounded-2xl border border-dashed border-slate-300 bg-white p-6 print-card sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-bold text-slate-900">
            {outdated ? "Tu análisis es de la versión anterior (solo categorías y hooks)." : "Aún no hay diagnóstico con IA."}
          </p>
          <p className="text-xs text-slate-600">
            Córrelo para ver fortalezas, debilidades, patrones ganadores y tu plan del mes.
          </p>
        </div>
        {onRun && !isDemo && (
          <button onClick={onRun} className="flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-bold text-white hover:bg-accent-dark no-print">
            <Sparkles size={15} /> Correr análisis profundo
          </button>
        )}
      </div>
    );
  }

  const postsById = Object.fromEntries(posts.map((p) => [p.id, p]));
  const last = formatLastRun(categorization.generatedAt);

  return (
    <section id="diagnostico-ia" className="space-y-4">
      {/* Veredicto + resumen */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm print-card">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-marca text-ambar-dark">
            <Sparkles size={13} /> Diagnóstico con IA
          </span>
          {last && (
            <span className="text-[11px] text-slate-500">
              {last.absolute} · {categorization.analyzedPosts} posts · {categorization.model}
            </span>
          )}
        </div>
        <p className="text-xl font-extrabold leading-snug text-slate-900">{d.veredicto}</p>
        <p className="mt-3 text-sm leading-relaxed text-slate-700">{d.resumen}</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl bg-marfil p-3">
            <p className="flex items-center gap-1.5 text-xs font-bold text-slate-900"><Mic2 size={13} /> Tono y voz</p>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">{d.tonoYVoz}</p>
          </div>
          <div className="rounded-xl bg-marfil p-3">
            <p className="flex items-center gap-1.5 text-xs font-bold text-slate-900"><Users size={13} /> Tu audiencia</p>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">{d.audiencia}</p>
          </div>
        </div>
      </div>

      {/* Hallazgos con evidencia */}
      <div className="grid gap-4 lg:grid-cols-3">
        <FindingList icon={ThumbsUp} title="Fortalezas" tone="text-sana" items={d.fortalezas} postsById={postsById} />
        <FindingList icon={ThumbsDown} title="Debilidades" tone="text-quemada" items={d.debilidades} postsById={postsById} />
        <FindingList icon={Trophy} title="Patrones ganadores" tone="text-ambar-dark" items={d.patronesGanadores} postsById={postsById} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Recomendaciones priorizadas */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 print-card lg:col-span-2">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
              <ListChecks size={16} /> Qué hacer, en orden
            </h3>
            {onGoToPlan && (
              <button onClick={onGoToPlan} className="flex items-center gap-1 text-xs font-bold text-ambar-dark hover:underline no-print">
                Ver plan de acción paso a paso <ArrowRight size={13} />
              </button>
            )}
          </div>
          <ol className="space-y-3">
            {(d.recomendaciones || []).map((r, i) => (
              <li key={r.accion} className="flex gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-carbon text-[11px] font-bold text-white">{i + 1}</span>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900">
                    {r.accion}{" "}
                    <span className={`ml-1 rounded-full px-2 py-0.5 align-middle text-[10px] font-bold uppercase ${PRIORITY[r.prioridad] || PRIORITY.baja}`}>
                      {r.prioridad}
                    </span>
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-600">{r.porQue}</p>
                  <p className="mt-0.5 text-xs font-semibold text-sana">→ {r.impactoEsperado}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <div className="space-y-4">
          {/* Foco del mes */}
          {d.proximoMes && (
            <div className="rounded-xl bg-carbon p-4 text-white print-card">
              <h3 className="flex items-center gap-2 text-sm font-extrabold"><Target size={16} className="text-ambar" /> Foco del próximo mes</h3>
              <p className="mt-2 text-sm leading-relaxed text-white/85">{d.proximoMes.enfoque}</p>
              <ul className="mt-3 space-y-1.5">
                {(d.proximoMes.metas || []).map((m) => (
                  <li key={m} className="flex gap-2 text-xs text-white/75"><span className="text-ambar">●</span>{m}</li>
                ))}
              </ul>
            </div>
          )}
          {/* Oportunidades */}
          {d.oportunidades?.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-4 print-card">
              <h3 className="mb-3 flex items-center gap-2 text-sm font-extrabold text-sky-700"><Compass size={16} /> Oportunidades sin explotar</h3>
              <ul className="space-y-2.5">
                {d.oportunidades.map((o) => (
                  <li key={o.titulo}>
                    <p className="text-sm font-bold text-slate-900">{o.titulo}</p>
                    <p className="text-xs leading-relaxed text-slate-600">{o.detalle}</p>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
