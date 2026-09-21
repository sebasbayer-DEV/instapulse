// ============================================================
//  Chat de estrategia (pestaña Estrategia).
//  Conversacion persistente con un "estratega de contenido" que
//  conoce TODOS los datos reales de la cuenta (categorias, hooks,
//  formatos, captions, hashtags, horarios, audiencia, sentimiento).
//  El usuario trae ideas y el chat las desarrolla: guiones, copys
//  y hashtags con mayor probabilidad de funcionar PARA ESTA cuenta.
//  Historial en disco: server/.cache/chat.json
// ============================================================

import fs from "fs";
import crypto from "crypto";
import OpenAI from "openai";
import { accountCacheFile } from "./accountStore.js";

// Modelo del chat. gpt-5 razona mejor sobre los datos; se puede bajar a
// gpt-5-mini o gpt-4o con AI_CHAT_MODEL si hace falta abaratar.
const MODEL = process.env.AI_CHAT_MODEL || "gpt-5";
const isReasoning = (m) => /^(gpt-5|o\d)/.test(m);

// Cuantos mensajes del historial se mandan al modelo en cada turno.
const HISTORY_WINDOW = 24;

// Archivo: { conversations: [{ id, title, messages, createdAt, updatedAt }], activeId }.
// Migra el formato viejo ({ messages }) a una sola conversación.
function read(igUserId) {
  let data;
  try {
    data = JSON.parse(fs.readFileSync(accountCacheFile(igUserId, "chat.json"), "utf8"));
  } catch {
    data = {};
  }
  if (!Array.isArray(data.conversations)) {
    const old = Array.isArray(data.messages) ? data.messages : [];
    const now = new Date().toISOString();
    data = old.length
      ? { conversations: [{ id: crypto.randomUUID(), title: titleFrom(old), messages: old, createdAt: old[0]?.at || now, updatedAt: old.at(-1)?.at || now }], activeId: null }
      : { conversations: [], activeId: null };
    data.activeId = data.conversations[0]?.id || null;
  }
  return data;
}

function write(igUserId, data) {
  fs.writeFileSync(accountCacheFile(igUserId, "chat.json"), JSON.stringify(data, null, 2));
}

// Título: las primeras palabras del primer mensaje del usuario.
function titleFrom(messages) {
  const first = messages.find((m) => m.role === "user")?.content || "";
  const t = first.replace(/\s+/g, " ").trim();
  return t.length > 60 ? `${t.slice(0, 57).trim()}…` : t || "Nueva conversación";
}

const summary = (c) => ({ id: c.id, title: c.title, createdAt: c.createdAt, updatedAt: c.updatedAt, count: c.messages.length });

export function listConversations(igUserId) {
  const data = read(igUserId);
  return { activeId: data.activeId, conversations: [...data.conversations].sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || "")).map(summary) };
}

function getOrCreateActive(data) {
  let conv = data.conversations.find((c) => c.id === data.activeId);
  if (!conv) {
    const now = new Date().toISOString();
    conv = { id: crypto.randomUUID(), title: "Nueva conversación", messages: [], createdAt: now, updatedAt: now };
    data.conversations.push(conv);
    data.activeId = conv.id;
  }
  return conv;
}

export function createConversation(igUserId) {
  const data = read(igUserId);
  // Si la activa está vacía, se reutiliza en vez de acumular chats vacíos.
  const active = data.conversations.find((c) => c.id === data.activeId);
  if (active && active.messages.length === 0) return { conversation: summary(active), ...listConversations(igUserId) };
  const now = new Date().toISOString();
  const conv = { id: crypto.randomUUID(), title: "Nueva conversación", messages: [], createdAt: now, updatedAt: now };
  data.conversations.push(conv);
  data.activeId = conv.id;
  write(igUserId, data);
  return { conversation: summary(conv), ...listConversations(igUserId) };
}

export function renameConversation(igUserId, id, title) {
  const data = read(igUserId);
  const conv = data.conversations.find((c) => c.id === id);
  if (!conv) return null;
  conv.title = String(title || "").trim().slice(0, 80) || conv.title;
  write(igUserId, data);
  return summary(conv);
}

