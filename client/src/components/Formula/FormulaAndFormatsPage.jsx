// Pestaña "Fórmula y formatos": la combinación que mejor le rinde a la
// cuenta (hook + tema + formato + hora), cómo construir el video, el
// caption y la publicación, la lista "antes de publicar" y qué dicen los
// experimentos. Los botones de crear mandan al chat con todo el contexto.
import { useState } from "react";
import { FlaskConical, Zap, FileText, Clapperboard, Clock, Sparkles, ArrowRight, Copy, Check, ChevronDown, ChevronUp, CheckCircle2, Calendar, BookOpen, BarChart3, Lightbulb, Info, Heart, Image as ImageIcon, MessageSquare, Hash, Smile, Type, X, HelpCircle } from "lucide-react";
import ContentAnalysisPage from "../ContentAnalysis/ContentAnalysisPage.jsx";
import { bestSlots } from "../../lib/derived.js";

const STEPS = [
  { n: 1, t: "0 – 3 s", label: "Gancho", color: "bg-violet-100 text-violet-700", icon: Zap, desc: "Detén el scroll con una revelación.", ex: (h) => h || "“La verdad detrás de esto cambió todo.”" },
  { n: 2, t: "3 – 8 s", label: "Promesa", color: "bg-blue-100 text-blue-700", icon: FileText, desc: "Di qué va a descubrir y por qué importa.", ex: () => "“En menos de un minuto te cuento qué pasó.”" },
  { n: 3, t: "8 – 35 s", label: "Historia + prueba", color: "bg-sana/15 text-sana", icon: ImageIcon, desc: "Cuenta el hecho en 2 o 3 ideas y muestra evidencia.", ex: () => ["Contexto", "Giro", "Evidencia"] },
  { n: 4, t: "35 – 50 s", label: "Conclusión", color: "bg-blue-100 text-blue-700", icon: BarChart3, desc: "Explica qué significa; no termines de golpe.", ex: () => "“Por eso esto todavía importa hoy.”" },
  { n: 5, t: "50 – 60 s", label: "Cierre", color: "bg-ambar/25 text-ambar-dark", icon: Heart, desc: "Pide una sola acción.", ex: () => "“¿Cuál quieres para el próximo video? Guárdalo y compártelo.”" },
];

// Explicación larga de cada paso, para el modal "¿Cómo se hace?".
const STEP_DETAIL = {
  1: { how: "Abre con la frase más fuerte del video, sin saludar ni presentarte. Puede ser una revelación, una negación ('nadie te dice…') o una pregunta que incomode.", tips: ["Escribe 3 ganchos y graba el mejor.", "Muestra algo en pantalla desde el primer frame.", "Nada de 'Hola, hoy les traigo…'."] },
  2: { how: "En una frase, di qué va a ganar quien se quede: qué va a descubrir, entender o poder hacer. Es el motivo para no deslizar.", tips: ["Usa 'en menos de un minuto…' o 'te cuento por qué…'.", "Promete solo lo que el video cumple."] },
  3: { how: "Cuenta la historia en 2 o 3 ideas, cada una con una prueba: una foto, un dato, un clip o una fecha. Aquí se gana la retención.", tips: ["Contexto → giro → evidencia.", "Cambia el plano o el texto en pantalla cada 5–7 segundos.", "Si dudas, corta: menos es más."] },
  4: { how: "Explica qué significa lo que acabas de contar: por qué importa hoy o qué cambia para quien te ve. Sin conclusión el video se siente incompleto.", tips: ["Una idea, dicha con convicción.", "No introduzcas información nueva aquí."] },
  5: { how: "Pide una sola acción, clara y natural: guardar, compartir con alguien concreto o responder una pregunta. Dos pedidos anulan el efecto.", tips: ["Pregunta algo que se responda en una palabra.", "El llamado funciona porque ya diste valor: nunca al principio."] },
};

