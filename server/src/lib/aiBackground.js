// ============================================================
//  Fondo decorativo generado con IA (gpt-image-1) para la portada de los
//  informes. IMPORTANTE: esto NUNCA dibuja datos reales (números, nombres,
//  porcentajes) — los modelos de imagen no son confiables para texto exacto
//  y podrían inventar una cifra distinta a la real. Solo genera textura/
//  atmósfera abstracta; los datos siempre se superponen después como texto
//  HTML normal, crocante y exacto.
// ============================================================

import OpenAI from "openai";

const STYLE_PROMPTS = {
  tech: "abstract digital technology background with glowing circuit lines, particles and data nodes, deep dramatic gradient, futuristic",
  gradient: "smooth abstract gradient waves, soft flowing color transitions, minimalist atmospheric background",
  geometric: "abstract geometric shapes and thin lines, modern minimalist composition, subtle depth and layers",
};

function buildPrompt(color, style) {
  const base = STYLE_PROMPTS[style] || STYLE_PROMPTS.tech;
  return (
    `${base}. Dominant color ${color} blended with deep navy and black tones. ` +
    `Professional corporate report cover background, high quality digital art, no visible subject or focal object. ` +
    `ABSOLUTELY NO text, no numbers, no letters, no words, no logos, no charts, no graphs, no UI elements, no icons, ` +
    `no watermarks — purely abstract atmospheric background, nothing readable anywhere in the image.`
  );
}

/** Genera un fondo decorativo. Devuelve un data URL (data:image/png;base64,...). */
export async function generateBackground({ color, style }) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    const err = new Error("Falta OPENAI_API_KEY en el .env — no se puede generar el fondo con IA.");
    err.status = 501;
    throw err;
  }
  const safeColor = /^#[0-9a-fA-F]{6}$/.test(color || "") ? color : "#202124";
  const client = new OpenAI({ apiKey });

  const res = await client.images.generate({
    model: "gpt-image-1",
    prompt: buildPrompt(safeColor, style),
    size: "1024x1024",
    quality: "medium",
  });

  const b64 = res.data?.[0]?.b64_json;
  if (!b64) {
    const err = new Error("OpenAI no devolvió una imagen.");
    err.status = 502;
    throw err;
  }
  return `data:image/png;base64,${b64}`;
}
