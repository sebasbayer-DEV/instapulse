// Pestaña "Audiencia": quién te sigue, dicho en palabras, y cómo convertir
// eso en contenido. Todo sale de la demografía de Instagram, los horarios,
// el crecimiento, el diagnóstico con IA y el análisis de comentarios.
import { useState } from "react";
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Cell, AreaChart, Area, Tooltip } from "recharts";
import { Users, Globe, Clock, TrendingUp, MessageCircle, Lightbulb, Sparkles, ArrowRight, CheckCircle2, Calendar, Info, MapPin, Cake, UserRound, Tag, Mic2, Clapperboard, Flag, Play } from "lucide-react";
import MiniHeatmap from "../Shared/MiniHeatmap.jsx";
import Sentiment from "../Sentiment.jsx";
import { bestSlots, fmtInt } from "../../lib/derived.js";

const DAY_LABEL = { lunes: "Lun", martes: "Mar", miercoles: "Mié", jueves: "Jue", viernes: "Vie", sabado: "Sáb", domingo: "Dom" };
const top = (arr = []) => [...arr].sort((a, b) => b.value - a.value)[0];

function Tip({ text }) {
  return (
    <span className="group relative inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500">
      <Info size={12} /> ¿Qué significa?
      <span className="pointer-events-none absolute right-0 top-5 z-20 w-56 rounded-lg bg-carbon p-2.5 text-[11px] font-normal leading-snug text-white opacity-0 shadow-xl transition group-hover:opacity-100">{text}</span>
    </span>
  );
}

function StatCard({ icon: Icon, tone, label, value, sub, action, tip, actionTone }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm print-card">
      <div className="flex items-center justify-between">
        <p className="flex items-center gap-2 text-sm font-bold text-slate-800"><span className={`flex h-7 w-7 items-center justify-center rounded-lg ${tone}`}><Icon size={15} /></span>{label}</p>
        {tip && <Tip text={tip} />}
      </div>
      <p className="mt-2 text-2xl font-extrabold leading-tight text-slate-900">{value}</p>
      <p className="mt-1 text-xs text-slate-600">{sub}</p>
      {action && (
        <p className={`mt-3 flex items-start gap-1.5 rounded-lg px-2.5 py-2 text-[11px] font-semibold ${actionTone}`}>
          <CheckCircle2 size={13} className="mt-0.5 shrink-0" /> <span><strong>Qué hacer:</strong> {action}</span>
        </p>
      )}
    </div>
  );
}

function Bars({ items, color }) {
  const max = Math.max(1, ...items.map((i) => i.pct));
  return (
    <ul className="space-y-2">
      {items.map((i) => (
        <li key={i.key} className="grid grid-cols-[90px_1fr_44px] items-center gap-2 text-xs">
          <span className="truncate text-slate-700">{i.label || i.key}</span>
          <span className="h-2.5 overflow-hidden rounded-full bg-slate-100"><span className="block h-full rounded-full" style={{ width: `${(i.pct / max) * 100}%`, background: color }} /></span>
          <span className="text-right font-bold text-slate-900">{i.pct}%</span>
        </li>
      ))}
    </ul>
  );
}

