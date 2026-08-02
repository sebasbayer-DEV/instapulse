// ============================================================
//  VIRAL RADAR — Capa de INGESTA de datos.
//
//  Regla del proyecto: nunca scrapeamos las redes desde este servidor.
//  Toda la data entra por un proveedor gestionado. Hoy ese proveedor es
//  Apify (ya integrado y pago por uso, sin minimo mensual).
//
//  POR QUE APIFY Y NO ENSEMBLEDATA / DATA365:
//   - Apify: $0 de minimo, ~$2-4 por 1.000 resultados, y el token ya vive
//     en el .env de este proyecto. Contra: cada corrida tarda 20-60s.
//   - EnsembleData: API mas limpia y respuesta en 1-3s, pero arranca en
//     ~USD 100/mes. Vale la pena SOLO con volumen sostenido de busquedas.
//   - Data365: enterprise, minimos altos. Sobra para este caso de uso.
//  Todo el acoplamiento al proveedor vive en ESTE archivo: migrar a
//  EnsembleData es reescribir searchInstagram/searchTikTok y nada mas.
//
//  LIMITACIONES REALES (no se disimulan en la UI):
//   - Instagram NO tiene busqueda publica por texto libre: se busca por
//     HASHTAG. Por eso translate.js devuelve hashtags ademas de la frase.
//   - Los resultados de hashtag de Instagram no traen los seguidores del
//     autor: hay que pedir los perfiles aparte (una corrida extra, que se
//     cachea 7 dias porque los seguidores de un creador no cambian a diario).
//   - TikTok si tiene busqueda por texto y trae seguidores en el mismo item.
// ============================================================

import crypto from "crypto";
import { runApify, requireToken } from "./externalPostProvider.js";
import { cacheGet, cacheSet } from "../lib/cache.js";

// El cache en disco sanitiza la clave a [a-zA-Z0-9_-], y los usuarios de
// Instagram admiten "." y "_": sin hashear, "sebas.bayer" y "sebas_bayer"
// terminarian en el MISMO archivo y uno heredaria los seguidores del otro.
const followersKey = (username) =>
  `viralfw:shared:${crypto.createHash("sha1").update(username.toLowerCase()).digest("hex").slice(0, 16)}`;

const IG_HASHTAG_ACTOR = () => process.env.APIFY_IG_HASHTAG_ACTOR || "apify~instagram-hashtag-scraper";
const IG_ACTOR = () => process.env.APIFY_IG_ACTOR || "apify~instagram-scraper";
const TIKTOK_ACTOR = () => process.env.APIFY_TIKTOK_ACTOR || "clockworks~tiktok-scraper";

// Costo ESTIMADO por 1.000 resultados, en USD. La UI lo muestra siempre
// como estimacion, nunca como factura.
export const COST_PER_1K = {
  instagram: Number(process.env.VIRAL_COST_IG_PER_1K || 1.5),
  tiktok: Number(process.env.VIRAL_COST_TT_PER_1K || 1.5),
  profile: Number(process.env.VIRAL_COST_PROFILE_PER_1K || 1.5),
};

const FOLLOWERS_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 dias

// --- Normalizadores: de la forma del actor a NUESTRA forma ---
// Forma canonica de un video del radar (la unica que ve el resto del modulo):
//  { id, platform, url, thumbnailUrl, caption, authorUsername, authorName,
//    authorFollowers, publishedAt, views, likes, comments, shares, saves,
//    durationSec, audioId, audioName, videoUrl, queryLang, queryTerm }

