// Pestaña "Audiencia": quién te sigue, dicho en palabras, y cómo convertir
// eso en contenido. Todo sale de la demografía de Instagram, los horarios,
// el crecimiento, el diagnóstico con IA y el análisis de comentarios.
import { useState } from "react";
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Cell, AreaChart, Area, Tooltip } from "recharts";
import { Users, Globe, Clock, TrendingUp, MessageCircle, Lightbulb, Sparkles, ArrowRight, CheckCircle2, Calendar, Info, MapPin, Cake, UserRound, Tag, Mic2, Clapperboard, Flag, Play } from "lucide-react";
import MiniHeatmap from "../Shared/MiniHeatmap.jsx";
import Sentiment from "../Sentiment.jsx";
import { bestSlots, fmtInt } from "../../lib/derived.js";
import { tx, locale } from "../../lib/i18n.js";

const DAY_LABEL = () =>
  tx(
    { lunes: "Lun", martes: "Mar", miercoles: "Mié", jueves: "Jue", viernes: "Vie", sabado: "Sáb", domingo: "Dom" },
    { lunes: "Mon", martes: "Tue", miercoles: "Wed", jueves: "Thu", viernes: "Fri", sabado: "Sat", domingo: "Sun" }
  );
const top = (arr = []) => [...arr].sort((a, b) => b.value - a.value)[0];

