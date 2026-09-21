// Hace legible un texto de la IA para alguien que no sabe de métricas:
//  - traduce jerga ("9.2% ER" → "9,2% de engagement", "29.7k de alcance" →
//    "29.700 personas alcanzadas", "CTA" → "llamado a la acción");
//  - resalta en negrilla cifras y nombres de temas/hooks;
//  - convierte IDs de publicaciones en su título, con enlace y portada al
//    pasar el cursor;
//  - subraya términos clave con una explicación al pasar el cursor.
import { useMemo } from "react";
import { Play } from "lucide-react";
import { postTitle, thumbOf, fmtK, views, likes, comments } from "../../lib/derived.js";

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const GLOSSARY = {
  engagement: "De cada 100 personas que vieron la publicación, cuántas reaccionaron (like, comentario, guardado o compartido).",
  alcance: "Cuántas personas distintas vieron la publicación.",
  guardados: "Veces que alguien guardó la publicación para volver a verla. Señal de que fue útil.",
  compartidos: "Veces que alguien la envió a otra persona. Señal de que quiso mostrarla.",
  hook: "Los primeros 3 segundos del video: la frase que hace que la gente se quede.",
  "llamado a la acción": "Lo que pides al final: guardar, compartir, comentar o seguir.",
  retención: "Cuánto tiempo la gente se queda viendo el video antes de deslizar.",
};
const GLOSSARY_RE = Object.keys(GLOSSARY).sort((a, b) => b.length - a.length).map(esc).join("|");

// Jerga → palabras. Se aplica antes de resaltar.
export function simplify(text = "") {
  return String(text)
    .replace(/(\d+(?:[.,]\d+)?)\s*%\s*(?:de\s+)?ER\b/gi, "$1% de engagement")
    .replace(/\bER\s+(?:de\s+)?(\d+(?:[.,]\d+)?)\s*%/gi, "engagement de $1%")
    .replace(/\((\d+(?:[.,]\d+)?)\s*%\s*ER\)/gi, "($1% de engagement)")
    .replace(/\bER\b/g, "engagement")
    .replace(/\bCTA\b/g, "llamado a la acción")
    .replace(/(\d+(?:[.,]\d+)?)\s*k\s+de\s+alcance/gi, (_, n) => `${Math.round(parseFloat(n.replace(",", ".")) * 1000).toLocaleString("es")} personas alcanzadas`)
    .replace(/(\d[\d.,]*)\s+de\s+alcance\b/gi, "$1 personas alcanzadas")
    .replace(/\balcance medio\b/gi, "alcance promedio")
    .replace(/\bmediana\b/gi, "promedio");
}

function PostChip({ post, id }) {
  if (!post) return <span className="text-slate-400">una publicación</span>;
  const img = thumbOf(post);
  return (
    <a href={post.permalink} target="_blank" rel="noreferrer" className="group relative inline-flex max-w-[220px] items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 align-baseline text-[0.92em] font-bold text-slate-800 no-underline hover:bg-ambar/20">
      <Play size={10} className="shrink-0 text-ambar-dark" fill="currentColor" />
      <span className="truncate">{postTitle(post, 34)}</span>
      {/* Portada al pasar el cursor */}
      <span className="pointer-events-none absolute left-0 top-full z-30 mt-1 hidden w-56 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl group-hover:block">
        <span className="block aspect-[4/5] w-full bg-gradient-to-br from-slate-700 to-slate-900">
          {img && <img src={img} alt="" className="h-full w-full object-cover" loading="lazy" />}
        </span>
        <span className="block p-2.5">
          <span className="line-clamp-2 text-xs font-bold leading-snug text-slate-900">{postTitle(post, 90)}</span>
          <span className="mt-1 block text-[10px] text-slate-500">
            {fmtK(views(post) || post.insights?.reach || 0)} vistas · {fmtK(likes(post))} likes · {fmtK(comments(post))} comentarios
            {post.engagementRate != null ? ` · ${String(post.engagementRate).replace(".", ",")}% engagement` : ""}
          </span>
        </span>
      </span>
    </a>
  );
}

function Term({ word }) {
  const def = GLOSSARY[word.toLowerCase()];
  return (
    <span className="group relative cursor-help border-b border-dotted border-slate-400">
      {word}
      <span className="pointer-events-none absolute left-1/2 top-full z-30 mt-1 hidden w-60 -translate-x-1/2 rounded-lg bg-carbon px-3 py-2 text-[11px] font-normal leading-snug text-white shadow-xl group-hover:block">{def}</span>
    </span>
  );
}

export default function Emphasis({ text, names = [], postsById = {}, className = "" }) {
  const parts = useMemo(() => {
    if (!text) return [];
    const nameAlt = names.filter(Boolean).sort((a, b) => b.length - a.length).map(esc).join("|");
    // IDs conocidos del reporte (los reales son numéricos; los del demo, "demo-0").
    const idAlt = Object.keys(postsById).map(esc).join("|");
    const re = new RegExp(
      `(${idAlt ? `${idAlt}|` : ""}\\b\\d{15,20}\\b|[+-]?\\d[\\d.,]*\\s?(?:%|x\\b|veces)|[+-]?\\d[\\d.,]*\\s(?:guardados|compartidos|comentarios|seguidores|posts|publicaciones|videos|episodios|personas alcanzadas)${nameAlt ? `|${nameAlt}` : ""}|\\b(?:${GLOSSARY_RE})\\b)`,
      "gi"
    );
    return simplify(text).split(re);
  }, [text, names, postsById]);

  return (
    <span className={className}>
      {parts.map((p, i) => {
        if (i % 2 === 0) return p;
        if (postsById[p] || /^\d{15,20}$/.test(p)) return <PostChip key={i} id={p} post={postsById[p]} />;
        if (GLOSSARY[p.toLowerCase()] && !/\d/.test(p)) return <Term key={i} word={p} />;
        return <strong key={i} className="font-extrabold text-slate-900">{p}</strong>;
      })}
    </span>
  );
}
