// ============================================================
//  VIRAL RADAR — Orquestador de la busqueda.
//
//  Une las piezas en un solo pipeline:
//    termino -> variantes por idioma -> ingesta (Apify) -> filtros duros
//    -> deduplicacion -> score de compatibilidad (IA) -> ranking
//    -> clusteres de tendencias.
//
//  Todo el resultado se cachea 24h contra el hash de los parametros de
//  busqueda: repetir la misma busqueda el mismo dia sale gratis. El usuario
//  puede forzar con `refresh`, pero eso SI gasta creditos y la UI lo avisa.
// ============================================================

import crypto from "crypto";
import { cacheGet, cacheSet } from "../cache.js";
import { expandTerm, LANGS, DEFAULT_LANGS, countryFor } from "./translate.js";
import { discover, estimateCost, explicarErrorProveedor, getApifyBalance, invalidarSaldo } from "../../services/viralDiscovery.js";
import { applyFilters, dedupe, rank, PISO_DEFAULT, UMBRAL_VIRAL } from "./score.js";
import { scoreFit } from "./fit.js";
import { buildTrends } from "./trends.js";
import { checkBudget, recordUsage, acquireLock, releaseLock, costoRealPorResultado, MODES } from "./usage.js";
import { markSeen, recordSeen } from "./seen.js";
import { getIdeas } from "./library.js";

/**
 * Aplica el estado "ya lo vi" / "ya lo adapté" a un resultado.
 *
 * Se hace al RESPONDER y no al guardar: asi un resultado cacheado refleja
 * lo que paso despues de la busqueda (por ejemplo, que ya adaptaste tres
 * de esos videos) en vez de congelar el estado del momento.
 */
function conEstado(igUserId, payload, { registrar = false } = {}) {
  const adaptados = new Set(getIdeas(igUserId).map((i) => i.source?.id).filter(Boolean));
  const { items, nuevos, yaVistos } = markSeen(igUserId, payload.items || []);

  const conMarcas = items.map((it) => ({ ...it, yaAdaptado: adaptados.has(it.id) }));
  if (registrar && conMarcas.length) recordSeen(igUserId, conMarcas);

  return { ...payload, items: conMarcas, seen: { nuevos, yaVistos, adaptados: conMarcas.filter((i) => i.yaAdaptado).length } };
}

// El cache de una busqueda NO caduca solo. Antes vencia a las 24h y la
// siguiente vez que abrias la misma busqueda se volvia a pagar sin que
// nadie lo pidiera. Ahora la unica forma de re-consultar al proveedor es
// el boton "Actualizar" (refresh=1): el gasto siempre es una decision
// explicita del usuario. El año de TTL es solo higiene de disco.
const SEARCH_TTL_MS = 365 * 24 * 60 * 60 * 1000;

const ALL_LANGS = LANGS.map((l) => l.code);
const PLATFORMS = ["instagram", "tiktok"];

// Por defecto SOLO TikTok. Medido contra los actores reales (2026-08-01):
// el scraper de hashtags de Instagram devuelve el feed RECIENTE y casi
// puro fotos/carruseles — 15 de 15 resultados para #ai fueron Image o
// Sidecar, sin campo de reproducciones. Y la busqueda por hashtag del
// scraper general de Instagram responde "Empty or private data": Meta la
// cerro. O sea: hoy no hay forma de DESCUBRIR Reels virales por hashtag.
// Instagram queda disponible como opcion (el pipeline de adaptar funciona
// perfecto con URLs de Reels), pero encenderlo por defecto era quemar un
// tercio del presupuesto en fotos.
const DEFAULT_PLATFORMS = ["tiktok"];

// 90 dias por defecto (antes 30). TikTok devuelve la busqueda ordenada por
// RELEVANCIA, no por fecha: en una muestra real aparecieron videos de 2024
// y 2025 mezclados. Con ventana de 30 dias se descartaba casi todo lo que
// llegaba. Y para copiar la ESTRUCTURA de un viral, uno de hace meses
// sirve igual — la velocidad (views/dia) ya penaliza lo viejo en el score.
const DEFAULT_DAYS = Number(process.env.VIRAL_DEFAULT_DAYS || 90);

