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

const pct = (x, d = 1) => (typeof x === "number" ? `${x.toFixed(d)}%` : "-");

export const SOLUTIONS = {
  reachTrend: (detail, ctx) => ({
    what: "Tu alcance viene cayendo publicacion tras publicacion.",
    why: `Tu alcance reciente ${detail.changePct < 0 ? "cayó" : "cambió"} ${Math.abs(
      detail.changePct ?? 0
    )}% frente a tus posts anteriores (de ~${detail.olderMean ?? "?"} a ~${detail.newerMean ?? "?"} cuentas alcanzadas).`,
    actions: [
      "Publica 3 Reels seguidos cambiando SOLO el gancho de los primeros 2 segundos (pregunta, dato impactante, movimiento) y quedate con el que mas retiene.",
      "Suma 1 pieza 'guardable' esta semana (guia/lista/tips): el contenido que se guarda recupera distribucion.",
      "Responde TODOS los comentarios en la primera hora: le da senales de actividad al algoritmo justo cuando decide cuanto distribuir.",
    ],
    impact: "Recuperar 20-40% del alcance perdido.",
    time: "1 a 3 semanas.",
  }),

  reachRate: (detail, ctx) => ({
    what: "Cada post llega a una fraccion baja de tus seguidores.",
    why: `Alcanzas en promedio al ${pct((detail.rate ?? 0) * 100)} de tus ${ctx.followers?.toLocaleString(
      "es"
    )} seguidores. Para una cuenta de ${ctx.band.label}, lo sano es ${ctx.band.reachRate[0]}-${ctx.band.reachRate[1]}%.`,
    actions: [
      "Optimiza los primeros 3 segundos: arranca con movimiento o una pregunta, sin intro de logo ni relleno.",
      "Publica en las franjas donde tu audiencia esta mas activa (ver 'mejores horarios') para maximizar el empujon inicial.",
      "Usa 3-5 hashtags especificos de tu nicho en vez de genericos masivos donde te tapan cuentas enormes.",
    ],
    impact: "Subir el reach rate 1-2 puntos porcentuales.",
    time: "2 a 4 semanas.",
  }),

  engagementRate: (detail, ctx) => ({
    what: "Pocas de las cuentas que te ven llegan a interactuar.",
    why: `Tu engagement rate es ${pct(ctx.avgER)}. Para ${ctx.band.label}, lo sano es ${
      ctx.band.engagementRate[0]
    }-${ctx.band.engagementRate[1]}%.`,
    actions: [
      "Cierra cada caption con UN solo CTA claro (comenta, guarda O comparte, no los tres): dividir la accion baja la respuesta.",
      "Haz preguntas binarias faciles ('¿A o B?', '¿Si o no?') para disparar comentarios rapidos.",
      "Agrega texto en pantalla invitando a guardar ('Guardalo para despues') en el segundo mas util del video.",
    ],
    impact: "10-30% mas interacciones por post.",
    time: "Inmediato a 1 semana.",
  }),

  savesShares: (detail, ctx) => ({
    what: "Tu contenido se guarda y se comparte poco.",
    why: `Guardados + compartidos equivalen al ${pct((detail.rate ?? 0) * 100, 2)} de tu alcance. Son la senal MAS fuerte para que el algoritmo te distribuya.`,
    actions: [
      "Crea contenido 'guardable': tips numerados, checklists, guias paso a paso, 'errores comunes'.",
      "Cierra con una lamina-resumen facil de guardar (todo el valor en una sola imagen).",
      "Pide explicitamente compartir: 'Enviaselo a alguien a quien le sirva'.",
    ],
    impact: "Mas guardados = mas alcance organico sostenido en el tiempo.",
    time: "1 a 2 semanas.",
  }),

  postingRegularity: (detail, ctx) => {
    const ppw = detail.postsPerWeek ?? 0;
    const overPosting = ppw > 7;
    const underPosting = ppw < 3;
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
};

// Construye la solucion enriquecida para una regla.
export function buildSolution(ruleKey, detail, ctx) {
  const fn = SOLUTIONS[ruleKey];
  return fn ? fn(detail || {}, ctx) : null;
}