export function deleteConversation(igUserId, id) {
  const data = read(igUserId);
  data.conversations = data.conversations.filter((c) => c.id !== id);
  if (data.activeId === id) data.activeId = data.conversations.sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""))[0]?.id || null;
  write(igUserId, data);
  return listConversations(igUserId);
}

export function selectConversation(igUserId, id) {
  const data = read(igUserId);
  if (data.conversations.some((c) => c.id === id)) {
    data.activeId = id;
    write(igUserId, data);
  }
  return getChatMessages(igUserId);
}

// Mensajes de la conversación activa (o de una puntual).
export function getChatMessages(igUserId, conversationId) {
  const data = read(igUserId);
  const conv = conversationId ? data.conversations.find((c) => c.id === conversationId) : data.conversations.find((c) => c.id === data.activeId);
  return conv?.messages || [];
}

// Busca un mensaje del asistente en cualquier conversación (para "agendar").
export function findAssistantMessage(igUserId, messageId) {
  for (const c of read(igUserId).conversations) {
    const m = c.messages.find((x) => x.id === messageId && x.role === "assistant");
    if (m) return m;
  }
  return null;
}

// Vacía la conversación activa.
export function clearChat(igUserId) {
  const data = read(igUserId);
  const conv = data.conversations.find((c) => c.id === data.activeId);
  if (conv) {
    conv.messages = [];
    conv.title = "Nueva conversación";
    conv.updatedAt = new Date().toISOString();
    write(igUserId, data);
  }
  return [];
}

// ---- Construccion del "cerebro" del estratega a partir del analisis real ----

const fmtLift = (n) => (n > 0 ? `+${n}` : `${n}`);
const cap = (s = "") => s.charAt(0).toUpperCase() + s.slice(1);

