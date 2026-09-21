// Resalta en negrilla lo que importa dentro de un texto de la IA: cifras
// (61%, 2,8x, 4.112 compartidos) y los nombres de temas y hooks de la cuenta.
// Así un párrafo plano se lee de un vistazo sin cambiar lo que dice.
import { useMemo } from "react";

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export default function Emphasis({ text, names = [], className = "" }) {
  const parts = useMemo(() => {
    if (!text) return [];
    const nameAlt = names.filter(Boolean).sort((a, b) => b.length - a.length).map(esc).join("|");
    const re = new RegExp(
      `([+-]?\\d[\\d.,]*\\s?(?:%|x\\b|veces)|[+-]?\\d[\\d.,]*\\s(?:guardados|compartidos|comentarios|seguidores|posts|publicaciones|videos|episodios)${nameAlt ? `|${nameAlt}` : ""})`,
      "gi"
    );
    return String(text).split(re);
  }, [text, names]);

  return (
    <span className={className}>
      {parts.map((p, i) => (i % 2 ? <strong key={i} className="font-extrabold text-slate-900">{p}</strong> : p))}
    </span>
  );
}
