// Pestaña "Fórmula y formatos": la combinación que mejor le rinde a la
// cuenta (hook + tema + formato + hora), cómo construir el video, el
// caption y la publicación, la lista "antes de publicar" y qué dicen los
// experimentos. Los botones de crear mandan al chat con todo el contexto.
import { useState } from "react";
import { FlaskConical, Zap, FileText, Clapperboard, Clock, Sparkles, ArrowRight, Copy, Check, ChevronDown, ChevronUp, CheckCircle2, Calendar, BookOpen, BarChart3, Lightbulb, Info, Heart, Image as ImageIcon, MessageSquare, Hash, Smile, Type, X, HelpCircle } from "lucide-react";
import ContentAnalysisPage from "../ContentAnalysis/ContentAnalysisPage.jsx";
import { bestSlots } from "../../lib/derived.js";
import { abText } from "./ExperimentCard.jsx";
import { tx } from "../../lib/i18n.js";

const getSteps = () => [
  { n: 1, t: "0 – 3 s", label: tx("Gancho", "Hook"), color: "bg-violet-100 text-violet-700", icon: Zap, desc: tx("Detén el scroll con una revelación.", "Stop the scroll with a reveal."), ex: (h) => h || tx("“La verdad detrás de esto cambió todo.”", "“The truth behind this changed everything.”") },
  { n: 2, t: "3 – 8 s", label: tx("Promesa", "Promise"), color: "bg-blue-100 text-blue-700", icon: FileText, desc: tx("Di qué va a descubrir y por qué importa.", "Say what they'll discover and why it matters."), ex: () => tx("“En menos de un minuto te cuento qué pasó.”", "“In under a minute I'll tell you what happened.”") },
  { n: 3, t: "8 – 35 s", label: tx("Historia + prueba", "Story + proof"), color: "bg-sana/15 text-sana", icon: ImageIcon, desc: tx("Cuenta el hecho en 2 o 3 ideas y muestra evidencia.", "Tell it in 2 or 3 beats and show evidence."), ex: () => [tx("Contexto", "Context"), tx("Giro", "Twist"), tx("Evidencia", "Evidence")] },
  { n: 4, t: "35 – 50 s", label: tx("Conclusión", "Takeaway"), color: "bg-blue-100 text-blue-700", icon: BarChart3, desc: tx("Explica qué significa; no termines de golpe.", "Explain what it means; don't end abruptly."), ex: () => tx("“Por eso esto todavía importa hoy.”", "“That's why this still matters today.”") },
  { n: 5, t: "50 – 60 s", label: tx("Cierre", "Close"), color: "bg-ambar/25 text-ambar-dark", icon: Heart, desc: tx("Pide una sola acción.", "Ask for one single action."), ex: () => tx("“¿Cuál quieres para el próximo video? Guárdalo y compártelo.”", "“Which one do you want next? Save it and share it.”") },
];