function normalizeInstagram(item, ctx) {
  const shortcode = item.shortCode || item.shortcode || item.id;
  if (!shortcode) return null;

  // El scraper de hashtags de Instagram devuelve mayormente fotos y
  // carruseles ("Image"/"Sidecar"), que no tienen reproducciones y jamas
  // van a pasar el piso de viralidad. Se descartan ANTES de contarlos como
  // resultado util: si no, se paga por ellos y encima ensucian el embudo.
  const esVideo = item.type === "Video" || item.productType === "clips" || item.videoPlayCount != null;
  if (!esVideo) return null;
  return {
    id: `instagram:${shortcode}`,
    platform: "instagram",
    url: item.url || `https://www.instagram.com/reel/${shortcode}/`,
    thumbnailUrl: item.displayUrl || null,
    caption: typeof item.caption === "string" ? item.caption.slice(0, 600) : "",
    authorUsername: item.ownerUsername || null,
    authorName: item.ownerFullName || null,
    authorFollowers: Number(item.followersCount) || null, // casi siempre null aca
    publishedAt: item.timestamp || null,
    // videoPlayCount = las reproducciones que muestra la app. videoViewCount
    // es un campo viejo con numeros que no coinciden; solo fallback.
    views: Number(item.videoPlayCount ?? item.videoViewCount) || 0,
    likes: Number(item.likesCount) || 0,
    comments: Number(item.commentsCount) || 0,
    shares: null, // Instagram no expone compartidos de posts ajenos
    saves: null, //  ni guardados
    durationSec: Number(item.videoDuration) || null,
    audioId: item.musicInfo?.audio_id || item.musicInfo?.song_name || null,
    audioName: item.musicInfo?.song_name || null,
    videoUrl: item.videoUrl || null,
    queryLang: ctx.lang,
    queryTerm: ctx.term,
  };
}

function normalizeTikTok(item, ctx) {
  if (!item?.id) return null;
  return {
    id: `tiktok:${item.id}`,
    platform: "tiktok",
    url: item.webVideoUrl || `https://www.tiktok.com/@${item.authorMeta?.name}/video/${item.id}`,
    thumbnailUrl: item.videoMeta?.coverUrl || item.covers?.[0] || null,
    caption: typeof item.text === "string" ? item.text.slice(0, 600) : "",
    authorUsername: item.authorMeta?.name || null,
    authorName: item.authorMeta?.nickName || null,
    authorFollowers: Number(item.authorMeta?.fans) || null, // TikTok si lo trae
    publishedAt: item.createTimeISO || null,
    views: Number(item.playCount) || 0,
    likes: Number(item.diggCount) || 0,
    comments: Number(item.commentCount) || 0,
    shares: Number(item.shareCount) || 0,
    saves: Number(item.collectCount) || 0,
    durationSec: Number(item.videoMeta?.duration) || null,
    audioId: item.musicMeta?.musicId || null,
    audioName: item.musicMeta?.musicName || null,
    videoUrl: item.videoMeta?.downloadAddr || item.mediaUrls?.[0] || null,
    // TikTok autogenera subtitulos y los expone acá. Es la transcripcion
    // REAL de lo que se dice, gratis y sin descargar el video — muy
    // superior a mandarle el archivo a Deepgram (que ademas es imposible:
    // con shouldDownloadVideos:false el actor no devuelve downloadAddr).
    subtitleLinks: (item.videoMeta?.subtitleLinks || [])
      .filter((s) => s?.downloadLink)
      .map((s) => ({ language: s.language, url: s.downloadLink })),
    queryLang: ctx.lang,
    queryTerm: ctx.term,
  };
}

// --- Reparto del presupuesto de resultados ---
//
// El usuario NO elige "cuantos resultados por consulta": elige un total
// (100 en el modo normal, 20 en el economico). Ese total se reparte entre
// las consultas que se van a correr, para que el gasto sea exactamente el
// que se le mostro antes de apretar el boton.

// Reparte `total` entre `n` consultas lo mas parejo posible, sin perder el
// resto (ej: 10 entre 6 -> [2,2,2,2,1,1], suma 10 exacto).
function splitBudget(n, total) {
  if (n <= 0) return [];
  const base = Math.floor(total / n);
  const extra = total % n;
  return Array.from({ length: n }, (_, i) => base + (i < extra ? 1 : 0));
}

// Elige hasta `max` hashtags alternando idiomas (round-robin), para que un
// presupuesto chico no se lo coma entero el primer idioma de la lista.
function pickHashtags(variants, max) {
  const perLang = variants.map((v) => ({ lang: v.lang, tags: [...v.hashtags] }));
  const picked = [];
  let round = 0;
  while (picked.length < max && perLang.some((p) => p.tags.length > round)) {
    for (const p of perLang) {
      if (picked.length >= max) break;
      const tag = p.tags[round];
      if (tag && !picked.some((x) => x.tag === tag)) picked.push({ tag, lang: p.lang });
    }
    round++;
  }
  return picked;
}

// --- Busquedas por plataforma ---

