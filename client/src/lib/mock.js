// ============================================================
//  Datos mock para el MODO DEMO (sin token / sin backend).
//  Simula una cuenta "en alerta/quemada" para mostrar toda la UI.
//  Misma forma que devuelve GET /api/report.
// ============================================================

function daysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString();
}

// Serie con caida sostenida de alcance (cuenta quemandose).
const rawPosts = [
  { d: 60, type: "REELS", reach: 9800, views: 21000, saved: 140, shares: 180, inter: 900, likes: 720, comments: 40, tags: "#viral #humor #colombia" },
  { d: 54, type: "REELS", reach: 8200, views: 18000, saved: 110, shares: 150, inter: 780, likes: 640, comments: 33, tags: "#viral #humor #colombia" },
  { d: 48, type: "FEED", reach: 5400, views: 9000, saved: 90, shares: 60, inter: 520, likes: 470, comments: 25, tags: "#colombia #humor #tips" },
  { d: 42, type: "REELS", reach: 4600, views: 9800, saved: 60, shares: 70, inter: 410, likes: 360, comments: 18, tags: "#viral #colombia #humor" },
  { d: 36, type: "REELS", reach: 3100, views: 6400, saved: 30, shares: 25, inter: 260, likes: 230, comments: 12, tags: "#colombia #humor #reels" },
  { d: 30, type: "FEED", reach: 2400, views: 3800, saved: 20, shares: 8, inter: 190, likes: 175, comments: 9, tags: "#colombia #humor #tips" },
  { d: 25, type: "REELS", reach: 1800, views: 3600, saved: 12, shares: 10, inter: 140, likes: 122, comments: 7, tags: "#colombia #humor #viral" },
  { d: 20, type: "REELS", reach: 1500, views: 2900, saved: 6, shares: 4, inter: 110, likes: 98, comments: 5, tags: "#colombia #humor #reels" },
  { d: 15, type: "REELS", reach: 1200, views: 2100, saved: 3, shares: 2, inter: 78, likes: 70, comments: 3, tags: "#colombia #humor" },
  { d: 11, type: "FEED", reach: 950, views: 1400, saved: 2, shares: 1, inter: 60, likes: 55, comments: 3, tags: "#colombia #humor #tips" },
  { d: 7, type: "REELS", reach: 720, views: 1300, saved: 1, shares: 0, inter: 44, likes: 40, comments: 2, tags: "#colombia #humor #viral" },
  { d: 3, type: "REELS", reach: 540, views: 980, saved: 0, shares: 0, inter: 31, likes: 28, comments: 2, tags: "#colombia #humor" },
];

const followers = 24800;
const median = 1650; // mediana aproximada de alcance de la serie
const medianSaveShare = 20;

function labelOf(p) {
  const reachRatio = p.reach / median;
  const saveShare = p.saved + p.shares;
  const strongSaves = saveShare >= 1.5 * medianSaveShare && saveShare >= 10;
  if (reachRatio >= 1.15) {
    return { color: "verde", reason: `Alcance ${Math.round((reachRatio - 1) * 100)}% por encima de tu promedio${strongSaves ? ` y ${saveShare} guardados/compartidos` : ""}.`, reachRatio: +reachRatio.toFixed(2) };
  }
  if (reachRatio <= 0.6) {
    return { color: "rojo", reason: `Alcance ${Math.round((1 - reachRatio) * 100)}% por debajo de tu promedio${saveShare === 0 ? " y 0 guardados/compartidos" : ""}.`, reachRatio: +reachRatio.toFixed(2) };
  }
  return { color: "amarillo", reason: `Rendimiento cercano a tu promedio (alcance ${p.reach}).`, reachRatio: +reachRatio.toFixed(2) };
}

const posts = rawPosts.map((p, i) => {
  const lbl = labelOf(p);
  const er = ((p.likes + p.comments + p.saved + p.shares) / p.reach) * 100;
  return {
    id: `demo-${i}`,
    mediaType: p.type === "FEED" ? "CAROUSEL_ALBUM" : "VIDEO",
    mediaProductType: p.type,
    timestamp: daysAgo(p.d),
    caption: `Contenido de ejemplo ${p.tags}`,
    likeCount: p.likes,
    commentsCount: p.comments,
    permalink: "https://instagram.com",
    thumbnailUrl: null,
    insights: { reach: p.reach, views: p.views, saved: p.saved, shares: p.shares, total_interactions: p.inter, likes: p.likes, comments: p.comments },
    insightsError: null,
    engagementRate: Number(er.toFixed(1)),
    ...lbl,
  };
});

// ER promedio del demo + comparacion por post.
const avgER = posts.reduce((s, p) => s + p.engagementRate, 0) / posts.length;
posts.forEach((p) => {
  p.erVsAvg = p.engagementRate >= avgER * 1.05 ? "arriba" : p.engagementRate <= avgER * 0.95 ? "abajo" : "promedio";
});

