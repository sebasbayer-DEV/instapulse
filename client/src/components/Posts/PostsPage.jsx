// Pagina "Publicaciones": stat cards + filtros/orden + tabla (o la grilla de
// color original) + paginacion. Arma el mapa postId->categoria a partir de la
// categorizacion con IA ya calculada (sin pegarle de nuevo a ninguna API).
import { useMemo, useState } from "react";
import PostsStatCards from "./PostsStatCards.jsx";
import PostsFilterBar from "./PostsFilterBar.jsx";
import PostsTable from "./PostsTable.jsx";
import PostGrid from "./PostGrid.jsx";
import PostDetail from "./PostDetail.jsx";
import { tx, locale } from "../../lib/i18n.js";

function interactionsLikes(p) {
  return p.insights?.likes ?? p.likeCount ?? 0;
}
function interactionsComments(p) {
  return p.insights?.comments ?? p.commentsCount ?? 0;
}

const SORTERS = {
  recientes: (a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0),
  reach: (a, b) => (b.insights?.reach ?? -1) - (a.insights?.reach ?? -1),
  engagementRate: (a, b) => (b.engagementRate ?? -1) - (a.engagementRate ?? -1),
  likes: (a, b) => interactionsLikes(b) - interactionsLikes(a),
  comments: (a, b) => interactionsComments(b) - interactionsComments(a),
  saved: (a, b) => (b.insights?.saved ?? -1) - (a.insights?.saved ?? -1),
  shares: (a, b) => (b.insights?.shares ?? -1) - (a.insights?.shares ?? -1),
};

function exportCsv(rows, categoriaByPostId) {
  const header = tx(
    ["Publicación", "Tipo", "Formato", "Categoría", "Fecha", "Alcance", "Engagement", "Me gusta", "Comentarios", "Guardados", "Compartidos"],
    ["Post", "Type", "Format", "Category", "Date", "Reach", "Engagement", "Likes", "Comments", "Saves", "Shares"]
  );
  const TIPO_LABEL = { REELS: "Reel", FEED: "Post", STORY: tx("Historia", "Story") };
  const FORMATO_LABEL = { VIDEO: "Video", IMAGE: tx("Foto", "Photo"), CAROUSEL_ALBUM: tx("Carrusel", "Carousel") };
  const lines = rows.map((p) =>
    [
      (p.caption || "").split("\n")[0].slice(0, 80),
      TIPO_LABEL[p.mediaProductType] || p.mediaProductType || "",
      FORMATO_LABEL[p.mediaType] || p.mediaType || "",
      categoriaByPostId[p.id] || "",
      p.timestamp ? new Date(p.timestamp).toLocaleDateString(locale()) : "",
      p.insights?.reach ?? "",
      p.engagementRate != null ? `${p.engagementRate}%` : "",
      interactionsLikes(p),
      interactionsComments(p),
      p.insights?.saved ?? "",
      p.insights?.shares ?? "",
    ]
      .map((v) => `"${String(v).replace(/"/g, '""')}"`)
      .join(",")
  );
  const csv = [header.join(","), ...lines].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = tx("publicaciones.csv", "posts.csv");
  a.click();
  URL.revokeObjectURL(url);
}

export default function PostsPage({ posts, categorization }) {
  const [search, setSearch] = useState("");
  const [tipo, setTipo] = useState("");
  const [formato, setFormato] = useState("");
  const [categoria, setCategoria] = useState("");
  const [sortKey, setSortKey] = useState("recientes");
  const [view, setView] = useState("tabla");
  const [selectedId, setSelectedId] = useState(null);

  const categoriaByPostId = useMemo(() => {
    const map = {};
    if (categorization?.ok) {
      for (const c of categorization.categorias || []) {
        for (const id of c.postIds || []) map[id] = c.nombre;
      }
    }
    return map;
  }, [categorization]);

  const categorias = useMemo(
    () => (categorization?.ok ? categorization.categorias.map((c) => c.nombre) : []),
    [categorization]
  );

  const filteredSorted = useMemo(() => {
    const q = search.trim().toLowerCase();
    let rows = posts.filter((p) => {
      if (q && !(p.caption || "").toLowerCase().includes(q)) return false;
      if (tipo && p.mediaProductType !== tipo) return false;
      if (formato && p.mediaType !== formato) return false;
      if (categoria && categoriaByPostId[p.id] !== categoria) return false;
      return true;
    });
    rows = [...rows].sort(SORTERS[sortKey] || SORTERS.recientes);
    return rows;
  }, [posts, search, tipo, formato, categoria, categoriaByPostId, sortKey]);

  const selected = selectedId ? posts.find((p) => p.id === selectedId) : null;
  if (selected) {
    return <PostDetail post={selected} posts={posts} categorization={categorization} onBack={() => setSelectedId(null)} />;
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-bold text-slate-900">{tx("🗂️ Lista de publicaciones", "🗂️ Post list")}</h2>
        <p className="text-sm text-slate-600">{tx("Analiza el rendimiento de tus Reels y Posts para entender qué contenido conecta más con tu audiencia.", "Analyze how your Reels and posts perform to see which content resonates most with your audience.")}</p>
      </div>

      <PostsStatCards posts={posts} />

      <PostsFilterBar
        search={search} onSearch={setSearch}
        tipo={tipo} onTipo={setTipo}
        formato={formato} onFormato={setFormato}
        categoria={categoria} onCategoria={setCategoria}
        categorias={categorias}
        sortKey={sortKey} onSort={setSortKey}
        view={view} onView={setView}
        onExport={() => exportCsv(filteredSorted, categoriaByPostId)}
      />

      {view === "tabla" ? (
        <PostsTable rows={filteredSorted} categoriaByPostId={categoriaByPostId} onSelect={(p) => setSelectedId(p.id)} />
      ) : (
        <PostGrid posts={filteredSorted} onSelect={(p) => setSelectedId(p.id)} />
      )}
    </div>
  );
}