// Instagram: una corrida del actor de hashtags con TODOS los hashtags de
// todos los idiomas juntos. Una sola corrida en vez de seis: mismo costo por
// resultado, mucho menos tiempo de espera.
//
// El actor aplica `resultsLimit` POR hashtag, asi que el presupuesto se
// respeta acotando cuantos hashtags entran: nunca mas hashtags que
// resultados disponibles (si no, resultsLimit caeria a 0).
//
// OJO: al mezclar hashtags en una corrida, el actor no dice cual trajo cada
// post. El idioma se reasigna despues por match del hashtag en el caption
// (aproximado, pero sirve para el flag de "aun no explota en español").
async function searchInstagram({ variants, budget }) {
  if (budget < 1) return { items: [], rawCount: 0 };

  const totalTags = variants.reduce((s, v) => s + v.hashtags.length, 0);
  const picked = pickHashtags(variants, Math.min(totalTags, budget));
  if (!picked.length) return { items: [], rawCount: 0 };

  const tagToLang = new Map(picked.map((p) => [p.tag, p.lang]));
  const hashtags = picked.map((p) => p.tag);
  const resultsLimit = Math.max(1, Math.floor(budget / hashtags.length));

  const items = await runApify(
    IG_HASHTAG_ACTOR(),
    { hashtags, resultsLimit },
    { timeoutSec: 180 }
  );

  const out = [];
  for (const raw of items) {
    const capLower = String(raw.caption || "").toLowerCase();
    const hit = hashtags.find((t) => capLower.includes(`#${t}`));
    const lang = tagToLang.get(hit) || variants[0]?.lang || "en";
    const term = variants.find((v) => v.lang === lang)?.query || hit || "";
    const n = normalizeInstagram(raw, { lang, term });
    if (n) out.push(n);
  }
  return { items: out, rawCount: items.length };
}

// TikTok: busqueda por texto real, un query por idioma. El actor acepta
// varios searchQueries en una corrida, pero entonces no marca de cual vino
// cada video — y aca el idioma de origen SI importa (es la señal del flag
// "fuerte afuera / debil en LATAM"). Por eso: una corrida por idioma, en
// paralelo con concurrencia limitada.
// MEDIDO 2026-08-01 (no volver a intentarlo):
//  - `leastDiggs` / `mostDiggs` ("filtro de popularidad") se IGNORAN tanto
//    en modo busqueda como en modo hashtag: pidiendo >=100.000 likes el
//    actor devolvio videos de 1, 2 y 9 likes. No sirven para pedirle
//    virales al origen; hay que traer y descartar del lado nuestro.
//  - `oldestPostDateUnified` aplica a PERFILES, no a busqueda ni hashtag.
//    Por eso el filtro de fecha se hace siempre en score.js.
//  - `searchSection: ""` (default) ya devuelve la seccion "Top".
//  - La pestaña "Top" de un hashtag (la que se ve en la app) NO esta
//    expuesta: el modo hashtag devuelve una mezcla sin ordenar.
async function searchTikTok({ variants, budget, mode = "hashtag" }) {
  if (budget < 1) return { items: [], rawCount: 0 };

  // Con presupuesto chico no alcanza para todos los idiomas: se cubren los
  // primeros (el orden de LANGS pone inglés primero, que es el que mejor
  // rinde) en vez de pedir 0 de cada uno y volver con las manos vacias.
  const active = variants.slice(0, Math.min(variants.length, budget));
  const perLang = splitBudget(active.length, budget);

  const runOne = async (v, i) => {
    const input = {
      shouldDownloadVideos: false,
      shouldDownloadCovers: false,
      shouldDownloadSubtitles: false,
      shouldDownloadSlideshowImages: false,
    };

    // Modo hashtag (default): es como busca el usuario a mano, y midio 50%
    // de resultados sobre el millon contra 5% de la busqueda por frase.
    //
    // OJO CON EL PRESUPUESTO: `resultsPerPage` se aplica POR HASHTAG, no por
    // corrida. Pasar 2 hashtags con resultsPerPage=7 trae 14, no 7 — y se
    // paga por los 14. Por eso el presupuesto del idioma se divide entre la
    // cantidad de hashtags antes de mandarlo.
    if (mode === "hashtag" && v.hashtags?.length) {
      // Si el usuario escribio EL hashtag (v.esTerminoPropio), se consulta
      // ese solo y a fondo. Repartir el presupuesto con hashtags "parientes"
      // que el modelo sugiere diluye la profundidad justo donde importa:
      // buscando "claude" con 2 hashtags le tocaban 5 resultados a #claude,
      // y el video que el usuario esperaba estaba en la posicion 5 — se
      // perdia por un lugar. Con un solo hashtag son 10 y entra.
      const cuantos = v.esTerminoPropio ? 1 : Math.max(1, Math.min(2, v.hashtags.length, perLang[i]));
      input.hashtags = v.hashtags.slice(0, cuantos);
      input.resultsPerPage = Math.max(1, Math.floor(perLang[i] / cuantos));
    } else {
      input.searchQueries = [v.query];
      input.resultsPerPage = perLang[i];
    }

    // Geo: la busqueda de TikTok esta personalizada por pais. Sin esto,
    // consultar en tailandes salia desde un proxy gringo.
    if (v.country) input.proxyCountryCode = v.country;

    const etiqueta = input.hashtags ? `#${input.hashtags.join(",#")}` : v.query;
    try {
      const items = await runApify(TIKTOK_ACTOR(), input, { timeoutSec: 180 });
      return { items, lang: v.lang, term: etiqueta };
    } catch (err) {
      // Un idioma que falla no debe tumbar la busqueda entera, PERO el
      // error tiene que llegar arriba: "0 resultados" y "se acabo el credito
      // del proveedor" se veian igual en la UI, y no son ni parecido lo mismo.
      console.error(`[viral/discovery] TikTok "${etiqueta}" (${v.lang}) fallo:`, err.message);
      return { items: [], lang: v.lang, term: etiqueta, error: err.message };
    }
  };

  const runs = await mapLimit(active, 3, runOne);

  const out = [];
  let rawCount = 0;
  const errores = [];
  for (const r of runs) {
    if (r.error) errores.push(r.error);
    rawCount += r.items.length;
    for (const raw of r.items) {
      const n = normalizeTikTok(raw, { lang: r.lang, term: r.term });
      if (n) out.push(n);
    }
  }
  return { items: out, rawCount, errores, corridas: runs.length };
}

