// Extrae el "hook" real (la linea/frase con la que arranca el post) a partir
// del caption o, si no hay, de la transcripcion del video. Nada generado por
// IA: es texto literal de tus publicaciones.

function stripQuotes(text) {
  return text.replace(/^["'“”‘’]+|["'“”‘’]+$/g, "").trim();
}

export function hookExample(post) {
  const caption = (post.caption || "").trim();
  if (caption) {
    const firstLine = stripQuotes(caption.split(/\n+/)[0]);
    if (firstLine) return { text: firstLine, source: "caption" };
  }

  const transcript = (post.transcript || "").trim();
  if (transcript) {
    const match = transcript.match(/^.*?[.!?](?=\s|$)/);
    const sentence = stripQuotes(match ? match[0] : transcript.slice(0, 140));
    if (sentence) return { text: sentence, source: "transcript" };
  }

  return null;
}

// Hasta `limit` ejemplos (uno por post), priorizando los posts con mejor ER,
// sin repetir el mismo texto.
export function hookExamples(posts, limit = 3) {
  const seen = new Set();
  const out = [];
  for (const post of posts) {
    const ex = hookExample(post);
    if (!ex || seen.has(ex.text)) continue;
    seen.add(ex.text);
    out.push({ ...ex, post });
    if (out.length >= limit) break;
  }
  return out;
}
