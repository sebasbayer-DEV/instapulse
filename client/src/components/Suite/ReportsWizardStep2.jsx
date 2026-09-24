// Wizard Paso 2: Selecciona orígenes (Mis publicaciones + Enlaces externos + Meta Ads).
// Panel de fuentes a la izquierda, tabs + grid de tarjetas a la derecha,
// barra de selección fija abajo — mismo patrón que el resto de tabs "picker"
// de la suite, pensado para que se pueda combinar contenido de varias fuentes.
import { useEffect, useMemo, useState } from "react";
import {
  Plus, X, Loader2, Check, Search, Flame, Star, Rocket, ImageOff, Layers, ArrowRight,
  PlayCircle, Heart, MessageCircle, MoreVertical, ExternalLink, Trash2, Pencil, Info,
} from "lucide-react";
import { addExternalPost, getExternalProvider } from "../../lib/suiteApi.js";
import { fmtNum } from "../../lib/money.js";
import { timeAgo } from "../../lib/timeAgo.js";
import { InstagramMark, MetaAdsMark, ExternalLinkMark, NetworkMark, FacebookMark, TikTokMark } from "./wizard/icons.jsx";
import { tx, locale } from "../../lib/i18n.js";

// Plataformas de campaña disponibles hoy — sin URL publica para "linkear" un
// anuncio de un tercero (la data de ads siempre es privada del anunciante),
// asi que la carga es 100% manual, tipeando lo que se ve en el Ads Manager.
const PLATFORM_OPTIONS = [
  { value: "facebook", label: "Meta Ads (Facebook)", Mark: FacebookMark },
  { value: "instagram", label: "Meta Ads (Instagram)", Mark: InstagramMark },
  { value: "tiktok", label: "TikTok Ads", Mark: TikTokMark },
  { value: "other", get label() { return tx("Otra plataforma", "Other platform"); }, Mark: MetaAdsMark },
];
const platformOf = (value) => PLATFORM_OPTIONS.find((p) => p.value === value) || null;
const erOfCampaign = (c) => (c.reach > 0 ? Number(((c.interactions / c.reach) * 100).toFixed(2)) : null);

// ---- Heurística de badges de rendimiento sobre el pool completo de posts propios ----
// (no depende de la selección actual: se calcula una sola vez sobre todo lo cargado)
function computeHighlights(posts) {
  const map = {};
  if (!posts || posts.length < 3) return map;
  const reaches = posts.map((p) => p.metrics?.reach || 0);
  const avgReach = reaches.reduce((a, b) => a + b, 0) / reaches.length;
  const avgSaved = posts.reduce((s, p) => s + (p.metrics?.saved || 0), 0) / posts.length;
  const avgShares = posts.reduce((s, p) => s + (p.metrics?.shares || 0), 0) / posts.length;
  const topReachIds = new Set(
    [...posts].sort((a, b) => (b.metrics?.reach || 0) - (a.metrics?.reach || 0)).slice(0, Math.max(1, Math.ceil(posts.length * 0.15))).map((p) => p.id)
  );
  for (const p of posts) {
    const reach = p.metrics?.reach || 0;
    const saved = p.metrics?.saved || 0;
    const shares = p.metrics?.shares || 0;
    if (topReachIds.has(p.id) && avgReach > 0 && reach >= avgReach * 1.3) {
      map[p.id] = { label: "Top performer", icon: Flame, tone: "bg-orange-500" };
    } else if (avgSaved > 0 && saved >= avgSaved * 1.8 && saved >= 5) {
      map[p.id] = { label: tx("Muy guardado", "Highly saved"), icon: Star, tone: "bg-ambar" };
    } else if (avgShares > 0 && shares >= avgShares * 2 && shares >= 3) {
      map[p.id] = { label: tx("Muy compartido", "Highly shared"), icon: Rocket, tone: "bg-accent-light" };
    }
  }
  return map;
}