// Concurrencia limitada sin dependencias.
async function mapLimit(list, limit, fn) {
  const out = new Array(list.length);
  let i = 0;
  async function worker() {
    while (i < list.length) {
      const idx = i++;
      out[idx] = await fn(list[idx], idx);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, list.length) }, worker));
  return out;
}

// --- Hidratacion de seguidores de Instagram ---
// Una sola corrida con todos los perfiles que faltan, cacheada 7 dias.
// Sin esto no hay ratio views/seguidores, que es el corazon del score.
export async function hydrateInstagramFollowers(items, { maxProfiles = 40 } = {}) {
  const pending = new Set();
  for (const it of items) {
    if (it.platform !== "instagram" || !it.authorUsername || it.authorFollowers) continue;
    const hit = cacheGet(followersKey(it.authorUsername));
    if (hit != null) it.authorFollowers = hit;
    else pending.add(it.authorUsername);
  }
  if (!pending.size) return { looked: 0 };

  // Tope duro: nunca mas perfiles que el presupuesto de la busqueda. Sin
  // esto, buscar 20 resultados podria disparar 20 consultas de perfil y
  // duplicar el costo por atras.
  const usernames = [...pending].slice(0, maxProfiles);
  let profiles = [];
  try {
    profiles = await runApify(
      IG_ACTOR(),
      {
        directUrls: usernames.map((u) => `https://www.instagram.com/${u}/`),
        resultsType: "details",
        resultsLimit: 1,
        addParentData: false,
      },
      { timeoutSec: 180 }
    );
  } catch (err) {
    // Sin seguidores el video igual se muestra: el score cae a "sin ratio".
    console.error("[viral/discovery] no se pudieron traer seguidores de IG:", err.message);
    return { looked: 0, error: err.message };
  }

  const byUser = new Map();
  for (const p of profiles) {
    const u = p.username || p.ownerUsername;
    const f = Number(p.followersCount);
    if (u && f) {
      byUser.set(u.toLowerCase(), f);
      cacheSet(followersKey(u), f, FOLLOWERS_TTL_MS);
    }
  }
  for (const it of items) {
    if (it.platform === "instagram" && !it.authorFollowers && it.authorUsername) {
      it.authorFollowers = byUser.get(it.authorUsername.toLowerCase()) || null;
    }
  }
  return { looked: usernames.length };
}