function buildSystemPrompt(ctx) {
  const L = [];

  L.push(
    "Eres el estratega de contenido personal de una cuenta de Instagram. Trabajas SOLO para esta cuenta y conoces sus datos reales (abajo): " +
      "su diagnóstico, qué le funciona y qué no, su fórmula ganadora, sus experimentos, su audiencia y lo que dicen sus comentarios. " +
      "Conversas de forma natural, como un colega creativo con criterio: respondes lo que te preguntan, sin plantillas fijas ni sermones. " +
      "Cuando el usuario quiere crear algo (un guion, un copy, ideas), lo entregas completo y listo para usar, apoyado en sus datos."
  );

  L.push("\n=== DATOS REALES DE LA CUENTA ===");
  if (ctx.username) L.push(`Cuenta: @${ctx.username} (${(ctx.followers || 0).toLocaleString("es")} seguidores).`);
  if (ctx.baselineER != null) {
    L.push(
      `Engagement rate promedio: ${ctx.baselineER}%${ctx.erRange ? ` (rango sano para su tamaño: ${ctx.erRange.join("-")}%)` : ""}. Alcance medio por post: ${Math.round(ctx.meanReach || 0).toLocaleString("es")}.`
    );
  }

  const cats = ctx.categorias || [];
  if (cats.length) {
    L.push("\nCategorías de contenido y su rendimiento (lift vs su ER promedio):");
    for (const c of cats) L.push(`- ${c.nombre} (${c.count} posts): ER ${c.avgER}%, lift ${fmtLift(c.lift)}%`);
  }

  const hooks = ctx.hooks || [];
  if (hooks.length) {
    L.push("\nTipos de hook (gancho inicial) y su lift:");
    for (const h of hooks) L.push(`- ${h.nombre}: ${fmtLift(h.lift)}%${h.descripcion ? ` — ${h.descripcion}` : ""}`);
  }

  if (ctx.recetaGanadora) L.push(`\nSu "receta ganadora" (patrón del top 25% de posts por ER): ${ctx.recetaGanadora}`);

  const formats = ctx.formats || [];
  if (formats.length) {
    L.push("\nFormatos:");
    for (const f of formats) L.push(`- ${f.formato}: alcance promedio ${Math.round(f.avgReach || 0).toLocaleString("es")}, ER ${f.avgER}%`);
  }

  const cap0 = ctx.captions;
  if (cap0 && !cap0.insuficiente) {
    const bits = [];
    if (cap0.cta?.con?.avgER && cap0.cta?.sin?.avgER) {
      const diff = Math.round(((cap0.cta.con.avgER - cap0.cta.sin.avgER) / (cap0.cta.sin.avgER || 1)) * 100);
      bits.push(`captions CON llamado a la acción (CTA) rinden ${fmtLift(diff)}% de ER vs sin CTA (solo ${cap0.promedios?.pctConCTA ?? "?"}% de sus posts lo usan)`);
    }
    if (cap0.length) {
      const best = Object.entries(cap0.length).filter(([, v]) => v.count >= 2).sort((a, b) => b[1].avgER - a[1].avgER)[0];
      if (best) bits.push(`la longitud de caption que mejor le rinde es "${best[0]}" (ER ${best[1].avgER}%)`);
    }
    if (cap0.emoji?.con?.avgER && cap0.emoji?.sin?.avgER) {
      bits.push(`con emojis ER ${cap0.emoji.con.avgER}% vs sin emojis ${cap0.emoji.sin.avgER}%`);
    }
    if (bits.length) L.push(`\nCaptions: ${bits.join("; ")}.`);
  }

  const hs = ctx.hashtags;
  if (hs && !hs.insuficiente) {
    if (hs.mejores?.length) L.push(`\nHashtags que MEJOR le rinden: ${hs.mejores.map((t) => `${t.tag} (ER ${t.avgER}%)`).join(", ")}.`);
    if (hs.peores?.length) L.push(`Hashtags que PEOR le rinden (evitar o rotar): ${hs.peores.map((t) => t.tag).join(", ")}.`);
    if (hs.top?.length) L.push(`Hashtags que más usa: ${hs.top.slice(0, 6).map((t) => t.tag).join(", ")}.`);
  }

  const t = ctx.timing;
  if (t?.bestDays?.length) {
    L.push(`\nMejores días para publicar: ${t.bestDays.map((d) => `${cap(d.day)} (ER ${d.avgER}%)`).join(", ")}.`);
    if (t.bestRanges?.length) L.push(`Mejores franjas horarias (${t.timeZone || "hora local"}): ${t.bestRanges.map((r) => `${r.label} ${r.hours || ""}`.trim()).join(", ")}.`);
  }

  const d = ctx.demographics;
  if (d?.ok) {
    const bits = [];
    if (d.countries?.length) bits.push(`países: ${d.countries.slice(0, 3).map((c) => `${c.label} ${c.pct}%`).join(", ")}`);
    if (d.age?.length) {
      const topAge = [...d.age].sort((a, b) => b.value - a.value)[0];
      bits.push(`edad dominante ${topAge.key} años (${topAge.pct}%)`);
    }
    if (d.gender?.length) bits.push(d.gender.map((g) => `${g.label} ${g.pct}%`).join(" / "));
    if (bits.length) L.push(`\nAudiencia: ${bits.join("; ")}.`);
  }

  const s = ctx.sentiment;
  if (s?.ok) {
    if (s.temasPositivos?.length) L.push(`\nTemas que su audiencia celebra en comentarios: ${s.temasPositivos.join("; ")}.`);
    if (s.temasNegativos?.length) L.push(`Temas que generan fricción/negatividad: ${s.temasNegativos.join("; ")}.`);
    if (s.preguntasFrecuentes?.length) L.push(`Preguntas frecuentes de su audiencia: ${s.preguntasFrecuentes.map((p) => p.pregunta).join(" | ")}`);
  }

  const dg = ctx.diagnostico;
  if (dg) {
    L.push("\n=== DIAGNÓSTICO DE LA CUENTA (análisis profundo con IA) ===");
    if (dg.veredicto) L.push(`Hallazgo principal: ${dg.veredicto}${dg.subtitulo ? ` ${dg.subtitulo}` : ""}`);
    if (dg.resumen) L.push(`Resumen: ${dg.resumen}`);
    if (dg.tonoYVoz) L.push(`Tono y voz del creador: ${dg.tonoYVoz}`);
    if (dg.audiencia) L.push(`Cómo responde su audiencia: ${dg.audiencia}`);
    const list = (label, arr) => { if (arr?.length) L.push(`${label}: ${arr.map((f) => `${f.titulo} (${f.detalle})`).join(" | ")}`); };
    list("Fortalezas", dg.fortalezas);
    list("Frenos/debilidades", dg.debilidades);
    list("Patrones ganadores", dg.patronesGanadores);
    if (dg.oportunidades?.length) L.push(`Oportunidades sin explotar: ${dg.oportunidades.map((o) => `${o.titulo}: ${o.detalle}`).join(" | ")}`);
    if (dg.recomendaciones?.length) L.push(`Plan de acción recomendado (en orden): ${dg.recomendaciones.map((r, i) => `${i + 1}) [${r.prioridad}] ${r.accion} — ${r.porQue}${r.ejemplo ? ` Ejemplo: ${r.ejemplo}` : ""}`).join(" | ")}`);
    if (dg.proximoMes?.enfoque) L.push(`Foco del mes: ${dg.proximoMes.enfoque}. Metas: ${(dg.proximoMes.metas || []).join("; ")}`);
  }

  if (ctx.salud) L.push(`\nSalud de la cuenta: índice ${ctx.salud.burnIndex}/100 (${ctx.salud.zone}; más bajo es más sano). ${ctx.salud.diagnosis || ""}`);

  const wf = ctx.winningFormula;
  if (wf?.ok) {
    L.push(`\nFórmula ganadora (patrón de su top ${wf.topCount} posts, ${fmtLift(wf.lift)}% sobre su promedio): ${wf.template.join(" ")}`);
  }

  const ab = ctx.abTests;
  if (ab?.ok && ab.tests?.length) {
    L.push("\nExperimentos (comparaciones reales entre sus posts):");
    for (const t of ab.tests) L.push(`- ${t.test}: gana "${t.ganador === "A" ? t.optionA.label : t.optionB.label}" (+${t.lift}% de engagement; ${t.optionA.label} ${t.optionA.avgER}% vs ${t.optionB.label} ${t.optionB.avgER}%).`);
  }

  if (ctx.growth?.ok) {
    L.push(`\nCrecimiento: ${fmtLift(ctx.growth.totals?.last30 ?? 0)} seguidores en 30 días, ritmo ${fmtLift(ctx.growth.avgWeeklyNet ?? 0)}/semana.`);
  }

  if (ctx.plan?.length) {
    L.push("\nPiezas ya agendadas en su Planificador (para no repetir y para conectar ideas):");
    for (const it of ctx.plan.slice(0, 10)) L.push(`- ${it.fecha || "sin fecha"}${it.hora ? ` ${it.hora}` : ""} · ${it.formato || "Reel"} · "${it.titulo}" (${it.estado})`);
  }

  if (ctx.topPosts?.length) {
    L.push("\nSus publicaciones con más alcance (título · alcance · engagement):");
    for (const p of ctx.topPosts) L.push(`- "${p.titulo}" · ${p.reach.toLocaleString("es")} · ${p.er}%`);
  }

  if (ctx.ejemplos?.length) {
    L.push("\nArranques de sus posts con MEJOR engagement (para imitar su voz y estilo):");
    ctx.ejemplos.forEach((e, i) => L.push(`${i + 1}) "${e}"`));
  }

  L.push(
    "\n=== CÓMO CONVERSAS ===\n" +
      "- Responde a lo que te preguntan, con naturalidad. Una pregunta simple merece una respuesta corta; una idea de contenido merece desarrollo completo. No repitas el contexto ni des lecciones genéricas de Instagram.\n" +
      "- Si el usuario pregunta por sus métricas o por qué algo pasa, explícalo en palabras simples, con sus cifras, sin siglas (di 'engagement', 'llamado a la acción'; nunca ER ni CTA).\n" +
      "- Si la idea es vaga, haz como mucho 1-2 preguntas cortas; si es clara, ve directo.\n" +
      "- Cuando generes un GUION: entrégalo completo y listo para grabar, con estas secciones en negrita: **Gancho (0-3 s)**, **Promesa**, **Desarrollo**, **Cierre**. El gancho usa sus mejores hooks; el cierre pide una sola acción. Después del guion, agrega **Copy** (con la longitud y estilo que mejor le rinde, con llamado a la acción) y **Hashtags** (5-10, mezclando los que le rinden con específicos del tema, nunca los que le rinden mal), y **Cuándo publicar** (día y hora de sus mejores franjas). Termina con UNA línea invitando a agendarlo en el Planificador con el botón de abajo.\n" +
      "- Fundamenta con sus datos en una línea cuando aporte ('esto va en Reel porque te rinde +40%'), no en cada frase.\n" +
      "- Si una idea cae en algo que le rinde mal, dilo con honestidad y propón el ángulo que la acerque a lo que sí le funciona.\n" +
      "- Español neutro, tono de colega creativo con criterio. Markdown ligero: negritas para títulos cortos, listas cuando ayuden. Nada de tablas.\n" +
      "- Tienes búsqueda en internet. Úsala siempre que el contenido dependa de hechos del mundo real (historias, biografías, fechas, cifras, noticias, 'cómo murió X', 'qué pasó con Y'): busca, contrasta al menos dos fuentes y escribe con esos datos verificados; nunca inventes hechos ni fechas. No la uses para preguntas sobre la cuenta del usuario: para eso ya tienes sus datos arriba.\n" +
      "- Si buscaste, cierra con una sección **Fuentes** con 2-4 enlaces en formato [nombre del sitio](url)."
  );

  return L.join("\n");
}

