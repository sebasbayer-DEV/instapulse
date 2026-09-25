// ============================================================
//  Datos mock para el MODO DEMO (sin token / sin backend).
//  Simula una cuenta "en alerta/quemada" para mostrar toda la UI.
//  Misma forma que devuelve GET /api/report.
//
//  Bilingüe: getMockReport() arma el reporte al llamarla, con cada texto
//  visible en tx("español", "English"), así responde al idioma actual.
//  Los valores que el cliente usa como clave (color, zone, status, trend,
//  day, rangeId, prioridad, formato del calendario, ids...) no se traducen.
// ============================================================
import { tx } from "./i18n.js";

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
    const pct = Math.round((reachRatio - 1) * 100);
    return {
      color: "verde",
      reason: tx(
        `Alcance ${pct}% por encima de tu promedio${strongSaves ? ` y ${saveShare} guardados/compartidos` : ""}.`,
        `Reach ${pct}% above your average${strongSaves ? ` and ${saveShare} saves/shares` : ""}.`
      ),
      reachRatio: +reachRatio.toFixed(2),
    };
  }
  if (reachRatio <= 0.6) {
    const pct = Math.round((1 - reachRatio) * 100);
    return {
      color: "rojo",
      reason: tx(
        `Alcance ${pct}% por debajo de tu promedio${saveShare === 0 ? " y 0 guardados/compartidos" : ""}.`,
        `Reach ${pct}% below your average${saveShare === 0 ? " and 0 saves/shares" : ""}.`
      ),
      reachRatio: +reachRatio.toFixed(2),
    };
  }
  return {
    color: "amarillo",
    reason: tx(`Rendimiento cercano a tu promedio (alcance ${p.reach}).`, `Performance close to your average (reach ${p.reach}).`),
    reachRatio: +reachRatio.toFixed(2),
  };
}