// Reparto del presupuesto total entre plataformas (mitad y mitad si estan
// las dos). Lo usan por igual la estimacion y la corrida real, para que el
// numero que ve el usuario sea exactamente el que se ejecuta.
//
// Las consultas de PERFIL de Instagram se pagan como cualquier otro
// resultado, asi que salen de ADENTRO del presupuesto — no se suman por
// atras. Si se sumaran, un tope de 100/dia se convertiria en 140 facturados.
// TikTok no necesita esa reserva: trae los seguidores en el mismo item.
const PROFILE_SHARE = 0.3; // del presupuesto de Instagram

export function planBudget({ platforms, budget }) {
  const share = splitBudget(platforms.length, budget);
  const plan = { instagram: 0, tiktok: 0, profiles: 0 };
  platforms.forEach((p, i) => {
    plan[p] = share[i];
  });

  if (plan.instagram > 0) {
    plan.profiles = Math.min(40, Math.round(plan.instagram * PROFILE_SHARE));
    plan.instagram -= plan.profiles;
  }

  plan.total = plan.instagram + plan.tiktok + plan.profiles;
  return plan;
}

/**
 * Estimacion de costo ANTES de gastar, para mostrarsela al usuario.
 * @returns {{ usd:number, resultados:number, breakdown:Array }}
 */
export function estimateCost({ platforms, budget }) {
  const plan = planBudget({ platforms, budget });
  const breakdown = [];

  if (plan.instagram) {
    breakdown.push({
      concepto: "Instagram (hashtags)",
      resultados: plan.instagram,
      usd: (plan.instagram / 1000) * COST_PER_1K.instagram,
    });
    breakdown.push({
      concepto: "Perfiles de autores (seguidores)",
      resultados: plan.profiles,
      usd: (plan.profiles / 1000) * COST_PER_1K.profile,
    });
  }
  if (plan.tiktok) {
    breakdown.push({
      concepto: "TikTok (búsqueda por texto)",
      resultados: plan.tiktok,
      usd: (plan.tiktok / 1000) * COST_PER_1K.tiktok,
    });
  }

  const usd = breakdown.reduce((s, b) => s + b.usd, 0);
  return {
    usd: Number(usd.toFixed(3)),
    resultados: plan.total,
    plan,
    breakdown: breakdown.map((b) => ({ ...b, usd: Number(b.usd.toFixed(3)) })),
  };
}

/**
 * Ingesta cruda: busca CADA termino pedido en las plataformas activas, con
 * todas sus variantes de idioma, dentro del presupuesto TOTAL de resultados
 * que se le mostro al usuario. No filtra ni puntua — de eso se encargan
 * score.js y fit.js.
 *
 * El presupuesto se reparte primero entre plataformas y despues entre
 * terminos, de modo que buscar 3 temas a la vez cuesta lo mismo que buscar
 * uno: cada uno se lleva un tercio de la muestra.
 *
 * La hidratacion de seguidores se hace UNA sola vez sobre todos los items
 * juntos — asi un creador que aparece en dos terminos se paga una vez.
 *
 * @param {{ platforms:string[], queries:Array<{term,variants}>, budget:number, sinceIso:string }} opts
 * @returns {Promise<{ items:Array, rawCount:number, profilesLooked:number, costUsd:number, porTermino:object }>}
 */