function HowModal({ steps, hookEx, formato, onClose, onCreate }) {
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm no-print" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 p-5">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-marca text-ambar-dark">Cómo se hace</p>
            <h3 className="mt-0.5 text-xl font-extrabold text-slate-900">Un {formato} de 45–60 segundos, paso a paso</h3>
            <p className="text-sm text-slate-500">Primero curiosidad, luego valor, después la historia con pruebas y al final una conclusión clara. El pedido va al cierre, cuando ya diste algo.</p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"><X size={18} /></button>
        </div>
        <div className="space-y-3 overflow-y-auto p-5">
          {steps.map((s, i) => {
            const d = STEP_DETAIL[s.n];
            const ex = s.ex(i === 0 ? hookEx : null);
            return (
              <div key={s.n} className="flex gap-3 rounded-xl border border-slate-200 p-4">
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${s.color}`}><s.icon size={17} /></span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-extrabold text-slate-900">{s.n}. {s.label} <span className="ml-1 text-xs font-semibold text-slate-500">{s.t}</span></p>
                  <p className="mt-1 text-sm leading-relaxed text-slate-700">{d.how}</p>
                  <ul className="mt-2 space-y-1">
                    {d.tips.map((t) => <li key={t} className="flex gap-2 text-xs text-slate-600"><CheckCircle2 size={13} className="mt-0.5 shrink-0 text-sana" />{t}</li>)}
                  </ul>
                  <p className="mt-2 rounded-lg bg-marfil px-3 py-2 text-xs text-slate-700"><strong>Ejemplo:</strong> {Array.isArray(ex) ? ex.join(" → ") : <span className="italic">{ex}</span>}</p>
                </div>
              </div>
            );
          })}
        </div>
        <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200 p-4">
          <button onClick={onClose} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">Cerrar</button>
          <button onClick={() => { onClose(); onCreate(); }} className="flex items-center gap-2 rounded-lg bg-ambar px-4 py-2 text-sm font-extrabold text-carbon hover:brightness-95"><Sparkles size={14} /> Crear guion con esta estructura</button>
        </div>
      </div>
    </div>
  );
}

const DICTIONARY = [
  { k: "Hook", short: "Primera frase que hace parar.", long: "Son los primeros 3 segundos del video. Si no generan curiosidad, la gente sigue de largo y el resto del video no importa." },
  { k: "Llamado a la acción", short: "Acción final que pides.", long: "Lo último que pides: guardar, compartir, comentar o seguir. Funciona mejor cuando es una sola y suena natural." },
  { k: "Caption", short: "Texto que acompaña el video.", long: "El texto debajo del video. No repite lo que dices: agrega contexto, una pregunta o el beneficio de guardarlo." },
  { k: "Engagement", short: "Porcentaje de personas que interactúan.", long: "Likes, comentarios, guardados y compartidos por cada 100 personas alcanzadas. Es la mejor señal de que el contenido conecta." },
];

// Traducción de cada experimento a lenguaje simple.
const EXPERIMENT_TEXT = {
  "Longitud del caption": { icon: Type, meaning: (w, l) => (l < 10 ? "La diferencia es pequeña." : `Los ${w.toLowerCase()} enganchan más.`), decision: (w, l) => (l < 10 ? "Prioriza claridad; prueba 100–200 caracteres." : `Escribe más ${w.toLowerCase()}.`) },
  "Llamado a la acción (CTA)": { icon: MessageSquare, meaning: (w) => (w.startsWith("Sin") ? "Un llamado forzado puede bajar el rendimiento." : "Pedir una acción clara funciona."), decision: (w) => (w.startsWith("Sin") ? "Usa una pregunta natural o un llamado breve al final." : "Cierra siempre con una sola acción.") },
  "Cantidad de hashtags": { icon: Hash, meaning: (w) => (w.startsWith("Pocos") ? "Muchos hashtags no ayudan a llegar más lejos." : "Más hashtags te están ayudando."), decision: (w) => (w.startsWith("Pocos") ? "Usa 3–5 hashtags específicos." : "Mantén 8+ hashtags, pero específicos.") },
  "Emoji al inicio del caption": { icon: Smile, meaning: (w) => (w.startsWith("Con") ? "Ayuda a llamar la atención, no reemplaza el hook." : "El emoji al inicio no suma."), decision: (w) => (w.startsWith("Con") ? "Prueba 1 emoji relevante." : "Empieza el caption con la idea, no con emoji.") },
};

function CopyBtn({ text }) {
  const [ok, setOk] = useState(false);
  return (
    <button onClick={async () => { try { await navigator.clipboard.writeText(text); setOk(true); setTimeout(() => setOk(false), 1500); } catch { /* sin clipboard */ } }} className="flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 no-print">
      {ok ? <Check size={15} className="text-sana" /> : <Copy size={15} />} {ok ? "Copiada" : "Copiar plantilla"}
    </button>
  );
}

export default function FormulaAndFormatsPage({ winningFormula, abTests, categorization, deepContent, timing, stats, onCreate, onGoToPlanner, onGoToHooks, onGoToTimes }) {
  const [tab, setTab] = useState("video");
  const [howOpen, setHowOpen] = useState(false);
  const [dict, setDict] = useState(null);
  const [showDetail, setShowDetail] = useState(false);

  const wf = winningFormula?.ok ? winningFormula : null;
  const receta = wf?.receta || {};
  const bestHook = [...(categorization?.hooks || [])].sort((a, b) => b.lift - a.lift)[0];
  const bestCat = [...(categorization?.categorias || [])].sort((a, b) => b.lift - a.lift)[0];
  const slot = bestSlots(timing, 1)[0];
  const formato = receta.formato || "Reel";
  const when = receta.dia ? `${receta.dia}${receta.hora ? ` ${receta.hora}` : ""}` : slot ? `${slot.day} ${slot.hours.split(" – ")[0]}` : "tu mejor franja";
  const formulaTitle = [bestHook?.nombre, bestCat?.nombre, formato, when].filter(Boolean).join(" + ");
  const confidence = (wf?.topCount || 0) >= 8 ? "alta" : (wf?.topCount || 0) >= 4 ? "media" : "baja";
  const total = stats?.analyzedPosts || 0;
  const cleanEx = (bestHook?.ejemplo || "").replace(/\s*\(\d{8,}\)/g, "").replace(/^[“"']+|[”"']+$/g, "").trim();
  const hookEx = cleanEx ? `“${cleanEx}”` : null;
  const captionLen = receta.largoCaption || "medio (100–300 caracteres)";
  const hashtags = receta.hashtags ?? 4;
  const emojis = receta.emojis ?? 1;
  const tests = abTests?.ok ? abTests.tests : [];

  const template = STEPS.map((s) => `${s.n}. ${s.label} (${s.t}): ${s.desc}`).join("\n");

  const basePrompt = [
    `Quiero usar mi fórmula ganadora: ${formulaTitle}.`,
    bestHook ? `Mi mejor hook es "${bestHook.nombre}"${bestHook.ejemplo ? ` (ej.: "${bestHook.ejemplo}")` : ""}, rinde ${bestHook.lift >= 0 ? "+" : ""}${bestHook.lift}%.` : "",
    bestCat ? `Mi mejor tema es "${bestCat.nombre}" (${bestCat.lift >= 0 ? "+" : ""}${bestCat.lift}%).` : "",
    `Formato ${formato}, caption ${captionLen}, ${emojis} emoji(s), ~${hashtags} hashtags${receta.cta ? ", con llamado a la acción" : ""}. Publicar ${when}.`,
  ].filter(Boolean).join(" ");
  const prompts = {
    formula: `${basePrompt} Proponme 3 ideas concretas que sigan esta fórmula y desarrolla la mejor en un guion completo (gancho, promesa, desarrollo, cierre), copy y hashtags.`,
    video: `${basePrompt} Escríbeme el guion de un Reel de 45–60 segundos con esta estructura: Gancho (0–3 s), Promesa (3–8 s), Historia + prueba (8–35 s), Conclusión (35–50 s) y Cierre (50–60 s). Pregúntame el tema solo si hace falta; si no, elige el que mejor me rinde. Incluye copy y hashtags.`,
    caption: `${basePrompt} Escríbeme 3 opciones de caption para mi próximo ${formato}, cada una con la longitud que mejor me rinde (${captionLen}), ${emojis} emoji(s), un llamado a la acción natural y ${hashtags} hashtags. Pregúntame el tema solo si hace falta.`,
  };

  return (
    <div className="space-y-5">
      {/* Fórmula ganadora */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm print-card">
        <div className="grid gap-4 lg:grid-cols-[1.4fr_1.2fr_auto] lg:items-center">
          <div className="flex gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-700"><FlaskConical size={26} /></span>
            <div className="min-w-0">
              <p className="text-[11px] font-extrabold uppercase tracking-marca text-slate-500">Tu fórmula ganadora</p>
              <h1 className="mt-1 text-xl font-extrabold leading-snug text-slate-900 lg:text-2xl">{wf || bestHook ? formulaTitle : "Aún sin fórmula: se necesitan más publicaciones"}</h1>
              <p className="mt-1 text-sm text-slate-600">{wf ? `Esta combinación alcanzó hasta ${String(wf.topER).replace(".", ",")}% de engagement en tus mejores publicaciones (${wf.lift >= 0 ? "+" : ""}${wf.lift}% sobre tu promedio).` : "Cuando haya al menos 5 publicaciones con datos, aquí verás el patrón de las que mejor rinden."}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 text-center">
            {[["HOOK", "la primera frase", Zap, "bg-violet-100 text-violet-700"], ["CONTENIDO", "la historia que cuentas", FileText, "bg-blue-100 text-blue-700"], ["FORMATO", "cómo lo presentas", Clapperboard, "bg-sana/15 text-sana"], ["HORA", "cuándo lo publicas", Clock, "bg-ambar/25 text-ambar-dark"]].map(([k, sub, I, tone], i) => (
              <div key={k} className="flex items-center gap-2">
                <div className="w-[88px]">
                  <span className={`mx-auto flex h-11 w-11 items-center justify-center rounded-full ${tone}`}><I size={20} /></span>
                  <p className="mt-1 text-[11px] font-extrabold text-slate-900">{k}</p>
                  <p className="text-[10px] text-slate-500">{sub}</p>
                </div>
                {i < 3 && <span className="text-lg font-bold text-slate-300">+</span>}
              </div>
            ))}
          </div>
          <div className="flex flex-col gap-2">
            <div className={`rounded-lg px-3 py-2 text-xs ${confidence === "alta" ? "bg-sana/10" : "bg-ambar/15"}`}>
              <p className={`flex items-center gap-1 font-extrabold ${confidence === "alta" ? "text-sana" : "text-ambar-dark"}`}><BarChart3 size={13} /> Confianza {confidence}</p>
              <p className="text-slate-600">basada en {wf?.topCount || 0} de {total} publicaciones</p>
            </div>
            <button onClick={() => onCreate(prompts.formula)} className="flex items-center justify-center gap-2 rounded-xl bg-ambar px-4 py-2.5 text-sm font-extrabold text-carbon hover:brightness-95 no-print">Usar esta fórmula <ArrowRight size={15} /></button>
          </div>
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-[1.7fr_1fr]">
        <div className="space-y-5">
          {/* Tabs Video / Caption / Publicación */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm print-card">
            <div className="grid grid-cols-3 rounded-xl border border-slate-200 p-1 no-print">
              {[["video", "Video", Clapperboard], ["caption", "Caption", FileText], ["publicacion", "Publicación", Calendar]].map(([k, l, I]) => (
                <button key={k} onClick={() => setTab(k)} className={`flex items-center justify-center gap-2 rounded-lg py-2 text-sm font-bold ${tab === k ? "bg-carbon text-white" : "text-slate-700 hover:bg-slate-50"}`}><I size={15} /> {l}</button>
              ))}
            </div>

            {tab === "video" && (
              <div className="mt-5">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-700"><Clapperboard size={18} /></span>
                  <div><h2 className="text-lg font-extrabold text-slate-900">Construye tu video así</h2><p className="text-xs text-slate-500">Guion recomendado para un {formato} de 45–60 segundos</p></div>
                </div>
                <div className="mt-5 grid gap-3 md:grid-cols-5">
                  {STEPS.map((s, i) => {
                    const ex = s.ex(i === 0 ? hookEx : null);
                    return (
                      <div key={s.n} className="relative text-center">
                        {i < STEPS.length - 1 && <span className="absolute left-1/2 top-4 hidden h-0.5 w-full bg-gradient-to-r from-violet-300 to-blue-300 md:block" />}
                        <span className={`relative mx-auto flex h-8 w-8 items-center justify-center rounded-full text-sm font-extrabold ${s.color}`}>{s.n}</span>
                        <span className={`mx-auto mt-2 flex h-12 w-12 items-center justify-center rounded-full ${s.color}`}><s.icon size={20} /></span>
                        <p className="mt-2 text-xs font-bold text-slate-500">{s.t}</p>
                        <p className="text-sm font-extrabold uppercase text-slate-900">{s.label}</p>
                        <p className="mt-1 text-[11px] leading-snug text-slate-600">{s.desc}</p>
                        <div className={`mt-2 rounded-lg p-2 text-left text-[11px] leading-snug text-slate-700 ${i === 2 ? "bg-sana/10" : "bg-slate-50"}`}>
                          {Array.isArray(ex) ? <ul className="list-disc pl-3">{ex.map((e) => <li key={e}>{e}</li>)}</ul> : <span className="italic">{ex}</span>}
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="mt-5 flex flex-wrap items-center gap-2">
                  <button onClick={() => onCreate(prompts.video)} className="flex items-center gap-2 rounded-xl bg-ambar px-5 py-2.5 text-sm font-extrabold text-carbon hover:brightness-95 no-print"><Sparkles size={15} /> Crear guion con esta estructura <ArrowRight size={15} /></button>
                  <CopyBtn text={template} />
                </div>
                <button onClick={() => setHowOpen(true)} className="mt-4 flex items-center gap-2 text-sm font-bold text-sana hover:underline no-print">
                  <HelpCircle size={15} /> ¿Cómo se hace? Ver la explicación paso a paso
                </button>
              </div>
            )}

            {tab === "caption" && (
              <div className="mt-5">
                <h2 className="text-lg font-extrabold text-slate-900">Escribe tu caption así</h2>
                <p className="text-xs text-slate-500">Lo que mejor te rinde según tus propias publicaciones.</p>
                <ul className="mt-4 space-y-2">
                  {[
                    ["Largo", `Caption ${captionLen}.`, "No repitas el video: agrega contexto o el beneficio de guardarlo."],
                    ["Primera línea", "Una frase que enganche, como el hook.", "Instagram corta el texto; lo primero decide si abren el resto."],
                    ["Emojis", `${emojis} emoji${emojis === 1 ? "" : "s"} aprox.`, "Solo si ayudan a leer; nunca al azar."],
                    ["Llamado a la acción", receta.cta ? "Sí, uno solo y natural." : "Opcional; si va, que sea una pregunta.", "Guardar, compartir o comentar: pide una sola cosa."],
                    ["Hashtags", `~${hashtags}, específicos del tema.`, deepContent?.hashtags?.peores?.length ? `Evita: ${deepContent.hashtags.peores.map((t) => t.tag).join(", ")}.` : "Mezcla los que te rinden con los del tema."],
                  ].map(([k, v, h]) => (
                    <li key={k} className="grid gap-1 rounded-xl border border-slate-200 p-3 sm:grid-cols-[130px_1fr_1fr]"><span className="text-sm font-extrabold text-slate-900">{k}</span><span className="text-sm text-slate-800">{v}</span><span className="text-xs text-slate-500">{h}</span></li>
                  ))}
                </ul>
                <button onClick={() => onCreate(prompts.caption)} className="mt-4 flex items-center gap-2 rounded-xl bg-ambar px-5 py-2.5 text-sm font-extrabold text-carbon hover:brightness-95 no-print"><Sparkles size={15} /> Crear caption con esta guía <ArrowRight size={15} /></button>
              </div>
            )}

            {tab === "publicacion" && (
              <div className="mt-5">
                <h2 className="text-lg font-extrabold text-slate-900">Publica así</h2>
                <p className="text-xs text-slate-500">Cuándo y cómo, según tus mejores publicaciones.</p>
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  {[["Formato", formato, Clapperboard], ["Cuándo", when, Clock], ["Ritmo", "2–3 piezas por semana", Calendar]].map(([k, v, I]) => (
                    <div key={k} className="rounded-xl border border-slate-200 p-3"><p className="flex items-center gap-1.5 text-xs font-bold text-slate-500"><I size={13} /> {k}</p><p className="mt-1 text-lg font-extrabold text-slate-900">{v}</p></div>
                  ))}
                </div>
                <p className="mt-3 text-xs text-slate-600">Publica entre 30 y 60 minutos antes de tu hora fuerte para que el video llegue con tracción. Fija un comentario con el llamado a la acción durante la primera hora.</p>
                <button onClick={onGoToPlanner} className="mt-4 flex items-center gap-2 rounded-xl bg-carbon px-5 py-2.5 text-sm font-bold text-white hover:bg-accent-dark no-print"><Calendar size={15} /> Programar en el Planificador</button>
              </div>
            )}
          </section>

          {/* Experimentos */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm print-card">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-700"><BarChart3 size={17} /></span>
              <div><h2 className="text-base font-extrabold text-slate-900">Qué dicen tus experimentos</h2><p className="text-xs text-slate-500">Aprende de tus pruebas para tomar mejores decisiones.</p></div>
            </div>
            {tests.length ? (
              <ul className="mt-4 divide-y divide-slate-100">
                {tests.map((t) => {
                  const winner = t.ganador === "A" ? t.optionA : t.optionB;
                  const loser = t.ganador === "A" ? t.optionB : t.optionA;
                  const tx = EXPERIMENT_TEXT[t.test] || { icon: FlaskConical, meaning: () => t.recomendacion, decision: () => "" };
                  const small = Math.min(t.optionA.count, t.optionB.count) < 3;
                  const max = Math.max(winner.avgER, loser.avgER, 0.01);
                  const strong = t.lift >= 10;
                  return (
                    <li key={t.test} className="grid gap-4 py-4 lg:grid-cols-[1.3fr_1fr_1fr] lg:items-center">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600"><tx.icon size={15} /></span>
                          <p className="text-sm font-extrabold text-slate-900">{t.test}</p>
                          <span className={`ml-auto rounded-md px-2 py-0.5 text-xs font-extrabold ${strong ? "bg-sana/15 text-sana" : "bg-slate-100 text-slate-600"}`}>+{t.lift}%{small ? " · muestra pequeña" : ""}</span>
                        </div>
                        <div className="mt-2.5 space-y-1.5">
                          {[winner, loser].map((o, i) => (
                            <div key={o.label} className="grid grid-cols-[120px_1fr_52px] items-center gap-2 text-xs">
                              <span className={`truncate ${i === 0 ? "font-bold text-slate-900" : "text-slate-500"}`}>{o.label}</span>
                              <span className="h-2 overflow-hidden rounded-full bg-slate-100"><span className={`block h-full rounded-full ${i === 0 ? "bg-sana" : "bg-slate-300"}`} style={{ width: `${(o.avgER / max) * 100}%` }} /></span>
                              <span className={`text-right font-bold ${i === 0 ? "text-sana" : "text-slate-500"}`}>{String(o.avgER).replace(".", ",")}%</span>
                            </div>
                          ))}
                        </div>
                      </div>
                      <div className="rounded-xl bg-slate-50 px-3 py-2.5">
                        <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Qué significa</p>
                        <p className="mt-0.5 text-sm text-slate-700">{tx.meaning(winner.label, t.lift)}</p>
                      </div>
                      <div className={`rounded-xl px-3 py-2.5 ${strong ? "bg-sana/10" : "bg-slate-50"}`}>
                        <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Decisión</p>
                        <p className="mt-0.5 text-sm font-bold text-slate-900">{tx.decision(winner.label, t.lift) || t.recomendacion}</p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-slate-500">{abTests?.reason || "Aún no hay suficientes publicaciones para comparar."}</p>
            )}
            <p className="mt-3 flex items-center gap-1.5 text-[11px] text-slate-500"><Info size={12} /> Las muestras pequeñas no son reglas eternas. Repite el experimento antes de cambiar toda tu estrategia.</p>
          </section>
        </div>

        {/* Columna derecha */}
        <div className="space-y-5">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm print-card">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900"><span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-700"><CheckCircle2 size={17} /></span> Antes de publicar</h2>
            <ul className="mt-4 space-y-2.5">
              {[
                ["Formato", `${formato} vertical 9:16 · 45–60 s`],
                ["Texto en pantalla", "máximo 8 palabras por bloque"],
                ["Caption", `${captionLen}, claro y sin repetir el video`],
                ["Emojis", `${emojis}, solo si ayudan a leer`],
                ["Hashtags", `${hashtags} específicos`],
                ["Publicación", when],
              ].map(([k, v]) => (
                <li key={k} className="flex items-start gap-2 text-sm"><CheckCircle2 size={17} className="mt-0.5 shrink-0 text-sana" /><span className="text-slate-800"><strong>{k}:</strong> {v}</span></li>
              ))}
            </ul>
            <div className="mt-4 flex items-center gap-3 rounded-xl border border-sana/40 bg-sana/10 p-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sana text-white"><Check size={18} /></span>
              <div className="min-w-0 flex-1"><p className="text-sm font-extrabold text-sana">Listo para publicar</p><p className="text-[11px] text-slate-600">Tienes todo lo necesario para crear tu video con esta fórmula.</p></div>
              <button onClick={onGoToPlanner} className="flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 no-print"><Calendar size={13} /> Abrir en Planificador</button>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm print-card">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900"><span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-700"><BookOpen size={17} /></span> Diccionario rápido</h2>
            <ul className="mt-3 divide-y divide-slate-100">
              {DICTIONARY.map((w) => (
                <li key={w.k}>
                  <button onClick={() => setDict(dict === w.k ? null : w.k)} className="flex w-full items-center justify-between gap-2 py-2.5 text-left">
                    <span className="flex items-center gap-2 text-sm font-extrabold text-slate-900">{w.k} <Info size={12} className="text-slate-400" /></span>
                    <span className="flex-1 truncate text-xs text-slate-600">{w.short}</span>
                    {dict === w.k ? <ChevronUp size={15} className="text-slate-500" /> : <ChevronDown size={15} className="text-slate-500" />}
                  </button>
                  {dict === w.k && <p className="pb-3 text-xs leading-relaxed text-slate-600">{w.long}</p>}
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      {howOpen && <HowModal steps={STEPS} hookEx={hookEx} formato={formato} onClose={() => setHowOpen(false)} onCreate={() => onCreate(prompts.video)} />}

      {/* Análisis detallado (formatos, captions, hashtags) */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm print-card">
        <button onClick={() => setShowDetail((v) => !v)} className="flex w-full items-center justify-between px-5 py-4 text-left no-print">
          <span className="text-sm font-extrabold text-slate-900">Ver análisis detallado de formatos, captions y hashtags</span>
          {showDetail ? <ChevronUp size={17} className="text-slate-500" /> : <ChevronDown size={17} className="text-slate-500" />}
        </button>
        {showDetail && (
          <div className="border-t border-slate-100 p-5">
            <ContentAnalysisPage deepContent={deepContent} categorizationHooks={categorization?.ok ? categorization.hooks : []} timing={timing} onGoToHooks={onGoToHooks} onGoToTimes={onGoToTimes} />
          </div>
        )}
      </div>
    </div>
  );
}