function Tip({ text }) {
  return (
    <span className="group relative inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500">
      <Info size={12} /> {tx("¿Qué significa?", "What does it mean?")}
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
          <CheckCircle2 size={13} className="mt-0.5 shrink-0" /> <span><strong>{tx("Qué hacer:", "What to do:")}</strong> {action}</span>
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
  const who = [
    age ? tx(`${age.key.replace("-", "–")} años`, `aged ${age.key.replace("-", "–")}`) : null,
    country ? tx(`principalmente en ${country.label}`, `mostly in ${country.label}`) : null,
  ].filter(Boolean).join(", ");
  // "Tu audiencia comparte opinión…" → "comparte opinión…" para encajar en la frase.
  const audienceSentence = dg?.audiencia ? dg.audiencia.split(".")[0].replace(/^\s*(tu audiencia|your audience)\s+/i, "") : "";
  const respondFull = audienceSentence ? audienceSentence.charAt(0).toLowerCase() + audienceSentence.slice(1) : likes?.length ? tx(`responden a ${likes.join(", ")}`, `respond to ${likes.join(", ")}`) : tx("responden a contenido claro y fácil de compartir", "respond to clear, easy-to-share content");
  // Para el título: sin paréntesis y cortado en la primera coma si es largo.
  const short = respondFull.replace(/\s*\([^)]*\)/g, "").split(/,| cuando | o | when | or /)[0].trim();
  const respond = short.length > 60 ? `${short.slice(0, 57).trim()}…` : short;
  const phrase = who ? tx(`Adultos de ${who}, que ${respond}.`, `Adults ${who}, who ${respond}.`) : tx(`Una audiencia que ${respond}.`, `An audience that ${respond}.`);
  const interests = topCats.length ? topCats.map((c) => c.nombre.toLowerCase()).join(", ") : likes?.length ? likes.join(", ") : tx("lo que tu cuenta hace mejor", "what your account does best");
  const personaName = gender[0]?.key === "F" ? "Ana" : "Andrés";
  const personaAge = age ? Math.round((parseInt(age.key) + (parseInt(age.key.split("-")[1]) || parseInt(age.key) + 8)) / 2) : null;

  const byDay = (timing?.byDay || []).map((x) => ({ day: DAY_LABEL()[x.day] || x.day, er: x.avgER, best: (timing?.bestDays || []).some((b) => b.day === x.day) }));
  const growthData = (() => {
    const daily = growth?.daily || [];
    let run = (growth?.currentFollowers || followersCount || 0) - daily.reduce((s, x) => s + x.net, 0);
    return daily.map((x) => ({ fecha: new Date(x.date + "T00:00:00").toLocaleDateString(locale(), { day: "numeric", month: "short" }), v: (run += x.net) }));
  })();

  // Guía "cómo convertir estos datos en contenido".
  const strongestFmt = "Reel";
  const steps = [
    { icon: Tag, n: 1, label: tx("Tema", "Topic"), value: topCats.length ? topCats.map((c) => c.nombre).join(", ") : likes?.length ? likes.join(", ") : tx("Lo que tu audiencia guarda y comparte", "What your audience saves and shares"), action: tx("Elige temas que informen, entretengan o te enseñen algo útil.", "Pick topics that inform, entertain or teach something useful.") },
    { icon: Mic2, n: 2, label: tx("Tono", "Tone"), value: dg?.tonoYVoz ? dg.tonoYVoz.split(".")[0] : age && parseInt(age.key) >= 35 ? tx("Directo, cercano y con una explicación concreta", "Direct, friendly and with a concrete explanation") : tx("Directo, rápido y con humor", "Direct, fast-paced and funny"), action: tx("Escribe como le hablas a un amigo. Evita tecnicismos innecesarios.", "Write like you talk to a friend. Skip unnecessary jargon.") },
    { icon: Clapperboard, n: 3, label: tx("Formato", "Format"), value: tx(`${strongestFmt} de 35–60 s o lista visual guardable`, `35–60 s ${strongestFmt} or a saveable visual list`), action: tx("Usa videos cortos y visuales que se puedan guardar o compartir fácilmente.", "Use short, visual videos that are easy to save or share.") },
    { icon: Flag, n: 4, label: tx("Cierre", "Closing"), value: tx("Pregunta para compartir o llamado a guardar", "A question to share or a call to save"), action: tx("Invita a tu audiencia a opinar o guarda el contenido con un beneficio claro.", "Invite your audience to weigh in, or give them a clear reason to save it.") },
  ];
  const exampleHook = categorization?.hooks?.find((h) => h.ejemplo)?.ejemplo;

  const createPrompt = [
    tx(`Quiero crear contenido pensado para mi audiencia real: ${phrase}`, `I want to create content for my real audience: ${phrase}`),
    topCats.length ? tx(`Mis temas que mejor rinden: ${topCats.map((c) => `${c.nombre} (+${c.lift}%)`).join(", ")}.`, `My best-performing topics: ${topCats.map((c) => `${c.nombre} (+${c.lift}%)`).join(", ")}.`) : "",
    likes?.length ? tx(`En comentarios celebran: ${likes.join(", ")}.`, `In the comments they praise: ${likes.join(", ")}.`) : "",
    slots.length ? tx(`Mis mejores horarios: ${slots.map((s) => `${s.day} ${s.hours}`).join(" y ")}.`, `My best times: ${slots.map((s) => `${s.day} ${s.hours}`).join(" and ")}.`) : "",
    tx("Dame 3 ideas de Reel para esta audiencia y desarrolla la mejor en un guion completo con gancho, promesa, desarrollo, cierre, copy y hashtags.", "Give me 3 Reel ideas for this audience and develop the best one into a full script with hook, promise, body, closing, caption and hashtags."),
  ].filter(Boolean).join(" ");

  return (
    <div className="space-y-5">
      {/* En una frase + persona */}
      <section className="grid gap-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm print-card lg:grid-cols-[1.2fr_1fr] lg:items-center">
        <div>
          <p className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-marca text-slate-500"><Users size={14} /> {tx("Tu audiencia, en una frase", "Your audience in one sentence")}</p>
          <h1 className="mt-2 text-xl font-extrabold leading-snug text-slate-900 lg:text-[22px]">{phrase}</h1>
          {audienceSentence && short !== respondFull && (
            <p className="mt-2 text-sm leading-relaxed text-slate-600"><strong className="text-slate-800">{tx("Cómo responde:", "How they respond:")}</strong> {respondFull}.</p>
          )}
          <p className="mt-2 text-xs text-slate-500">{tx("No necesitas hablarle a todo el mundo: crea contenido claro, con contexto y una conclusión que valga la pena guardar.", "You don't need to speak to everyone: create clear content with context and a takeaway worth saving.")}</p>
        </div>
        <div>
          <div className="rounded-xl border border-slate-200 bg-marfil/60 p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-extrabold uppercase tracking-wide text-slate-500">{tx("Persona principal", "Main persona")}</p>
              <span className="text-[10px] text-slate-400">{tx("representativa, no real", "representative, not real")}</span>
            </div>
            <div className="mt-2 flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ambar/25 text-ambar-dark"><UserRound size={22} /></span>
              <p className="text-base font-extrabold text-slate-900">{personaName}{personaAge ? tx(`, ${personaAge} años`, `, ${personaAge}`) : ""}{city ? ` · ${city.label}` : ""}</p>
            </div>
            <dl className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
              <div className="rounded-lg bg-white px-3 py-2"><dt className="font-bold text-slate-800">{tx("Intereses", "Interests")}</dt><dd className="mt-0.5 line-clamp-2 text-slate-600">{interests}</dd></div>
              <div className="rounded-lg bg-white px-3 py-2"><dt className="font-bold text-slate-800">{tx("Comportamiento", "Behavior")}</dt><dd className="mt-0.5 line-clamp-2 text-slate-600">{respondFull}</dd></div>
            </dl>
          </div>
          <button onClick={() => onCreate(createPrompt)} className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-ambar px-4 py-2.5 text-sm font-extrabold text-carbon hover:brightness-95 no-print">
            <Lightbulb size={16} /> {tx("Usar esta audiencia en una idea", "Use this audience in an idea")} <ArrowRight size={15} />
          </button>
        </div>
      </section>

      {/* 4 stats */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Users} tone="bg-blue-50 text-blue-600" label={tx("Seguidores", "Followers")} value={fmtInt(followersCount)} sub={last30 != null ? tx(`${last30 >= 0 ? "+" : ""}${fmtInt(last30)} en 30 días · ${last30 > 0 ? "tu comunidad está creciendo." : "tu comunidad está estable."}`, `${last30 >= 0 ? "+" : ""}${fmtInt(last30)} in 30 days · ${last30 > 0 ? "your community is growing." : "your community is steady."}`) : tx("Historial en construcción.", "Building history.")} tip={tx("Personas que siguen tu cuenta hoy y cuántas ganaste o perdiste en el último mes.", "People following your account today, and how many you gained or lost in the last month.")} action={tx("sigue creando contenido, mantén la constancia.", "keep creating content and stay consistent.")} actionTone="bg-sana/10 text-sana" />
        <StatCard icon={Cake} tone="bg-violet-50 text-violet-600" label={tx("Edad principal", "Top age")} value={age ? tx(`${age.key.replace("-", "–")} años · ${age.pct}%`, `${age.key.replace("-", "–")} · ${age.pct}%`) : "—"} sub={age ? tx("Es el grupo más grande de tu audiencia.", "The largest group in your audience.") : tx("Instagram aún no entrega este dato.", "Instagram doesn't provide this data yet.")} tip={tx("El rango de edad con más seguidores. Te dice con qué referencias y ejemplos conectar.", "The age range with the most followers. It tells you which references and examples will connect.")} action={tx("usa referencias y ejemplos con contexto.", "use references and examples with context.")} actionTone="bg-violet-50 text-violet-700" />
        <StatCard icon={MapPin} tone="bg-blue-50 text-blue-600" label={tx("País principal", "Top country")} value={country ? `${country.label} · ${country.pct}%` : "—"} sub={country ? tx(`Más de ${country.pct >= 50 ? "la mitad" : country.pct >= 25 ? "1 de cada 4" : "1 de cada 10"} seguidores está en ${country.label}.`, `Over ${country.pct >= 50 ? "half of your" : country.pct >= 25 ? "1 in 4" : "1 in 10"} followers are in ${country.label}.`) : tx("Instagram aún no entrega este dato.", "Instagram doesn't provide this data yet.")} tip={tx("De dónde te sigue la mayoría. Define el español, los ejemplos y los horarios.", "Where most of your followers are. It shapes your language, examples and posting times.")} action={tx("habla natural; evita tecnicismos innecesarios.", "talk naturally; skip unnecessary jargon.")} actionTone="bg-blue-50 text-blue-700" />
        <StatCard icon={UserRound} tone="bg-pink-50 text-pink-600" label={tx("Género", "Gender")} value={gender.length ? gender.map((g) => `${g.label} ${g.pct}%`).join(" · ") : "—"} sub={gender.length >= 2 ? tx(`Predominan ${gender[0].label.toLowerCase()}, pero también hay una audiencia importante de ${gender[1].label.toLowerCase()}.`, `Mostly ${gender[0].label.toLowerCase()}, but with a sizable audience of ${gender[1].label.toLowerCase()} too.`) : tx("Instagram aún no entrega este dato.", "Instagram doesn't provide this data yet.")} tip={tx("Cómo se reparte tu audiencia. Es una señal, no una regla creativa.", "How your audience splits. It's a signal, not a creative rule.")} action={tx("crea para el interés, no para un solo género.", "create for interests, not for one gender.")} actionTone="bg-pink-50 text-pink-700" />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <div className="space-y-5">
          {/* Quiénes te siguen */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm print-card">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900"><Globe size={17} className="text-blue-600" /> {tx("Quiénes te siguen", "Who follows you")}</h2>
                <p className="text-xs text-slate-500">{tx("Conoce desde dónde te siguen para adaptar tu contenido.", "See where your followers are so you can tailor your content.")}</p>
              </div>
              <div className="flex rounded-lg bg-slate-100 p-0.5 no-print">
                {[["paises", tx("Países", "Countries")], ["ciudades", tx("Ciudades", "Cities")], ["edad", tx("Edad", "Age")], ["genero", tx("Género", "Gender")]].map(([k, l]) => (
                  <button key={k} onClick={() => setTab(k)} className={`rounded-md px-3 py-1 text-xs font-bold ${tab === k ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"}`}>{l}</button>
                ))}
              </div>
            </div>
            {d ? (
              <div className="mt-4 grid gap-5 md:grid-cols-2">
                {tab === "paises" && (<><div><p className="mb-2 text-xs font-bold text-slate-800">{tx("Principales países", "Top countries")}</p><Bars items={d.countries.slice(0, 5)} color="#10B981" /></div><div><p className="mb-2 text-xs font-bold text-slate-800">{tx("Principales ciudades", "Top cities")}</p><Bars items={d.cities.slice(0, 5)} color="#2563EB" /></div></>)}
                {tab === "ciudades" && <div className="md:col-span-2"><Bars items={d.cities.slice(0, 8)} color="#2563EB" /></div>}
                {tab === "edad" && <div className="md:col-span-2"><Bars items={d.age} color="#7C3AED" /></div>}
                {tab === "genero" && <div className="md:col-span-2"><Bars items={d.gender} color="#EC4899" /></div>}
              </div>
            ) : (
              <p className="mt-4 rounded-lg bg-slate-50 p-3 text-sm text-slate-600">{tx("Instagram solo entrega demografía para cuentas con más de 100 seguidores y datos suficientes. Vuelve más adelante.", "Instagram only provides demographics for accounts with 100+ followers and enough data. Check back later.")}</p>
            )}
            {d?.countries?.length >= 3 && (
              <p className="mt-4 flex items-center gap-2 rounded-lg bg-sana/10 px-3 py-2 text-xs font-semibold text-slate-800">
                <CheckCircle2 size={14} className="text-sana" />
                <span><strong>{tx(`${Math.round(d.countries.slice(0, 3).reduce((s, c) => s + c.pct, 0))}% de tu audiencia`, `${Math.round(d.countries.slice(0, 3).reduce((s, c) => s + c.pct, 0))}% of your audience`)}</strong> {tx("está en tus 3 países principales: usa español latino neutral y ejemplos cercanos.", "is in your top 3 countries: use neutral language and relatable examples.")}</span>
              </p>
            )}
          </section>

          {/* Cuándo publicar */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm print-card">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900"><Clock size={17} className="text-ambar-dark" /> {tx("Cuándo publicar", "When to post")}</h2>
            <p className="text-xs text-slate-500">{tx("Publica cuando tu audiencia está más activa para conseguir más alcance y engagement.", "Post when your audience is most active to get more reach and engagement.")}</p>
            <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_1.1fr_0.9fr]">
              <div>
                <p className="mb-1 text-xs font-bold text-slate-800">{tx("Engagement por día de la semana", "Engagement by day of week")}</p>
                {byDay.length ? (
                  <ResponsiveContainer width="100%" height={130}>
                    <BarChart data={byDay} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                      <XAxis dataKey="day" fontSize={10} tickLine={false} axisLine={false} />
                      <YAxis fontSize={10} tickLine={false} axisLine={false} tickFormatter={(v) => `${v}%`} />
                      <Bar dataKey="er" radius={4}>{byDay.map((x) => <Cell key={x.day} fill={x.best ? "#10B981" : "#334155"} />)}</Bar>
                    </BarChart>
                  </ResponsiveContainer>
                ) : <p className="text-xs text-slate-500">{tx("Sin datos todavía.", "No data yet.")}</p>}
              </div>
              <div>
                <p className="mb-1 text-xs font-bold text-slate-800">{tx("Actividad por hora", "Activity by hour")} <span className="font-normal text-slate-500">{tx("(hora local de tu audiencia)", "(your audience's local time)")}</span></p>
                <MiniHeatmap timing={timing} cell="h-4" />
              </div>
              <div className="rounded-xl bg-violet-50 p-3">
                <p className="flex items-center gap-1.5 text-xs font-bold text-slate-800"><Calendar size={13} /> {tx("Mejores días y horas", "Best days and times")}</p>
                <p className="mt-1 text-lg font-extrabold leading-tight text-slate-900">{slots.length ? slots.map((s) => `${s.day} ${s.hours}`).join(" · ") : tx("Publica más para detectarlos", "Post more to detect them")}</p>
                <p className="mt-1 text-[11px] text-slate-600">{tx("Publica entre 30 y 60 minutos antes para que el video llegue con tracción a la hora fuerte.", "Post 30–60 minutes early so the video has momentum by peak time.")}</p>
                <button onClick={onGoToPlanner} className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg border border-violet-200 bg-white px-3 py-1.5 text-xs font-bold text-violet-700 hover:bg-violet-100 no-print"><Calendar size={13} /> {tx("Añadir horarios al calendario", "Add times to calendar")}</button>
              </div>
            </div>
          </section>

          {/* Crecimiento */}
          <section className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm print-card md:grid-cols-[1fr_1.2fr]">
            <div>
              <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900"><TrendingUp size={17} className="text-sana" /> {tx("Crecimiento de seguidores", "Follower growth")}</h2>
              <p className="text-xs text-slate-500">{last30 > 0 ? tx("Tu audiencia sigue creciendo. Mantén la constancia.", "Your audience keeps growing. Stay consistent.") : tx("Historial de los últimos días.", "History from the last few days.")}</p>
              <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                <div><p className="text-slate-500">{tx("Seguidores hoy", "Followers today")}</p><p className="text-base font-extrabold text-slate-900">{fmtInt(followersCount)}</p></div>
                <div><p className="text-slate-500">{tx("Ritmo semanal", "Weekly pace")}</p><p className="text-base font-extrabold text-sana">{(growth?.avgWeeklyNet ?? 0) >= 0 ? "+" : ""}{fmtInt(growth?.avgWeeklyNet ?? 0)}</p></div>
                <div><p className="text-slate-500">{tx("Proyectado a 30 días", "30-day projection")}</p><p className="text-base font-extrabold text-sana">{(growth?.projection?.monthlyRate ?? 0) >= 0 ? "+" : ""}{fmtInt(growth?.projection?.monthlyRate ?? 0)}</p></div>
              </div>
            </div>
            <div className="relative">
              {last30 != null && <span className="absolute right-0 top-0 z-10 rounded-md bg-sana/15 px-2 py-1 text-xs font-extrabold text-sana">{last30 >= 0 ? "+" : ""}{fmtInt(last30)} {tx("en 30 días", "in 30 days")}</span>}
              {growthData.length > 1 ? (
                <ResponsiveContainer width="100%" height={110}>
                  <AreaChart data={growthData} margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
                    <defs><linearGradient id="audGrowth" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#10B981" stopOpacity={0.35} /><stop offset="100%" stopColor="#10B981" stopOpacity={0} /></linearGradient></defs>
                    <YAxis hide domain={["dataMin", "dataMax"]} />
                    <Tooltip formatter={(v) => [v.toLocaleString(locale()), tx("Seguidores", "Followers")]} contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                    <Area type="monotone" dataKey="v" stroke="#10B981" strokeWidth={2} fill="url(#audGrowth)" dot={false} />
                  </AreaChart>
                </ResponsiveContainer>
              ) : <p className="text-xs text-slate-500">{tx("Aún no hay suficiente historial.", "Not enough history yet.")}</p>}
            </div>
          </section>
        </div>

        <div className="space-y-5">
          {/* Cómo convertir estos datos en contenido */}
          <section className="rounded-2xl border border-ambar/50 bg-ambar/5 p-5 shadow-sm print-card">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900"><Lightbulb size={17} className="text-ambar-dark" /> {tx("Cómo convertir estos datos en contenido", "How to turn this data into content")}</h2>
            <p className="text-xs text-slate-600">{tx("Sigue estos 4 pasos para crear contenido que conecte con tu audiencia.", "Follow these 4 steps to create content that connects with your audience.")}</p>
            <ol className="mt-4 space-y-2.5">
              {steps.map((st) => (
                <li key={st.n} className="flex gap-3 rounded-xl border border-ambar/30 bg-white p-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ambar text-xs font-extrabold text-carbon">{st.n}</span>
                  <div className="grid min-w-0 flex-1 gap-1 sm:grid-cols-2">
                    <div><p className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900"><st.icon size={14} className="text-ambar-dark" /> {st.label}</p><p className="text-xs text-slate-600">{st.value}</p></div>
                    <div><p className="text-xs font-bold text-slate-800">{tx("Qué hacer", "What to do")}</p><p className="text-xs text-slate-600">{st.action}</p></div>
                  </div>
                </li>
              ))}
            </ol>
            {exampleHook && (
              <p className="mt-3 rounded-lg bg-white px-3 py-2 text-xs text-slate-700"><Sparkles size={12} className="mr-1 inline text-ambar-dark" /><strong>{tx("Ejemplo:", "Example:")}</strong> "{exampleHook}" {tx("→ muestra la prueba → explica por qué importa → cierra con una pregunta.", "→ show the proof → explain why it matters → close with a question.")}</p>
            )}
            <button onClick={() => onCreate(createPrompt)} className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-ambar px-4 py-3 text-sm font-extrabold text-carbon hover:brightness-95 no-print">
              <Sparkles size={16} /> {tx("Crear contenido con esta guía", "Create content with this guide")} <ArrowRight size={15} />
            </button>
          </section>

          {/* Sentimiento */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm print-card">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900"><MessageCircle size={17} className="text-blue-600" /> {tx("Sentimiento de comentarios", "Comment sentiment")}</h2>
            <p className="mb-3 text-xs text-slate-500">{tx("Analiza qué preguntas, objeciones y emociones se repiten en tus comentarios para crear contenido que responda a sus intereses.", "See which questions, objections and emotions keep coming up in your comments, so you can create content that speaks to them.")}</p>
            <Sentiment sentiment={sentiment} onAnalyze={onAnalyzeSentiment} loading={sentimenting} demo={demo} />
            {sentiment?.ok && sentiment.preguntasFrecuentes?.[0] && (
              <button onClick={() => onCreate(tx(`Mi audiencia pregunta seguido: "${sentiment.preguntasFrecuentes[0].pregunta}". Escríbeme el guion de un Reel que la responda, con gancho, desarrollo, cierre, copy y hashtags.`, `My audience often asks: "${sentiment.preguntasFrecuentes[0].pregunta}". Write me a Reel script that answers it, with hook, body, closing, caption and hashtags.`))} className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 no-print">
                <Play size={13} /> {tx("Responder la pregunta más frecuente en un Reel", "Answer the top question in a Reel")} <ArrowRight size={13} />
              </button>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