function buildPosts() {
  const posts = rawPosts.map((p, i) => {
    const lbl = labelOf(p);
    const er = ((p.likes + p.comments + p.saved + p.shares) / p.reach) * 100;
    return {
      id: `demo-${i}`,
      mediaType: p.type === "FEED" ? "CAROUSEL_ALBUM" : "VIDEO",
      mediaProductType: p.type,
      timestamp: daysAgo(p.d),
      caption: `${tx("Contenido de ejemplo", "Sample content")} ${p.tags}`,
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
  return { posts, avgER };
}

// Franjas horarias (rangeId es clave; rangeLabel es texto visible).
const RANGES = [
  ["madrugada", 0],
  ["manana", 6],
  ["media_manana", 9],
  ["mediodia", 12],
  ["tarde", 15],
  ["tarde_noche", 18],
  ["noche", 21],
];

function rangeLabel(id) {
  switch (id) {
    case "madrugada": return tx("Madrugada", "Late night");
    case "manana": return tx("Mañana", "Morning");
    case "media_manana": return tx("Media mañana", "Mid-morning");
    case "mediodia": return tx("Mediodía", "Midday");
    case "tarde": return tx("Tarde", "Afternoon");
    case "tarde_noche": return tx("Tarde-noche", "Evening");
    case "noche": return tx("Noche", "Night");
    default: return id;
  }
}

// Celdas con publicaciones: [count, avgER] por dia y franja (el resto va en 0).
const HEAT = {
  lunes: { media_manana: [1, 5.1], tarde_noche: [1, 8.9] },
  martes: { manana: [1, 2.5] },
  miercoles: { media_manana: [1, 3.8], mediodia: [1, 4.4] },
  jueves: { media_manana: [1, 6.7], tarde: [1, 4.1] },
  viernes: { mediodia: [1, 3.9], tarde_noche: [1, 9.6] },
  sabado: { tarde: [1, 3.9] },
  domingo: { media_manana: [1, 5.9], tarde_noche: [1, 4.8] },
};

function buildHeatmap() {
  const out = [];
  for (const day of Object.keys(HEAT)) {
    for (const [rangeId, hourFrom] of RANGES) {
      const [count, avgER] = HEAT[day][rangeId] || [0, 0];
      out.push({ day, rangeId, rangeLabel: rangeLabel(rangeId), hourFrom, count, avgER });
    }
  }
  return out;
}

export function getMockReport() {
  const { posts, avgER } = buildPosts();
  const weeksToMilestone = Math.max(1, Math.round((30000 - followers) / 54));

  // Nombres de categorias / hooks reutilizados en varios textos.
  const catPolitica = tx("Política y elecciones", "Politics & elections");
  const catLocal = tx("Temas locales (Bogotá)", "Local topics (Bogotá)");
  const catHumor = tx("Humor / cotidiano", "Humor / everyday life");
  const catTech = tx("Tecnología / IA", "Tech / AI");
  const hookNegacion = tx("Negación / intriga", "Denial / intrigue");
  const hookPregunta = tx("Pregunta directa", "Direct question");
  const hookHistoria = tx("Historia personal", "Personal story");
  const hookAfirmacion = tx("Afirmación plana", "Flat statement");

  const rgMediaManana = { id: "media_manana", label: rangeLabel("media_manana"), hours: "09:00-12:00", count: 3, avgER: 6.3, avgReach: 2600 };
  const rgTarde = { id: "tarde", label: rangeLabel("tarde"), hours: "15:00-18:00", count: 2, avgER: 5.8, avgReach: 3200 };
  const rgTardeNoche = { id: "tarde_noche", label: rangeLabel("tarde_noche"), hours: "18:00-21:00", count: 3, avgER: 8.5, avgReach: 1300 };

  return {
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
      zone: "amarillo",
      diagnosis: tx("Cuenta en alerta: hay señales de desgaste que conviene corregir ya.", "At risk: there are signs of fatigue worth fixing now."),
      breakdown: {
        reachTrend: { score: 92, weight: 0.25, contribution: 23, explanation: tx("Tu alcance reciente cayo 82% frente a tus posts anteriores.", "Your recent reach dropped 82% compared to your earlier posts."), detail: { changePct: -82 } },
        reachRate: { score: 78, weight: 0.2, contribution: 15.6, explanation: tx("Cada post alcanza en promedio al 7.1% de tus seguidores.", "Each post reaches 7.1% of your followers on average.") },
        engagementRate: { score: 20, weight: 0.15, contribution: 3, explanation: tx("De cada cuenta alcanzada, el 5.3% interactua con tu contenido.", "5.3% of the accounts you reach engage with your content.") },
        savesShares: { score: 55, weight: 0.15, contribution: 8.3, explanation: tx("Guardados + compartidos equivalen al 0.6% de tu alcance.", "Saves + shares add up to 0.6% of your reach.") },
        postingRegularity: { score: 30, weight: 0.1, contribution: 3, explanation: tx("Frecuencia saludable (3.5/semana). Ademas tu ritmo es irregular.", "Healthy frequency (3.5/week), but your schedule is irregular.") },
        hashtagRepetition: { score: 68, weight: 0.15, contribution: 10.2, explanation: tx('Repites "#colombia" en el 100% de tus posts; conviene rotar hashtags.', 'You use "#colombia" on 100% of your posts; rotate your hashtags.'), detail: { topTags: [{ tag: "#colombia", posts: 12 }, { tag: "#humor", posts: 12 }, { tag: "#viral", posts: 5 }] } },
      },
      benchmark: { band: "micro", bandLabel: "10k - 50k", engagementRange: [1, 3], erStatus: "excelente" },
      deepAnalysis: [
        { key: "engagementRate", label: "Engagement rate", unit: "%", value: 4.9, healthyRange: [1, 3], status: "excelente", trend: "empeorando", trendPct: -30, influence: tx("Calidad del gancho, claridad del CTA y relevancia del tema.", "Hook quality, CTA clarity and topic relevance.") },
        { key: "reachRate", label: "Reach rate", unit: "%", value: 7.1, healthyRange: [10, 20], status: "bajo", trend: "empeorando", trendPct: -60, influence: tx("Retencion en los primeros segundos, horario y frescura del formato.", "Retention in the first seconds, posting time and format freshness.") },
        { key: "savesRate", label: tx("Guardados / alcance", "Saves / reach"), unit: "%", value: 0.6, healthyRange: [0.5, 2], status: "sano", trend: "empeorando", trendPct: -40, influence: tx("Valor practico: guias y tips se guardan mas.", "Practical value: guides and tips get saved more.") },
        { key: "sharesRate", label: tx("Compartidos / alcance", "Shares / reach"), unit: "%", value: 0.4, healthyRange: [0.3, 1.5], status: "sano", trend: "empeorando", trendPct: -50, influence: tx("Que tan 'reenviable' es: humor, identificacion o utilidad.", "How 'shareable' it is: humor, relatability or usefulness.") },
      ],
      problems: [
        {
          rule: "reachTrend",
          severity: 92,
          text: tx("Tu alcance reciente cayo 82% frente a tus posts anteriores.", "Your recent reach dropped 82% compared to your earlier posts."),
          solution: {
            what: tx("Tu alcance viene cayendo publicacion tras publicacion.", "Your reach keeps dropping post after post."),
            why: tx(
              "Tu alcance reciente cayo 82% frente a tus posts anteriores (de ~6300 a ~1100 cuentas alcanzadas).",
              "Your recent reach dropped 82% compared to your earlier posts (from ~6,300 to ~1,100 accounts reached)."
            ),
            actions: [
              tx(
                "Publica 3 Reels seguidos cambiando SOLO el gancho de los primeros 2 segundos y quedate con el que mas retiene.",
                "Post 3 Reels in a row changing ONLY the hook in the first 2 seconds, and keep the one with the best retention."
              ),
              tx(
                "Suma 1 pieza 'guardable' esta semana (guia/lista/tips): el contenido que se guarda recupera distribucion.",
                "Add 1 'saveable' piece this week (guide/list/tips): content that gets saved wins back distribution."
              ),
              tx(
                "Responde TODOS los comentarios en la primera hora para darle senales de actividad al algoritmo.",
                "Reply to ALL comments in the first hour to send activity signals to the algorithm."
              ),
            ],
            impact: tx("Recuperar 20-40% del alcance perdido.", "Recover 20-40% of lost reach."),
            time: tx("1 a 3 semanas.", "1 to 3 weeks."),
          },
        },
        {
          rule: "reachRate",
          severity: 78,
          text: tx("Cada post alcanza al 7.1% de tus seguidores.", "Each post reaches 7.1% of your followers."),
          solution: {
            what: tx("Cada post llega a una fraccion baja de tus seguidores.", "Each post reaches only a small share of your followers."),
            why: tx(
              "Alcanzas al 7.1% de tus 24.800 seguidores. Para una cuenta de 10k - 50k, lo sano es 10-20%.",
              "You reach 7.1% of your 24,800 followers. For a 10k - 50k account, 10-20% is healthy."
            ),
            actions: [
              tx("Optimiza los primeros 3 segundos: arranca con movimiento o una pregunta, sin intro de logo.", "Optimize the first 3 seconds: open with movement or a question, no logo intro."),
              tx("Publica cuando tu audiencia esta mas activa para maximizar el empujon inicial.", "Post when your audience is most active to maximize the initial push."),
              tx("Usa 3-5 hashtags especificos de nicho en vez de genericos masivos.", "Use 3-5 niche-specific hashtags instead of huge generic ones."),
            ],
            impact: tx("Subir el reach rate 1-2 puntos porcentuales.", "Raise reach rate by 1-2 percentage points."),
            time: tx("2 a 4 semanas.", "2 to 4 weeks."),
          },
        },
        {
          rule: "hashtagRepetition",
          severity: 68,
          text: tx('Repites "#colombia" en casi todos los posts.', 'You use "#colombia" on almost every post.'),
          solution: {
            what: tx("Repites casi siempre los mismos hashtags.", "You almost always repeat the same hashtags."),
            why: tx(
              'Usas "#colombia" en el 100% de tus posts. Repetir el mismo set puede leerse como spam.',
              'You use "#colombia" on 100% of your posts. Repeating the same set can look like spam.'
            ),
            actions: [
              tx("Arma 3-4 grupos de 8-10 hashtags distintos y rotalos entre publicaciones.", "Build 3-4 sets of 8-10 different hashtags and rotate them between posts."),
              tx("Mezcla hashtags grandes, medianos y de nicho para alcanzar audiencias nuevas.", "Mix large, mid-size and niche hashtags to reach new audiences."),
              tx("Elimina los hashtags que no aportan alcance y reemplazalos por otros del nicho.", "Drop hashtags that don't bring reach and replace them with niche ones."),
            ],
            impact: tx("Evitar penalizacion por repeticion y llegar a nichos nuevos.", "Avoid repetition penalties and reach new niches."),
            time: tx("Inmediato.", "Immediate."),
          },
        },
      ],
      rehabPlan: [
        tx("Prioriza REELS (mediana de alcance 1650) sobre FEED (1200). Es tu formato mas fuerte hoy.", "Prioritize REELS (median reach 1,650) over FEED (1,200). It's your strongest format right now."),
        tx("Manten tu frecuencia (3.5/semana), pero hazla mas constante (mismos dias/horas).", "Keep your frequency (3.5/week), but make it more consistent (same days/times)."),
        tx(
          'Rota tus hashtags: repites "#colombia" y "#humor" en casi todos los posts. Arma 3-4 grupos y altérnalos.',
          'Rotate your hashtags: you repeat "#colombia" and "#humor" on almost every post. Build 3-4 sets and alternate them.'
        ),
        tx("Reduce el contenido tipo FEED mientras recuperas alcance.", "Cut back on FEED content while you recover reach."),
        tx("Crea contenido mas 'guardable' (tips, guias, listas) y pide compartir; suben la distribucion.", "Create more 'saveable' content (tips, guides, lists) and ask for shares; both boost distribution."),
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
            { topic: tx("elecciones", "elections"), count: 4, avgER: 8.7, avgReach: 7800, lift: 61, postIds: [] },
            { topic: tx("tecnologia", "technology"), count: 5, avgER: 2.6, avgReach: 900, lift: -47, postIds: [] },
            { topic: "tips", count: 4, avgER: 6.9, avgReach: 2600, lift: 28, postIds: [] },
            { topic: "viral", count: 6, avgER: 3.2, avgReach: 1100, lift: -35, postIds: [] },
          ],
        },
        categorization: {
          ok: true,
          baselineER: Number(avgER.toFixed(2)),
          analyzedPosts: 12,
          categorias: [
            { id: "elecciones", nombre: catPolitica, avgReach: 7800, avgSaves: 41, avgShares: 63, descripcion: tx("Contenido sobre votaciones y actualidad política.", "Content about voting and current political affairs."), count: 3, avgER: 8.7, lift: 61, postIds: ["demo-0", "demo-1", "demo-2"] },
            { id: "local", nombre: catLocal, avgReach: 4900, avgSaves: 22, avgShares: 18, descripcion: tx("Referencias a la ciudad y lo cotidiano.", "References to the city and everyday life."), count: 2, avgER: 7.2, lift: 33, postIds: ["demo-3", "demo-4"] },
            { id: "humor", nombre: catHumor, avgReach: 3400, avgSaves: 6, avgShares: 9, descripcion: tx("Situaciones divertidas del día a día.", "Funny everyday situations."), count: 4, avgER: 5.1, lift: 4, postIds: ["demo-5", "demo-6", "demo-7", "demo-8"] },
            { id: "tech", nombre: catTech, avgReach: 900, avgSaves: 12, avgShares: 2, descripcion: tx("Contenido sobre IA y tecnología.", "Content about AI and technology."), count: 3, avgER: 2.6, lift: -47, postIds: ["demo-9", "demo-10", "demo-11"] },
          ],
          hooks: [
            { id: "negacion", nombre: hookNegacion, avgReach: 7100, avgSaves: 38, avgShares: 55, descripcion: tx("Arranca con 'nadie te dice...', 'nunca...'.", "Opens with 'nobody tells you...', 'never...'."), count: 3, avgER: 8.1, lift: 49, postIds: ["demo-0", "demo-4", "demo-8"] },
            { id: "pregunta", nombre: hookPregunta, avgReach: 4200, avgSaves: 19, avgShares: 21, descripcion: tx("Abre preguntando algo al espectador.", "Opens by asking the viewer something."), count: 3, avgER: 6.4, lift: 18, postIds: ["demo-1", "demo-5", "demo-9"] },
            { id: "historia", nombre: hookHistoria, avgReach: 3600, avgSaves: 15, avgShares: 8, descripcion: tx("Empieza contando una anécdota propia.", "Starts by telling a personal anecdote."), count: 3, avgER: 5.0, lift: -8, postIds: ["demo-2", "demo-6", "demo-10"] },
            { id: "afirmacion", nombre: hookAfirmacion, avgReach: 1500, avgSaves: 4, avgShares: 2, descripcion: tx("Arranca con una afirmación sin gancho.", "Opens with a statement that has no hook."), count: 3, avgER: 3.2, lift: -41, postIds: ["demo-3", "demo-7", "demo-11"] },
          ],
          generatedAt: "2026-09-01T14:05:00.000Z",
          model: "gpt-5",
          version: 2,
          diagnostico: {
            veredicto: tx(`Encontraste oro con ${catPolitica} y los hooks de negación.`, `You struck gold with ${catPolitica} and denial hooks.`),
            subtitulo: tx(
              "El resto del contenido debe alinearse a ese estándar o pasar a formato secundario.",
              "The rest of your content should match that standard or become a secondary format."
            ),
            enPalabrasSimples: [
              { titulo: tx("Lo que te funciona", "What's working"), texto: tx(`Los videos de ${catPolitica} rinden 61% por encima de tu promedio y son los que más comparte la gente.`, `Your ${catPolitica} videos perform 61% above your average and are the ones people share the most.`) },
              { titulo: tx("Por qué pasa", "Why it happens"), texto: tx("Arrancas negando algo ('nadie te dice…') y cierras con una postura clara. Eso genera curiosidad y conversación.", "You open by denying something ('nobody tells you…') and close with a clear stance. That sparks curiosity and conversation.") },
              { titulo: tx("Lo que te frena", "What's holding you back"), texto: tx(`El contenido de ${catTech} cae 47% por debajo: son explicaciones largas sin conflicto ni opinión.`, `Your ${catTech} content falls 47% below average: long explanations with no conflict or opinion.`) },
              { titulo: tx("Ojo con el humor", "Watch out with humor"), texto: tx("Sostiene el alcance, pero casi nadie lo guarda: entretiene de paso y no deja huella.", "It holds up reach, but almost nobody saves it: it entertains in passing and leaves no mark.") },
              { titulo: tx("Qué cambiar ya", "What to change now"), texto: tx("Duplica la opinión de actualidad y convierte la tecnología en opinión, no en tutorial.", "Double down on current-affairs opinion and turn tech into opinion, not tutorials.") },
            ],
            resumen: tx(
              "Los videos de política y elecciones rinden 61% por encima de tu promedio y concentran casi todos los compartidos. El patrón se repite: arrancas negando algo ('nadie te dice…') y cierras con una postura clara. En cambio, el contenido de tecnología cae 47% por debajo: son explicaciones largas sin conflicto. El humor sostiene el alcance pero casi no genera guardados. El mes que viene conviene duplicar la opinión de actualidad y reempaquetar la tecnología como opinión, no como tutorial.",
              "Your politics and elections videos perform 61% above your average and drive almost all of your shares. The pattern repeats: you open by denying something ('nobody tells you…') and close with a clear stance. Tech content, on the other hand, falls 47% below average: long explanations with no conflict. Humor holds up reach but barely generates saves. Next month, double down on current-affairs opinion and repackage tech as opinion, not tutorials."
            ),
            tonoYVoz: tx(
              "Hablas rápido, directo y con humor ácido. Cuando tomas partido la audiencia comenta el doble; cuando suenas neutral, el video se siente genérico.",
              "You speak fast, direct and with sharp humor. When you take a side, your audience comments twice as much; when you sound neutral, the video feels generic."
            ),
            audiencia: tx(
              "Tu audiencia comparte opinión y guarda lo útil. Los compartidos se van a política; los guardados, a los tips. Los likes sin guardados del humor indican entretenimiento de paso.",
              "Your audience shares opinions and saves what's useful. Shares go to politics; saves go to tips. Humor's likes without saves signal passing entertainment."
            ),
            fortalezas: [
              { titulo: tx("Hooks de negación", "Denial hooks"), detalle: tx("Los videos que abren con 'nadie te dice…' logran 8,1% de engagement, 49% más que tu promedio (p. ej., demo-0 con 1.434 guardados).", "Videos that open with 'nobody tells you…' get 8.1% engagement, 49% above your average (e.g., demo-0 with 1,434 saves)."), postIds: ["demo-0", "demo-4", "demo-8"] },
              { titulo: tx("Opinión de actualidad", "Current-affairs opinion"), detalle: tx(`${catPolitica}: 8,7% de engagement y el mayor alcance de toda la cuenta.`, `${catPolitica}: 8.7% engagement and the highest reach on the account.`), postIds: ["demo-0", "demo-1", "demo-2"] },
              { titulo: tx("Cercanía local", "Local connection"), detalle: tx("Las referencias a Bogotá suben el engagement 33%: la audiencia se reconoce.", "References to Bogotá lift engagement 33%: your audience sees itself in them."), postIds: ["demo-3", "demo-4"] },
            ],
            debilidades: [
              { titulo: tx("Tecnología sin conflicto", "Tech without conflict"), detalle: tx("Solo 2,6% de engagement (47% menos que tu promedio). Explicas pero no opinas, y el video no tiene tensión.", "Only 2.6% engagement (47% below your average). You explain but don't give an opinion, so the video has no tension."), postIds: ["demo-9", "demo-10", "demo-11"] },
              { titulo: tx("Arranques planos", "Flat openings"), detalle: tx("Las afirmaciones sin gancho pierden 41% de engagement.", "Statements without a hook lose 41% of engagement."), postIds: ["demo-3", "demo-7", "demo-11"] },
              { titulo: tx("Humor sin guardado", "Humor that doesn't get saved"), detalle: tx("Sostiene el alcance pero apenas genera guardados o compartidos.", "It holds up reach but barely generates saves or shares."), postIds: ["demo-5", "demo-6"] },
            ],
            patronesGanadores: [
              { titulo: tx("Negación + postura + pregunta final", "Denial + stance + closing question"), detalle: tx("Tus 3 mejores videos siguen esta estructura y cierran preguntando a la audiencia.", "Your top 3 videos follow this structure and end by asking the audience a question."), postIds: ["demo-0", "demo-1", "demo-4"] },
              { titulo: tx("Menos de 40 segundos", "Under 40 seconds"), detalle: tx("Los Reels cortos de opinión retienen mejor que los explicativos largos.", "Short opinion Reels retain better than long explainers."), postIds: ["demo-2", "demo-8"] },
            ],
            oportunidades: [
              { titulo: tx("IA contada como opinión", "AI told as opinion"), detalle: tx("Lleva la tecnología a tu terreno: qué te parece, a quién perjudica, qué nadie está diciendo.", "Bring tech onto your turf: what you think, who it hurts, what nobody is saying.") },
              { titulo: tx("Series de actualidad", "Current-affairs series"), detalle: tx("Un formato fijo semanal sobre la noticia política de la semana crea hábito.", "A fixed weekly format on the week's political news builds a habit.") },
              { titulo: tx("Carruseles de tips guardables", "Saveable tip carousels"), detalle: tx("Tus tips generan guardados; en carrusel rinden más y alargan la vida del post.", "Your tips get saved; as carousels they perform better and extend the post's lifespan.") },
            ],
            recomendaciones: [
              {
                prioridad: "alta",
                temaId: "elecciones",
                accion: tx("Publica 2 opiniones de actualidad por semana con hook de negación", "Post 2 current-affairs opinion pieces per week with a denial hook"),
                porQue: tx("Es lo que más gente comparte y comenta en tu cuenta: rinde casi el doble que tu promedio.", "It's what people share and comment on most on your account: it performs almost twice your average."),
                comoHacerlo: [
                  tx("Elige los lunes una noticia de la semana que te genere opinión.", "Every Monday, pick a news story of the week you have an opinion on."),
                  tx("Abre el video negando algo: 'Nadie está diciendo que…'.", "Open the video by denying something: 'Nobody is saying that…'."),
                  tx("Da tu postura en menos de 40 segundos y cierra con una pregunta.", "Give your stance in under 40 seconds and close with a question."),
                ],
                ejemplo: tx("“Nadie les está diciendo lo que realmente cambia con esta reforma…”", "“Nobody is telling you what really changes with this reform…”"),
                impactoEsperado: tx("+25-35% de alcance medio en el mes", "+25-35% average reach over the month"),
              },
              {
                prioridad: "alta",
                temaId: "",
                accion: tx("Reescribe los primeros 3 segundos de cada guion", "Rewrite the first 3 seconds of every script"),
                porQue: tx("Los videos que arrancan sin gancho pierden 41% de interacción frente a los que generan intriga.", "Videos that open without a hook get 41% less engagement than those that create intrigue."),
                comoHacerlo: [
                  tx("Escribe 3 posibles primeras frases antes de grabar.", "Write 3 possible opening lines before recording."),
                  tx("Quédate con la que genere más curiosidad o polémica.", "Keep the one that sparks the most curiosity or controversy."),
                  tx("Evita empezar con 'Hola' o presentándote.", "Avoid starting with 'Hi' or introducing yourself."),
                ],
                ejemplo: tx("“Esto que te voy a contar me costó 3 años entenderlo…”", "“What I'm about to tell you took me 3 years to figure out…”"),
                impactoEsperado: tx("Mayor retención inicial y ER", "Better early retention and ER"),
              },
              { prioridad: "media", temaId: "tech", accion: tx("Convierte los temas de IA en videos de postura, no tutoriales", "Turn AI topics into stance videos, not tutorials"), porQue: tx("La tecnología explicada cae 47% por debajo de tu media.", "Explained tech falls 47% below your average."), impactoEsperado: tx("Llevar esa categoría al promedio de la cuenta", "Bring that category up to the account average") },
              { prioridad: "media", temaId: "elecciones", accion: tx("Cierra con una pregunta concreta", "Close with a specific question"), porQue: tx("Tus mejores videos terminan invitando a comentar.", "Your best videos end by inviting comments."), impactoEsperado: tx("Más comentarios y distribución", "More comments and distribution") },
              { prioridad: "baja", temaId: "humor", accion: tx("Pasa los tips a carrusel", "Turn your tips into carousels"), porQue: tx("Los tips concentran guardados.", "Tips drive most of your saves."), impactoEsperado: tx("Más guardados por post", "More saves per post") },
            ],
            proximoMes: {
              enfoque: tx(
                "Opinión de actualidad con hook de intriga como columna vertebral; la tecnología entra solo como postura.",
                "Current-affairs opinion with an intrigue hook as the backbone; tech only comes in as a stance."
              ),
              metas: [
                tx("Engagement promedio ≥ 6,5%", "Average engagement ≥ 6.5%"),
                tx("8 videos de opinión publicados", "8 opinion videos published"),
                tx("Duplicar los compartidos frente a este mes", "Double shares compared to this month"),
              ],
            },
          },
        },
        ideas: {
          ok: true,
          resumen: tx(
            "Enfócate en Viajes y Vida personal con hooks de historia personal; reduce el contenido de Tecnología/IA.",
            "Focus on Travel and Personal life with personal-story hooks; cut back on Tech/AI content."
          ),
          formatMix: { texto: tx("60% Reels, 40% Posts/Carruseles", "60% Reels, 40% Posts/Carousels") },
          copyPatterns: [
            tx("Cierra cada caption con una pregunta para disparar comentarios.", "End every caption with a question to trigger comments."),
            tx("Pide guardar el post cuando el contenido es útil.", "Ask people to save the post when the content is useful."),
            tx("Mantén los captions en 3-4 líneas.", "Keep captions to 3-4 lines."),
            tx("Usa 1-2 emojis para marcar emoción, sin abusar.", "Use 1-2 emojis to convey emotion, without overdoing it."),
          ],
          calendario: [
            { semana: 1, dia: tx("Lunes", "Monday"), hora: "18:00-21:00", formato: "Reel", categoria: tx("Viajes", "Travel"), hook: hookHistoria, titulo: tx("Lo que aprendí viajando solo", "What I learned traveling solo"), concepto: tx("Un aprendizaje personal de un viaje reciente.", "A personal lesson from a recent trip."), ejemploGancho: tx("Nunca pensé que perderme sería lo mejor que me pasó...", "I never thought getting lost would be the best thing that happened to me...") },
            { semana: 1, dia: tx("Viernes", "Friday"), hora: "18:00-21:00", formato: "Reel", categoria: catPolitica, hook: hookNegacion, titulo: tx("Nadie te cuenta esto de votar", "Nobody tells you this about voting"), concepto: tx("Dato poco conocido sobre el proceso electoral.", "A little-known fact about the electoral process."), ejemploGancho: tx("Nadie te dice lo que de verdad pasa cuando vas a votar...", "Nobody tells you what really happens when you go to vote...") },
            { semana: 2, dia: tx("Lunes", "Monday"), hora: "18:00-21:00", formato: "Carrusel", categoria: tx("Vida personal", "Personal life"), hook: hookPregunta, titulo: tx("5 cosas que cambié este año", "5 things I changed this year"), concepto: tx("Reflexión personal en formato lista guardable.", "A personal reflection in a saveable list format."), ejemploGancho: tx("¿Y si un solo cambio te cambiara el año entero?", "What if one single change changed your whole year?") },
            { semana: 2, dia: tx("Viernes", "Friday"), hora: "18:00-21:00", formato: "Reel", categoria: tx("Fútbol/Mundial", "Soccer/World Cup"), hook: hookHistoria, titulo: tx("El gol que no olvidaré", "The goal I'll never forget"), concepto: tx("Anécdota emotiva ligada al Mundial.", "An emotional anecdote tied to the World Cup."), ejemploGancho: tx("Ese gol al minuto 90 me cambió el día entero...", "That 90th-minute goal changed my whole day...") },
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
            { id: "manana", label: rangeLabel("manana"), hours: "06:00-09:00", count: 2, avgER: 2.5, avgReach: 400 },
            { ...rgMediaManana },
            { id: "mediodia", label: rangeLabel("mediodia"), hours: "12:00-15:00", count: 2, avgER: 4.6, avgReach: 1400 },
            { ...rgTarde },
            { ...rgTardeNoche },
          ],
          bestDays: [
            { day: "lunes", count: 2, avgER: 7.8, avgReach: 3600 },
            { day: "viernes", count: 2, avgER: 6.2, avgReach: 2300 },
            { day: "jueves", count: 2, avgER: 5.4, avgReach: 1500 },
          ],
          bestRanges: [{ ...rgTardeNoche }, { ...rgMediaManana }, { ...rgTarde }],
          recommendation: tx(
            "Tus publicaciones rinden mas los lunes y viernes en la franja de tarde-noche (18:00-21:00). Prioriza esos momentos.",
            "Your posts perform best on Mondays and Fridays in the evening slot (18:00-21:00). Prioritize those times."
          ),
          heatmap: buildHeatmap(),
        },
      },
      deepContent: {
        formats: {
          formatos: [
            { formato: tx("Carruseles", "Carousels"), count: 4, share: 33, avgReach: 1200, avgER: 8.4, avgSaves: 2, avgShares: 1 },
            { formato: "Reels", count: 8, share: 67, avgReach: 3200, avgER: 5.0, avgSaves: 6, avgShares: 9 },
          ],
          recomendacion: tx(
            "Tu mejor ROI es Carruseles (ER 8.4%). Prioriza Carruseles sobre Reels (ER 5.0%).",
            "Your best ROI is Carousels (ER 8.4%). Prioritize Carousels over Reels (ER 5.0%)."
          ),
        },
        captions: {
          promedios: { chars: 220, words: 42, emojis: 1.6, pctConCTA: 25 },
          cta: { con: { count: 3, avgER: 9.2 }, sin: { count: 9, avgER: 4.6 } },
          length: { corto: { count: 4, avgER: 3.8 }, medio: { count: 5, avgER: 5.1 }, largo: { count: 3, avgER: 7.9 } },
          emoji: { con: { count: 8, avgER: 5.9 }, sin: { count: 4, avgER: 4.4 } },
          insights: [
            tx("Tus captions con llamado a la accion (CTA) generan 100% mas engagement.", "Your captions with a call to action (CTA) get 100% more engagement."),
            tx("Los captions con emojis rinden 34% mas.", "Captions with emojis perform 34% better."),
            tx("Tus captions largos son los que mejor enganchan (ER 7.9%).", "Your long captions are the most engaging (ER 7.9%)."),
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
          recomendacion: tx(
            "Rota o reemplaza #tecnologia, #viral: los usas seguido pero rinden por debajo del resto.",
            "Rotate or replace #tecnologia, #viral: you use them often but they underperform the rest."
          ),
        },
      },
      // Picos explicados (misma forma que server/analysis/spikes.js).
      spikes: {
        followers: [
          { date: daysAgo(8).slice(0, 10), net: 46, baseline: 6, kind: "alza", cause: "post_disparado", post: { postId: "demo-9", reachRatio: 3.4, drivers: [], topic: null, hook: null, follows: null }, mentions: [] },
        ],
        alcance: [
          { postId: "demo-0", ratio: 4.7, reachRatio: 4.7, drivers: [{ key: "compartidos", ratio: 2.6 }], topic: catPolitica, hook: hookNegacion, follows: null },
        ],
        engagement: [],
      },
      growth: {
        ok: true,
        currentFollowers: followers,
        daily: Array.from({ length: 30 }, (_, i) => ({
          date: daysAgo(29 - i).slice(0, 10),
          net: [12, 8, 5, 3, 9, 15, 20, 7, 4, 6, 11, 18, 9, 3, 2, 5, 8, 13, 6, 4, 7, 46, 14, 5, 3, 2, 4, 6, 3, 2][i],
        })),
        weekly: [
          { weekStart: daysAgo(28).slice(0, 10), net: 72, dias: 7 },
          { weekStart: daysAgo(21).slice(0, 10), net: 68, dias: 7 },
          { weekStart: daysAgo(14).slice(0, 10), net: 51, dias: 7 },
          { weekStart: daysAgo(7).slice(0, 10), net: 24, dias: 7 },
        ],
        totals: { last7: 24, last30: 260, snapshotsDays: 30 },
        avgWeeklyNet: 54,
        avgDailyNet: 7.2,
        projection: {
          nextMilestone: 30000,
          faltan: 30000 - followers,
          weeksToMilestone,
          etaDate: "2026-09-15",
          monthlyRate: 235,
          texto: tx(
            `Si mantienes +54/semana, llegas a 30.000 en ~${weeksToMilestone} semanas (aprox. 2026-09-15).`,
            `At +54/week, you'll hit 30,000 in ~${weeksToMilestone} weeks (around 2026-09-15).`
          ),
        },
        trend: {
          lastWeekNet: 24,
          priorAvgWeekNet: 64,
          changePct: -63,
          decelerating: true,
          alert: tx(
            "Tu ritmo de crecimiento cayó 63% esta semana (de +64 a +24 seguidores). Revisa qué cambió en tu contenido o frecuencia.",
            "Your growth rate dropped 63% this week (from +64 to +24 followers). Check what changed in your content or posting frequency."
          ),
        },
        snapshots: [],
      },
      demographics: {
        ok: true,
        errors: [],
        countries: [
          { key: "CO", label: "Colombia", value: 8900, pct: 35.9 },
          { key: "MX", label: tx("México", "Mexico"), value: 4200, pct: 16.9 },
          { key: "US", label: tx("Estados Unidos", "United States"), value: 3100, pct: 12.5 },
          { key: "AR", label: "Argentina", value: 2100, pct: 8.5 },
          { key: "ES", label: tx("España", "Spain"), value: 1600, pct: 6.5 },
        ],
        cities: [
          { key: "Bogotá, Bogota D.C.", label: "Bogotá", value: 3400, pct: 22.1 },
          { key: "Medellín, Antioquia", label: "Medellín", value: 1800, pct: 11.7 },
          { key: "Cali, Valle del Cauca", label: "Cali", value: 1200, pct: 7.8 },
          { key: "Ciudad de México", label: tx("Ciudad de México", "Mexico City"), value: 1100, pct: 7.1 },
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
          { key: "M", label: tx("Hombres", "Men"), value: 14500, pct: 58.5 },
          { key: "F", label: tx("Mujeres", "Women"), value: 9200, pct: 37.1 },
          { key: "U", label: tx("Sin especificar", "Unspecified"), value: 1100, pct: 4.4 },
        ],
        insights: [
          tx(
            "El 35.9% de tu audiencia está en Colombia, seguido de México (16.9%). Tus 3 países principales concentran el 65%.",
            "35.9% of your audience is in Colombia, followed by Mexico (16.9%). Your top 3 countries account for 65%."
          ),
          tx(
            "Tu rango de edad dominante es 25-34 años (41.1%). Ajusta tono y referencias a ese grupo.",
            "Your dominant age range is 25-34 (41.1%). Tailor your tone and references to that group."
          ),
          tx("Predominan hombres (58.5%) sobre mujeres (37.1%).", "Men (58.5%) outnumber women (37.1%)."),
        ],
      },
      sentiment: {
        ok: true,
        generatedAt: new Date().toISOString(),
        totalComentarios: 214,
        postsAnalizados: 12,
        resumen: tx(
          "Tu comunidad es mayormente positiva y participativa; valoran tu autenticidad, pero piden más contenido práctico y menos temas de tecnología.",
          "Your community is mostly positive and engaged; they value your authenticity but ask for more practical content and fewer tech topics."
        ),
        sentimiento: { positivo: 68, neutro: 24, negativo: 8 },
        temasPositivos: [tx("autenticidad", "authenticity"), tx("humor", "humor"), tx("historias personales", "personal stories"), tx("cercanía", "approachability")],
        temasNegativos: [tx("demasiada IA/tecnología", "too much AI/tech"), tx("videos muy largos", "videos that are too long")],
        preguntasFrecuentes: [
          { pregunta: tx("¿Qué cámara/equipo usas para grabar?", "What camera/gear do you use to film?"), ideaContenido: tx("Reel corto mostrando tu setup real y cuánto costó.", "A short Reel showing your real setup and what it cost.") },
          { pregunta: tx("¿Cómo empezaste a crecer en Instagram?", "How did you start growing on Instagram?"), ideaContenido: tx("Carrusel con los 3 puntos de quiebre de tu crecimiento.", "A carousel with the 3 turning points in your growth.") },
          { pregunta: tx("¿Dónde queda ese lugar del video?", "Where is that place in the video?"), ideaContenido: tx("Reel guía del lugar con tips para visitarlo.", "A guide Reel of the place with tips for visiting.") },
        ],
        spam: { cantidad: 6, ejemplos: [tx("Sígueme y te sigo 🔥🔥", "Follow me and I'll follow back 🔥🔥"), tx("Gana dinero rápido link en bio", "Make money fast link in bio")] },
        recomendaciones: [
          tx("Crea una serie 'detrás de cámaras' respondiendo las dudas de equipo/proceso.", "Create a 'behind the scenes' series answering gear/process questions."),
          tx("Reduce los temas de tecnología pura: tu audiencia responde mejor a lo personal.", "Cut back on pure tech topics: your audience responds better to personal content."),
          tx("Fija un comentario con la ubicación cuando publiques viajes.", "Pin a comment with the location when you post travel content."),
        ],
      },
      competitors: {
        usernames: ["creador_a", "creador_b", "creador_c"],
        generatedAt: new Date().toISOString(),
        own: { username: "cuenta_demo", followers, mediaCount: 210, postsAnalizados: 12, avgLikes: 1250, avgComments: 48, erProxy: 5.2, postsPerWeek: 3.5, formatMix: [{ formato: "Reels", pct: 67 }, { formato: tx("Carruseles", "Carousels"), pct: 33 }], formatoTop: "Reels", diaTop: tx("Lunes", "Monday"), horaTop: "19:00" },
        results: [
          { username: "creador_a", followers: 41200, mediaCount: 480, postsAnalizados: 12, avgLikes: 2900, avgComments: 120, erProxy: 7.3, postsPerWeek: 5.2, formatMix: [{ formato: "Reels", pct: 80 }], formatoTop: "Reels", diaTop: tx("Viernes", "Friday"), horaTop: "20:00" },
          { username: "creador_b", followers: 28900, mediaCount: 320, postsAnalizados: 12, avgLikes: 1100, avgComments: 40, erProxy: 3.9, postsPerWeek: 2.1, formatMix: [{ formato: tx("Carruseles", "Carousels"), pct: 60 }], formatoTop: tx("Carruseles", "Carousels"), diaTop: tx("Miércoles", "Wednesday"), horaTop: "12:00" },
          { username: "creador_c", followers: 52000, mediaCount: 610, postsAnalizados: 12, avgLikes: 1800, avgComments: 65, erProxy: 3.6, postsPerWeek: 6.0, formatMix: [{ formato: "Reels", pct: 70 }], formatoTop: "Reels", diaTop: tx("Martes", "Tuesday"), horaTop: "18:00" },
        ],
        nicho: { erProxy: 4.9, postsPerWeek: 4.4, followers: 40700 },
        insights: [
          tx(
            "Tu engagement (5.2%) está por ENCIMA del promedio del nicho (4.9%). Buen síntoma: tu comunidad interactúa más que la media.",
            "Your engagement (5.2%) is ABOVE the niche average (4.9%). Good sign: your community engages more than average."
          ),
          tx(
            "El que más engancha es @creador_a (7.3%). Publica sobre todo Reels, ~5.2/semana, típicamente los viernes.",
            "The most engaging is @creador_a (7.3%). Posts mostly Reels, ~5.2/week, typically on Fridays."
          ),
          tx(
            "Publicas menos que el nicho (3.5 vs 4.4/semana). Subir la frecuencia con calidad puede cerrar la brecha.",
            "You post less than the niche (3.5 vs 4.4/week). Raising frequency without losing quality can close the gap."
          ),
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
        recomendacion: tx(
          "Tus posts con menciones/colaboraciones rinden 54% mejor. Busca más colaboraciones con cuentas afines.",
          "Your posts with mentions/collabs perform 54% better. Look for more collabs with similar accounts."
        ),
        tagged: {
          ok: true,
          total: 9,
          topTaggers: [
            { username: "fan_1", count: 3 },
            { username: "revista_local", count: 2 },
          ],
          items: [
            { id: "t1", username: "fan_1", caption: tx("Me encantó este contenido, todos deberían verlo 🙌", "Loved this content, everyone should see it 🙌"), likeCount: 320, commentsCount: 12, permalink: "https://instagram.com", timestamp: daysAgo(3), mediaType: "IMAGE" },
            { id: "t2", username: "revista_local", caption: tx("Entrevistamos a este crack de Bogotá", "We interviewed this Bogotá legend"), likeCount: 890, commentsCount: 34, permalink: "https://instagram.com", timestamp: daysAgo(8), mediaType: "VIDEO" },
          ],
        },
      },
      winningFormula: {
        ok: true,
        baselineER: Number(avgER.toFixed(2)),
        topER: 8.6,
        lift: 62,
        topCount: 3,
        receta: { formato: "Reel", largoCaption: tx("largo (200+ caracteres)", "long (200+ characters)"), emojis: 2, cta: true, hashtags: 4, dia: tx("Lunes", "Monday"), hora: "19:00" },
        template: [
          tx("Formato: Reel.", "Format: Reel."),
          tx("Caption largo (200+ caracteres).", "Long caption (200+ characters)."),
          tx("2 emojis aprox.", "About 2 emojis."),
          tx("Incluye un llamado a la acción (CTA).", "Include a call to action (CTA)."),
          tx("~4 hashtags.", "~4 hashtags."),
          tx("Publica en Lunes alrededor de las 19:00.", "Post on Monday around 19:00."),
        ],
        resumen: tx(
          "Tus mejores publicaciones rinden 62% por encima de tu promedio. Replica esta receta.",
          "Your best posts perform 62% above your average. Replicate this recipe."
        ),
      },
      abTests: {
        ok: true,
        tests: [
          { test: tx("Longitud del caption", "Caption length"), optionA: { label: tx("Captions cortos", "Short captions"), avgER: 3.8, count: 4 }, optionB: { label: tx("Captions largos", "Long captions"), avgER: 7.9, count: 3 }, ganador: "B", lift: 108, recomendacion: tx("Captions largos rinden 108% más. Escribe más así.", "Long captions perform 108% better. Write more like that.") },
          { test: tx("Llamado a la acción (CTA)", "Call to action (CTA)"), optionA: { label: tx("Con CTA", "With CTA"), avgER: 9.2, count: 3 }, optionB: { label: tx("Sin CTA", "Without CTA"), avgER: 4.6, count: 9 }, ganador: "A", lift: 100, recomendacion: tx("Con CTA generan 100% más engagement.", "Posts with a CTA get 100% more engagement.") },
          { test: tx("Cantidad de hashtags", "Number of hashtags"), optionA: { label: tx("Pocos hashtags (≤3)", "Few hashtags (≤3)"), avgER: 6.4, count: 5 }, optionB: { label: tx("Muchos hashtags (≥8)", "Many hashtags (≥8)"), avgER: 3.1, count: 4 }, ganador: "A", lift: 106, recomendacion: tx("Pocos hashtags (≤3) rinden 106% más. Ajusta tu cantidad de hashtags.", "Few hashtags (≤3) perform 106% better. Adjust how many hashtags you use.") },
          { test: tx("Emoji al inicio del caption", "Emoji at the start of the caption"), optionA: { label: tx("Con emoji al inicio", "Emoji at the start"), avgER: 6.1, count: 5 }, optionB: { label: tx("Sin emoji al inicio", "No emoji at the start"), avgER: 4.7, count: 7 }, ganador: "A", lift: 30, recomendacion: tx("Con emoji al inicio rinden 30% más. Prueba ese arranque.", "Starting with an emoji performs 30% better. Try that opening.") },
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
}

// Compatibilidad: snapshot en el idioma activo al cargar el modulo.
export const MOCK_REPORT = getMockReport();
