// Tab "Notas": notas internas persistentes sobre esta publicacion.
import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { getPostNotes, addPostNote, deletePostNote } from "../../lib/api.js";
import { tx, locale } from "../../lib/i18n.js";

export default function PostNotesTab({ post }) {
  const [notes, setNotes] = useState([]);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    getPostNotes(post.id).then((n) => active && (setNotes(n), setLoading(false)));
    return () => { active = false; };
  }, [post.id]);

  const add = async () => {
    if (!text.trim()) return;
    setSaving(true);
    try {
      setNotes(await addPostNote(post.id, text.trim()));
      setText("");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id) => setNotes(await deletePostNote(post.id, id));

  return (
    <div className="space-y-4">
      <div className="flex items-end gap-2">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={2}
          placeholder={tx("Agregar una nota sobre esta publicación…", "Add a note about this post…")}
          className="w-full flex-1 resize-y rounded-lg border border-slate-300 bg-slate-100 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500"
        />
        <button
          onClick={add}
          disabled={saving || !text.trim()}
          className="shrink-0 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white hover:bg-accent-dark disabled:opacity-40"
        >
          {tx("Agregar", "Add")}
        </button>
      </div>

      {loading ? (
        <p className="text-sm text-slate-500">{tx("Cargando notas…", "Loading notes…")}</p>
      ) : notes.length === 0 ? (
        <p className="text-sm text-slate-500">{tx("Todavía no hay notas para esta publicación.", "No notes for this post yet.")}</p>
      ) : (
        <div className="space-y-2">
          {notes.map((n) => (
            <div key={n.id} className="flex items-start justify-between gap-3 rounded-lg border border-slate-200 bg-white shadow-sm p-3">
              <div className="min-w-0">
                <div className="text-[11px] text-slate-500">{new Date(n.createdAt).toLocaleString(locale(), { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</div>
                <p className="mt-0.5 whitespace-pre-wrap text-sm text-slate-700">{n.text}</p>
              </div>
              <button onClick={() => remove(n.id)} className="shrink-0 text-slate-500 hover:text-quemada">
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