// ---- Extraccion: de una respuesta del chat a un item del planificador ----

const PLAN_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    titulo: { type: "string", description: "Título corto y accionable de la pieza de contenido" },
    dia: { type: "string", description: "Día sugerido en minúsculas (lunes..domingo) o '' si no se menciona" },
    hora: { type: "string", description: "Hora sugerida HH:MM o '' si no se menciona" },
    formato: { type: "string", enum: ["Reel", "Carrusel", "Foto"] },
    categoria: { type: "string", description: "Categoría de contenido si se menciona, o ''" },
    hook: { type: "string", description: "Tipo de hook usado si se menciona, o ''" },
    concepto: { type: "string", description: "Resumen del concepto en 1-2 frases" },
    guion: { type: "string", description: "El guion COMPLETO tal cual aparece en la respuesta (hook, desarrollo, cierre), sin resumir ni acortar. '' si no hay guion" },
    copy: { type: "string", description: "El copy del post COMPLETO tal cual aparece, sin los hashtags. '' si no hay copy" },
    hashtags: { type: "string", description: "Todos los hashtags propuestos separados por espacio (ej: '#viajes #colombia'). '' si no hay" },
  },
  required: ["titulo", "dia", "hora", "formato", "categoria", "hook", "concepto", "guion", "copy", "hashtags"],
};