export async function discover({ platforms, queries, budget = 100, sinceIso, searchMode = "hashtag" }) {
  requireToken();

  const active = (queries || []).filter((q) => q.variants?.length);
  if (!active.length) return { items: [], rawCount: 0, profilesLooked: 0, costUsd: 0, porTermino: {} };

  const plan = planBudget({ platforms, budget });
  const igShare = splitBudget(active.length, plan.instagram);
  const ttShare = splitBudget(active.length, plan.tiktok);

  // Un job por (termino x plataforma). Todos en paralelo con tope de
  // concurrencia: cada corrida de Apify tarda 20-60s y no queremos 12 a la vez.
  const jobs = [];
  active.forEach((q, i) => {
    if (igShare[i] > 0) jobs.push({ plat: "instagram", term: q.term, q, budget: igShare[i] });
    if (ttShare[i] > 0) jobs.push({ plat: "tiktok", term: q.term, q, budget: ttShare[i] });
  });

  const results = await mapLimit(jobs, 4, (j) =>
    j.plat === "instagram"
      ? searchInstagram({ variants: j.q.variants, budget: j.budget })
      : searchTikTok({ variants: j.q.variants, budget: j.budget, mode: searchMode })
  );

  const items = [];
  const porTermino = {};
  const errores = [];
  let corridas = 0;
  let rawCount = 0;
  results.forEach((r, i) => {
    errores.push(...(r.errores || []));
    corridas += r.corridas || 1;
    const { term, plat } = jobs[i];
    rawCount += r.rawCount;
    porTermino[term] = (porTermino[term] || 0) + r.rawCount;
    // `sourceTerm` es el termino TAL COMO lo tipeo el usuario. Sin esto,
    // en una busqueda de varios temas no se sabria cual trajo cada video.
    for (const it of r.items) items.push({ ...it, sourceTerm: term, sourcePlatform: plat });
  });

  const hydrated = await hydrateInstagramFollowers(items, { maxProfiles: plan.profiles });

  // Costo real aproximado: se paga por resultado devuelto, no por lo pedido.
  const costUsd =
    results.reduce((s, r, i) => s + (r.rawCount / 1000) * COST_PER_1K[jobs[i].plat], 0) +
    ((hydrated.looked || 0) / 1000) * COST_PER_1K.profile;

  return {
    items,
    rawCount,
    porTermino,
    profilesLooked: hydrated.looked || 0,
    costUsd: Number(costUsd.toFixed(3)),
    // Si TODAS las corridas fallaron, esto no fue una busqueda sin suerte:
    // fue una busqueda que no llego a correr, y hay que decirlo.
    errores,
    todoFallo: corridas > 0 && errores.length >= corridas,
  };
}

// ------------------------------------------------------------
//  Saldo real de Apify.
//
//  Es una llamada de METADATA de cuenta: no corre ningun actor y no cuesta
//  nada. Sirve para dos cosas que antes no se podian:
//   1. No lanzar una busqueda que va a morir con 402 a mitad de camino
//      (lo que pasaba: se pagaban las corridas que si entraron y las demas
//      fallaban, dejando una muestra rota).
//   2. Cobrar lo que REALMENTE costo: se lee el consumo antes y despues, y
//      se registra la diferencia en vez de una estimacion.
// ------------------------------------------------------------
let saldoCache = null; // { at, value }

export async function getApifyBalance({ maxAgeMs = 20_000 } = {}) {
  const token = process.env.APIFY_TOKEN;
  if (!token) return null;
  if (saldoCache && Date.now() - saldoCache.at < maxAgeMs) return saldoCache.value;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10_000);
    const res = await fetch(`https://api.apify.com/v2/users/me/limits?token=${token}`, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return null;

    const d = (await res.json())?.data || {};
    const usado = Number(d.current?.monthlyUsageUsd) || 0;
    const tope = Number(d.limits?.maxMonthlyUsageUsd) || 0;
    const value = {
      usadoUsd: Number(usado.toFixed(3)),
      topeUsd: tope,
      disponibleUsd: Number(Math.max(0, tope - usado).toFixed(3)),
      cicloHasta: d.monthlyUsageCycle?.endAt || null,
    };
    saldoCache = { at: Date.now(), value };
    return value;
  } catch {
    return null;
  }
}

/** Fuerza una relectura (después de gastar, para medir el delta real). */
export const invalidarSaldo = () => {
  saldoCache = null;
};

/** Traduce un error del proveedor a algo que el usuario pueda accionar. */
export function explicarErrorProveedor(msg = "") {
  if (/not-enough-usage|exceed your remaining usage|payment required|402/i.test(msg)) {
    // `(\d+(?:\.\d+)?)` y no `[\d.]+`: este ultimo se tragaba el punto
    // final de la frase ("0.398625.") y Number() devolvia NaN.
    const m = msg.match(/remaining usage of \$?(\d+(?:\.\d+)?)/i);
    return (
      `Se acabó el crédito de Apify${m ? ` (quedan USD ${Number(m[1]).toFixed(2)})` : ""}. ` +
      "Recargá en apify.com/settings/billing y volvé a intentar. No se trajo ningún video."
    );
  }
  if (/401|403|token/i.test(msg)) {
    return "Apify rechazó el token (APIFY_TOKEN inválido o revocado). Revisalo en server/.env.";
  }
  if (/timeout|aborted/i.test(msg)) {
    return "El proveedor tardó demasiado y se cortó la corrida. Probá de nuevo o con menos resultados.";
  }
  return `El proveedor falló: ${String(msg).slice(0, 200)}`;
}