function SourceRow({ icon, label, sub, count, active, onClick }) {
  return (
    <button
      onClick={onClick}
      className={`flex w-full items-center gap-3 rounded-xl border p-2.5 text-left transition ${
        active ? "border-accent bg-accent/5" : "border-transparent hover:bg-slate-50"
      }`}
    >
      {icon}
      <div className="min-w-0 flex-1">
        <div className="truncate text-xs font-bold text-slate-900">{label}</div>
        <div className="truncate text-[11px] text-slate-500">{sub}</div>
      </div>
      <div className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-extrabold ${count > 0 ? "bg-accent/10 text-accent-light" : "bg-slate-100 text-slate-400"}`}>
        {count}
      </div>
    </button>
  );
}

function StatBox({ label, value }) {
  return (
    <div>
      <div className="truncate text-sm font-extrabold text-slate-900">{value}</div>
      <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">{label}</div>
    </div>
  );
}

function PillTab({ active, onClick, icon, label, count }) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
        active ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"
      }`}
    >
      {icon}
      {label}
      <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${active ? "bg-accent/10 text-accent-light" : "bg-slate-200 text-slate-500"}`}>{count}</span>
    </button>
  );
}

function MiniMetric({ label, value }) {
  return (
    <div className="text-center">
      <div className="truncate text-[11px] font-extrabold text-slate-800">{value}</div>
      <div className="text-[9px] font-semibold uppercase tracking-wide text-slate-400">{label}</div>
    </div>
  );
}

function EmptyState({ text }) {
  return <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50 py-10 text-center text-sm text-slate-400">{text}</p>;
}

function MetricCol({ icon: Icon, value, label }) {
  return (
    <div className="flex flex-col items-center gap-0.5 text-center">
      <div className="flex items-center gap-1 text-xs font-extrabold text-slate-800">
        <Icon size={12} className="text-slate-400" /> {value}
      </div>
      <div className="text-[9px] font-semibold uppercase tracking-wide text-slate-400">{label}</div>
    </div>
  );
}

// Menú "⋮" reusable: cada item es {icon, label, onClick} o {icon, label, href} (abre en pestaña nueva).
function DotMenu({ items }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button onClick={() => setOpen((v) => !v)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600">
        <MoreVertical size={16} />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-20 mt-1 w-44 space-y-0.5 rounded-lg border border-slate-200 bg-white p-1 shadow-lg">
            {items.map((it, i) =>
              it.href ? (
                <a
                  key={i}
                  href={it.href}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => setOpen(false)}
                  className={`flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-semibold hover:bg-slate-100 ${it.tone || "text-slate-700"}`}
                >
                  <it.icon size={13} /> {it.label}
                </a>
              ) : (
                <button
                  key={i}
                  onClick={() => { setOpen(false); it.onClick(); }}
                  className={`flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-semibold hover:bg-slate-100 ${it.tone || "text-slate-700"}`}
                >
                  <it.icon size={13} /> {it.label}
                </button>
              )
            )}
          </div>
        </>
      )}
    </div>
  );
}

export default function ReportsWizardStep2({ initialData, posts, profile, onSave, submitLabel = tx("Continuar", "Continue"), onCancel, cancelLabel }) {
  const [activeTab, setActiveTab] = useState("own");
  const [selectedOwn, setSelectedOwn] = useState((initialData?.sources?.own || []).map((p) => p.id));
  const [selectedExternal, setSelectedExternal] = useState(initialData?.sources?.external || []);
  const [selectedCampaigns, setSelectedCampaigns] = useState(initialData?.sources?.campaigns || []);

  // Formulario "agregar enlace externo"
  const [externalUrl, setExternalUrl] = useState("");
  const [externalAccount, setExternalAccount] = useState("");
  const [externalMetrics, setExternalMetrics] = useState({ likes: "", comments: "", views: "" });
  const [addingExternal, setAddingExternal] = useState(false);

  // Formulario "agregar campaña digital" (100% manual: no hay URL pública de un
  // anuncio ajeno que se pueda scrapear, la data siempre la tipea el usuario)
  const [campaignForm, setCampaignForm] = useState({ name: "", platform: "", views: "", reach: "", interactions: "", coverImageDataUrl: null, locations: "", specialSegments: "" });
  const [editingCampaignIndex, setEditingCampaignIndex] = useState(null);
  const [showCampaignHelp, setShowCampaignHelp] = useState(false);
  const [campaignCoverError, setCampaignCoverError] = useState(null);

  const [error, setError] = useState(null);
  const [provider, setProvider] = useState("manual"); // "apify" = métricas automáticas
  useEffect(() => {
    getExternalProvider().then(setProvider);
  }, []);
  const autoFetch = provider !== "manual";

  // Filtros de "Mis publicaciones"
  const [search, setSearch] = useState("");
  const [formatFilter, setFormatFilter] = useState("all");
  const [sortBy, setSortBy] = useState("recent");

  const highlights = useMemo(() => computeHighlights(posts), [posts]);

  const formatCounts = useMemo(() => {
    const by = {};
    for (const p of posts || []) {
      const f = p.format || "Otro";
      by[f] = (by[f] || 0) + 1;
    }
    return Object.entries(by).sort((a, b) => b[1] - a[1]);
  }, [posts]);

  const visibleOwnPosts = useMemo(() => {
    let list = posts || [];
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter((p) => (p.caption || "").toLowerCase().includes(q));
    }
    if (formatFilter !== "all") list = list.filter((p) => p.format === formatFilter);
    list = [...list];
    if (sortBy === "recent") list.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    else if (sortBy === "reach") list.sort((a, b) => (b.metrics?.reach || 0) - (a.metrics?.reach || 0));
    else if (sortBy === "er") list.sort((a, b) => (b.metrics?.engagementRate || 0) - (a.metrics?.engagementRate || 0));
    return list;
  }, [posts, search, formatFilter, sortBy]);

  const handleToggleOwn = (postId) => {
    setSelectedOwn((prev) => (prev.includes(postId) ? prev.filter((id) => id !== postId) : [...prev, postId]));
  };

  const handleRemoveExternal = (index) => {
    setSelectedExternal((prev) => prev.filter((_, i) => i !== index));
  };

  const handleAddExternal = async () => {
    if (!externalUrl.trim()) return;
    setAddingExternal(true);
    setError(null);
    try {
      // El backend resuelve la publicación con el proveedor activo:
      // - Apify: trae likes/comentarios/views, @creador, miniatura y red (IG/TikTok) solo
      // - manual: valida la URL y usa las métricas tipeadas como fallback
      const match = externalUrl.match(/instagram\.com\/([A-Za-z0-9_.]+)\//);
      const detected = match && !["p", "reel", "tv", "reels"].includes(match[1]) ? match[1] : null;
      const typedAccount = externalAccount.trim().replace(/^@/, "");

      const post = await addExternalPost({
        url: externalUrl.trim(),
        accountName: typedAccount || detected || null,
        metrics: {
          likes: Number(externalMetrics.likes) || 0,
          comments: Number(externalMetrics.comments) || 0,
          views: Number(externalMetrics.views) || 0,
        },
      });

      setSelectedExternal((prev) => [
        ...prev,
        { ...post, accountName: post.accountName || typedAccount || detected || "externo" },
      ]);
      setExternalUrl("");
      setExternalAccount("");
      setExternalMetrics({ likes: "", comments: "", views: "" });
    } catch (err) {
      setError(err.message);
    } finally {
      setAddingExternal(false);
    }
  };

  const resetCampaignForm = () => {
    setCampaignForm({ name: "", platform: "", views: "", reach: "", interactions: "", coverImageDataUrl: null, locations: "", specialSegments: "" });
    setEditingCampaignIndex(null);
    setCampaignCoverError(null);
  };

  const handleCampaignCoverFile = (file) => {
    if (!file) return;
    setCampaignCoverError(null);
    if (!["image/png", "image/jpeg", "image/jpg", "image/webp"].includes(file.type)) {
      setCampaignCoverError(tx("Formato no soportado — usá PNG, JPG o WebP.", "Unsupported format — use PNG, JPG or WebP."));
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      setCampaignCoverError(tx("El archivo pesa más de 3MB.", "The file is larger than 3MB."));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setCampaignForm({ ...campaignForm, coverImageDataUrl: reader.result });
    reader.onerror = () => setCampaignCoverError(tx("No se pudo leer el archivo.", "Couldn't read the file."));
    reader.readAsDataURL(file);
  };

  const handleSubmitCampaign = () => {
    if (!campaignForm.name.trim() || !campaignForm.platform || !campaignForm.views || !campaignForm.reach || !campaignForm.interactions) {
      setError(tx("Completá todos los campos obligatorios.", "Fill in all required fields."));
      return;
    }
    setError(null);
    const entry = {
      id: editingCampaignIndex !== null ? selectedCampaigns[editingCampaignIndex].id : `campaign-${Date.now()}`,
      name: campaignForm.name.trim(),
      platform: campaignForm.platform,
      views: Number(campaignForm.views) || 0,
      reach: Number(campaignForm.reach) || 0,
      interactions: Number(campaignForm.interactions) || 0,
      coverImageDataUrl: campaignForm.coverImageDataUrl || null,
      locations: campaignForm.locations || "",
      specialSegments: campaignForm.specialSegments || "",
    };
    if (editingCampaignIndex !== null) {
      setSelectedCampaigns((prev) => prev.map((c, i) => (i === editingCampaignIndex ? entry : c)));
    } else {
      setSelectedCampaigns((prev) => [...prev, entry]);
    }
    resetCampaignForm();
  };

  const handleEditCampaign = (index) => {
    const c = selectedCampaigns[index];
    setCampaignForm({ name: c.name || "", platform: c.platform || "", views: String(c.views || ""), reach: String(c.reach || ""), interactions: String(c.interactions || ""), coverImageDataUrl: c.coverImageDataUrl || null, locations: c.locations || "", specialSegments: c.specialSegments || "" });
    setEditingCampaignIndex(index);
    setError(null);
  };

  const handleRemoveCampaign = (index) => {
    setSelectedCampaigns((prev) => prev.filter((_, i) => i !== index));
    if (editingCampaignIndex === index) resetCampaignForm();
  };

  const handleClearAll = () => {
    setSelectedOwn([]);
    setSelectedExternal([]);
    setSelectedCampaigns([]);
  };

  const handleSave = () => {
    const ownPosts = (posts || []).filter((p) => selectedOwn.includes(p.id));
    // El período del informe ya no se pide aparte: se calcula solo a partir
    // del rango real que cubren las publicaciones propias elegidas acá.
    const dates = ownPosts.map((p) => p.timestamp).filter(Boolean).map((d) => new Date(d));
    const dateRange = dates.length
      ? { from: new Date(Math.min(...dates)).toISOString(), to: new Date(Math.max(...dates)).toISOString() }
      : null;
    onSave({
      sources: { own: ownPosts, external: selectedExternal, campaigns: selectedCampaigns },
      accountSnapshot: { username: profile?.username || null, followersCount: profile?.followersCount || 0 },
      dateRange,
    });
  };

  // ---- Stats agregadas de la selección actual (panel izquierdo + barra inferior) ----
  const selectedOwnPosts = useMemo(() => (posts || []).filter((p) => selectedOwn.includes(p.id)), [posts, selectedOwn]);
  const totalReach = selectedOwnPosts.reduce((s, p) => s + (p.metrics?.reach || 0), 0);
  const avgER = useMemo(() => {
    const ers = selectedOwnPosts.map((p) => p.metrics?.engagementRate).filter((x) => typeof x === "number");
    return ers.length ? ers.reduce((a, b) => a + b, 0) / ers.length : null;
  }, [selectedOwnPosts]);
  const dateRangeText = useMemo(() => {
    const dates = selectedOwnPosts.map((p) => p.timestamp).filter(Boolean).map((d) => new Date(d));
    if (!dates.length) return null;
    const fmt = (d) => d.toLocaleDateString(locale(), { day: "2-digit", month: "short" });
    const min = new Date(Math.min(...dates)), max = new Date(Math.max(...dates));
    return min.getTime() === max.getTime() ? fmt(min) : `${fmt(min)} - ${fmt(max)}`;
  }, [selectedOwnPosts]);

  const totalSelected = selectedOwn.length + selectedExternal.length + selectedCampaigns.length;

  return (
    <div className="space-y-4 pb-4">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
        {/* ---- Panel izquierdo: Fuentes del informe ---- */}
        <aside className="lg:col-span-1">
          <div className="sticky top-6 space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">{tx("Fuentes del informe", "Report sources")}</h3>
              {totalSelected > 0 && (
                <button onClick={handleClearAll} className="text-xs font-semibold text-quemada hover:underline">
                  {tx("Limpiar", "Clear")}
                </button>
              )}
            </div>

            <div className="space-y-1.5">
              <SourceRow
                icon={<InstagramMark size={30} />}
                label={tx("Mis publicaciones", "My posts")}
                sub={profile?.username ? `@${profile.username}` : tx("Cuenta de Instagram", "Instagram account")}
                count={selectedOwn.length}
                active={activeTab === "own"}
                onClick={() => setActiveTab("own")}
              />
              <SourceRow
                icon={<ExternalLinkMark size={30} />}
                label={tx("Enlaces externos", "External links")}
                sub={tx("Instagram y TikTok", "Instagram & TikTok")}
                count={selectedExternal.length}
                active={activeTab === "external"}
                onClick={() => setActiveTab("external")}
              />
              <SourceRow
                icon={<MetaAdsMark size={30} />}
                label={tx("Campaña digital", "Digital campaign")}
                sub={selectedCampaigns.length > 0 ? tx(`${selectedCampaigns.length} campaña${selectedCampaigns.length === 1 ? "" : "s"} (manual)`, `${selectedCampaigns.length} campaign${selectedCampaigns.length === 1 ? "" : "s"} (manual)`) : tx("Ingreso manual", "Manual entry")}
                count={selectedCampaigns.length}
                active={activeTab === "campaigns"}
                onClick={() => setActiveTab("campaigns")}
              />
            </div>

            <div className="grid grid-cols-2 gap-3 border-t border-slate-100 pt-4">
              <StatBox label={tx("Elementos", "Items")} value={totalSelected} />
              <StatBox label={tx("Alcance estimado", "Estimated reach")} value={fmtNum(totalReach)} />
              <StatBox label={tx("ER promedio", "Avg. ER")} value={avgER != null ? `${avgER.toFixed(1)}%` : "-"} />
              <StatBox label={tx("Período", "Period")} value={dateRangeText || "-"} />
            </div>

            {formatCounts.length > 0 && (
              <div className="space-y-2 border-t border-slate-100 pt-4">
                <h4 className="text-[10px] font-bold uppercase tracking-wide text-slate-500">{tx("Formatos disponibles", "Available formats")}</h4>
                {formatCounts.map(([f, count]) => (
                  <div key={f} className="flex items-center gap-2 text-xs">
                    <span className="w-16 shrink-0 truncate text-slate-600">{f}</span>
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-accent-light" style={{ width: `${(count / formatCounts[0][1]) * 100}%` }} />
                    </div>
                    <span className="w-4 shrink-0 text-right font-bold text-slate-700">{count}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>

        {/* ---- Panel derecho: tabs + contenido ---- */}
        <div className="space-y-4 lg:col-span-3">
          <div className="inline-flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1">
            <PillTab active={activeTab === "own"} onClick={() => setActiveTab("own")} icon={<InstagramMark size={16} />} label={tx("Mis publicaciones", "My posts")} count={selectedOwn.length} />
            <PillTab active={activeTab === "external"} onClick={() => setActiveTab("external")} icon={<ExternalLinkMark size={16} />} label={tx("Enlaces externos", "External links")} count={selectedExternal.length} />
            <PillTab active={activeTab === "campaigns"} onClick={() => setActiveTab("campaigns")} icon={<MetaAdsMark size={16} />} label={tx("Campaña digital", "Digital campaign")} count={selectedCampaigns.length} />
          </div>

          {/* ---- Mis publicaciones ---- */}
          {activeTab === "own" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-48 flex-1">
                  <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={tx("Buscar por texto de la publicación...", "Search by post text...")}
                    className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm"
                  />
                </div>
                <select value={formatFilter} onChange={(e) => setFormatFilter(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-600">
                  <option value="all">{tx("Todos los formatos", "All formats")}</option>
                  {formatCounts.map(([f]) => (
                    <option key={f} value={f}>{f}</option>
                  ))}
                </select>
                <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-600">
                  <option value="recent">{tx("Más recientes", "Most recent")}</option>
                  <option value="reach">{tx("Mayor alcance", "Highest reach")}</option>
                  <option value="er">{tx("Mayor engagement", "Highest engagement")}</option>
                </select>
                {visibleOwnPosts.length > 0 && (
                  <button
                    onClick={() => setSelectedOwn(Array.from(new Set([...selectedOwn, ...visibleOwnPosts.map((p) => p.id)])))}
                    className="whitespace-nowrap text-xs font-semibold text-accent-light hover:underline"
                  >
                    {tx("Seleccionar visibles", "Select visible")}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                {visibleOwnPosts.map((p) => {
                  const on = selectedOwn.includes(p.id);
                  const hi = highlights[p.id];
                  return (
                    <button
                      key={p.id}
                      onClick={() => handleToggleOwn(p.id)}
                      className={`relative overflow-hidden rounded-xl border-2 bg-white text-left shadow-sm transition ${
                        on ? "border-accent ring-2 ring-accent/15" : "border-slate-200 hover:border-slate-300"
                      }`}
                    >
                      <div className="relative aspect-[4/3] w-full bg-slate-100">
                        {p.thumbnailUrl ? (
                          <img src={p.thumbnailUrl} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <div className="flex h-full items-center justify-center text-slate-300">
                            <ImageOff size={22} />
                          </div>
                        )}
                        <span className="absolute left-2 top-2 rounded-md bg-slate-900/70 px-1.5 py-0.5 text-[10px] font-bold text-white backdrop-blur-sm">{p.format}</span>
                        {hi && (
                          <span className={`absolute bottom-2 left-2 flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold text-white ${hi.tone}`}>
                            <hi.icon size={10} strokeWidth={2.5} /> {hi.label}
                          </span>
                        )}
                        <span
                          className={`absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-md border-2 transition ${
                            on ? "border-accent bg-accent" : "border-white/90 bg-white/30 backdrop-blur-sm"
                          }`}
                        >
                          {on && <Check size={12} className="text-white" strokeWidth={3} />}
                        </span>
                      </div>
                      <div className="p-2.5">
                        <p className="line-clamp-2 text-xs font-semibold leading-snug text-slate-800">{p.caption || tx("(sin descripción)", "(no description)")}</p>
                        <p className="mt-1 text-[10px] text-slate-400">{timeAgo(p.timestamp)}</p>
                        <div className="mt-2 grid grid-cols-4 gap-1 border-t border-slate-100 pt-2">
                          <MiniMetric label={tx("Alcance", "Reach")} value={fmtNum(p.metrics?.reach)} />
                          <MiniMetric label="ER" value={typeof p.metrics?.engagementRate === "number" ? `${p.metrics.engagementRate}%` : "-"} />
                          <MiniMetric label={tx("Coment.", "Comm.")} value={fmtNum(p.metrics?.comments)} />
                          <MiniMetric label={tx("Guard.", "Saves")} value={fmtNum(p.metrics?.saved)} />
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {(!posts || posts.length === 0) && <EmptyState text={tx("No hay publicaciones cargadas. Primero abrí la pestaña Resumen para traer tu cuenta.", "No posts loaded. Open the Overview tab first to fetch your account.")} />}
              {posts?.length > 0 && visibleOwnPosts.length === 0 && <EmptyState text={tx("Ninguna publicación coincide con la búsqueda o el filtro.", "No posts match the search or filter.")} />}
            </div>
          )}

          {/* ---- Enlaces externos ---- */}
          {activeTab === "external" && (
            <div className="space-y-4">
              <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <h4 className="text-sm font-bold text-slate-900">{tx("Agregar nuevos enlaces", "Add new links")}</h4>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    value={externalUrl}
                    onChange={(e) => setExternalUrl(e.target.value)}
                    placeholder={tx("Pega el enlace de Instagram o TikTok (post, reel o video)...", "Paste an Instagram or TikTok link (post, reel or video)...")}
                    className="flex-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm"
                  />
                  <button
                    onClick={handleAddExternal}
                    disabled={!externalUrl.trim() || addingExternal}
                    className="flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:bg-accent-dark disabled:opacity-40"
                  >
                    {addingExternal ? (
                      <>
                        <Loader2 size={14} className="animate-spin" /> {autoFetch ? tx("Consultando...", "Fetching...") : tx("Agregando...", "Adding...")}
                      </>
                    ) : (
                      <>
                        <Plus size={14} /> {tx("Agregar enlace", "Add link")}
                      </>
                    )}
                  </button>
                </div>

                {autoFetch ? (
                  <p className="rounded-lg bg-sana/10 px-3 py-2 text-[11px] text-slate-600">
                    {tx("✨ Se analizarán automáticamente las métricas públicas disponibles: likes, comentarios, views y engagement.", "✨ Available public metrics will be analyzed automatically: likes, comments, views and engagement.")}
                  </p>
                ) : (
                  <div className="space-y-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-3">
                    <p className="text-[11px] text-slate-500">{tx("Métricas automáticas no configuradas — cargalas a mano (las ves abriendo el link):", "Automatic metrics aren't configured — enter them manually (you can see them by opening the link):")}</p>
                    <input
                      value={externalAccount}
                      onChange={(e) => setExternalAccount(e.target.value)}
                      placeholder={tx("Creador (@usuario)", "Creator (@username)")}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                    <div className="grid grid-cols-3 gap-2">
                      <input type="number" value={externalMetrics.likes} onChange={(e) => setExternalMetrics({ ...externalMetrics, likes: e.target.value })} placeholder="Likes" className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm" />
                      <input type="number" value={externalMetrics.comments} onChange={(e) => setExternalMetrics({ ...externalMetrics, comments: e.target.value })} placeholder={tx("Comentarios", "Comments")} className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm" />
                      <input type="number" value={externalMetrics.views} onChange={(e) => setExternalMetrics({ ...externalMetrics, views: e.target.value })} placeholder="Views" className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm" />
                    </div>
                  </div>
                )}
                {error && <p className="text-xs text-quemada">{error}</p>}
              </div>

              {selectedExternal.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-bold text-slate-900">{tx("Enlaces agregados", "Added links")} ({selectedExternal.length})</h4>
                    <button onClick={() => setSelectedExternal([])} className="text-xs font-semibold text-quemada hover:underline">
                      {tx("Limpiar", "Clear")}
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    {selectedExternal.map((ext, i) => {
                      const isVideo = ext.type === "reel" || ext.type === "video";
                      return (
                        <div key={i} className="flex flex-col gap-3 rounded-xl border-2 border-accent/30 bg-white p-3 shadow-sm sm:flex-row sm:items-center">
                          {/* Miniatura */}
                          <div className="relative h-20 w-full shrink-0 overflow-hidden rounded-lg bg-slate-100 sm:w-28">
                            {ext.thumbnailUrl ? (
                              <img src={ext.thumbnailUrl} alt="" className="h-full w-full object-cover" />
                            ) : (
                              <div className="flex h-full items-center justify-center text-slate-300"><ImageOff size={20} /></div>
                            )}
                            {isVideo && (
                              <div className="absolute inset-0 flex items-center justify-center bg-black/10">
                                <PlayCircle size={26} className="text-white drop-shadow" fill="rgba(0,0,0,0.35)" />
                              </div>
                            )}
                          </div>

                          {/* Info */}
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                              <NetworkMark network={ext.network} size={16} />
                              {ext.network === "tiktok" ? "TikTok" : "Instagram"}
                            </div>
                            <p className="mt-0.5 truncate text-sm font-bold text-slate-900">{ext.caption || tx("(sin descripción)", "(no description)")}</p>
                            <p className="truncate text-[11px] text-slate-400">{ext.url}</p>
                            <p className="text-[11px] font-semibold text-slate-600">@{ext.accountName}</p>
                          </div>

                          {/* Métricas */}
                          <div className="flex items-center gap-4 border-t border-slate-100 pt-2 sm:border-t-0 sm:border-l sm:pl-4 sm:pt-0">
                            <MetricCol icon={Heart} value={fmtNum(ext.metrics?.likes)} label="Likes" />
                            <MetricCol icon={MessageCircle} value={fmtNum(ext.metrics?.comments)} label={tx("Coment.", "Comm.")} />
                            {ext.metrics?.views > 0 && <MetricCol icon={PlayCircle} value={fmtNum(ext.metrics.views)} label="Views" />}
                            {typeof ext.metrics?.erEstimated === "number" && (
                              <div className="flex flex-col items-center gap-0.5 rounded-lg bg-sana/10 px-2 py-1 text-center">
                                <div className="text-xs font-extrabold text-sana">{ext.metrics.erEstimated}%</div>
                                <div className="text-[9px] font-semibold uppercase tracking-wide text-sana/80">ER</div>
                              </div>
                            )}
                          </div>

                          {/* Acciones */}
                          <div className="flex shrink-0 items-center gap-1 self-end sm:self-center">
                            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-accent">
                              <Check size={13} className="text-white" strokeWidth={3} />
                            </span>
                            <DotMenu
                              items={[
                                { icon: ExternalLink, label: tx("Ver publicación", "View post"), href: ext.url },
                                { icon: Trash2, label: tx("Eliminar", "Delete"), tone: "text-quemada hover:bg-quemada/10", onClick: () => handleRemoveExternal(i) },
                              ]}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ---- Campaña digital ---- */}
          {activeTab === "campaigns" && (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900">{tx("Agregar campaña digital (ingreso manual)", "Add digital campaign (manual entry)")}</h4>
                    <p className="mt-0.5 text-[11px] text-slate-500">{tx("Ingresá los datos de tus campañas de Meta Ads, TikTok Ads u otras plataformas.", "Enter the data from your Meta Ads, TikTok Ads or other platform campaigns.")}</p>
                  </div>
                  <div className="relative shrink-0">
                    <button onClick={() => setShowCampaignHelp((v) => !v)} className="flex items-center gap-1 text-xs font-semibold text-accent-light hover:underline">
                      <Info size={13} /> {tx("¿Cómo obtener estos datos?", "How do I get this data?")}
                    </button>
                    {showCampaignHelp && (
                      <>
                        <div className="fixed inset-0 z-10" onClick={() => setShowCampaignHelp(false)} />
                        <div className="absolute right-0 z-20 mt-2 w-64 rounded-lg border border-slate-200 bg-white p-3 text-[11px] leading-relaxed text-slate-600 shadow-lg">
                          {tx("Entrá al administrador de anuncios de la plataforma (Meta Ads Manager, TikTok Ads Manager, etc.), abrí la campaña y copiá alcance, reproducciones e interacciones del período que estés analizando.", "Go to the platform's ads manager (Meta Ads Manager, TikTok Ads Manager, etc.), open the campaign and copy the reach, views and interactions for the period you're analyzing.")}
                        </div>
                      </>
                    )}
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-12">
                  <div className="sm:col-span-4">
                    <label className="text-xs font-semibold text-slate-600">
                      {tx("Nombre de la campaña o creador", "Campaign or creator name")} <span className="text-quemada">*</span>
                    </label>
                    <input
                      value={campaignForm.name}
                      onChange={(e) => setCampaignForm({ ...campaignForm, name: e.target.value })}
                      placeholder={tx("Ej: Lanzamiento Q2, Colaboración con @domelipa", "E.g. Q2 launch, Collaboration with @domelipa")}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="text-xs font-semibold text-slate-600">
                      {tx("Plataforma", "Platform")} <span className="text-quemada">*</span>
                    </label>
                    <select
                      value={campaignForm.platform}
                      onChange={(e) => setCampaignForm({ ...campaignForm, platform: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm"
                    >
                      <option value="">{tx("Seleccioná", "Select")}</option>
                      {PLATFORM_OPTIONS.map((p) => (
                        <option key={p.value} value={p.value}>{p.label}</option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="text-xs font-semibold text-slate-600">
                      Views <span className="text-quemada">*</span>
                    </label>
                    <input type="number" value={campaignForm.views} onChange={(e) => setCampaignForm({ ...campaignForm, views: e.target.value })} placeholder="125000" className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm" />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="text-xs font-semibold text-slate-600">
                      {tx("Alcance", "Reach")} <span className="text-quemada">*</span>
                    </label>
                    <input type="number" value={campaignForm.reach} onChange={(e) => setCampaignForm({ ...campaignForm, reach: e.target.value })} placeholder="85000" className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm" />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="text-xs font-semibold text-slate-600">
                      {tx("Interacciones", "Interactions")} <span className="text-quemada">*</span>
                    </label>
                    <input type="number" value={campaignForm.interactions} onChange={(e) => setCampaignForm({ ...campaignForm, interactions: e.target.value })} placeholder="3200" className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm" />
                  </div>
                </div>

                {/* Portada/favicon de campaña */}
                <div className="mt-4 space-y-2">
                  <label className="text-xs font-semibold text-slate-600">{tx("Portada de campaña (opcional — favicon)", "Campaign cover (optional — favicon)")}</label>
                  <p className="text-[10px] text-slate-400">{tx("Imagen para representar esta campaña en el informe.", "Image to represent this campaign in the report.")}</p>
                  {campaignForm.coverImageDataUrl ? (
                    <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 p-2">
                      <img src={campaignForm.coverImageDataUrl} alt="" className="h-10 w-10 rounded-lg object-cover" />
                      <span className="text-xs text-slate-600 flex-1">{tx("Portada cargada", "Cover uploaded")}</span>
                      <button onClick={() => setCampaignForm({ ...campaignForm, coverImageDataUrl: null, locations: "", specialSegments: "" })} className="p-1 text-slate-400 hover:text-quemada">
                        <X size={14} />
                      </button>
                    </div>
                  ) : (
                    <label className="block cursor-pointer rounded-lg border-2 border-dashed border-slate-300 bg-slate-50/50 p-2.5 text-center hover:border-accent hover:bg-accent/5 transition">
                      <span className="text-[10px] font-semibold text-slate-600">{tx("Haz click o arrastra una imagen", "Click or drag an image")}</span>
                      <input type="file" onChange={(e) => handleCampaignCoverFile(e.target.files?.[0])} className="hidden" accept="image/*" />
                    </label>
                  )}
                  {campaignCoverError && <p className="text-[11px] text-quemada">{campaignCoverError}</p>}

                {/* Ubicaciones */}
                <div className="mt-4 space-y-2">
                  <label className="text-xs font-semibold text-slate-600">{tx("Ubicaciones principales (opcional)", "Top locations (optional)")}</label>
                  <textarea
                    value={campaignForm.locations}
                    onChange={(e) => setCampaignForm({ ...campaignForm, locations: e.target.value })}
                    placeholder="Bogotá 48%, Antioquia 17%, Valle 11%..."
                    className="w-full h-12 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs"
                  />
                </div>

                {/* Segmentaciones */}
                <div className="mt-3 space-y-2">
                  <label className="text-xs font-semibold text-slate-600">{tx("Segmentaciones especiales (opcional)", "Special segments (optional)")}</label>
                  <textarea
                    value={campaignForm.specialSegments}
                    onChange={(e) => setCampaignForm({ ...campaignForm, specialSegments: e.target.value })}
                    placeholder={tx("Política 42%, Líderes opinión 31%, Empresarios 27%...", "Politics 42%, Opinion leaders 31%, Business owners 27%...")}
                    className="w-full h-12 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs"
                  />
                </div>                </div>

                <div className="mt-3 flex items-center justify-end gap-2">
                  {editingCampaignIndex !== null && (
                    <button onClick={resetCampaignForm} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50">
                      {tx("Cancelar", "Cancel")}
                    </button>
                  )}
                  <button onClick={handleSubmitCampaign} className="flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white hover:bg-accent-dark">
                    <Plus size={14} /> {editingCampaignIndex !== null ? tx("Guardar cambios", "Save changes") : tx("Agregar campaña", "Add campaign")}
                  </button>
                </div>
                {error && <p className="mt-2 text-xs text-quemada">{error}</p>}

                <p className="mt-3 rounded-lg bg-ambar/10 px-3 py-2 text-[11px] text-slate-600">
                  {tx("✨ Las campañas agregadas se incluyen en el análisis y podés editarlas en cualquier momento.", "✨ Added campaigns are included in the analysis and you can edit them at any time.")}
                </p>
              </div>

              {selectedCampaigns.length > 0 && (
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                  <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                    <h4 className="text-sm font-bold text-slate-900">{tx("Campañas agregadas", "Added campaigns")} ({selectedCampaigns.length})</h4>
                    <button onClick={() => setSelectedCampaigns([])} className="text-xs font-semibold text-quemada hover:underline">
                      {tx("Limpiar", "Clear")}
                    </button>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-slate-100 bg-slate-50 text-[10px] font-bold uppercase tracking-wide text-slate-500">
                          <th className="px-4 py-2 text-left">{tx("Campaña / Creador", "Campaign / Creator")}</th>
                          <th className="px-4 py-2 text-left">{tx("Plataforma", "Platform")}</th>
                          <th className="px-4 py-2 text-right">Views</th>
                          <th className="px-4 py-2 text-right">{tx("Alcance", "Reach")}</th>
                          <th className="px-4 py-2 text-right">{tx("Interacciones", "Interactions")}</th>
                          <th className="px-4 py-2 text-right">{tx("ER estimado", "Est. ER")}</th>
                          <th className="w-14 px-4 py-2" />
                        </tr>
                      </thead>
                      <tbody>
                        {selectedCampaigns.map((c, i) => {
                          const platform = platformOf(c.platform);
                          const er = erOfCampaign(c);
                          return (
                            <tr key={c.id || i} className="border-b border-slate-50 last:border-0 hover:bg-slate-50">
                              <td className="px-4 py-3 font-bold text-slate-900">{c.name}</td>
                              <td className="px-4 py-3">
                                {platform ? (
                                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                                    <platform.Mark size={18} /> {platform.label.replace(/\s*\(.*\)/, "")}
                                  </span>
                                ) : (
                                  <span className="text-xs text-slate-400">-</span>
                                )}
                              </td>
                              <td className="px-4 py-3 text-right font-semibold text-slate-700">{fmtNum(c.views)}</td>
                              <td className="px-4 py-3 text-right font-semibold text-slate-700">{fmtNum(c.reach)}</td>
                              <td className="px-4 py-3 text-right font-semibold text-slate-700">{fmtNum(c.interactions)}</td>
                              <td className="px-4 py-3 text-right">
                                {er != null ? (
                                  <span className="rounded-full bg-sana/10 px-2 py-0.5 text-xs font-bold text-sana">{er}%</span>
                                ) : (
                                  <span className="text-xs text-slate-400">-</span>
                                )}
                              </td>
                              <td className="px-4 py-2">
                                <div className="flex items-center justify-end gap-1">
                                  <span className="flex h-6 w-6 items-center justify-center rounded-md bg-accent">
                                    <Check size={13} className="text-white" strokeWidth={3} />
                                  </span>
                                  <DotMenu
                                    items={[
                                      { icon: Pencil, label: tx("Editar", "Edit"), onClick: () => handleEditCampaign(i) },
                                      { icon: Trash2, label: tx("Eliminar", "Delete"), tone: "text-quemada hover:bg-quemada/10", onClick: () => handleRemoveCampaign(i) },
                                    ]}
                                  />
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ---- Barra de selección fija ---- */}
      <div className="sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent/10 text-accent-light">
            <Layers size={18} />
          </div>
          <div>
            <div className="text-sm font-bold text-slate-900">
              {tx(`${totalSelected} elemento${totalSelected === 1 ? "" : "s"} seleccionado${totalSelected === 1 ? "" : "s"}`, `${totalSelected} item${totalSelected === 1 ? "" : "s"} selected`)}
            </div>
            <div className="text-[11px] text-slate-500">
              {[
                selectedOwn.length ? `Instagram (${selectedOwn.length})` : null,
                selectedExternal.length ? tx(`Externas (${selectedExternal.length})`, `External (${selectedExternal.length})`) : null,
                selectedCampaigns.length ? `Meta Ads (${selectedCampaigns.length})` : null,
              ]
                .filter(Boolean)
                .join(" · ") || tx("Nada seleccionado todavía", "Nothing selected yet")}
            </div>
          </div>
        </div>

        <div className="hidden items-center gap-6 sm:flex">
          <div className="text-center">
            <div className="text-sm font-extrabold text-slate-900">{fmtNum(totalReach)}</div>
            <div className="text-[10px] text-slate-500">{tx("Alcance estimado", "Estimated reach")}</div>
          </div>
          <div className="text-center">
            <div className="text-sm font-extrabold text-slate-900">{avgER != null ? `${avgER.toFixed(1)}%` : "-"}</div>
            <div className="text-[10px] text-slate-500">{tx("Engagement promedio", "Avg. engagement")}</div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {totalSelected > 0 && (
            <button onClick={handleClearAll} className="text-xs font-semibold text-slate-500 hover:text-slate-700">
              {tx("Deseleccionar todo", "Deselect all")}
            </button>
          )}
          {onCancel && (
            <button onClick={onCancel} className="text-xs font-semibold text-slate-500 hover:text-slate-700">
              {cancelLabel || tx("Cancelar", "Cancel")}
            </button>
          )}
          <button
            onClick={handleSave}
            disabled={totalSelected === 0}
            className="flex items-center gap-1.5 rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-white hover:bg-accent-dark disabled:opacity-40"
          >
            {submitLabel} <ArrowRight size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