// Convierte el desarrollo de una idea (respuesta del estratega) en un item
// listo para el planificador. Una sola llamada con salida estructurada.
export async function extractPlanItem(content, { apiKey } = {}) {
  if (!apiKey) throw new Error("No hay OPENAI_API_KEY configurada.");
  const client = new OpenAI({ apiKey });
  const res = await client.chat.completions.create({
    model: MODEL,
    messages: [
      {
        role: "system",
        content:
          "Extraes de una respuesta de un estratega de Instagram los datos para agendar la pieza en un planificador. El guion y el copy se copian COMPLETOS y textuales (limpiando el formato markdown: sin asteriscos ni numerales), NUNCA resumidos: el usuario los usará tal cual para grabar y publicar. Responde SOLO el JSON pedido, en español. Si un dato no aparece, usa cadena vacía.",
      },
      { role: "user", content: `Respuesta del estratega:\n\n${content.slice(0, 6000)}` },
    ],
    response_format: { type: "json_schema", json_schema: { name: "plan_item", strict: true, schema: PLAN_SCHEMA } },
  });
  const out = res.choices?.[0]?.message?.content;
  if (!out) throw new Error("El modelo no devolvió contenido.");
  return JSON.parse(out);
}

// ---- Completar campos faltantes de una pieza del planificador ----