// Explicación larga de cada paso, para el modal "¿Cómo se hace?".
const getStepDetail = () => ({
  1: {
    how: tx("Abre con la frase más fuerte del video, sin saludar ni presentarte. Puede ser una revelación, una negación ('nadie te dice…') o una pregunta que incomode.", "Open with the strongest line in the video, no greeting or intro. It can be a reveal, a negation ('nobody tells you…') or an uncomfortable question."),
    tips: [tx("Escribe 3 ganchos y graba el mejor.", "Write 3 hooks and shoot the best one."), tx("Muestra algo en pantalla desde el primer frame.", "Show something on screen from the very first frame."), tx("Nada de 'Hola, hoy les traigo…'.", "No 'Hi guys, today I'm bringing you…'.")],
  },
  2: {
    how: tx("En una frase, di qué va a ganar quien se quede: qué va a descubrir, entender o poder hacer. Es el motivo para no deslizar.", "In one sentence, say what viewers gain by staying: what they'll discover, understand or be able to do. It's their reason not to swipe."),
    tips: [tx("Usa 'en menos de un minuto…' o 'te cuento por qué…'.", "Use 'in under a minute…' or 'here's why…'."), tx("Promete solo lo que el video cumple.", "Only promise what the video delivers.")],
  },
  3: {
    how: tx("Cuenta la historia en 2 o 3 ideas, cada una con una prueba: una foto, un dato, un clip o una fecha. Aquí se gana la retención.", "Tell the story in 2 or 3 beats, each with proof: a photo, a stat, a clip or a date. This is where retention is won."),
    tips: [tx("Contexto → giro → evidencia.", "Context → twist → evidence."), tx("Cambia el plano o el texto en pantalla cada 5–7 segundos.", "Change the shot or on-screen text every 5–7 seconds."), tx("Si dudas, corta: menos es más.", "When in doubt, cut: less is more.")],
  },
  4: {
    how: tx("Explica qué significa lo que acabas de contar: por qué importa hoy o qué cambia para quien te ve. Sin conclusión el video se siente incompleto.", "Explain what it all means: why it matters today or what changes for the viewer. Without a takeaway the video feels unfinished."),
    tips: [tx("Una idea, dicha con convicción.", "One idea, said with conviction."), tx("No introduzcas información nueva aquí.", "Don't introduce new information here.")],
  },
  5: {
    how: tx("Pide una sola acción, clara y natural: guardar, compartir con alguien concreto o responder una pregunta. Dos pedidos anulan el efecto.", "Ask for one clear, natural action: save, share with someone specific or answer a question. Two asks cancel each other out."),
    tips: [tx("Pregunta algo que se responda en una palabra.", "Ask something that can be answered in one word."), tx("El llamado funciona porque ya diste valor: nunca al principio.", "The ask works because you already gave value: never at the start.")],
  },
});

function HowModal({ steps, hookEx, formato, onClose, onCreate }) {
  const STEP_DETAIL = getStepDetail();
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm no-print" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 p-5">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-marca text-ambar-dark">{tx("Cómo se hace", "How it's done")}</p>
            <h3 className="mt-0.5 text-xl font-extrabold text-slate-900">{tx(`Un ${formato} de 45–60 segundos, paso a paso`, `A 45–60 second ${formato}, step by step`)}</h3>
            <p className="text-sm text-slate-500">{tx("Primero curiosidad, luego valor, después la historia con pruebas y al final una conclusión clara. El pedido va al cierre, cuando ya diste algo.", "Curiosity first, then value, then the story with proof, and finally a clear takeaway. The ask goes at the end, once you've given something.")}</p>
          </div>
          <button onClick={onClose} aria-label={tx("Cerrar", "Close")} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"><X size={18} /></button>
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
                  <p className="mt-2 rounded-lg bg-marfil px-3 py-2 text-xs text-slate-700"><strong>{tx("Ejemplo:", "Example:")}</strong> {Array.isArray(ex) ? ex.join(" → ") : <span className="italic">{ex}</span>}</p>
                </div>
              </div>
            );
          })}
        </div>
        <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200 p-4">
          <button onClick={onClose} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">{tx("Cerrar", "Close")}</button>
          <button onClick={() => { onClose(); onCreate(); }} className="flex items-center gap-2 rounded-lg bg-ambar px-4 py-2 text-sm font-extrabold text-carbon hover:brightness-95"><Sparkles size={14} /> {tx("Crear guion con esta estructura", "Write a script with this structure")}</button>
        </div>
      </div>
    </div>
  );
}