// Tope de terminos simultaneos. Mas de 5 y cada uno se queda con una
// muestra tan chica que la busqueda deja de significar algo.
export const MAX_TERMS = Number(process.env.VIRAL_MAX_TERMS || 5);

/** Normaliza y valida los parametros que llegan del cliente. */
export function normalizeParams(q = {}) {
  // Acepta `terms` (varios) o `term` (uno solo, forma vieja y la que usa
  // cualquier integracion externa). Se normaliza siempre a una lista.
  const rawTerms = Array.isArray(q.terms) && q.terms.length ? q.terms : [q.term];
  // Dedup SIN distinguir mayusculas: "IA" e "ia" son la misma busqueda y
  // mandarlas dos veces seria pagar dos veces por lo mismo. Se conserva la
  // grafia con la que el usuario lo escribio primero.
  const terms = [];
  for (const raw of rawTerms) {
    const t = String(raw || "").trim().replace(/\s+/g, " ").slice(0, 120);
    if (!t || terms.length >= MAX_TERMS) continue;
    if (!terms.some((x) => x.toLowerCase() === t.toLowerCase())) terms.push(t);
  }
  const term = terms[0] || "";

  const langs = Array.isArray(q.langs) && q.langs.length
    ? q.langs.filter((l) => ALL_LANGS.includes(l))
    : DEFAULT_LANGS;

  // "hashtag" = como busca el usuario a mano (default). "frase" = busqueda
  // por texto: mediana de vistas mas alta pero mas ruido de cuentas chicas.
  const searchMode = q.searchMode === "frase" ? "frase" : "hashtag";

  const platforms = Array.isArray(q.platforms) && q.platforms.length
    ? q.platforms.filter((p) => PLATFORMS.includes(p))
    : DEFAULT_PLATFORMS;

  // days = 0 significa "cualquier fecha" (sin piso). Util porque TikTok
  // ordena por relevancia: los virales mas fuertes de un tema pueden tener
  // meses y siguen sirviendo como plantilla.
  const rawDays = q.days === 0 || q.days === "0" ? 0 : Number(q.days) || DEFAULT_DAYS;
  const days = rawDays === 0 ? 0 : Math.max(1, Math.min(365, rawDays));
  const since = days === 0 ? null : q.since || new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
  const until = q.until || null;

  // Presupuesto TOTAL de resultados a traer del proveedor. Es lo que el
  // usuario elige con los dos botones (normal / económica) y lo que se le
  // cobra: se paga por resultado devuelto.
  const mode = q.mode === "economico" ? "economico" : "normal";
  const budget = Math.max(5, Math.min(300, Number(q.budget) || MODES[mode]));

  const minViews = Math.max(0, Number(q.minViews) || PISO_DEFAULT);

  return {
    term, // el primero, por compatibilidad con integraciones viejas
    terms,
    langs: langs.length ? langs : DEFAULT_LANGS,
    platforms: platforms.length ? platforms : DEFAULT_PLATFORMS,
    days,
    since,
    until,
    searchMode,
    mode,
    budget,
    minViews,
  };
}

function cacheKey(igUserId, p) {
  // Los terminos se ordenan: buscar "ia, habitos" y "habitos, ia" es la
  // misma busqueda y tiene que pegarle al mismo cache.
  const terms = [...p.terms].map((t) => t.toLowerCase()).sort();
  const hash = crypto
    .createHash("sha256")
    .update(JSON.stringify([terms, p.langs, p.platforms, p.since?.slice(0, 10) || "any", p.until, p.budget, p.minViews, p.searchMode]))
    .digest("hex")
    .slice(0, 20);
  return `viral:${igUserId}:${hash}`;
}