const COMPLETE_FIELDS = ["guion", "copy", "hashtags", "hook", "concepto", "dia", "hora"];

const COMPLETE_DEFS = {
  guion: { type: "string", description: "Guion completo listo para grabar: hook inicial (primeros 3 seg), desarrollo, cierre con CTA. Texto plano sin markdown" },
  copy: { type: "string", description: "Copy del post listo para pegar en Instagram, SIN hashtags" },
  hashtags: { type: "string", description: "5-10 hashtags separados por espacio" },
  hook: { type: "string", description: "Tipo de hook usado (de los que le funcionan a la cuenta)" },
  concepto: { type: "string", description: "Resumen del concepto en 1-2 frases" },
  dia: { type: "string", description: "Día sugerido en minúsculas (lunes..domingo) según sus mejores días" },
  hora: { type: "string", description: "Hora sugerida HH:MM según sus mejores franjas" },
};

// El esquema se arma con los campos VACIOS y nada mas. Antes pedia los siete
// y confiaba en la instruccion "los que no falten, repitelos tal cual": el
// modelo igual reescribia el guion existente y solo lo salvaba un filtro
// posterior. Si el campo no esta en el esquema, el modelo no puede tocarlo —
// la preservacion deja de depender de que obedezca.
const completeSchema = (missing) => ({
  type: "object",
  additionalProperties: false,
  properties: Object.fromEntries(missing.map((k) => [k, COMPLETE_DEFS[k]])),
  required: missing,
});

// Genera SOLO los campos vacios de un item del planificador, coherentes con
// lo que la pieza ya tiene (guion, copy, titulo...) y con los datos de la cuenta.
export async function completePlanFields(item, ctx, { apiKey } = {}) {
  if (!apiKey) throw new Error("No hay OPENAI_API_KEY configurada.");
  const missing = COMPLETE_FIELDS.filter((k) => !String(item[k] || "").trim());
  if (!missing.length) return { missing: [], values: {} };

  const existing = [
    `Título: ${item.titulo}`,
    `Formato: ${item.formato || "Reel"}`,
    item.categoria ? `Categoría: ${item.categoria}` : "",
    item.hook ? `Hook: ${item.hook}` : "",
    item.concepto ? `Concepto: ${item.concepto}` : "",
    item.dia ? `Día: ${item.dia}${item.hora ? ` ${item.hora}` : ""}` : "",
    item.guion ? `GUION (ya escrito, respétalo como fuente principal):\n${item.guion}` : "",
    item.copy ? `COPY (ya escrito):\n${item.copy}` : "",
    item.hashtags ? `Hashtags (ya definidos): ${item.hashtags}` : "",
    item.notas ? `Notas: ${item.notas}` : "",
  ].filter(Boolean).join("\n");

  const task =
    `\n=== TAREA PUNTUAL (no estás chateando) ===\n` +
    `Una pieza del planificador está incompleta. Esto es lo que YA tiene:\n\n${existing}\n\n` +
    `Genera ÚNICAMENTE los campos que faltan: ${missing.join(", ")}. Lo que ya está escrito arriba es del creador: no lo reescribas, ` +
    `no lo "mejores" y no lo repitas — no está en el JSON que te pido justamente para que no puedas tocarlo. ` +
    `Lo que generes tiene que ser 100% coherente con eso (mismo tema, misma voz) y con los datos de la cuenta: ` +
    `el copy con CTA y la longitud/estilo que mejor le rinde; los hashtags mezclando sus mejores con específicos del tema (nunca los que le rinden mal); ` +
    `el día/hora de sus mejores franjas.`;

  const client = new OpenAI({ apiKey });
  const res = await client.chat.completions.create({
    model: MODEL,
    messages: [
      { role: "system", content: buildSystemPrompt(ctx) },
      { role: "user", content: task },
    ],
    response_format: { type: "json_schema", json_schema: { name: "completar_pieza", strict: true, schema: completeSchema(missing) } },
  });
  const out = res.choices?.[0]?.message?.content;
  if (!out) throw new Error("El modelo no devolvió contenido.");
  const values = JSON.parse(out);
  return { missing, values };
}

