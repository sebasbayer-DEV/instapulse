// ============================================================
//  Biblioteca de SOLUCIONES ACCIONABLES por regla.
//  Cada problema detectado se enriquece con:
//   - what:   que es (1-2 lineas)
//   - why:    por que ocurre, con SUS datos
//   - actions: 3+ acciones concretas (nada de "publica mas")
//   - impact: que mejora esperar
//   - time:   cuando se ve el efecto
//  Las funciones reciben el detalle de la regla + contexto de la cuenta.
// ============================================================

import { tx } from "../src/lib/lang.js";

// ctx.lang: "es" (default) | "en".
const L = (ctx) => (ctx?.lang === "en" ? "en" : "es");

const pct = (x, d = 1) => (typeof x === "number" ? `${x.toFixed(d)}%` : "-");

export const SOLUTIONS = {
  reachTrend: (detail, ctx) => {
    const lang = L(ctx);
    return {
      what: tx(lang, "Tu alcance viene cayendo publicacion tras publicacion.", "Your reach has been dropping post after post."),
      why: tx(
        lang,
        `Tu alcance reciente ${detail.changePct < 0 ? "cayó" : "cambió"} ${Math.abs(
          detail.changePct ?? 0
        )}% frente a tus posts anteriores (de ~${detail.olderMean ?? "?"} a ~${detail.newerMean ?? "?"} cuentas alcanzadas).`,
        `Your recent reach ${detail.changePct < 0 ? "dropped" : "changed"} ${Math.abs(
          detail.changePct ?? 0
        )}% compared to your earlier posts (from ~${detail.olderMean ?? "?"} to ~${detail.newerMean ?? "?"} accounts reached).`
      ),
      actions:
        lang === "en"
          ? [
              "Post 3 Reels in a row changing ONLY the hook in the first 2 seconds (a question, a striking fact, movement) and keep the one with the best retention.",
              "Add 1 'saveable' piece this week (guide/list/tips): content that gets saved recovers distribution.",
              "Reply to ALL comments in the first hour: it sends activity signals to the algorithm right when it decides how far to distribute.",
            ]
          : [
              "Publica 3 Reels seguidos cambiando SOLO el gancho de los primeros 2 segundos (pregunta, dato impactante, movimiento) y quedate con el que mas retiene.",
              "Suma 1 pieza 'guardable' esta semana (guia/lista/tips): el contenido que se guarda recupera distribucion.",
              "Responde TODOS los comentarios en la primera hora: le da senales de actividad al algoritmo justo cuando decide cuanto distribuir.",
            ],
      impact: tx(lang, "Recuperar 20-40% del alcance perdido.", "Recover 20-40% of the lost reach."),
      time: tx(lang, "1 a 3 semanas.", "1 to 3 weeks."),
    };
  },

  reachRate: (detail, ctx) => {
    const lang = L(ctx);
    return {
      what: tx(lang, "Cada post llega a una fraccion baja de tus seguidores.", "Each post reaches only a small fraction of your followers."),
      why: tx(
        lang,
        `Alcanzas en promedio al ${pct((detail.rate ?? 0) * 100)} de tus ${ctx.followers?.toLocaleString(
          "es"
        )} seguidores. Para una cuenta de ${ctx.band.label}, lo sano es ${ctx.band.reachRate[0]}-${ctx.band.reachRate[1]}%.`,
        `On average you reach ${pct((detail.rate ?? 0) * 100)} of your ${ctx.followers?.toLocaleString(
          "en"
        )} followers. For an account with ${ctx.band.labelEn || ctx.band.label} followers, a healthy range is ${ctx.band.reachRate[0]}-${ctx.band.reachRate[1]}%.`
      ),
      actions:
        lang === "en"
          ? [
              "Optimize the first 3 seconds: open with movement or a question, no logo intro or filler.",
              "Post in the time slots when your audience is most active (see 'best times') to maximize the initial push.",
              "Use 3-5 hashtags specific to your niche instead of massive generic ones where huge accounts bury you.",
            ]
          : [
              "Optimiza los primeros 3 segundos: arranca con movimiento o una pregunta, sin intro de logo ni relleno.",
              "Publica en las franjas donde tu audiencia esta mas activa (ver 'mejores horarios') para maximizar el empujon inicial.",
              "Usa 3-5 hashtags especificos de tu nicho en vez de genericos masivos donde te tapan cuentas enormes.",
            ],
      impact: tx(lang, "Subir el reach rate 1-2 puntos porcentuales.", "Raise your reach rate by 1-2 percentage points."),
      time: tx(lang, "2 a 4 semanas.", "2 to 4 weeks."),
    };
  },

  engagementRate: (detail, ctx) => {
    const lang = L(ctx);
    return {
      what: tx(lang, "Pocas de las cuentas que te ven llegan a interactuar.", "Few of the accounts that see you end up interacting."),
      why: tx(
        lang,
        `Tu engagement rate es ${pct(ctx.avgER)}. Para ${ctx.band.label}, lo sano es ${
          ctx.band.engagementRate[0]
        }-${ctx.band.engagementRate[1]}%.`,
        `Your engagement rate is ${pct(ctx.avgER)}. For ${ctx.band.labelEn || ctx.band.label} followers, a healthy range is ${
          ctx.band.engagementRate[0]
        }-${ctx.band.engagementRate[1]}%.`
      ),
      actions:
        lang === "en"
          ? [
              "End every caption with ONE clear CTA (comment, save OR share, not all three): splitting the action lowers the response.",
              "Ask easy either/or questions ('A or B?', 'Yes or no?') to trigger quick comments.",
              "Add on-screen text inviting people to save ('Save this for later') at the most useful second of the video.",
            ]
          : [
              "Cierra cada caption con UN solo CTA claro (comenta, guarda O comparte, no los tres): dividir la accion baja la respuesta.",
              "Haz preguntas binarias faciles ('¿A o B?', '¿Si o no?') para disparar comentarios rapidos.",
              "Agrega texto en pantalla invitando a guardar ('Guardalo para despues') en el segundo mas util del video.",
            ],
      impact: tx(lang, "10-30% mas interacciones por post.", "10-30% more interactions per post."),
      time: tx(lang, "Inmediato a 1 semana.", "Immediate to 1 week."),
    };
  },

  savesShares: (detail, ctx) => {
    const lang = L(ctx);
    return {
      what: tx(lang, "Tu contenido se guarda y se comparte poco.", "Your content rarely gets saved or shared."),
      why: tx(
        lang,
        `Guardados + compartidos equivalen al ${pct((detail.rate ?? 0) * 100, 2)} de tu alcance. Son la senal MAS fuerte para que el algoritmo te distribuya.`,
        `Saves + shares equal ${pct((detail.rate ?? 0) * 100, 2)} of your reach. They are the STRONGEST signal for the algorithm to distribute you.`
      ),
      actions:
        lang === "en"
          ? [
              "Create 'saveable' content: numbered tips, checklists, step-by-step guides, 'common mistakes'.",
              "Close with an easy-to-save summary slide (all the value in a single image).",
              "Explicitly ask people to share: 'Send this to someone who needs it'.",
            ]
          : [
              "Crea contenido 'guardable': tips numerados, checklists, guias paso a paso, 'errores comunes'.",
              "Cierra con una lamina-resumen facil de guardar (todo el valor en una sola imagen).",
              "Pide explicitamente compartir: 'Enviaselo a alguien a quien le sirva'.",
            ],
      impact: tx(lang, "Mas guardados = mas alcance organico sostenido en el tiempo.", "More saves = more organic reach sustained over time."),
      time: tx(lang, "1 a 2 semanas.", "1 to 2 weeks."),
    };
  },

  postingRegularity: (detail, ctx) => {
    const ppw = detail.postsPerWeek ?? 0;
    const overPosting = ppw > 7;
    const underPosting = ppw < 3;
    const lang = L(ctx);
    if (lang === "en") {
      return {
        what: overPosting
          ? "You're over-posting and may be wearing out your audience."
          : underPosting
          ? "You post too little, and the algorithm rewards consistency."
          : "Your posting pace is irregular.",
        why: `You post ${ppw.toFixed(1)} times per week${
          detail.cv > 0.5 ? ` and irregularly (high variation between posts)` : ""
        }.`,
        actions: [
          overPosting
            ? "Drop to 4-5 posts/week and raise the quality of each one; fewer, better-crafted pieces perform better."
            : "Set 4-5 fixed days/times per week and keep them like an appointment.",
          "Batch-produce (film 3-4 Reels on the same day) so you don't depend on daily inspiration.",
          "Use a scheduler (Meta Business Suite) to keep the pace even when you're busy.",
        ],
        impact: "A steady pace stabilizes the baseline reach of each post.",
        time: "2 to 4 weeks.",
      };
    }
    return {
      what: overPosting
        ? "Estas sobrepublicando y puedes estar saturando a tu audiencia."
        : underPosting
        ? "Publicas poco y el algoritmo premia la constancia."
        : "Tu ritmo de publicacion es irregular.",
      why: `Publicas ${ppw.toFixed(1)} veces por semana${
        detail.cv > 0.5 ? ` y de forma irregular (variacion alta entre posts)` : ""
      }.`,
      actions: [
        overPosting
          ? "Baja a 4-5 posts/semana y sube la calidad de cada uno; menos piezas mejor trabajadas rinden mas."
          : "Fija 4-5 dias/horas fijas a la semana y respetalos como una cita.",
        "Produce en lote (graba 3-4 Reels el mismo dia) para no depender de la inspiracion diaria.",
        "Usa un programador (Meta Business Suite) para mantener el ritmo aunque estes ocupado.",
      ],
      impact: "Un ritmo constante estabiliza el alcance base de cada post.",
      time: "2 a 4 semanas.",
    };
  },

  hashtagRepetition: (detail, ctx) => {
    const top = detail.topTags?.[0];
    if (L(ctx) === "en") {
      return {
        what: "You almost always repeat the same hashtags.",
        why: top
          ? `You use "${top.tag}" in ${Math.round((detail.topShare ?? 0) * 100)}% of your posts. Repeating the same set can read as spam.`
          : "Your hashtag variety is very low.",
        actions: [
          "Build 3-4 sets of 8-10 different hashtags and rotate them between posts.",
          "In each set mix big (>500k), medium (50-500k) and niche (<50k) hashtags to reach new audiences.",
          "Drop hashtags that don't add reach (see 'Hashtag analysis') and replace them with other niche ones.",
        ],
        impact: "Avoid repetition penalties and reach new niches.",
        time: "Immediate.",
      };
    }
    return {
      what: "Repites casi siempre los mismos hashtags.",
      why: top
        ? `Usas "${top.tag}" en el ${Math.round((detail.topShare ?? 0) * 100)}% de tus posts. Repetir el mismo set puede leerse como spam.`
        : "Tu variedad de hashtags es muy baja.",
      actions: [
        "Arma 3-4 grupos de 8-10 hashtags distintos y rotalos entre publicaciones.",
        "En cada grupo mezcla hashtags grandes (>500k), medianos (50-500k) y de nicho (<50k) para alcanzar audiencias nuevas.",
        "Elimina los hashtags que no aportan alcance (ver 'Analisis de hashtags') y reemplazalos por otros del nicho.",
      ],
      impact: "Evitar penalizacion por repeticion y llegar a nichos nuevos.",
      time: "Inmediato.",
    };
  },

  nonFollowerReach: (detail, ctx) => {
    const lang = L(ctx);
    const now = Math.round((detail.share ?? 0) * 100);
    const prev = detail.previousShare != null ? Math.round(detail.previousShare * 100) : null;
    return {
      what: tx(lang, "Instagram te está mostrando poco a gente que no te sigue.", "Instagram is showing you little to people who don't follow you."),
      why: tx(
        lang,
        `Solo el ${now}% de tu alcance del último mes fue de no seguidores${prev != null ? ` (venías de ${prev}%)` : ""}. Sin gente nueva, la cuenta deja de crecer aunque tus seguidores sigan respondiendo.`,
        `Only ${now}% of your reach last month came from non-followers${prev != null ? ` (it was ${prev}%)` : ""}. Without new people the account stops growing even if your followers keep responding.`
      ),
      actions:
        lang === "en"
          ? [
              "Make Reels for someone who has never heard of you: open with the problem or the promise, not with 'hi guys' or context only followers understand.",
              "Push shareable pieces (a strong opinion, a useful list, something people send to a friend): shares are how you reach non-followers.",
              "Do 1-2 collabs (Collab post) with accounts from your niche this month: you appear directly in front of their audience.",
            ]
          : [
              "Haz Reels pensados para alguien que nunca te ha visto: arranca con el problema o la promesa, no con 'hola, chicos' ni con contexto que solo entienden tus seguidores.",
              "Empuja piezas compartibles (una opinión fuerte, una lista útil, algo que la gente le manda a un amigo): los compartidos son la puerta a los no seguidores.",
              "Haz 1-2 colaboraciones (post Collab) con cuentas de tu nicho este mes: apareces directo frente a su audiencia.",
            ],
      impact: tx(lang, "Más alcance nuevo y más seguidores por publicación.", "More new reach and more followers per post."),
      time: tx(lang, "2 a 4 semanas.", "2 to 4 weeks."),
    };
  },

  reelsRetention: (detail, ctx) => {
    const lang = L(ctx);
    const w = Math.round((detail.watchShare ?? 0) * 100);
    return {
      what: tx(lang, "La gente se va de tus Reels antes de tiempo.", "People leave your Reels too early."),
      why: tx(
        lang,
        `En promedio ven el ${w}% de cada Reel. El algoritmo mide cuánto retienes para decidir a cuánta gente más mostrarlo.`,
        `On average they watch ${w}% of each Reel. The algorithm measures retention to decide how many more people to show it to.`
      ),
      actions:
        lang === "en"
          ? [
              "Cut the first 2 seconds to the bone: start with the most interesting sentence or image, never with an introduction.",
              "Make them shorter: if your idea fits in 20 seconds, don't stretch it to 45.",
              "Change something every 3-4 seconds (cut, text on screen, angle) and leave the answer or payoff for the end.",
            ]
          : [
              "Recorta al hueso los primeros 2 segundos: arranca con la frase o imagen más interesante, nunca con una introducción.",
              "Hazlos más cortos: si la idea cabe en 20 segundos, no la estires a 45.",
              "Cambia algo cada 3-4 segundos (corte, texto en pantalla, ángulo) y deja la respuesta o el remate para el final.",
            ],
      impact: tx(lang, "Más retención y más distribución de cada Reel.", "Higher retention and more distribution for each Reel."),
      time: tx(lang, "Desde el próximo Reel.", "From your next Reel."),
    };
  },

  followBalance: (detail, ctx) => {
    const lang = L(ctx);
    return {
      what: tx(lang, "Estás perdiendo casi tantos seguidores como los que ganas.", "You're losing almost as many followers as you gain."),
      why: tx(
        lang,
        `En el último mes ganaste ${detail.follows ?? "?"} y perdiste ${detail.unfollows ?? "?"}. Suele pasar cuando el contenido se aleja de lo que hizo que te siguieran, o cuando publicas algo que no es para ellos.`,
        `Last month you gained ${detail.follows ?? "?"} and lost ${detail.unfollows ?? "?"}. It usually happens when your content drifts from what made people follow you, or when you post things that aren't for them.`
      ),
      actions:
        lang === "en"
          ? [
              "Check which posts from the last month are off your usual topics: those are the likely cause of unfollows.",
              "Go back to your 2-3 best-performing topics for the next two weeks.",
              "If you're pushing promotions or ads, space them out: no more than 1 in every 4 posts.",
            ]
          : [
              "Revisa qué publicaciones del último mes se salen de tus temas de siempre: ahí suele estar la causa de las bajas.",
              "Vuelve a tus 2-3 temas que mejor rinden durante las próximas dos semanas.",
              "Si estás metiendo promociones o pauta, espácialas: no más de 1 de cada 4 publicaciones.",
            ],
      impact: tx(lang, "Menos bajas y crecimiento neto más alto.", "Fewer unfollows and higher net growth."),
      time: tx(lang, "2 a 3 semanas.", "2 to 3 weeks."),
    };
  },

  contentFatigue: (detail, ctx) => {
    const lang = L(ctx);
    const t = detail.topic;
    return {
      what: tx(lang, "Un tema que publicas mucho ya no rinde como antes.", "A topic you post a lot no longer performs like it used to."),
      why: t
        ? tx(lang, `«${t.nombre}» rinde ${Math.abs(t.changePct)}% menos que antes y es el ${Math.round(t.recentShare * 100)}% de lo que publicas.`, `«${t.nombre}» performs ${Math.abs(t.changePct)}% worse than before and is ${Math.round(t.recentShare * 100)}% of what you post.`)
        : tx(lang, "Uno de tus arranques de siempre perdió fuerza.", "One of your usual openings has lost strength."),
      actions:
        lang === "en"
          ? [
              "Cut that topic to 1 in every 4 posts for the next three weeks.",
              "Give it a new angle instead of dropping it: a different format, a guest, the opposite opinion.",
              "Fill the space with your second-best topic and compare after 3 weeks.",
            ]
          : [
              "Baja ese tema a 1 de cada 4 publicaciones durante las próximas tres semanas.",
              "Dale un ángulo nuevo en vez de abandonarlo: otro formato, un invitado, la opinión contraria.",
              "Llena ese espacio con tu segundo mejor tema y compara a las 3 semanas.",
            ],
      impact: tx(lang, "Recuperar el alcance del tema cuando vuelva, y no desgastar a la audiencia.", "Win back the topic's reach when it returns, without wearing out your audience."),
      time: tx(lang, "2 a 4 semanas.", "2 to 4 weeks."),
    };
  },

  contentRepetition: (detail, ctx) => {
    const lang = L(ctx);
    return {
      what: tx(lang, "Tus Reels recientes se parecen demasiado entre sí.", "Your recent Reels are too similar to each other."),
      why: tx(
        lang,
        `El ${Math.round((detail.recentIdeaShare ?? 0) * 100)}% repite casi la misma idea de otro reciente${detail.recentHookShare ? ` y el ${Math.round(detail.recentHookShare * 100)}% arranca casi igual` : ""}. La audiencia que ya lo vio pasa de largo.`,
        `${Math.round((detail.recentIdeaShare ?? 0) * 100)}% repeat almost the same idea as another recent one${detail.recentHookShare ? ` and ${Math.round(detail.recentHookShare * 100)}% open almost the same way` : ""}. People who already saw it scroll past.`
      ),
      actions:
        lang === "en"
          ? [
              "Before recording, check your last 5 Reels: if the new one says the same thing, change the angle or the example.",
              "Rotate at least 3 types of opening (question, striking fact, story) instead of always the same one.",
              "If it's a series, make each episode deliver something new in the first 3 seconds.",
            ]
          : [
              "Antes de grabar, mira tus últimos 5 Reels: si el nuevo dice lo mismo, cambia el ángulo o el ejemplo.",
              "Rota al menos 3 tipos de arranque (pregunta, dato fuerte, historia) en vez de usar siempre el mismo.",
              "Si es una serie, que cada capítulo traiga algo nuevo en los primeros 3 segundos.",
            ],
      impact: tx(lang, "Más retención y menos gente pasando de largo.", "Higher retention and fewer people scrolling past."),
      time: tx(lang, "Desde el próximo Reel.", "From your next Reel."),
    };
  },
};

// Construye la solucion enriquecida para una regla.
export function buildSolution(ruleKey, detail, ctx) {
  const fn = SOLUTIONS[ruleKey];
  return fn ? fn(detail || {}, ctx) : null;
}