export default function AudiencePage({ demographics, timing, growth, sentiment, categorization, followersCount, onAnalyzeSentiment, sentimenting, demo, onCreate, onGoToPlanner }) {
  const d = demographics?.ok ? demographics : null;
  const dg = categorization?.diagnostico;
  const [tab, setTab] = useState("paises");
  const age = top(d?.age);
  const country = d?.countries?.[0];
  const city = d?.cities?.[0];
  const gender = [...(d?.gender || [])].filter((g) => g.key !== "U").sort((a, b) => b.value - a.value);
  const topCats = [...(categorization?.categorias || [])].sort((a, b) => b.lift - a.lift).slice(0, 3);
  const likes = sentiment?.ok ? sentiment.temasPositivos?.slice(0, 3) : [];
  const slots = bestSlots(timing, 2);
  const last30 = growth?.totals?.last30;

  // Frase de audiencia y persona representativa, armadas con los datos.
  const who = [age ? `${age.key.replace("-", "–")} años` : null, country ? `principalmente en ${country.label}` : null].filter(Boolean).join(", ");
  // "Tu audiencia comparte opinión…" → "comparte opinión…" para encajar en la frase.
  const audienceSentence = dg?.audiencia ? dg.audiencia.split(".")[0].replace(/^\s*tu audiencia\s+/i, "") : "";
  const respondFull = audienceSentence ? audienceSentence.charAt(0).toLowerCase() + audienceSentence.slice(1) : likes?.length ? `responden a ${likes.join(", ")}` : "responden a contenido claro y fácil de compartir";
  // Para el título: sin paréntesis y cortado en la primera coma si es largo.
  const short = respondFull.replace(/\s*\([^)]*\)/g, "").split(/,| cuando | o /)[0].trim();
  const respond = short.length > 60 ? `${short.slice(0, 57).trim()}…` : short;
  const phrase = who ? `Adultos de ${who}, que ${respond}.` : `Una audiencia que ${respond}.`;
  const interests = topCats.length ? topCats.map((c) => c.nombre.toLowerCase()).join(", ") : likes?.length ? likes.join(", ") : "lo que tu cuenta hace mejor";
  const personaName = gender[0]?.key === "F" ? "Ana" : "Andrés";
  const personaAge = age ? Math.round((parseInt(age.key) + (parseInt(age.key.split("-")[1]) || parseInt(age.key) + 8)) / 2) : null;

  const byDay = (timing?.byDay || []).map((x) => ({ day: DAY_LABEL[x.day] || x.day, er: x.avgER, best: (timing?.bestDays || []).some((b) => b.day === x.day) }));
  const growthData = (() => {
    const daily = growth?.daily || [];
    let run = (growth?.currentFollowers || followersCount || 0) - daily.reduce((s, x) => s + x.net, 0);
    return daily.map((x) => ({ fecha: new Date(x.date + "T00:00:00").toLocaleDateString("es", { day: "numeric", month: "short" }), v: (run += x.net) }));
  })();

  // Guía "cómo convertir estos datos en contenido".
  const strongestFmt = "Reel";
  const steps = [
    { icon: Tag, n: 1, label: "Tema", value: topCats.length ? topCats.map((c) => c.nombre).join(", ") : likes?.length ? likes.join(", ") : "Lo que tu audiencia guarda y comparte", action: "Elige temas que informen, entretengan o te enseñen algo útil." },
    { icon: Mic2, n: 2, label: "Tono", value: dg?.tonoYVoz ? dg.tonoYVoz.split(".")[0] : age && parseInt(age.key) >= 35 ? "Directo, cercano y con una explicación concreta" : "Directo, rápido y con humor", action: "Escribe como le hablas a un amigo. Evita tecnicismos innecesarios." },
    { icon: Clapperboard, n: 3, label: "Formato", value: `${strongestFmt} de 35–60 s o lista visual guardable`, action: "Usa videos cortos y visuales que se puedan guardar o compartir fácilmente." },
    { icon: Flag, n: 4, label: "Cierre", value: "Pregunta para compartir o llamado a guardar", action: "Invita a tu audiencia a opinar o guarda el contenido con un beneficio claro." },
  ];
  const exampleHook = categorization?.hooks?.find((h) => h.ejemplo)?.ejemplo;

  const createPrompt = [
    `Quiero crear contenido pensado para mi audiencia real: ${phrase}`,
    topCats.length ? `Mis temas que mejor rinden: ${topCats.map((c) => `${c.nombre} (+${c.lift}%)`).join(", ")}.` : "",
    likes?.length ? `En comentarios celebran: ${likes.join(", ")}.` : "",
    slots.length ? `Mis mejores horarios: ${slots.map((s) => `${s.day} ${s.hours}`).join(" y ")}.` : "",
    "Dame 3 ideas de Reel para esta audiencia y desarrolla la mejor en un guion completo con gancho, promesa, desarrollo, cierre, copy y hashtags.",
  ].filter(Boolean).join(" ");

  return (
    <div className="space-y-5">
      {/* En una frase + persona */}
      <section className="grid gap-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm print-card lg:grid-cols-[1.2fr_1fr] lg:items-center">
        <div>
          <p className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-marca text-slate-500"><Users size={14} /> Tu audiencia, en una frase</p>
          <h1 className="mt-2 text-xl font-extrabold leading-snug text-slate-900 lg:text-[22px]">{phrase}</h1>
          {audienceSentence && short !== respondFull && (
            <p className="mt-2 text-sm leading-relaxed text-slate-600"><strong className="text-slate-800">Cómo responde:</strong> {respondFull}.</p>
          )}
          <p className="mt-2 text-xs text-slate-500">No necesitas hablarle a todo el mundo: crea contenido claro, con contexto y una conclusión que valga la pena guardar.</p>
        </div>
        <div>
          <div className="rounded-xl border border-slate-200 bg-marfil/60 p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-extrabold uppercase tracking-wide text-slate-500">Persona principal</p>
              <span className="text-[10px] text-slate-400">representativa, no real</span>
            </div>
            <div className="mt-2 flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ambar/25 text-ambar-dark"><UserRound size={22} /></span>
              <p className="text-base font-extrabold text-slate-900">{personaName}{personaAge ? `, ${personaAge} años` : ""}{city ? ` · ${city.label}` : ""}</p>
            </div>
            <dl className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
              <div className="rounded-lg bg-white px-3 py-2"><dt className="font-bold text-slate-800">Intereses</dt><dd className="mt-0.5 line-clamp-2 text-slate-600">{interests}</dd></div>
              <div className="rounded-lg bg-white px-3 py-2"><dt className="font-bold text-slate-800">Comportamiento</dt><dd className="mt-0.5 line-clamp-2 text-slate-600">{respondFull}</dd></div>
            </dl>
          </div>
          <button onClick={() => onCreate(createPrompt)} className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-ambar px-4 py-2.5 text-sm font-extrabold text-carbon hover:brightness-95 no-print">
            <Lightbulb size={16} /> Usar esta audiencia en una idea <ArrowRight size={15} />
          </button>
        </div>
      </section>

      {/* 4 stats */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Users} tone="bg-blue-50 text-blue-600" label="Seguidores" value={fmtInt(followersCount)} sub={last30 != null ? `${last30 >= 0 ? "+" : ""}${fmtInt(last30)} en 30 días · ${last30 > 0 ? "tu comunidad está creciendo." : "tu comunidad está estable."}` : "Historial en construcción."} tip="Personas que siguen tu cuenta hoy y cuántas ganaste o perdiste en el último mes." action="sigue creando contenido, mantén la constancia." actionTone="bg-sana/10 text-sana" />
        <StatCard icon={Cake} tone="bg-violet-50 text-violet-600" label="Edad principal" value={age ? `${age.key.replace("-", "–")} años · ${age.pct}%` : "—"} sub={age ? "Es el grupo más grande de tu audiencia." : "Instagram aún no entrega este dato."} tip="El rango de edad con más seguidores. Te dice con qué referencias y ejemplos conectar." action="usa referencias y ejemplos con contexto." actionTone="bg-violet-50 text-violet-700" />
        <StatCard icon={MapPin} tone="bg-blue-50 text-blue-600" label="País principal" value={country ? `${country.label} · ${country.pct}%` : "—"} sub={country ? `Más de ${country.pct >= 50 ? "la mitad" : country.pct >= 25 ? "1 de cada 4" : "1 de cada 10"} seguidores está en ${country.label}.` : "Instagram aún no entrega este dato."} tip="De dónde te sigue la mayoría. Define el español, los ejemplos y los horarios." action="habla natural; evita tecnicismos innecesarios." actionTone="bg-blue-50 text-blue-700" />
        <StatCard icon={UserRound} tone="bg-pink-50 text-pink-600" label="Género" value={gender.length ? gender.map((g) => `${g.label} ${g.pct}%`).join(" · ") : "—"} sub={gender.length >= 2 ? `Predominan ${gender[0].label.toLowerCase()}, pero también hay una audiencia importante de ${gender[1].label.toLowerCase()}.` : "Instagram aún no entrega este dato."} tip="Cómo se reparte tu audiencia. Es una señal, no una regla creativa." action="crea para el interés, no para un solo género." actionTone="bg-pink-50 text-pink-700" />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <div className="space-y-5">
          {/* Quiénes te siguen */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm print-card">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900"><Globe size={17} className="text-blue-600" /> Quiénes te siguen</h2>
                <p className="text-xs text-slate-500">Conoce desde dónde te siguen para adaptar tu contenido.</p>
              </div>
              <div className="flex rounded-lg bg-slate-100 p-0.5 no-print">
                {[["paises", "Países"], ["ciudades", "Ciudades"], ["edad", "Edad"], ["genero", "Género"]].map(([k, l]) => (
                  <button key={k} onClick={() => setTab(k)} className={`rounded-md px-3 py-1 text-xs font-bold ${tab === k ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"}`}>{l}</button>
                ))}
              </div>
            </div>
            {d ? (
              <div className="mt-4 grid gap-5 md:grid-cols-2">
                {tab === "paises" && (<><div><p className="mb-2 text-xs font-bold text-slate-800">Principales países</p><Bars items={d.countries.slice(0, 5)} color="#10B981" /></div><div><p className="mb-2 text-xs font-bold text-slate-800">Principales ciudades</p><Bars items={d.cities.slice(0, 5)} color="#2563EB" /></div></>)}
                {tab === "ciudades" && <div className="md:col-span-2"><Bars items={d.cities.slice(0, 8)} color="#2563EB" /></div>}
                {tab === "edad" && <div className="md:col-span-2"><Bars items={d.age} color="#7C3AED" /></div>}
                {tab === "genero" && <div className="md:col-span-2"><Bars items={d.gender} color="#EC4899" /></div>}
              </div>
            ) : (
              <p className="mt-4 rounded-lg bg-slate-50 p-3 text-sm text-slate-600">Instagram solo entrega demografía para cuentas con más de 100 seguidores y datos suficientes. Vuelve más adelante.</p>
            )}
            {d?.countries?.length >= 3 && (
              <p className="mt-4 flex items-center gap-2 rounded-lg bg-sana/10 px-3 py-2 text-xs font-semibold text-slate-800">
                <CheckCircle2 size={14} className="text-sana" />
                <span><strong>{Math.round(d.countries.slice(0, 3).reduce((s, c) => s + c.pct, 0))}% de tu audiencia</strong> está en tus 3 países principales: usa español latino neutral y ejemplos cercanos.</span>
              </p>
            )}
          </section>

          {/* Cuándo publicar */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm print-card">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900"><Clock size={17} className="text-ambar-dark" /> Cuándo publicar</h2>
            <p className="text-xs text-slate-500">Publica cuando tu audiencia está más activa para conseguir más alcance y engagement.</p>
            <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_1.1fr_0.9fr]">
              <div>
                <p className="mb-1 text-xs font-bold text-slate-800">Engagement por día de la semana</p>
                {byDay.length ? (
                  <ResponsiveContainer width="100%" height={130}>
                    <BarChart data={byDay} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                      <XAxis dataKey="day" fontSize={10} tickLine={false} axisLine={false} />
                      <YAxis fontSize={10} tickLine={false} axisLine={false} tickFormatter={(v) => `${v}%`} />
                      <Bar dataKey="er" radius={4}>{byDay.map((x) => <Cell key={x.day} fill={x.best ? "#10B981" : "#334155"} />)}</Bar>
                    </BarChart>
                  </ResponsiveContainer>
                ) : <p className="text-xs text-slate-500">Sin datos todavía.</p>}
              </div>
              <div>
                <p className="mb-1 text-xs font-bold text-slate-800">Actividad por hora <span className="font-normal text-slate-500">(hora local de tu audiencia)</span></p>
                <MiniHeatmap timing={timing} cell="h-4" />
              </div>
              <div className="rounded-xl bg-violet-50 p-3">
                <p className="flex items-center gap-1.5 text-xs font-bold text-slate-800"><Calendar size={13} /> Mejores días y horas</p>
                <p className="mt-1 text-lg font-extrabold leading-tight text-slate-900">{slots.length ? slots.map((s) => `${s.day} ${s.hours}`).join(" · ") : "Publica más para detectarlos"}</p>
                <p className="mt-1 text-[11px] text-slate-600">Publica entre 30 y 60 minutos antes para que el video llegue con tracción a la hora fuerte.</p>
                <button onClick={onGoToPlanner} className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg border border-violet-200 bg-white px-3 py-1.5 text-xs font-bold text-violet-700 hover:bg-violet-100 no-print"><Calendar size={13} /> Añadir horarios al calendario</button>
              </div>
            </div>
          </section>

          {/* Crecimiento */}
          <section className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm print-card md:grid-cols-[1fr_1.2fr]">
            <div>
              <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900"><TrendingUp size={17} className="text-sana" /> Crecimiento de seguidores</h2>
              <p className="text-xs text-slate-500">{last30 > 0 ? "Tu audiencia sigue creciendo. Mantén la constancia." : "Historial de los últimos días."}</p>
              <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                <div><p className="text-slate-500">Seguidores hoy</p><p className="text-base font-extrabold text-slate-900">{fmtInt(followersCount)}</p></div>
                <div><p className="text-slate-500">Ritmo semanal</p><p className="text-base font-extrabold text-sana">{(growth?.avgWeeklyNet ?? 0) >= 0 ? "+" : ""}{fmtInt(growth?.avgWeeklyNet ?? 0)}</p></div>
                <div><p className="text-slate-500">Proyectado a 30 días</p><p className="text-base font-extrabold text-sana">{(growth?.projection?.monthlyRate ?? 0) >= 0 ? "+" : ""}{fmtInt(growth?.projection?.monthlyRate ?? 0)}</p></div>
              </div>
            </div>
            <div className="relative">
              {last30 != null && <span className="absolute right-0 top-0 z-10 rounded-md bg-sana/15 px-2 py-1 text-xs font-extrabold text-sana">{last30 >= 0 ? "+" : ""}{fmtInt(last30)} en 30 días</span>}
              {growthData.length > 1 ? (
                <ResponsiveContainer width="100%" height={110}>
                  <AreaChart data={growthData} margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
                    <defs><linearGradient id="audGrowth" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#10B981" stopOpacity={0.35} /><stop offset="100%" stopColor="#10B981" stopOpacity={0} /></linearGradient></defs>
                    <YAxis hide domain={["dataMin", "dataMax"]} />
                    <Tooltip formatter={(v) => [v.toLocaleString("es"), "Seguidores"]} contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                    <Area type="monotone" dataKey="v" stroke="#10B981" strokeWidth={2} fill="url(#audGrowth)" dot={false} />
                  </AreaChart>
                </ResponsiveContainer>
              ) : <p className="text-xs text-slate-500">Aún no hay suficiente historial.</p>}
            </div>
          </section>
        </div>

        <div className="space-y-5">
          {/* Cómo convertir estos datos en contenido */}
          <section className="rounded-2xl border border-ambar/50 bg-ambar/5 p-5 shadow-sm print-card">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900"><Lightbulb size={17} className="text-ambar-dark" /> Cómo convertir estos datos en contenido</h2>
            <p className="text-xs text-slate-600">Sigue estos 4 pasos para crear contenido que conecte con tu audiencia.</p>
            <ol className="mt-4 space-y-2.5">
              {steps.map((st) => (
                <li key={st.n} className="flex gap-3 rounded-xl border border-ambar/30 bg-white p-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ambar text-xs font-extrabold text-carbon">{st.n}</span>
                  <div className="grid min-w-0 flex-1 gap-1 sm:grid-cols-2">
                    <div><p className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900"><st.icon size={14} className="text-ambar-dark" /> {st.label}</p><p className="text-xs text-slate-600">{st.value}</p></div>
                    <div><p className="text-xs font-bold text-slate-800">Qué hacer</p><p className="text-xs text-slate-600">{st.action}</p></div>
                  </div>
                </li>
              ))}
            </ol>
            {exampleHook && (
              <p className="mt-3 rounded-lg bg-white px-3 py-2 text-xs text-slate-700"><Sparkles size={12} className="mr-1 inline text-ambar-dark" /><strong>Ejemplo:</strong> "{exampleHook}" → muestra la prueba → explica por qué importa → cierra con una pregunta.</p>
            )}
            <button onClick={() => onCreate(createPrompt)} className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-ambar px-4 py-3 text-sm font-extrabold text-carbon hover:brightness-95 no-print">
              <Sparkles size={16} /> Crear contenido con esta guía <ArrowRight size={15} />
            </button>
          </section>

          {/* Sentimiento */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm print-card">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900"><MessageCircle size={17} className="text-blue-600" /> Sentimiento de comentarios</h2>
            <p className="mb-3 text-xs text-slate-500">Analiza qué preguntas, objeciones y emociones se repiten en tus comentarios para crear contenido que responda a sus intereses.</p>
            <Sentiment sentiment={sentiment} onAnalyze={onAnalyzeSentiment} loading={sentimenting} demo={demo} />
            {sentiment?.ok && sentiment.preguntasFrecuentes?.[0] && (
              <button onClick={() => onCreate(`Mi audiencia pregunta seguido: "${sentiment.preguntasFrecuentes[0].pregunta}". Escríbeme el guion de un Reel que la responda, con gancho, desarrollo, cierre, copy y hashtags.`)} className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 no-print">
                <Play size={13} /> Responder la pregunta más frecuente en un Reel <ArrowRight size={13} />
              </button>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
