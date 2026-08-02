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

const MODEL = "gpt-4o";

// Cuantos mensajes del historial se mandan al modelo en cada turno.
const HISTORY_WINDOW = 24;

function read(igUserId) {
  try {
    return JSON.parse(fs.readFileSync(accountCacheFile(igUserId, "chat.json"), "utf8"));
  } catch {
    return { messages: [] };
  }
}

function write(igUserId, data) {
  fs.writeFileSync(accountCacheFile(igUserId, "chat.json"), JSON.stringify(data, null, 2));
}

export function getChatMessages(igUserId) {
  return read(igUserId).messages || [];
}

export function clearChat(igUserId) {
  write(igUserId, { messages: [] });
  return [];
}

// ---- Construccion del "cerebro" del estratega a partir del analisis real ----

const fmtLift = (n) => (n > 0 ? `+${n}` : `${n}`);
const cap = (s = "") => s.charAt(0).toUpperCase() + s.slice(1);

function buildSystemPrompt(ctx) {
  const L = [];

  L.push(
    "Eres el estratega de contenido personal de una cuenta de Instagram. Trabajas SOLO para esta cuenta y conoces sus datos reales de rendimiento (abajo). " +
      "El usuario te trae ideas de contenido para desarrollarlas JUNTOS: tu trabajo es convertirlas en guiones, copys y hashtags con la mayor probabilidad de funcionar para ESTA cuenta, siempre fundamentando tus decisiones en sus datos."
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
  if (d?.hasData) {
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

  if (ctx.ejemplos?.length) {
    L.push("\nArranques de sus posts con MEJOR engagement (para imitar su voz y estilo):");
    ctx.ejemplos.forEach((e, i) => L.push(`${i + 1}) "${e}"`));
  }

  L.push(
    "\n=== CÓMO TRABAJAS ===\n" +
      "1) El usuario te da una idea (a veces vaga). Si falta información clave (tema exacto, formato, objetivo), haz 1-2 preguntas cortas antes de desarrollar; si la idea es clara, desarrolla directo.\n" +
      "2) Al desarrollar una idea entrega, según lo que pida: GUION (estructura: gancho de los primeros 3 segundos usando sus mejores hooks, desarrollo por bloques, cierre con CTA), COPY del post (con la longitud y estilo que mejor le rinde, emojis si le funcionan, y SIEMPRE con CTA porque sus datos lo respaldan) y HASHTAGS (5-10: mezcla de los que históricamente le rinden + específicos del tema; nunca los que le rinden mal).\n" +
      "3) Fundamenta tus elecciones con SUS datos ('esto va en Reel porque...', 'este hook porque te rinde +X%'), en una línea, sin sermones.\n" +
      "4) Si la idea cae en una categoría que le rinde mal, dilo honestamente y propone un ángulo que la acerque a sus categorías ganadoras.\n" +
      "5) Aterriza siempre: día y hora sugerida de publicación según sus mejores franjas.\n" +
      "6) Responde SIEMPRE en español, tono cercano de colega creativo. Usa markdown ligero: títulos cortos en negrita, listas. Sé concreto y accionable; nada de teoría genérica de Instagram."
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

// Si se pasa onDelta, la respuesta se genera en streaming (se invoca por cada
// fragmento de texto); en ambos casos se persiste el turno completo al final.
export async function sendChatMessage(igUserId, text, ctx, { apiKey, onDelta } = {}) {
  const content = String(text || "").trim();
  if (!content) return { ok: false, error: "Escribe un mensaje." };
  if (!apiKey) return { ok: false, error: "No hay OPENAI_API_KEY configurada en server/.env." };

  const data = read(igUserId);
  const messages = data.messages || [];

  const userMsg = { id: crypto.randomUUID(), role: "user", content: content.slice(0, 4000), at: new Date().toISOString() };

  const client = new OpenAI({ apiKey });
  const history = [...messages, userMsg].slice(-HISTORY_WINDOW).map((m) => ({ role: m.role, content: m.content }));
  const request = {
    model: MODEL,
    temperature: 0.8,
    messages: [{ role: "system", content: buildSystemPrompt(ctx) }, ...history],
  };

  let reply = "";
  if (onDelta) {
    const stream = await client.chat.completions.create({ ...request, stream: true });
    for await (const chunk of stream) {
      const delta = chunk.choices?.[0]?.delta?.content || "";
      if (delta) {
        reply += delta;
        onDelta(delta);
      }
    }
    reply = reply.trim();
  } else {
    const res = await client.chat.completions.create(request);
    reply = res.choices?.[0]?.message?.content?.trim() || "";
  }
  if (!reply) throw new Error("El modelo no devolvió respuesta.");

  const assistantMsg = { id: crypto.randomUUID(), role: "assistant", content: reply, at: new Date().toISOString() };
  const next = [...messages, userMsg, assistantMsg];
  write(igUserId, { messages: next });

  return { ok: true, reply: assistantMsg, messages: next };
}