export const MOCK_REPORT = {
  ok: true,
  demo: true,
  generatedAt: new Date().toISOString(),
  account: {
    ok: true,
    profile: { username: "cuenta_demo", followersCount: followers, mediaCount: 210 },
    insights: { reach: 41000, views: 98000, profile_views: 900, accounts_engaged: 3100, total_interactions: 5200 },
    insightsErrors: [],
  },
  analysis: {
    burnIndex: 63,
    zone: "rojo",
    diagnosis: "Cuenta quemada: el alcance esta cayendo con fuerza. Necesitas un plan de rehabilitacion.",
    breakdown: {
      reachTrend: { score: 92, weight: 0.25, contribution: 23, explanation: "Tu alcance reciente cayo 82% frente a tus posts anteriores.", detail: { changePct: -82 } },
      reachRate: { score: 78, weight: 0.2, contribution: 15.6, explanation: "Cada post alcanza en promedio al 7.1% de tus seguidores." },
      engagementRate: { score: 20, weight: 0.15, contribution: 3, explanation: "De cada cuenta alcanzada, el 5.3% interactua con tu contenido." },
      savesShares: { score: 55, weight: 0.15, contribution: 8.3, explanation: "Guardados + compartidos equivalen al 0.6% de tu alcance." },
      postingRegularity: { score: 30, weight: 0.1, contribution: 3, explanation: "Frecuencia saludable (3.5/semana). Ademas tu ritmo es irregular." },
      hashtagRepetition: { score: 68, weight: 0.15, contribution: 10.2, explanation: 'Repites "#colombia" en el 100% de tus posts; conviene rotar hashtags.', detail: { topTags: [{ tag: "#colombia", posts: 12 }, { tag: "#humor", posts: 12 }, { tag: "#viral", posts: 5 }] } },
    },
    benchmark: { band: "micro", bandLabel: "10k - 50k", engagementRange: [1, 3], erStatus: "excelente" },
    deepAnalysis: [
      { key: "engagementRate", label: "Engagement rate", unit: "%", value: 4.9, healthyRange: [1, 3], status: "excelente", trend: "empeorando", trendPct: -30, influence: "Calidad del gancho, claridad del CTA y relevancia del tema." },
      { key: "reachRate", label: "Reach rate", unit: "%", value: 7.1, healthyRange: [10, 20], status: "bajo", trend: "empeorando", trendPct: -60, influence: "Retencion en los primeros segundos, horario y frescura del formato." },
      { key: "savesRate", label: "Guardados / alcance", unit: "%", value: 0.6, healthyRange: [0.5, 2], status: "sano", trend: "empeorando", trendPct: -40, influence: "Valor practico: guias y tips se guardan mas." },
      { key: "sharesRate", label: "Compartidos / alcance", unit: "%", value: 0.4, healthyRange: [0.3, 1.5], status: "sano", trend: "empeorando", trendPct: -50, influence: "Que tan 'reenviable' es: humor, identificacion o utilidad." },
    ],
    problems: [
      {
        rule: "reachTrend",
        severity: 92,
        text: "Tu alcance reciente cayo 82% frente a tus posts anteriores.",
        solution: {
          what: "Tu alcance viene cayendo publicacion tras publicacion.",
          why: "Tu alcance reciente cayo 82% frente a tus posts anteriores (de ~6300 a ~1100 cuentas alcanzadas).",
          actions: [
            "Publica 3 Reels seguidos cambiando SOLO el gancho de los primeros 2 segundos y quedate con el que mas retiene.",
            "Suma 1 pieza 'guardable' esta semana (guia/lista/tips): el contenido que se guarda recupera distribucion.",
            "Responde TODOS los comentarios en la primera hora para darle senales de actividad al algoritmo.",
          ],
          impact: "Recuperar 20-40% del alcance perdido.",
          time: "1 a 3 semanas.",
        },
      },
      {
        rule: "reachRate",
        severity: 78,
        text: "Cada post alcanza al 7.1% de tus seguidores.",
        solution: {
          what: "Cada post llega a una fraccion baja de tus seguidores.",
          why: "Alcanzas al 7.1% de tus 24.800 seguidores. Para una cuenta de 10k - 50k, lo sano es 10-20%.",
          actions: [
            "Optimiza los primeros 3 segundos: arranca con movimiento o una pregunta, sin intro de logo.",
            "Publica cuando tu audiencia esta mas activa para maximizar el empujon inicial.",
            "Usa 3-5 hashtags especificos de nicho en vez de genericos masivos.",
          ],
          impact: "Subir el reach rate 1-2 puntos porcentuales.",
          time: "2 a 4 semanas.",
        },
      },
      {
        rule: "hashtagRepetition",
        severity: 68,
        text: 'Repites "#colombia" en casi todos los posts.',
        solution: {
          what: "Repites casi siempre los mismos hashtags.",
          why: 'Usas "#colombia" en el 100% de tus posts. Repetir el mismo set puede leerse como spam.',
          actions: [
            "Arma 3-4 grupos de 8-10 hashtags distintos y rotalos entre publicaciones.",
            "Mezcla hashtags grandes, medianos y de nicho para alcanzar audiencias nuevas.",
            "Elimina los hashtags que no aportan alcance y reemplazalos por otros del nicho.",
          ],
          impact: "Evitar penalizacion por repeticion y llegar a nichos nuevos.",
          time: "Inmediato.",
        },
      },
    ],
    rehabPlan: [
      "Prioriza REELS (mediana de alcance 1650) sobre FEED (1200). Es tu formato mas fuerte hoy.",
      "Manten tu frecuencia (3.5/semana), pero hazla mas constante (mismos dias/horas).",
      'Rota tus hashtags: repites "#colombia" y "#humor" en casi todos los posts. Arma 3-4 grupos y altpernalos.',
      "Reduce el contenido tipo FEED mientras recuperas alcance.",
      "Crea contenido mas 'guardable' (tips, guias, listas) y pide compartir; suben la distribucion.",
    ],
    posts,
    aiStatus: {
      lastTranscribeAt: "2026-09-01T13:58:00.000Z",
      transcribedReels: 9,
      totalReels: 10,
      lastAnalysisAt: "2026-09-01T14:05:00.000Z",
      analysisModel: "gpt-5",
      analysisVersion: 2,
    },
    contentIntelligence: {
      topics: {
        baselineER: Number(avgER.toFixed(2)),
        withTranscript: 10,
        topics: [
          { topic: "colombia", count: 12, avgER: 4.8, avgReach: 3200, lift: -2, postIds: [] },
          { topic: "humor", count: 12, avgER: 5.1, avgReach: 3400, lift: 4, postIds: [] },
          { topic: "elecciones", count: 4, avgER: 8.7, avgReach: 7800, lift: 61, postIds: [] },
          { topic: "tecnologia", count: 5, avgER: 2.6, avgReach: 900, lift: -47, postIds: [] },
          { topic: "tips", count: 4, avgER: 6.9, avgReach: 2600, lift: 28, postIds: [] },
          { topic: "viral", count: 6, avgER: 3.2, avgReach: 1100, lift: -35, postIds: [] },
        ],
      },
      categorization: {
        ok: true,
        baselineER: Number(avgER.toFixed(2)),
        analyzedPosts: 12,
        categorias: [
          { id: "elecciones", nombre: "Política y elecciones", avgReach: 7800, avgSaves: 41, avgShares: 63,  descripcion: "Contenido sobre votaciones y actualidad política.", count: 3, avgER: 8.7, lift: 61, postIds: ["demo-0", "demo-1", "demo-2"] },
          { id: "local", nombre: "Temas locales (Bogotá)", avgReach: 4900, avgSaves: 22, avgShares: 18,  descripcion: "Referencias a la ciudad y lo cotidiano.", count: 2, avgER: 7.2, lift: 33, postIds: ["demo-3", "demo-4"] },
          { id: "humor", nombre: "Humor / cotidiano", avgReach: 3400, avgSaves: 6, avgShares: 9,  descripcion: "Situaciones divertidas del día a día.", count: 4, avgER: 5.1, lift: 4, postIds: ["demo-5", "demo-6", "demo-7", "demo-8"] },
          { id: "tech", nombre: "Tecnología / IA", avgReach: 900, avgSaves: 12, avgShares: 2,  descripcion: "Contenido sobre IA y tecnología.", count: 3, avgER: 2.6, lift: -47, postIds: ["demo-9", "demo-10", "demo-11"] },
        ],
        hooks: [
          { id: "negacion", nombre: "Negación / intriga", avgReach: 7100, avgSaves: 38, avgShares: 55,  descripcion: "Arranca con 'nadie te dice...', 'nunca...'.", count: 3, avgER: 8.1, lift: 49, postIds: ["demo-0", "demo-4", "demo-8"] },
          { id: "pregunta", nombre: "Pregunta directa", avgReach: 4200, avgSaves: 19, avgShares: 21,  descripcion: "Abre preguntando algo al espectador.", count: 3, avgER: 6.4, lift: 18, postIds: ["demo-1", "demo-5", "demo-9"] },
          { id: "historia", nombre: "Historia personal", avgReach: 3600, avgSaves: 15, avgShares: 8,  descripcion: "Empieza contando una anécdota propia.", count: 3, avgER: 5.0, lift: -8, postIds: ["demo-2", "demo-6", "demo-10"] },
          { id: "afirmacion", nombre: "Afirmación plana", avgReach: 1500, avgSaves: 4, avgShares: 2,  descripcion: "Arranca con una afirmación sin gancho.", count: 3, avgER: 3.2, lift: -41, postIds: ["demo-3", "demo-7", "demo-11"] },
        ],
        generatedAt: "2026-09-01T14:05:00.000Z",
        model: "gpt-5",
        version: 2,
        diagnostico: {
          veredicto: "Encontraste oro con Política y elecciones y los hooks de negación.",
          subtitulo: "El resto del contenido debe alinearse a ese estándar o pasar a formato secundario.",
          enPalabrasSimples: [
            { titulo: "Lo que te funciona", texto: "Los videos de Política y elecciones rinden 61% por encima de tu promedio y son los que más comparte la gente." },
            { titulo: "Por qué pasa", texto: "Arrancas negando algo ('nadie te dice…') y cierras con una postura clara. Eso genera curiosidad y conversación." },
            { titulo: "Lo que te frena", texto: "El contenido de Tecnología / IA cae 47% por debajo: son explicaciones largas sin conflicto ni opinión." },
            { titulo: "Ojo con el humor", texto: "Sostiene el alcance, pero casi nadie lo guarda: entretiene de paso y no deja huella." },
            { titulo: "Qué cambiar ya", texto: "Duplica la opinión de actualidad y convierte la tecnología en opinión, no en tutorial." },
          ],
          resumen:
            "Los videos de política y elecciones rinden 61% por encima de tu promedio y concentran casi todos los compartidos. El patrón se repite: arrancas negando algo ('nadie te dice…') y cierras con una postura clara. En cambio, el contenido de tecnología cae 47% por debajo: son explicaciones largas sin conflicto. El humor sostiene el alcance pero casi no genera guardados. El mes que viene conviene duplicar la opinión de actualidad y reempaquetar la tecnología como opinión, no como tutorial.",
          tonoYVoz: "Hablas rápido, directo y con humor ácido. Cuando tomas partido la audiencia comenta el doble; cuando suenas neutral, el video se siente genérico.",
          audiencia: "Tu audiencia comparte opinión y guarda lo útil. Los compartidos se van a política; los guardados, a los tips. Los likes sin guardados del humor indican entretenimiento de paso.",
          fortalezas: [
            { titulo: "Hooks de negación", detalle: "Los videos que abren con 'nadie te dice…' logran 8,1% de engagement, 49% más que tu promedio (p. ej., demo-0 con 1.434 guardados).", postIds: ["demo-0", "demo-4", "demo-8"] },
            { titulo: "Opinión de actualidad", detalle: "Política y elecciones: 8,7% de engagement y el mayor alcance de toda la cuenta.", postIds: ["demo-0", "demo-1", "demo-2"] },
            { titulo: "Cercanía local", detalle: "Las referencias a Bogotá suben el engagement 33%: la audiencia se reconoce.", postIds: ["demo-3", "demo-4"] },
          ],
          debilidades: [
            { titulo: "Tecnología sin conflicto", detalle: "Solo 2,6% de engagement (47% menos que tu promedio). Explicas pero no opinas, y el video no tiene tensión.", postIds: ["demo-9", "demo-10", "demo-11"] },
            { titulo: "Arranques planos", detalle: "Las afirmaciones sin gancho pierden 41% de engagement.", postIds: ["demo-3", "demo-7", "demo-11"] },
            { titulo: "Humor sin guardado", detalle: "Sostiene el alcance pero apenas genera guardados o compartidos.", postIds: ["demo-5", "demo-6"] },
          ],
          patronesGanadores: [
            { titulo: "Negación + postura + pregunta final", detalle: "Tus 3 mejores videos siguen esta estructura y cierran preguntando a la audiencia.", postIds: ["demo-0", "demo-1", "demo-4"] },
            { titulo: "Menos de 40 segundos", detalle: "Los Reels cortos de opinión retienen mejor que los explicativos largos.", postIds: ["demo-2", "demo-8"] },
          ],
          oportunidades: [
            { titulo: "IA contada como opinión", detalle: "Lleva la tecnología a tu terreno: qué te parece, a quién perjudica, qué nadie está diciendo." },
            { titulo: "Series de actualidad", detalle: "Un formato fijo semanal sobre la noticia política de la semana crea hábito." },
            { titulo: "Carruseles de tips guardables", detalle: "Tus tips generan guardados; en carrusel rinden más y alargan la vida del post." },
          ],
          recomendaciones: [
            { prioridad: "alta", temaId: "elecciones", accion: "Publica 2 opiniones de actualidad por semana con hook de negación", porQue: "Es lo que más gente comparte y comenta en tu cuenta: rinde casi el doble que tu promedio.", comoHacerlo: ["Elige los lunes una noticia de la semana que te genere opinión.", "Abre el video negando algo: 'Nadie está diciendo que…'.", "Da tu postura en menos de 40 segundos y cierra con una pregunta."], ejemplo: "“Nadie les está diciendo lo que realmente cambia con esta reforma…”", impactoEsperado: "+25-35% de alcance medio en el mes" },
            { prioridad: "alta", temaId: "", accion: "Reescribe los primeros 3 segundos de cada guion", porQue: "Los videos que arrancan sin gancho pierden 41% de interacción frente a los que generan intriga.", comoHacerlo: ["Escribe 3 posibles primeras frases antes de grabar.", "Quédate con la que genere más curiosidad o polémica.", "Evita empezar con 'Hola' o presentándote."], ejemplo: "“Esto que te voy a contar me costó 3 años entenderlo…”", impactoEsperado: "Mayor retención inicial y ER" },
            { prioridad: "media", temaId: "tech", accion: "Convierte los temas de IA en videos de postura, no tutoriales", porQue: "La tecnología explicada cae 47% por debajo de tu media.", impactoEsperado: "Llevar esa categoría al promedio de la cuenta" },
            { prioridad: "media", temaId: "elecciones", accion: "Cierra con una pregunta concreta", porQue: "Tus mejores videos terminan invitando a comentar.", impactoEsperado: "Más comentarios y distribución" },
            { prioridad: "baja", temaId: "humor", accion: "Pasa los tips a carrusel", porQue: "Los tips concentran guardados.", impactoEsperado: "Más guardados por post" },
          ],
          proximoMes: {
            enfoque: "Opinión de actualidad con hook de intriga como columna vertebral; la tecnología entra solo como postura.",
            metas: ["Engagement promedio ≥ 6,5%", "8 videos de opinión publicados", "Duplicar los compartidos frente a este mes"],
          },
        },
      },
      ideas: {
        ok: true,
        resumen: "Enfócate en Viajes y Vida personal con hooks de historia personal; reduce el contenido de Tecnología/IA.",
        formatMix: { texto: "60% Reels, 40% Posts/Carruseles" },
        copyPatterns: [
          "Cierra cada caption con una pregunta para disparar comentarios.",
          "Pide guardar el post cuando el contenido es útil.",
          "Mantén los captions en 3-4 líneas.",
          "Usa 1-2 emojis para marcar emoción, sin abusar.",
        ],
        calendario: [
          { semana: 1, dia: "Lunes", hora: "18:00-21:00", formato: "Reel", categoria: "Viajes", hook: "Historia personal", titulo: "Lo que aprendí viajando solo", concepto: "Un aprendizaje personal de un viaje reciente.", ejemploGancho: "Nunca pensé que perderme sería lo mejor que me pasó..." },
          { semana: 1, dia: "Viernes", hora: "18:00-21:00", formato: "Reel", categoria: "Política y elecciones", hook: "Negación / intriga", titulo: "Nadie te cuenta esto de votar", concepto: "Dato poco conocido sobre el proceso electoral.", ejemploGancho: "Nadie te dice lo que de verdad pasa cuando vas a votar..." },
          { semana: 2, dia: "Lunes", hora: "18:00-21:00", formato: "Carrusel", categoria: "Vida personal", hook: "Pregunta directa", titulo: "5 cosas que cambié este año", concepto: "Reflexión personal en formato lista guardable.", ejemploGancho: "¿Y si un solo cambio te cambiara el año entero?" },
          { semana: 2, dia: "Viernes", hora: "18:00-21:00", formato: "Reel", categoria: "Fútbol/Mundial", hook: "Historia personal", titulo: "El gol que no olvidaré", concepto: "Anécdota emotiva ligada al Mundial.", ejemploGancho: "Ese gol al minuto 90 me cambió el día entero..." },
        ],
      },
      timing: {
        timeZone: "America/Bogota",
        byDay: [
          { day: "lunes", count: 2, avgER: 7.8, avgReach: 3600 },
          { day: "martes", count: 1, avgER: 4.3, avgReach: 900 },
          { day: "miercoles", count: 2, avgER: 4.1, avgReach: 800 },
          { day: "jueves", count: 2, avgER: 5.4, avgReach: 1500 },
          { day: "viernes", count: 2, avgER: 6.2, avgReach: 2300 },
          { day: "sabado", count: 1, avgER: 3.9, avgReach: 450 },
          { day: "domingo", count: 2, avgER: 4.5, avgReach: 1900 },
        ],
        byRange: [
          { id: "manana", label: "Mañana", hours: "06:00-09:00", count: 2, avgER: 2.5, avgReach: 400 },
          { id: "media_manana", label: "Media mañana", hours: "09:00-12:00", count: 3, avgER: 6.3, avgReach: 2600 },
          { id: "mediodia", label: "Mediodía", hours: "12:00-15:00", count: 2, avgER: 4.6, avgReach: 1400 },
          { id: "tarde", label: "Tarde", hours: "15:00-18:00", count: 2, avgER: 5.8, avgReach: 3200 },
          { id: "tarde_noche", label: "Tarde-noche", hours: "18:00-21:00", count: 3, avgER: 8.5, avgReach: 1300 },
        ],
        bestDays: [
          { day: "lunes", count: 2, avgER: 7.8, avgReach: 3600 },
          { day: "viernes", count: 2, avgER: 6.2, avgReach: 2300 },
          { day: "jueves", count: 2, avgER: 5.4, avgReach: 1500 },
        ],
        bestRanges: [
          { id: "tarde_noche", label: "Tarde-noche", hours: "18:00-21:00", count: 3, avgER: 8.5, avgReach: 1300 },
          { id: "media_manana", label: "Media mañana", hours: "09:00-12:00", count: 3, avgER: 6.3, avgReach: 2600 },
          { id: "tarde", label: "Tarde", hours: "15:00-18:00", count: 2, avgER: 5.8, avgReach: 3200 },
        ],
        recommendation:
          "Tus publicaciones rinden mas los lunes y viernes en la franja de tarde-noche (18:00-21:00). Prioriza esos momentos.",
        heatmap: [
          { day: "lunes", rangeId: "madrugada", rangeLabel: "Madrugada", hourFrom: 0, count: 0, avgER: 0 },
          { day: "lunes", rangeId: "manana", rangeLabel: "Mañana", hourFrom: 6, count: 0, avgER: 0 },
          { day: "lunes", rangeId: "media_manana", rangeLabel: "Media mañana", hourFrom: 9, count: 1, avgER: 5.1 },
          { day: "lunes", rangeId: "mediodia", rangeLabel: "Mediodía", hourFrom: 12, count: 0, avgER: 0 },
          { day: "lunes", rangeId: "tarde", rangeLabel: "Tarde", hourFrom: 15, count: 0, avgER: 0 },
          { day: "lunes", rangeId: "tarde_noche", rangeLabel: "Tarde-noche", hourFrom: 18, count: 1, avgER: 8.9 },
          { day: "lunes", rangeId: "noche", rangeLabel: "Noche", hourFrom: 21, count: 0, avgER: 0 },

          { day: "martes", rangeId: "madrugada", rangeLabel: "Madrugada", hourFrom: 0, count: 0, avgER: 0 },
          { day: "martes", rangeId: "manana", rangeLabel: "Mañana", hourFrom: 6, count: 1, avgER: 2.5 },
          { day: "martes", rangeId: "media_manana", rangeLabel: "Media mañana", hourFrom: 9, count: 0, avgER: 0 },
          { day: "martes", rangeId: "mediodia", rangeLabel: "Mediodía", hourFrom: 12, count: 0, avgER: 0 },
          { day: "martes", rangeId: "tarde", rangeLabel: "Tarde", hourFrom: 15, count: 0, avgER: 0 },
          { day: "martes", rangeId: "tarde_noche", rangeLabel: "Tarde-noche", hourFrom: 18, count: 0, avgER: 0 },
          { day: "martes", rangeId: "noche", rangeLabel: "Noche", hourFrom: 21, count: 0, avgER: 0 },

          { day: "miercoles", rangeId: "madrugada", rangeLabel: "Madrugada", hourFrom: 0, count: 0, avgER: 0 },
          { day: "miercoles", rangeId: "manana", rangeLabel: "Mañana", hourFrom: 6, count: 0, avgER: 0 },
          { day: "miercoles", rangeId: "media_manana", rangeLabel: "Media mañana", hourFrom: 9, count: 1, avgER: 3.8 },
          { day: "miercoles", rangeId: "mediodia", rangeLabel: "Mediodía", hourFrom: 12, count: 1, avgER: 4.4 },
          { day: "miercoles", rangeId: "tarde", rangeLabel: "Tarde", hourFrom: 15, count: 0, avgER: 0 },
          { day: "miercoles", rangeId: "tarde_noche", rangeLabel: "Tarde-noche", hourFrom: 18, count: 0, avgER: 0 },
          { day: "miercoles", rangeId: "noche", rangeLabel: "Noche", hourFrom: 21, count: 0, avgER: 0 },

          { day: "jueves", rangeId: "madrugada", rangeLabel: "Madrugada", hourFrom: 0, count: 0, avgER: 0 },
          { day: "jueves", rangeId: "manana", rangeLabel: "Mañana", hourFrom: 6, count: 0, avgER: 0 },
          { day: "jueves", rangeId: "media_manana", rangeLabel: "Media mañana", hourFrom: 9, count: 1, avgER: 6.7 },
          { day: "jueves", rangeId: "mediodia", rangeLabel: "Mediodía", hourFrom: 12, count: 0, avgER: 0 },
          { day: "jueves", rangeId: "tarde", rangeLabel: "Tarde", hourFrom: 15, count: 1, avgER: 4.1 },
          { day: "jueves", rangeId: "tarde_noche", rangeLabel: "Tarde-noche", hourFrom: 18, count: 0, avgER: 0 },
          { day: "jueves", rangeId: "noche", rangeLabel: "Noche", hourFrom: 21, count: 0, avgER: 0 },

          { day: "viernes", rangeId: "madrugada", rangeLabel: "Madrugada", hourFrom: 0, count: 0, avgER: 0 },
          { day: "viernes", rangeId: "manana", rangeLabel: "Mañana", hourFrom: 6, count: 0, avgER: 0 },
          { day: "viernes", rangeId: "media_manana", rangeLabel: "Media mañana", hourFrom: 9, count: 0, avgER: 0 },
          { day: "viernes", rangeId: "mediodia", rangeLabel: "Mediodía", hourFrom: 12, count: 1, avgER: 3.9 },
          { day: "viernes", rangeId: "tarde", rangeLabel: "Tarde", hourFrom: 15, count: 0, avgER: 0 },
          { day: "viernes", rangeId: "tarde_noche", rangeLabel: "Tarde-noche", hourFrom: 18, count: 1, avgER: 9.6 },
          { day: "viernes", rangeId: "noche", rangeLabel: "Noche", hourFrom: 21, count: 0, avgER: 0 },

          { day: "sabado", rangeId: "madrugada", rangeLabel: "Madrugada", hourFrom: 0, count: 0, avgER: 0 },
          { day: "sabado", rangeId: "manana", rangeLabel: "Mañana", hourFrom: 6, count: 0, avgER: 0 },
          { day: "sabado", rangeId: "media_manana", rangeLabel: "Media mañana", hourFrom: 9, count: 0, avgER: 0 },
          { day: "sabado", rangeId: "mediodia", rangeLabel: "Mediodía", hourFrom: 12, count: 0, avgER: 0 },
          { day: "sabado", rangeId: "tarde", rangeLabel: "Tarde", hourFrom: 15, count: 1, avgER: 3.9 },
          { day: "sabado", rangeId: "tarde_noche", rangeLabel: "Tarde-noche", hourFrom: 18, count: 0, avgER: 0 },
          { day: "sabado", rangeId: "noche", rangeLabel: "Noche", hourFrom: 21, count: 0, avgER: 0 },

          { day: "domingo", rangeId: "madrugada", rangeLabel: "Madrugada", hourFrom: 0, count: 0, avgER: 0 },
          { day: "domingo", rangeId: "manana", rangeLabel: "Mañana", hourFrom: 6, count: 0, avgER: 0 },
          { day: "domingo", rangeId: "media_manana", rangeLabel: "Media mañana", hourFrom: 9, count: 1, avgER: 5.9 },
          { day: "domingo", rangeId: "mediodia", rangeLabel: "Mediodía", hourFrom: 12, count: 0, avgER: 0 },
          { day: "domingo", rangeId: "tarde", rangeLabel: "Tarde", hourFrom: 15, count: 0, avgER: 0 },
          { day: "domingo", rangeId: "tarde_noche", rangeLabel: "Tarde-noche", hourFrom: 18, count: 1, avgER: 4.8 },
          { day: "domingo", rangeId: "noche", rangeLabel: "Noche", hourFrom: 21, count: 0, avgER: 0 },
        ],
      },
    },
    deepContent: {
      formats: {
        formatos: [
          { formato: "Carruseles", count: 4, share: 33, avgReach: 1200, avgER: 8.4, avgSaves: 2, avgShares: 1 },
          { formato: "Reels", count: 8, share: 67, avgReach: 3200, avgER: 5.0, avgSaves: 6, avgShares: 9 },
        ],
        recomendacion: "Tu mejor ROI es Carruseles (ER 8.4%). Prioriza Carruseles sobre Reels (ER 5.0%).",
      },
      captions: {
        promedios: { chars: 220, words: 42, emojis: 1.6, pctConCTA: 25 },
        cta: { con: { count: 3, avgER: 9.2 }, sin: { count: 9, avgER: 4.6 } },
        length: { corto: { count: 4, avgER: 3.8 }, medio: { count: 5, avgER: 5.1 }, largo: { count: 3, avgER: 7.9 } },
        emoji: { con: { count: 8, avgER: 5.9 }, sin: { count: 4, avgER: 4.4 } },
        insights: [
          "Tus captions con llamado a la accion (CTA) generan 100% mas engagement.",
          "Los captions con emojis rinden 34% mas.",
          "Tus captions largos son los que mejor enganchan (ER 7.9%).",
        ],
      },
      hashtags: {
        top: [
          { tag: "#colombia", count: 12, avgReach: 2800, avgER: 4.9 },
          { tag: "#humor", count: 12, avgReach: 3100, avgER: 5.2 },
          { tag: "#elecciones", count: 4, avgReach: 7800, avgER: 8.7 },
          { tag: "#tecnologia", count: 5, avgReach: 900, avgER: 2.5 },
          { tag: "#tips", count: 4, avgReach: 2600, avgER: 6.9 },
          { tag: "#viral", count: 6, avgReach: 1100, avgER: 3.2 },
        ],
        mejores: [
          { tag: "#elecciones", count: 4, avgReach: 7800, avgER: 8.7 },
          { tag: "#tips", count: 4, avgReach: 2600, avgER: 6.9 },
          { tag: "#humor", count: 12, avgReach: 3100, avgER: 5.2 },
        ],
        peores: [
          { tag: "#tecnologia", count: 5, avgReach: 900, avgER: 2.5 },
          { tag: "#viral", count: 6, avgReach: 1100, avgER: 3.2 },
          { tag: "#colombia", count: 12, avgReach: 2800, avgER: 4.9 },
        ],
        recomendacion: "Rota o reemplaza #tecnologia, #viral: los usas seguido pero rinden por debajo del resto.",
      },
    },
    growth: {
      ok: true,
      currentFollowers: followers,
      daily: Array.from({ length: 30 }, (_, i) => ({
        date: daysAgo(29 - i).slice(0, 10),
        net: [12, 8, 5, 3, 9, 15, 20, 7, 4, 6, 11, 18, 9, 3, 2, 5, 8, 13, 6, 4, 7, 10, 14, 5, 3, 2, 4, 6, 3, 2][i],
      })),
      weekly: [
        { weekStart: daysAgo(28).slice(0, 10), net: 72, dias: 7 },
        { weekStart: daysAgo(21).slice(0, 10), net: 68, dias: 7 },
        { weekStart: daysAgo(14).slice(0, 10), net: 51, dias: 7 },
        { weekStart: daysAgo(7).slice(0, 10), net: 24, dias: 7 },
      ],
      totals: { last7: 24, last30: 215, snapshotsDays: 30 },
      avgWeeklyNet: 54,
      avgDailyNet: 7.2,
      projection: {
        nextMilestone: 30000,
        faltan: 30000 - followers,
        weeksToMilestone: Math.max(1, Math.round((30000 - followers) / 54)),
        etaDate: "2026-09-15",
        monthlyRate: 235,
        texto: `Si mantienes +54/semana, llegas a 30.000 en ~${Math.max(1, Math.round((30000 - followers) / 54))} semanas (aprox. 2026-09-15).`,
      },
      trend: {
        lastWeekNet: 24,
        priorAvgWeekNet: 64,
        changePct: -63,
        decelerating: true,
        alert: "Tu ritmo de crecimiento cayó 63% esta semana (de +64 a +24 seguidores). Revisa qué cambió en tu contenido o frecuencia.",
      },
      snapshots: [],
    },
    demographics: {
      ok: true,
      errors: [],
      countries: [
        { key: "CO", label: "Colombia", value: 8900, pct: 35.9 },
        { key: "MX", label: "México", value: 4200, pct: 16.9 },
        { key: "US", label: "Estados Unidos", value: 3100, pct: 12.5 },
        { key: "AR", label: "Argentina", value: 2100, pct: 8.5 },
        { key: "ES", label: "España", value: 1600, pct: 6.5 },
      ],
      cities: [
        { key: "Bogotá, Bogota D.C.", label: "Bogotá", value: 3400, pct: 22.1 },
        { key: "Medellín, Antioquia", label: "Medellín", value: 1800, pct: 11.7 },
        { key: "Cali, Valle del Cauca", label: "Cali", value: 1200, pct: 7.8 },
        { key: "Ciudad de México", label: "Ciudad de México", value: 1100, pct: 7.1 },
      ],
      age: [
        { key: "13-17", value: 300, pct: 1.2 },
        { key: "18-24", value: 5600, pct: 22.6 },
        { key: "25-34", value: 10200, pct: 41.1 },
        { key: "35-44", value: 5400, pct: 21.8 },
        { key: "45-54", value: 2100, pct: 8.5 },
        { key: "55-64", value: 900, pct: 3.6 },
        { key: "65+", value: 300, pct: 1.2 },
      ],
      gender: [
        { key: "M", label: "Hombres", value: 14500, pct: 58.5 },
        { key: "F", label: "Mujeres", value: 9200, pct: 37.1 },
        { key: "U", label: "Sin especificar", value: 1100, pct: 4.4 },
      ],
      insights: [
        "El 35.9% de tu audiencia está en Colombia, seguido de México (16.9%). Tus 3 países principales concentran el 65%.",
        "Tu rango de edad dominante es 25-34 años (41.1%). Ajusta tono y referencias a ese grupo.",
        "Predominan hombres (58.5%) sobre mujeres (37.1%).",
      ],
    },
    sentiment: {
      ok: true,
      generatedAt: new Date().toISOString(),
      totalComentarios: 214,
      postsAnalizados: 12,
      resumen: "Tu comunidad es mayormente positiva y participativa; valoran tu autenticidad, pero piden más contenido práctico y menos temas de tecnología.",
      sentimiento: { positivo: 68, neutro: 24, negativo: 8 },
      temasPositivos: ["autenticidad", "humor", "historias personales", "cercanía"],
      temasNegativos: ["demasiada IA/tecnología", "videos muy largos"],
      preguntasFrecuentes: [
        { pregunta: "¿Qué cámara/equipo usas para grabar?", ideaContenido: "Reel corto mostrando tu setup real y cuánto costó." },
        { pregunta: "¿Cómo empezaste a crecer en Instagram?", ideaContenido: "Carrusel con los 3 puntos de quiebre de tu crecimiento." },
        { pregunta: "¿Dónde queda ese lugar del video?", ideaContenido: "Reel guía del lugar con tips para visitarlo." },
      ],
      spam: { cantidad: 6, ejemplos: ["Sígueme y te sigo 🔥🔥", "Gana dinero rápido link en bio"] },
      recomendaciones: [
        "Crea una serie 'detrás de cámaras' respondiendo las dudas de equipo/proceso.",
        "Reduce los temas de tecnología pura: tu audiencia responde mejor a lo personal.",
        "Fija un comentario con la ubicación cuando publiques viajes.",
      ],
    },
    competitors: {
      usernames: ["creador_a", "creador_b", "creador_c"],
      generatedAt: new Date().toISOString(),
      own: { username: "cuenta_demo", followers, mediaCount: 210, postsAnalizados: 12, avgLikes: 1250, avgComments: 48, erProxy: 5.2, postsPerWeek: 3.5, formatMix: [{ formato: "Reels", pct: 67 }, { formato: "Carruseles", pct: 33 }], formatoTop: "Reels", diaTop: "Lunes", horaTop: "19:00" },
      results: [
        { username: "creador_a", followers: 41200, mediaCount: 480, postsAnalizados: 12, avgLikes: 2900, avgComments: 120, erProxy: 7.3, postsPerWeek: 5.2, formatMix: [{ formato: "Reels", pct: 80 }], formatoTop: "Reels", diaTop: "Viernes", horaTop: "20:00" },
        { username: "creador_b", followers: 28900, mediaCount: 320, postsAnalizados: 12, avgLikes: 1100, avgComments: 40, erProxy: 3.9, postsPerWeek: 2.1, formatMix: [{ formato: "Carruseles", pct: 60 }], formatoTop: "Carruseles", diaTop: "Miércoles", horaTop: "12:00" },
        { username: "creador_c", followers: 52000, mediaCount: 610, postsAnalizados: 12, avgLikes: 1800, avgComments: 65, erProxy: 3.6, postsPerWeek: 6.0, formatMix: [{ formato: "Reels", pct: 70 }], formatoTop: "Reels", diaTop: "Martes", horaTop: "18:00" },
      ],
      nicho: { erProxy: 4.9, postsPerWeek: 4.4, followers: 40700 },
      insights: [
        "Tu engagement (5.2%) está por ENCIMA del promedio del nicho (4.9%). Buen síntoma: tu comunidad interactúa más que la media.",
        "El que más engancha es @creador_a (7.3%). Publica sobre todo Reels, ~5.2/semana, típicamente los viernes.",
        "Publicas menos que el nicho (3.5 vs 4.4/semana). Subir la frecuencia con calidad puede cerrar la brecha.",
      ],
      errors: [],
    },
    mentions: {
      ok: true,
      conMencion: { count: 4, avgER: 7.1 },
      sinMencion: { count: 8, avgER: 4.6 },
      lift: 54,
      topMentioned: [
        { handle: "amigo_creador", count: 3, avgER: 7.8 },
        { handle: "marca_x", count: 2, avgER: 6.2 },
        { handle: "podcast_y", count: 1, avgER: 5.9 },
      ],
      recomendacion: "Tus posts con menciones/colaboraciones rinden 54% mejor. Busca más colaboraciones con cuentas afines.",
      tagged: {
        ok: true,
        total: 9,
        topTaggers: [
          { username: "fan_1", count: 3 },
          { username: "revista_local", count: 2 },
        ],
        items: [
          { id: "t1", username: "fan_1", caption: "Me encantó este contenido, todos deberían verlo 🙌", likeCount: 320, commentsCount: 12, permalink: "https://instagram.com", timestamp: daysAgo(3), mediaType: "IMAGE" },
          { id: "t2", username: "revista_local", caption: "Entrevistamos a este crack de Bogotá", likeCount: 890, commentsCount: 34, permalink: "https://instagram.com", timestamp: daysAgo(8), mediaType: "VIDEO" },
        ],
      },
    },
    winningFormula: {
      ok: true,
      baselineER: Number(avgER.toFixed(2)),
      topER: 8.6,
      lift: 62,
      topCount: 3,
      receta: { formato: "Reel", largoCaption: "largo (200+ caracteres)", emojis: 2, cta: true, hashtags: 4, dia: "Lunes", hora: "19:00" },
      template: [
        "Formato: Reel.",
        "Caption largo (200+ caracteres).",
        "2 emojis aprox.",
        "Incluye un llamado a la acción (CTA).",
        "~4 hashtags.",
        "Publica en Lunes alrededor de las 19:00.",
      ],
      resumen: "Tus mejores publicaciones rinden 62% por encima de tu promedio. Replica esta receta.",
    },
    abTests: {
      ok: true,
      tests: [
        { test: "Longitud del caption", optionA: { label: "Captions cortos", avgER: 3.8, count: 4 }, optionB: { label: "Captions largos", avgER: 7.9, count: 3 }, ganador: "B", lift: 108, recomendacion: "Captions largos rinden 108% más. Escribe más así." },
        { test: "Llamado a la acción (CTA)", optionA: { label: "Con CTA", avgER: 9.2, count: 3 }, optionB: { label: "Sin CTA", avgER: 4.6, count: 9 }, ganador: "A", lift: 100, recomendacion: "Con CTA generan 100% más engagement." },
        { test: "Cantidad de hashtags", optionA: { label: "Pocos hashtags (≤3)", avgER: 6.4, count: 5 }, optionB: { label: "Muchos hashtags (≥8)", avgER: 3.1, count: 4 }, ganador: "A", lift: 106, recomendacion: "Pocos hashtags (≤3) rinden 106% más. Ajusta tu cantidad de hashtags." },
        { test: "Emoji al inicio del caption", optionA: { label: "Con emoji al inicio", avgER: 6.1, count: 5 }, optionB: { label: "Sin emoji al inicio", avgER: 4.7, count: 7 }, ganador: "A", lift: 30, recomendacion: "Con emoji al inicio rinden 30% más. Prueba ese arranque." },
      ],
    },
    stats: {
      analyzedPosts: posts.length,
      meanReach: 3517,
      medianReach: median,
      reachRate: 0.071,
      avgEngagementRate: Number(avgER.toFixed(2)),
      byFormat: { REELS: { count: 8, medianReach: 1650 }, FEED: { count: 4, medianReach: 1200 } },
    },
  },
};
