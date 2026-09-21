// Render mínimo de markdown (negritas, enlaces, títulos y listas) sin
// dependencias. Lo usan las respuestas conversacionales del copiloto y los
// mensajes guardados antes de que existieran las respuestas estructuradas.
function Inline({ text }) {
  const parts = text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\(https?:\/\/[^\s)]+\)|https?:\/\/[^\s)]+)/g);
  return parts.map((p, i) => {
    if (p.startsWith("**") && p.endsWith("**")) return <strong key={i} className="font-extrabold text-slate-900">{p.slice(2, -2)}</strong>;
    const md = p.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
    if (md) return <a key={i} href={md[2]} target="_blank" rel="noreferrer" className="font-semibold text-blue-600 underline decoration-blue-300 hover:decoration-blue-600">{md[1]}</a>;
    if (/^https?:\/\//.test(p)) return <a key={i} href={p} target="_blank" rel="noreferrer" className="break-all text-blue-600 underline">{p.replace(/^https?:\/\//, "").slice(0, 60)}</a>;
    return <span key={i}>{p}</span>;
  });
}

export default function Markdown({ text = "" }) {
  const blocks = [];
  let list = null;
  const flushList = (key) => {
    if (list?.length) {
      blocks.push(
        <ul key={`ul-${key}`} className="my-1.5 space-y-1 pl-4">
          {list.map((item, i) => <li key={i} className="list-disc marker:text-slate-400"><Inline text={item} /></li>)}
        </ul>
      );
    }
    list = null;
  };
  text.split("\n").forEach((line, i) => {
    const t = line.trim();
    if (/^#{1,4}\s/.test(t)) {
      flushList(i);
      blocks.push(<p key={i} className="mt-3 text-[15px] font-extrabold text-slate-900"><Inline text={t.replace(/^#{1,4}\s/, "")} /></p>);
    } else if (/^[-*•]\s/.test(t)) {
      (list ||= []).push(t.replace(/^[-*•]\s/, ""));
    } else if (/^\d+[.)]\s/.test(t)) {
      (list ||= []).push(t);
    } else if (t === "") {
      flushList(i);
    } else {
      flushList(i);
      blocks.push(<p key={i} className="my-1.5"><Inline text={t} /></p>);
    }
  });
  flushList("end");
  return <div className="text-[14px] leading-relaxed text-slate-700">{blocks}</div>;
}