const getDictionary = () => [
  { k: "Hook", short: tx("Primera frase que hace parar.", "The first line that stops the scroll."), long: tx("Son los primeros 3 segundos del video. Si no generan curiosidad, la gente sigue de largo y el resto del video no importa.", "The first 3 seconds of the video. If they don't spark curiosity, people keep scrolling and the rest of the video doesn't matter.") },
  { k: tx("Llamado a la acción", "Call to action"), short: tx("Acción final que pides.", "The final action you ask for."), long: tx("Lo último que pides: guardar, compartir, comentar o seguir. Funciona mejor cuando es una sola y suena natural.", "The last thing you ask for: save, share, comment or follow. Works best when it's just one and sounds natural.") },
  { k: "Caption", short: tx("Texto que acompaña el video.", "The text that goes with the video."), long: tx("El texto debajo del video. No repite lo que dices: agrega contexto, una pregunta o el beneficio de guardarlo.", "The text below the video. Don't repeat what you say: add context, a question or a reason to save it.") },
  { k: "Engagement", short: tx("Porcentaje de personas que interactúan.", "Share of people who interact."), long: tx("Likes, comentarios, guardados y compartidos por cada 100 personas alcanzadas. Es la mejor señal de que el contenido conecta.", "Likes, comments, saves and shares per 100 people reached. It's the best sign your content connects.") },
];

// Traducción de cada experimento a lenguaje simple. Las claves y las etiquetas
// (w) llegan en español desde el servidor; `wl` es la etiqueta ya traducida.
const EXPERIMENT_TEXT = {
  "Longitud del caption": { icon: Type, meaning: (w, l, wl) => (l < 10 ? tx("La diferencia es pequeña.", "The difference is small.") : tx(`Los ${wl.toLowerCase()} enganchan más.`, `${wl} drive more engagement.`)), decision: (w, l, wl) => (l < 10 ? tx("Prioriza claridad; prueba 100–200 caracteres.", "Prioritize clarity; try 100–200 characters.") : tx(`Escribe más ${wl.toLowerCase()}.`, `Write more ${wl.toLowerCase()}.`)) },
  "Llamado a la acción (CTA)": { icon: MessageSquare, meaning: (w) => (w.startsWith("Sin") ? tx("Un llamado forzado puede bajar el rendimiento.", "A forced call to action can hurt performance.") : tx("Pedir una acción clara funciona.", "Asking for a clear action works.")), decision: (w) => (w.startsWith("Sin") ? tx("Usa una pregunta natural o un llamado breve al final.", "Use a natural question or a short ask at the end.") : tx("Cierra siempre con una sola acción.", "Always close with a single action.")) },
  "Cantidad de hashtags": { icon: Hash, meaning: (w) => (w.startsWith("Pocos") ? tx("Muchos hashtags no ayudan a llegar más lejos.", "Lots of hashtags don't help you reach further.") : tx("Más hashtags te están ayudando.", "More hashtags are helping you.")), decision: (w) => (w.startsWith("Pocos") ? tx("Usa 3–5 hashtags específicos.", "Use 3–5 specific hashtags.") : tx("Mantén 8+ hashtags, pero específicos.", "Keep 8+ hashtags, but make them specific.")) },
  "Emoji al inicio del caption": { icon: Smile, meaning: (w) => (w.startsWith("Con") ? tx("Ayuda a llamar la atención, no reemplaza el hook.", "It helps grab attention, but doesn't replace the hook.") : tx("El emoji al inicio no suma.", "A leading emoji doesn't add anything.")), decision: (w) => (w.startsWith("Con") ? tx("Prueba 1 emoji relevante.", "Try 1 relevant emoji.") : tx("Empieza el caption con la idea, no con emoji.", "Start the caption with the idea, not an emoji.")) },
};

// Decimales con coma en español, con punto en inglés.
const dec = (n) => tx(String(n).replace(".", ","), String(n));

function CopyBtn({ text }) {
  const [ok, setOk] = useState(false);
  return (
    <button onClick={async () => { try { await navigator.clipboard.writeText(text); setOk(true); setTimeout(() => setOk(false), 1500); } catch { /* sin clipboard */ } }} className="flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 no-print">
      {ok ? <Check size={15} className="text-sana" /> : <Copy size={15} />} {ok ? tx("Copiada", "Copied") : tx("Copiar plantilla", "Copy template")}
    </button>
  );
}