// Convierte un WebVTT en texto corrido: fuera la cabecera, los tiempos y
// las lineas repetidas (los subtitulos suelen repetir la ultima frase).
export function vttToText(vtt) {
  const lineas = String(vtt || "")
    .replace(/\r/g, "")
    .split("\n")
    .map((l) => l.trim())
    .filter(
      (l) =>
        l &&
        !/^WEBVTT/i.test(l) &&
        !/^NOTE\b/i.test(l) &&
        !/^\d+$/.test(l) && // numero de cue
        !/-->/.test(l) // linea de tiempos
    );

  const out = [];
  for (const l of lineas) {
    const limpia = l.replace(/<[^>]+>/g, "").trim(); // etiquetas de karaoke
    if (limpia && limpia !== out[out.length - 1]) out.push(limpia);
  }
  return out.join(" ").replace(/\s+/g, " ").trim();
}

// Preferencia de idioma del subtitulo: español (ya escribimos en español),
// después inglés (la traduccion automatica de TikTok es buena y sirve para
// un original en hindi o tailandes), y si no, el primero que haya.
function pickSubtitle(links = []) {
  return (
    links.find((s) => /^spa/i.test(s.language)) ||
    links.find((s) => /^eng/i.test(s.language)) ||
    links[0] ||
    null
  );
}

/**
 * Consigue la transcripcion del original. Dos vias, en orden:
 *  1. Subtitulos autogenerados de TikTok — gratis, exactos y sin descargar
 *     nada. Es el camino bueno.
 *  2. URL directa del video, para que Deepgram lo transcriba. Solo aplica a
 *     Instagram: TikTok no expone downloadAddr salvo que se pague la
 *     descarga del video.
 */
export async function resolveSource(item) {
  let subtitles = item.subtitleLinks || [];
  let videoUrl = item.videoUrl || null;
  let costUsd = 0;

  // Si el item viene de una busqueda vieja (sin subtitleLinks) o no trae
  // nada usable, se re-consulta ese post puntual: 1 resultado.
  if (!subtitles.length && !videoUrl) {
    requireToken();
    try {
      if (item.platform === "tiktok") {
        const [raw] = await runApify(TIKTOK_ACTOR(), {
          postURLs: [item.url],
          resultsPerPage: 1,
          shouldDownloadVideos: false,
          shouldDownloadCovers: false,
          shouldDownloadSubtitles: false,
          shouldDownloadSlideshowImages: false,
        });
        subtitles = (raw?.videoMeta?.subtitleLinks || [])
          .filter((s) => s?.downloadLink)
          .map((s) => ({ language: s.language, url: s.downloadLink }));
        videoUrl = raw?.videoMeta?.downloadAddr || raw?.mediaUrls?.[0] || null;
        costUsd = COST_PER_1K.tiktok / 1000;
      } else {
        const [raw] = await runApify(IG_ACTOR(), {
          directUrls: [item.url],
          resultsType: "posts",
          resultsLimit: 1,
          addParentData: false,
        });
        videoUrl = raw?.videoUrl || null;
        costUsd = COST_PER_1K.instagram / 1000;
      }
    } catch (err) {
      return { transcript: "", videoUrl: null, costUsd: 0, error: err.message };
    }
  }

  // Via 1: subtitulos.
  const sub = pickSubtitle(subtitles);
  if (sub) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 20_000);
      const res = await fetch(sub.url, { signal: controller.signal });
      clearTimeout(timer);
      if (res.ok) {
        const texto = vttToText(await res.text());
        if (texto.length > 20) {
          return { transcript: texto, source: `Subtítulos de TikTok (${sub.language})`, videoUrl, costUsd };
        }
      }
    } catch (err) {
      console.error("[viral/discovery] no se pudo bajar el subtítulo:", err.message);
    }
  }

  // Via 2: queda el archivo de video para Deepgram (si lo hay).
  return { transcript: "", videoUrl, costUsd };
}