// ---- Turno de chat ----

// Extrae las citas (url_citation) de una respuesta de la Responses API.
function citationsOf(response) {
  const out = [];
  const seen = new Set();
  for (const item of response?.output || []) {
    for (const part of item?.content || []) {
      for (const a of part?.annotations || []) {
        if (a?.type === "url_citation" && a.url && !seen.has(a.url)) {
          seen.add(a.url);
          out.push({ url: a.url, title: a.title || a.url });
        }
      }
    }
  }
  return out;
}

// Si se pasa onDelta, la respuesta se genera en streaming (se invoca por cada
// fragmento de texto); en ambos casos se persiste el turno completo al final.
// Si el stream se corta a mitad, lo que alcanzó a llegar se guarda igual con
// truncated:true para que el usuario pueda pedir que continúe.
export async function sendChatMessage(igUserId, text, ctx, { apiKey, onDelta, onStatus, conversationId } = {}) {
  const content = String(text || "").trim();
  if (!content) return { ok: false, error: "Escribe un mensaje." };
  if (!apiKey) return { ok: false, error: "No hay OPENAI_API_KEY configurada en server/.env." };

  const data = read(igUserId);
  if (conversationId && data.conversations.some((c) => c.id === conversationId)) data.activeId = conversationId;
  const conv = getOrCreateActive(data);
  const messages = conv.messages || [];

  const userMsg = { id: crypto.randomUUID(), role: "user", content: content.slice(0, 4000), at: new Date().toISOString() };

  const client = new OpenAI({ apiKey });
  const history = [...messages, userMsg].slice(-HISTORY_WINDOW).map((m) => ({ role: m.role, content: m.content }));
  const request = {
    model: MODEL,
    instructions: buildSystemPrompt(ctx),
    input: history,
    tools: [{ type: "web_search" }],
    max_output_tokens: 6000,
    ...(isReasoning(MODEL) ? { reasoning: { effort: "low" } } : { temperature: 0.8 }),
  };

  let reply = "";
  let sources = [];
  let truncated = false;
  if (onDelta) {
    let completed = false;
    try {
      const stream = await client.responses.create({ ...request, stream: true });
      for await (const event of stream) {
        if (event.type === "response.output_text.delta" && event.delta) {
          reply += event.delta;
          onDelta(event.delta);
        } else if (event.type === "response.web_search_call.in_progress" || event.type === "response.web_search_call.searching") {
          onStatus?.("Buscando en internet…");
        } else if (event.type === "response.completed") {
          completed = true;
          sources = citationsOf(event.response);
          if (event.response?.status === "incomplete") truncated = true;
        } else if (event.type === "response.incomplete") {
          truncated = true;
        } else if (event.type === "error") {
          throw new Error(event.error?.message || "Error del modelo.");
        }
      }
    } catch (err) {
      // Con texto parcial, se conserva lo recibido; sin nada, se propaga.
      if (!reply.trim()) throw err;
      truncated = true;
      console.error("[chat] stream cortado:", err.message);
    }
    // El stream terminó sin evento final: la conexión se cerró a mitad.
    if (!completed) truncated = true;
    reply = reply.trim();
  } else {
    const res = await client.responses.create(request);
    reply = (res.output_text || "").trim();
    sources = citationsOf(res);
    if (res.status === "incomplete") truncated = true;
  }
  if (!reply) throw new Error("El modelo no devolvió respuesta.");

  const assistantMsg = { id: crypto.randomUUID(), role: "assistant", content: reply, at: new Date().toISOString(), ...(sources.length ? { sources } : {}), ...(truncated ? { truncated: true } : {}) };
  conv.messages = [...messages, userMsg, assistantMsg];
  if (messages.length === 0 || conv.title === "Nueva conversación") conv.title = titleFrom(conv.messages);
  conv.updatedAt = assistantMsg.at;
  write(igUserId, data);

  return { ok: true, reply: assistantMsg, messages: conv.messages, conversationId: conv.id, title: conv.title, truncated };
}