export default function FormulaAndFormatsPage({ winningFormula, abTests, categorization, deepContent, timing, stats, onCreate, onGoToPlanner, onGoToHooks, onGoToTimes }) {
  const [tab, setTab] = useState("video");
  const [howOpen, setHowOpen] = useState(false);
  const [dict, setDict] = useState(null);
  const [showDetail, setShowDetail] = useState(false);
  const STEPS = getSteps();
  const DICTIONARY = getDictionary();

  const wf = winningFormula?.ok ? winningFormula : null;
  const receta = wf?.receta || {};
  const bestHook = [...(categorization?.hooks || [])].sort((a, b) => b.lift - a.lift)[0];
  const bestCat = [...(categorization?.categorias || [])].sort((a, b) => b.lift - a.lift)[0];
  const slot = bestSlots(timing, 1)[0];
  const formato = receta.formato || "Reel";
  const when = receta.dia ? `${receta.dia}${receta.hora ? ` ${receta.hora}` : ""}` : slot ? `${slot.day} ${slot.hours.split(" – ")[0]}` : tx("tu mejor franja", "your best time slot");
  const formulaTitle = [bestHook?.nombre, bestCat?.nombre, formato, when].filter(Boolean).join(" + ");
  const confidence = (wf?.topCount || 0) >= 8 ? "alta" : (wf?.topCount || 0) >= 4 ? "media" : "baja";
  const confidenceLabel = { alta: tx("Confianza alta", "High confidence"), media: tx("Confianza media", "Medium confidence"), baja: tx("Confianza baja", "Low confidence") }[confidence];
  const total = stats?.analyzedPosts || 0;
  const cleanEx = (bestHook?.ejemplo || "").replace(/\s*\(\d{8,}\)/g, "").replace(/^[“"']+|[”"']+$/g, "").trim();
  const hookEx = cleanEx ? `“${cleanEx}”` : null;
  const captionLen = receta.largoCaption || tx("medio (100–300 caracteres)", "medium (100–300 characters)");
  const hashtags = receta.hashtags ?? 4;
  const emojis = receta.emojis ?? 1;
  const tests = abTests?.ok ? abTests.tests : [];

  const template = STEPS.map((s) => `${s.n}. ${s.label} (${s.t}): ${s.desc}`).join("\n");

  const basePrompt = [
    tx(`Quiero usar mi fórmula ganadora: ${formulaTitle}.`, `I want to use my winning formula: ${formulaTitle}.`),
    bestHook
      ? tx(
          `Mi mejor hook es "${bestHook.nombre}"${bestHook.ejemplo ? ` (ej.: "${bestHook.ejemplo}")` : ""}, rinde ${bestHook.lift >= 0 ? "+" : ""}${bestHook.lift}%.`,
          `My best hook is "${bestHook.nombre}"${bestHook.ejemplo ? ` (e.g. "${bestHook.ejemplo}")` : ""}, performing at ${bestHook.lift >= 0 ? "+" : ""}${bestHook.lift}%.`,
        )
      : "",
    bestCat
      ? tx(`Mi mejor tema es "${bestCat.nombre}" (${bestCat.lift >= 0 ? "+" : ""}${bestCat.lift}%).`, `My best topic is "${bestCat.nombre}" (${bestCat.lift >= 0 ? "+" : ""}${bestCat.lift}%).`)
      : "",
    tx(
      `Formato ${formato}, caption ${captionLen}, ${emojis} emoji(s), ~${hashtags} hashtags${receta.cta ? ", con llamado a la acción" : ""}. Publicar ${when}.`,
      `Format ${formato}, caption ${captionLen}, ${emojis} emoji(s), ~${hashtags} hashtags${receta.cta ? ", with a call to action" : ""}. Post ${when}.`,
    ),
  ].filter(Boolean).join(" ");
  const prompts = {
    formula: tx(
      `${basePrompt} Proponme 3 ideas concretas que sigan esta fórmula y desarrolla la mejor en un guion completo (gancho, promesa, desarrollo, cierre), copy y hashtags.`,
      `${basePrompt} Give me 3 concrete ideas that follow this formula and develop the best one into a full script (hook, promise, body, close), caption and hashtags.`,
    ),
    video: tx(
      `${basePrompt} Escríbeme el guion de un Reel de 45–60 segundos con esta estructura: Gancho (0–3 s), Promesa (3–8 s), Historia + prueba (8–35 s), Conclusión (35–50 s) y Cierre (50–60 s). Pregúntame el tema solo si hace falta; si no, elige el que mejor me rinde. Incluye copy y hashtags.`,
      `${basePrompt} Write me a 45–60 second Reel script with this structure: Hook (0–3 s), Promise (3–8 s), Story + proof (8–35 s), Takeaway (35–50 s) and Close (50–60 s). Only ask me for the topic if needed; otherwise pick the one that performs best for me. Include caption and hashtags.`,
    ),
    caption: tx(
      `${basePrompt} Escríbeme 3 opciones de caption para mi próximo ${formato}, cada una con la longitud que mejor me rinde (${captionLen}), ${emojis} emoji(s), un llamado a la acción natural y ${hashtags} hashtags. Pregúntame el tema solo si hace falta.`,
      `${basePrompt} Write me 3 caption options for my next ${formato}, each at the length that performs best for me (${captionLen}), ${emojis} emoji(s), a natural call to action and ${hashtags} hashtags. Only ask me for the topic if needed.`,
    ),
  };

  return (
    <div className="space-y-5">
      {/* Fórmula ganadora */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm print-card">
        <div className="grid gap-4 lg:grid-cols-[1.4fr_1.2fr_auto] lg:items-center">
          <div className="flex gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-700"><FlaskConical size={26} /></span>
            <div className="min-w-0">
              <p className="text-[11px] font-extrabold uppercase tracking-marca text-slate-500">{tx("Tu fórmula ganadora", "Your winning formula")}</p>
              <h1 className="mt-1 text-xl font-extrabold leading-snug text-slate-900 lg:text-2xl">{wf || bestHook ? formulaTitle : tx("Aún sin fórmula: se necesitan más publicaciones", "No formula yet: more posts needed")}</h1>
              <p className="mt-1 text-sm text-slate-600">{wf
                  ? tx(
                      `Esta combinación alcanzó hasta ${dec(wf.topER)}% de engagement en tus mejores publicaciones (${wf.lift >= 0 ? "+" : ""}${wf.lift}% sobre tu promedio).`,
                      `This combination reached up to ${dec(wf.topER)}% engagement on your top posts (${wf.lift >= 0 ? "+" : ""}${wf.lift}% vs. your average).`,
                    )
                  : tx("Cuando haya al menos 5 publicaciones con datos, aquí verás el patrón de las que mejor rinden.", "Once you have at least 5 posts with data, you'll see the pattern behind your best performers here.")}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 text-center">
            {[["HOOK", tx("la primera frase", "the opening line"), Zap, "bg-violet-100 text-violet-700"], [tx("CONTENIDO", "CONTENT"), tx("la historia que cuentas", "the story you tell"), FileText, "bg-blue-100 text-blue-700"], [tx("FORMATO", "FORMAT"), tx("cómo lo presentas", "how you present it"), Clapperboard, "bg-sana/15 text-sana"], [tx("HORA", "TIME"), tx("cuándo lo publicas", "when you post it"), Clock, "bg-ambar/25 text-ambar-dark"]].map(([k, sub, I, tone], i) => (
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
              <p className={`flex items-center gap-1 font-extrabold ${confidence === "alta" ? "text-sana" : "text-ambar-dark"}`}><BarChart3 size={13} /> {confidenceLabel}</p>
              <p className="text-slate-600">{tx(`basada en ${wf?.topCount || 0} de ${total} publicaciones`, `based on ${wf?.topCount || 0} of ${total} posts`)}</p>
            </div>
            <button onClick={() => onCreate(prompts.formula)} className="flex items-center justify-center gap-2 rounded-xl bg-ambar px-4 py-2.5 text-sm font-extrabold text-carbon hover:brightness-95 no-print">{tx("Usar esta fórmula", "Use this formula")} <ArrowRight size={15} /></button>
          </div>
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-[1.7fr_1fr]">
        <div className="space-y-5">
          {/* Tabs Video / Caption / Publicación */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm print-card">
            <div className="grid grid-cols-3 rounded-xl border border-slate-200 p-1 no-print">
              {[["video", "Video", Clapperboard], ["caption", "Caption", FileText], ["publicacion", tx("Publicación", "Posting"), Calendar]].map(([k, l, I]) => (
                <button key={k} onClick={() => setTab(k)} className={`flex items-center justify-center gap-2 rounded-lg py-2 text-sm font-bold ${tab === k ? "bg-carbon text-white" : "text-slate-700 hover:bg-slate-50"}`}><I size={15} /> {l}</button>
              ))}
            </div>

            {tab === "video" && (
              <div className="mt-5">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-700"><Clapperboard size={18} /></span>
                  <div><h2 className="text-lg font-extrabold text-slate-900">{tx("Construye tu video así", "Build your video like this")}</h2><p className="text-xs text-slate-500">{tx(`Guion recomendado para un ${formato} de 45–60 segundos`, `Recommended script for a 45–60 second ${formato}`)}</p></div>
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
                  <button onClick={() => onCreate(prompts.video)} className="flex items-center gap-2 rounded-xl bg-ambar px-5 py-2.5 text-sm font-extrabold text-carbon hover:brightness-95 no-print"><Sparkles size={15} /> {tx("Crear guion con esta estructura", "Write a script with this structure")} <ArrowRight size={15} /></button>
                  <CopyBtn text={template} />
                </div>
                <button onClick={() => setHowOpen(true)} className="mt-4 flex items-center gap-2 text-sm font-bold text-sana hover:underline no-print">
                  <HelpCircle size={15} /> {tx("¿Cómo se hace? Ver la explicación paso a paso", "How is it done? See the step-by-step guide")}
                </button>
              </div>
            )}

            {tab === "caption" && (
              <div className="mt-5">
                <h2 className="text-lg font-extrabold text-slate-900">{tx("Escribe tu caption así", "Write your caption like this")}</h2>
                <p className="text-xs text-slate-500">{tx("Lo que mejor te rinde según tus propias publicaciones.", "What works best for you, based on your own posts.")}</p>
                <ul className="mt-4 space-y-2">
                  {[
                    [tx("Largo", "Length"), `Caption ${captionLen}.`, tx("No repitas el video: agrega contexto o el beneficio de guardarlo.", "Don't repeat the video: add context or a reason to save it.")],
                    [tx("Primera línea", "First line"), tx("Una frase que enganche, como el hook.", "A line that hooks, like the video hook."), tx("Instagram corta el texto; lo primero decide si abren el resto.", "Instagram truncates the text; the first line decides whether they open the rest.")],
                    ["Emojis", tx(`${emojis} emoji${emojis === 1 ? "" : "s"} aprox.`, `About ${emojis} emoji${emojis === 1 ? "" : "s"}.`), tx("Solo si ayudan a leer; nunca al azar.", "Only if they help readability; never at random.")],
                    [tx("Llamado a la acción", "Call to action"), receta.cta ? tx("Sí, uno solo y natural.", "Yes, just one and natural.") : tx("Opcional; si va, que sea una pregunta.", "Optional; if you use one, make it a question."), tx("Guardar, compartir o comentar: pide una sola cosa.", "Save, share or comment: ask for just one thing.")],
                    ["Hashtags", tx(`~${hashtags}, específicos del tema.`, `~${hashtags}, specific to the topic.`), deepContent?.hashtags?.peores?.length ? tx(`Evita: ${deepContent.hashtags.peores.map((t) => t.tag).join(", ")}.`, `Avoid: ${deepContent.hashtags.peores.map((t) => t.tag).join(", ")}.`) : tx("Mezcla los que te rinden con los del tema.", "Mix the ones that perform for you with topic-specific ones.")],
                  ].map(([k, v, h]) => (
                    <li key={k} className="grid gap-1 rounded-xl border border-slate-200 p-3 sm:grid-cols-[130px_1fr_1fr]"><span className="text-sm font-extrabold text-slate-900">{k}</span><span className="text-sm text-slate-800">{v}</span><span className="text-xs text-slate-500">{h}</span></li>
                  ))}
                </ul>
                <button onClick={() => onCreate(prompts.caption)} className="mt-4 flex items-center gap-2 rounded-xl bg-ambar px-5 py-2.5 text-sm font-extrabold text-carbon hover:brightness-95 no-print"><Sparkles size={15} /> {tx("Crear caption con esta guía", "Write a caption with this guide")} <ArrowRight size={15} /></button>
              </div>
            )}

            {tab === "publicacion" && (
              <div className="mt-5">
                <h2 className="text-lg font-extrabold text-slate-900">{tx("Publica así", "Post like this")}</h2>
                <p className="text-xs text-slate-500">{tx("Cuándo y cómo, según tus mejores publicaciones.", "When and how, based on your best posts.")}</p>
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  {[[tx("Formato", "Format"), formato, Clapperboard], [tx("Cuándo", "When"), when, Clock], [tx("Ritmo", "Cadence"), tx("2–3 piezas por semana", "2–3 posts per week"), Calendar]].map(([k, v, I]) => (
                    <div key={k} className="rounded-xl border border-slate-200 p-3"><p className="flex items-center gap-1.5 text-xs font-bold text-slate-500"><I size={13} /> {k}</p><p className="mt-1 text-lg font-extrabold text-slate-900">{v}</p></div>
                  ))}
                </div>
                <p className="mt-3 text-xs text-slate-600">{tx("Publica entre 30 y 60 minutos antes de tu hora fuerte para que el video llegue con tracción. Fija un comentario con el llamado a la acción durante la primera hora.", "Post 30–60 minutes before your peak hour so the video arrives with traction. Pin a comment with the call to action during the first hour.")}</p>
                <button onClick={onGoToPlanner} className="mt-4 flex items-center gap-2 rounded-xl bg-carbon px-5 py-2.5 text-sm font-bold text-white hover:bg-accent-dark no-print"><Calendar size={15} /> {tx("Programar en el Planificador", "Schedule in Planner")}</button>
              </div>
            )}
          </section>

          {/* Experimentos */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm print-card">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-700"><BarChart3 size={17} /></span>
              <div><h2 className="text-base font-extrabold text-slate-900">{tx("Qué dicen tus experimentos", "What your experiments say")}</h2><p className="text-xs text-slate-500">{tx("Aprende de tus pruebas para tomar mejores decisiones.", "Learn from your tests to make better decisions.")}</p></div>
            </div>
            {tests.length ? (
              <ul className="mt-4 divide-y divide-slate-100">
                {tests.map((t) => {
                  const winner = t.ganador === "A" ? t.optionA : t.optionB;
                  const loser = t.ganador === "A" ? t.optionB : t.optionA;
                  const exp = EXPERIMENT_TEXT[t.test] || { icon: FlaskConical, meaning: () => t.recomendacion, decision: () => "" };
                  const small = Math.min(t.optionA.count, t.optionB.count) < 3;
                  const max = Math.max(winner.avgER, loser.avgER, 0.01);
                  const strong = t.lift >= 10;
                  return (
                    <li key={t.test} className="grid gap-4 py-4 lg:grid-cols-[1.3fr_1fr_1fr] lg:items-center">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600"><exp.icon size={15} /></span>
                          <p className="text-sm font-extrabold text-slate-900">{abText(t.test)}</p>
                          <span className={`ml-auto rounded-md px-2 py-0.5 text-xs font-extrabold ${strong ? "bg-sana/15 text-sana" : "bg-slate-100 text-slate-600"}`}>+{t.lift}%{small ? tx(" · muestra pequeña", " · small sample") : ""}</span>
                        </div>
                        <div className="mt-2.5 space-y-1.5">
                          {[winner, loser].map((o, i) => (
                            <div key={o.label} className="grid grid-cols-[120px_1fr_52px] items-center gap-2 text-xs">
                              <span className={`truncate ${i === 0 ? "font-bold text-slate-900" : "text-slate-500"}`}>{abText(o.label)}</span>
                              <span className="h-2 overflow-hidden rounded-full bg-slate-100"><span className={`block h-full rounded-full ${i === 0 ? "bg-sana" : "bg-slate-300"}`} style={{ width: `${(o.avgER / max) * 100}%` }} /></span>
                              <span className={`text-right font-bold ${i === 0 ? "text-sana" : "text-slate-500"}`}>{dec(o.avgER)}%</span>
                            </div>
                          ))}
                        </div>
                      </div>
                      <div className="rounded-xl bg-slate-50 px-3 py-2.5">
                        <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">{tx("Qué significa", "What it means")}</p>
                        <p className="mt-0.5 text-sm text-slate-700">{exp.meaning(winner.label, t.lift, abText(winner.label))}</p>
                      </div>
                      <div className={`rounded-xl px-3 py-2.5 ${strong ? "bg-sana/10" : "bg-slate-50"}`}>
                        <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">{tx("Decisión", "Decision")}</p>
                        <p className="mt-0.5 text-sm font-bold text-slate-900">{exp.decision(winner.label, t.lift, abText(winner.label)) || t.recomendacion}</p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-slate-500">{abTests?.reason || tx("Aún no hay suficientes publicaciones para comparar.", "Not enough posts to compare yet.")}</p>
            )}
            <p className="mt-3 flex items-center gap-1.5 text-[11px] text-slate-500"><Info size={12} /> {tx("Las muestras pequeñas no son reglas eternas. Repite el experimento antes de cambiar toda tu estrategia.", "Small samples aren't hard rules. Repeat the experiment before overhauling your strategy.")}</p>
          </section>
        </div>

        {/* Columna derecha */}
        <div className="space-y-5">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm print-card">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900"><span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-700"><CheckCircle2 size={17} /></span> {tx("Antes de publicar", "Before you post")}</h2>
            <ul className="mt-4 space-y-2.5">
              {[
                [tx("Formato", "Format"), `${formato} vertical 9:16 · 45–60 s`],
                [tx("Texto en pantalla", "On-screen text"), tx("máximo 8 palabras por bloque", "max 8 words per block")],
                ["Caption", tx(`${captionLen}, claro y sin repetir el video`, `${captionLen}, clear and not repeating the video`)],
                ["Emojis", tx(`${emojis}, solo si ayudan a leer`, `${emojis}, only if they help readability`)],
                ["Hashtags", tx(`${hashtags} específicos`, `${hashtags} specific ones`)],
                [tx("Publicación", "Posting"), when],
              ].map(([k, v]) => (
                <li key={k} className="flex items-start gap-2 text-sm"><CheckCircle2 size={17} className="mt-0.5 shrink-0 text-sana" /><span className="text-slate-800"><strong>{k}:</strong> {v}</span></li>
              ))}
            </ul>
            <div className="mt-4 flex items-center gap-3 rounded-xl border border-sana/40 bg-sana/10 p-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sana text-white"><Check size={18} /></span>
              <div className="min-w-0 flex-1"><p className="text-sm font-extrabold text-sana">{tx("Listo para publicar", "Ready to post")}</p><p className="text-[11px] text-slate-600">{tx("Tienes todo lo necesario para crear tu video con esta fórmula.", "You have everything you need to create your video with this formula.")}</p></div>
              <button onClick={onGoToPlanner} className="flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 no-print"><Calendar size={13} /> {tx("Abrir en Planificador", "Open in Planner")}</button>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm print-card">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900"><span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-700"><BookOpen size={17} /></span> {tx("Diccionario rápido", "Quick glossary")}</h2>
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
          <span className="text-sm font-extrabold text-slate-900">{tx("Ver análisis detallado de formatos, captions y hashtags", "See detailed analysis of formats, captions and hashtags")}</span>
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