/**
 * Costo estimado de una busqueda, para mostrarlo ANTES de gastarlo.
 * Si ya hay corridas medidas en esta cuenta, se usa el costo REAL por
 * resultado en vez de la tarifa de lista — que subestima bastante.
 */
export function quote(params, igUserId) {
  const p = normalizeParams(params);
  const est = estimateCost({ platforms: p.platforms, budget: p.budget });

  const tarifaReal = igUserId ? costoRealPorResultado(igUserId) : null;
  if (!tarifaReal) return { params: p, ...est, calibrado: false };

  return {
    params: p,
    ...est,
    usd: Number(((est.resultados / 1000) * tarifaReal).toFixed(3)),
    tarifaPor1k: tarifaReal,
    calibrado: true,
  };
}

/**
 * Corre la busqueda completa.
 * @returns resultado listo para la UI (o el cacheado, con `cached: true`)
 */
export async function search(igUserId, params, { openaiKey, refresh = false, soloCache = false, lang = "es" } = {}) {
  const p = normalizeParams(params);
  if (!p.terms.length) {
    const err = new Error("Escribí al menos una palabra clave, hashtag o tema para buscar.");
    err.status = 400;
    throw err;
  }

  const key = cacheKey(igUserId, p);
  if (!refresh) {
    const hit = cacheGet(key);
    // Desde cache NO se re-registra como visto: volver a abrir la misma
    // busqueda no deberia "gastar" la novedad de los videos.
    if (hit) return conEstado(igUserId, { ...hit, cached: true });
  }

  // Reabrir una busqueda guardada NUNCA puede terminar en un cobro
  // sorpresa: si el resultado ya no esta en cache, se dice y se corta. Que
  // vuelva a gastar es una decision del usuario, con el boton de siempre.
  if (soloCache) {
    const err = new Error(
      "Esa búsqueda ya no está en caché, así que traerla de nuevo le costaría al proveedor. " +
        "Apretá Buscar si querés volver a correrla."
    );
    err.status = 409;
    throw err;
  }

  const est = estimateCost({ platforms: p.platforms, budget: p.budget });
  const allowance = checkBudget(igUserId, est.resultados);
  if (!allowance.ok) {
    const err = new Error(allowance.reason);
    err.status = 429;
    throw err;
  }

  // Una busqueda a la vez por cuenta: el doble clic no dispara dos corridas.
  if (!acquireLock(igUserId)) {
    const err = new Error("Ya hay una búsqueda corriendo para esta cuenta. Esperá a que termine.");
    err.status = 409;
    throw err;
  }

  try {
    // 0) Saldo real del proveedor ANTES de tocar nada. Sin esto se lanzaban
    //    corridas condenadas: las primeras entraban, el credito se agotaba y
    //    las siguientes morian con 402 — pagando por una muestra incompleta.
    //    Se pide un 30% de colchon porque el costo real puede pasarse del
    //    estimado (el actor a veces devuelve algo mas de lo pedido).
    const saldoAntes = await getApifyBalance({ maxAgeMs: 0 });
    if (saldoAntes && saldoAntes.disponibleUsd < est.usd * 1.3) {
      const err = new Error(
        `No alcanza el crédito de Apify: quedan USD ${saldoAntes.disponibleUsd.toFixed(2)} y esta búsqueda cuesta ~USD ${est.usd.toFixed(2)}. ` +
          "No se lanzó nada (así no se paga por una búsqueda que quedaría a medias). Recargá en apify.com/settings/billing."
      );
      err.status = 402;
      throw err;
    }

    // 1) Variantes multi-idioma de CADA termino (en paralelo: son llamadas
    //    baratas y casi siempre salen del cache de 30 dias).
    const queries = await Promise.all(
      p.terms.map(async (term) => {
        const variants = await expandTerm(term, p.langs, { apiKey: openaiKey });
        // El pais desde el que se consulta cada idioma (proxy geo del actor).
        return { term, variants: variants.map((v) => ({ ...v, country: countryFor(v.lang) })) };
      })
    );

    // 2) Ingesta cruda por proveedor.
    const raw = await discover({
      platforms: p.platforms,
      queries,
      budget: p.budget,
      sinceIso: p.since,
      searchMode: p.searchMode,
    });

    // Si NINGUNA corrida del proveedor llego a ejecutarse, esto no es una
    // busqueda vacia: es una busqueda que fallo. Se levanta como error (y
    // NO se cachea) para que la UI no muestre "0 resultados" cuando lo que
    // pasa es que se acabo el credito o el token esta mal.
    if (raw.todoFallo) {
      const err = new Error(explicarErrorProveedor(raw.errores[0]));
      err.status = 502;
      throw err;
    }

    // 3) Filtros duros (piso de vistas, fechas, cuentas gigantes).
    const filtered = applyFilters(raw.items, {
      sinceIso: p.since,
      until: p.until,
      minViews: p.minViews,
    });

    // 4) Deduplicacion de trends reposteados.
    const deduped = dedupe(filtered.kept);

    // 5) Compatibilidad con el estilo del creador. Se puntuan como maximo
    //    120 videos: mas alla de eso el costo del modelo deja de compensar
    //    y ningun humano baja tanto en la lista.
    const toScore = [...deduped.items].sort((a, b) => b.viralScore - a.viralScore).slice(0, 120);
    const fit = await scoreFit(toScore, { apiKey: openaiKey, lang });

    // 6) Ranking final: compatibilidad x viralidad.
    const ranked = rank(toScore);

    // 7) Clusteres de tendencias.
    const trends = await buildTrends(ranked, { apiKey: openaiKey, lang });

    // Gasto REAL: se relee el consumo del proveedor y se registra la
    // diferencia. Si por lo que sea no se pudo leer, cae a la estimacion
    // por resultado. Y si no vino NADA, no se cobra nada: `costUsd` se
    // calcula sobre los resultados devueltos, asi que una corrida vacia
    // suma cero.
    invalidarSaldo();
    const saldoDespues = await getApifyBalance({ maxAgeMs: 0 });
    const gastoReal =
      saldoAntes && saldoDespues ? Math.max(0, saldoDespues.usadoUsd - saldoAntes.usadoUsd) : null;

    const usage = recordUsage(igUserId, {
      concepto: `Búsqueda ${p.terms.map((t) => `"${t}"`).join(" + ")} (${p.mode === "economico" ? "económica" : "normal"})`,
      usd: raw.rawCount ? (gastoReal ?? raw.costUsd) : 0,
      // Los perfiles de autor tambien se pagan por resultado: cuentan.
      results: raw.rawCount + (raw.profilesLooked || 0),
    });

    const payload = {
      ok: true,
      params: p,
      lang, // idioma de los textos de IA (la cache no se invalida por idioma)
      queries,
      items: ranked,
      trends,
      generatedAt: new Date().toISOString(),
      // El embudo es lo que justifica el gasto: se muestra tal cual en la UI.
      funnel: {
        traidos: raw.rawCount,
        // Cuántos de los que pasaron están entre el piso y el millón.
        bajoUmbral: filtered.bajoUmbral,
        umbral: UMBRAL_VIRAL,
        piso: p.minViews,
        porTermino: raw.porTermino || {},
        // Cuantos videos FINALES aporto cada termino: dice cual valio la pena.
        finalesPorTermino: ranked.reduce((acc, i) => {
          if (i.sourceTerm) acc[i.sourceTerm] = (acc[i.sourceTerm] || 0) + 1;
          return acc;
        }, {}),
        perfilesConsultados: raw.profilesLooked || 0,
        pasaronFiltros: filtered.kept.length,
        duplicadosUnificados: deduped.removed,
        finales: ranked.length,
        descartes: filtered.rejected,
      },
      cost: {
        estimadoUsd: est.usd,
        // `realUsd` es lo que Apify efectivamente cobró (delta medido en su
        // cuenta), no una estimación por resultado.
        realUsd: raw.rawCount ? (gastoReal ?? raw.costUsd) : 0,
        medido: gastoReal != null,
        desglose: est.breakdown,
      },
      saldo: saldoDespues,
      usage,
      warnings: [
        // Fallos parciales: algunas corridas anduvieron y otras no. La
        // muestra quedó más chica de lo que se pagó y hay que decirlo.
        raw.errores?.length
          ? `${raw.errores.length} de las consultas al proveedor fallaron — la muestra es más chica de lo pedido. ${explicarErrorProveedor(raw.errores[0])}`
          : null,
        // Instagram encendido: se avisa que su descubrimiento por hashtag
        // esta roto de origen, no que "no hubo suerte".
        p.platforms.includes("instagram")
          ? "Instagram está encendido, pero su búsqueda por hashtag sólo devuelve fotos y carruseles recientes (Meta cerró la búsqueda de Reels). Casi todo lo que traiga se descarta. Apagalo para que el presupuesto entero se vaya a TikTok."
          : null,
        // India: TikTok está prohibido ahí desde 2020.
        p.langs.includes("hi")
          ? "El hindi está activo, pero TikTok está prohibido en India desde 2020: lo que devuelve es diáspora y Nepal (mediana medida: 3k reproducciones). Para India la plataforma es Reels, y su búsqueda por hashtag está cerrada."
          : null,
        // Honestidad: con 20 resultados repartidos entre idiomas y redes, es
        // normal que NINGUNO supere el millon de vistas. El modo economico
        // sirve para probar que el circuito funciona, no para cazar virales.
        // Si TODO lo que sobrevivió está bajo el millón, conviene decirlo:
        // el lote es de "casi virales", no de virales.
        filtered.bajoUmbral > 0 && filtered.bajoUmbral === ranked.length
          ? `Ninguno de los ${ranked.length} videos llegó al millón de reproducciones — todos están entre ${p.minViews.toLocaleString("es-CO")} y 1M. Sirven como señal, pero son casos más chicos.`
          : null,
        p.mode === "economico" && ranked.length === 0
          ? `Modo económico: se trajeron ${raw.rawCount} resultados y ninguno superó el piso de ${p.minViews.toLocaleString("es-CO")} reproducciones. Es lo esperable con una muestra tan chica — sirve para verificar que el circuito funciona, no para encontrar virales.`
          : null,
        // El presupuesto se reparte entre términos × plataformas × idiomas.
        // Con demasiadas combinaciones cada consulta trae 1-2 videos y la
        // muestra deja de significar algo: mejor decirlo que devolver ruido.
        p.budget / (p.terms.length * p.platforms.length * p.langs.length) < 2
          ? `${p.terms.length} término(s) × ${p.platforms.length} red(es) × ${p.langs.length} idioma(s) reparten ${p.budget} resultados en muy pocos por consulta. Para una muestra más útil: menos idiomas, menos términos, o el modo normal.`
          : null,
        fit.ok ? null : fit.error,
        fit.hasExamples === false
          ? "estilo_sebas.md no tiene guiones cargados todavía: los scores y los guiones van a ser más genéricos."
          : null,
        trends.degraded ? "Las tendencias se agruparon sin IA (agrupado por etiqueta literal)." : null,
      ].filter(Boolean),
    };

    cacheSet(key, payload, SEARCH_TTL_MS);
    // Se cachea SIN las marcas y se registran los vistos recién ahora: es
    // una búsqueda nueva de verdad, así que estos videos pasan a "ya vistos"
    // para las próximas.
    return conEstado(igUserId, { ...payload, cached: false }, { registrar: true });
  } finally {
    releaseLock(igUserId);
  }
}

/** Recupera un video puntual de una busqueda cacheada (para la vista detalle / Adaptar). */
export function findCachedItem(igUserId, params, videoId) {
  const p = normalizeParams(params);
  const hit = cacheGet(cacheKey(igUserId, p));
  return hit?.items?.find((i) => i.id === videoId) || null;
}
