// Wizard Paso 2: Selecciona orígenes (Mis publicaciones + Externos + Meta Ads)
import { useEffect, useState } from "react";
import { Plus, X, Loader2, Check, LinkIcon } from "lucide-react";
import { addExternalPost, getExternalProvider } from "../../lib/suiteApi.js";

export default function ReportsWizardStep2({ initialData, posts, profile, onSave }) {
  const [activeTab, setActiveTab] = useState("own");
  const [selectedOwn, setSelectedOwn] = useState((initialData?.sources?.own || []).map(p => p.id));
  const [selectedExternal, setSelectedExternal] = useState(initialData?.sources?.external || []);
  const [selectedCampaigns, setSelectedCampaigns] = useState(initialData?.sources?.campaigns || []);
  const [externalUrl, setExternalUrl] = useState("");
  const [externalAccount, setExternalAccount] = useState("");
  const [externalMetrics, setExternalMetrics] = useState({ likes: "", comments: "", views: "" });
  const [addingExternal, setAddingExternal] = useState(false);
  const [campaignLink, setCampaignLink] = useState("");
  const [campaignManual, setCampaignManual] = useState({ reach: "", views: "", interactions: "" });
  const [addingCampaign, setAddingCampaign] = useState(false);
  const [error, setError] = useState(null);
  const [provider, setProvider] = useState("manual"); // "apify" = métricas automáticas

  useEffect(() => {
    getExternalProvider().then(setProvider);
  }, []);

  const autoFetch = provider !== "manual";

  const handleToggleOwn = (postId) => {
    setSelectedOwn(prev =>
      prev.includes(postId) ? prev.filter(id => id !== postId) : [...prev, postId]
    );
  };

  const handleRemoveExternal = (index) => {
    setSelectedExternal(prev => prev.filter((_, i) => i !== index));
  };

  const handleAddExternal = async () => {
    if (!externalUrl.trim()) return;
    setAddingExternal(true);
    setError(null);
    try {
      // El backend resuelve la publicación con el proveedor activo:
      // - Apify: trae likes/comentarios/views y el @creador automáticamente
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

      setSelectedExternal(prev => [...prev, {
        ...post, // conserva timestamp, caption, thumbnailUrl, followersCount, ownerFullName
        accountName: post.accountName || typedAccount || detected || "externo",
      }]);
      setExternalUrl("");
      setExternalAccount("");
      setExternalMetrics({ likes: "", comments: "", views: "" });
    } catch (err) {
      setError(err.message);
    } finally {
      setAddingExternal(false);
    }
  };

  const handleAddCampaignLink = async () => {
    if (!campaignLink.trim()) return;
    setAddingCampaign(true);
    setError(null);
    try {
      setSelectedCampaigns(prev => [...prev, { id: `campaign-${Date.now()}`, link: campaignLink, source: "link" }]);
      setCampaignLink("");
    } catch (err) {
      setError(err.message);
    } finally {
      setAddingCampaign(false);
    }
  };

  const handleAddCampaignManual = () => {
    if (!campaignManual.reach || !campaignManual.views || !campaignManual.interactions) {
      setError("Completa todos los campos");
      return;
    }
    setError(null);
    setSelectedCampaigns(prev => [
      ...prev,
      {
        id: `campaign-${Date.now()}`,
        reach: Number(campaignManual.reach),
        views: Number(campaignManual.views),
        interactions: Number(campaignManual.interactions),
        source: "manual"
      }
    ]);
    setCampaignManual({ reach: "", views: "", interactions: "" });
  };

  const handleRemoveCampaign = (index) => {
    setSelectedCampaigns(prev => prev.filter((_, i) => i !== index));
  };

  const handleSave = () => {
    const ownPosts = (posts || []).filter(p => selectedOwn.includes(p.id));
    onSave({
      sources: {
        own: ownPosts,
        external: selectedExternal,
        campaigns: selectedCampaigns
      },
      accountSnapshot: { username: profile?.username || null, followersCount: profile?.followersCount || 0 }
    });
  };

  const totalSelected = selectedOwn.length + selectedExternal.length + selectedCampaigns.length;

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-extrabold text-slate-900">Selecciona el contenido a analizar</h2>
        <p className="mt-1 text-sm text-slate-600">Puedes combinar publicaciones propias, enlaces externos y campañas pagas.</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-200">
        <button
          onClick={() => setActiveTab("own")}
          className={`px-4 py-2 text-sm font-semibold transition ${
            activeTab === "own"
              ? "border-b-2 text-accent"
              : "text-slate-600 hover:text-slate-900"
          }`}
          style={activeTab === "own" ? { borderColor: "#1e40af" } : {}}
        >
          📸 Mis publicaciones ({selectedOwn.length})
        </button>
        <button
          onClick={() => setActiveTab("external")}
          className={`px-4 py-2 text-sm font-semibold transition ${
            activeTab === "external"
              ? "border-b-2 text-accent"
              : "text-slate-600 hover:text-slate-900"
          }`}
          style={activeTab === "external" ? { borderColor: "#1e40af" } : {}}
        >
          🔗 Enlaces externos ({selectedExternal.length})
        </button>
        <button
          onClick={() => setActiveTab("campaigns")}
          className={`px-4 py-2 text-sm font-semibold transition ${
            activeTab === "campaigns"
              ? "border-b-2 text-accent"
              : "text-slate-600 hover:text-slate-900"
          }`}
          style={activeTab === "campaigns" ? { borderColor: "#1e40af" } : {}}
        >
          📊 Campaña digital ({selectedCampaigns.length})
        </button>
      </div>

      {/* Content */}
      <div className="min-h-64">
        {activeTab === "own" && (
          <div className="space-y-3">
            <p className="text-xs text-slate-500">Tus últimas publicaciones. Selecciona las que quieras analizar.</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
              {(posts || []).map(p => (
                <button
                  key={p.id}
                  onClick={() => handleToggleOwn(p.id)}
                  className={`relative rounded-lg border-2 p-2 transition ${
                    selectedOwn.includes(p.id)
                      ? "border-accent bg-accent/5"
                      : "border-slate-200 hover:border-slate-300"
                  }`}
                >
                  {p.thumbnailUrl && <img src={p.thumbnailUrl} alt="" className="h-20 w-full rounded object-cover" />}
                  <div className="mt-1 text-[10px] font-semibold text-slate-600">{p.format}</div>
                  <div className="text-[10px] text-slate-500">
                    Alcance <b className="text-slate-700">{(p.metrics?.reach || 0).toLocaleString("es-CO")}</b>
                    {typeof p.metrics?.engagementRate === "number" && <> · ER <b className="text-slate-700">{p.metrics.engagementRate}%</b></>}
                  </div>
                  {selectedOwn.includes(p.id) && (
                    <div className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-accent">
                      <Check size={12} className="text-white" />
                    </div>
                  )}
                </button>
              ))}
            </div>
            {(!posts || posts.length === 0) && (
              <p className="text-center text-sm text-slate-400">No hay publicaciones cargadas. Primero carga tu cuenta en Resumen.</p>
            )}
          </div>
        )}

        {activeTab === "external" && (
          <div className="space-y-4">
            <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-4">
              <label className="text-xs font-semibold text-slate-600">Pegar URL de publicación</label>
              <input
                value={externalUrl}
                onChange={e => setExternalUrl(e.target.value)}
                placeholder="https://instagram.com/p/... · https://instagram.com/reel/... · https://tiktok.com/@usuario/video/..."
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              />
              {autoFetch ? (
                <p className="rounded-lg bg-sana/10 px-3 py-2 text-[11px] text-slate-600">
                  ✨ <b>Métricas automáticas activas</b>: al agregar el enlace se obtienen likes, comentarios, views y el @creador directamente de la publicación. "Actualizar datos" en el informe las re-consulta.
                </p>
              ) : (
                <>
                  <label className="text-xs font-semibold text-slate-600">Creador (@usuario)</label>
                  <input
                    value={externalAccount}
                    onChange={e => setExternalAccount(e.target.value)}
                    placeholder="ej: @natgeo — para diferenciar creadores en el informe"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                  <p className="text-[10px] text-slate-500">Métricas públicas visibles en la publicación (las ves abriendo el link). Configurá APIFY_TOKEN en server/.env para que se obtengan solas:</p>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="text-[10px] font-semibold text-slate-600">Likes</label>
                      <input
                        type="number"
                        value={externalMetrics.likes}
                        onChange={e => setExternalMetrics({ ...externalMetrics, likes: e.target.value })}
                        placeholder="ej: 1200"
                        className="w-full mt-0.5 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold text-slate-600">Comentarios</label>
                      <input
                        type="number"
                        value={externalMetrics.comments}
                        onChange={e => setExternalMetrics({ ...externalMetrics, comments: e.target.value })}
                        placeholder="ej: 45"
                        className="w-full mt-0.5 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold text-slate-600">Views</label>
                      <input
                        type="number"
                        value={externalMetrics.views}
                        onChange={e => setExternalMetrics({ ...externalMetrics, views: e.target.value })}
                        placeholder="ej: 20000"
                        className="w-full mt-0.5 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm"
                      />
                    </div>
                  </div>
                </>
              )}
              <button
                onClick={handleAddExternal}
                disabled={!externalUrl.trim() || addingExternal}
                className="w-full rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-white hover:bg-accent-dark disabled:opacity-40"
              >
                {addingExternal
                  ? <><Loader2 size={14} className="animate-spin inline mr-1" /> {autoFetch ? "Consultando métricas..." : "Agregando..."}</>
                  : <><Plus size={14} className="inline mr-1" /> Agregar enlace</>}
              </button>
              {error && <p className="text-xs text-quemada">{error}</p>}
            </div>

            <div className="space-y-2">
              {selectedExternal.map((ext, i) => (
                <div key={i} className="flex items-center justify-between rounded-lg border border-dashed border-slate-300 bg-slate-50 p-3">
                  <div className="flex-1 min-w-0">
                    <p className="truncate text-xs font-semibold text-slate-700">@{ext.accountName} · {ext.type}</p>
                    <p className="truncate text-[10px] text-slate-500">{ext.url}</p>
                    <p className="text-[10px] text-slate-600 mt-0.5">
                      ❤️ {(ext.metrics?.likes || 0).toLocaleString("es-CO")} · 💬 {(ext.metrics?.comments || 0).toLocaleString("es-CO")} · ▶️ {(ext.metrics?.views || 0).toLocaleString("es-CO")}
                    </p>
                  </div>
                  <button onClick={() => handleRemoveExternal(i)} className="ml-2 shrink-0 text-slate-400 hover:text-quemada">
                    <X size={16} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === "campaigns" && (
          <div className="space-y-6">
            {/* Opción 1: Pegar link */}
            <div className="space-y-3 rounded-lg border border-slate-200 p-4 bg-slate-50">
              <h4 className="text-sm font-bold text-slate-900">Opción 1: Pegar link de Meta Ads</h4>
              <div className="flex gap-2">
                <input
                  value={campaignLink}
                  onChange={e => setCampaignLink(e.target.value)}
                  placeholder="https://ads.facebook.com/..."
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
                <button
                  onClick={handleAddCampaignLink}
                  disabled={!campaignLink.trim() || addingCampaign}
                  className="rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-white hover:bg-accent-dark disabled:opacity-40"
                >
                  {addingCampaign ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
                </button>
              </div>
            </div>

            {/* Opción 2: Agregar manual */}
            <div className="space-y-3 rounded-lg border border-slate-200 p-4 bg-slate-50">
              <h4 className="text-sm font-bold text-slate-900">Opción 2: Ingresar datos manualmente</h4>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="text-xs font-semibold text-slate-600">Alcance</label>
                  <input
                    type="number"
                    value={campaignManual.reach}
                    onChange={e => setCampaignManual({ ...campaignManual, reach: e.target.value })}
                    placeholder="ej: 5000"
                    className="w-full mt-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Views</label>
                  <input
                    type="number"
                    value={campaignManual.views}
                    onChange={e => setCampaignManual({ ...campaignManual, views: e.target.value })}
                    placeholder="ej: 10000"
                    className="w-full mt-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Interacciones</label>
                  <input
                    type="number"
                    value={campaignManual.interactions}
                    onChange={e => setCampaignManual({ ...campaignManual, interactions: e.target.value })}
                    placeholder="ej: 250"
                    className="w-full mt-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
              </div>
              {error && <p className="text-xs text-quemada">{error}</p>}
              <button
                onClick={handleAddCampaignManual}
                className="w-full rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-white hover:bg-accent-dark"
              >
                <Plus size={14} className="inline mr-1" /> Agregar campaña
              </button>
            </div>

            {/* Campañas agregadas */}
            {selectedCampaigns.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-sm font-bold text-slate-900">Campañas agregadas</h4>
                {selectedCampaigns.map((camp, i) => (
                  <div key={i} className="flex items-center justify-between rounded-lg border border-dashed border-slate-300 bg-slate-50 p-3">
                    <div className="flex-1 min-w-0">
                      {camp.source === "link" && (
                        <>
                          <p className="text-xs font-semibold text-slate-700">Link de Meta Ads</p>
                          <p className="truncate text-[10px] text-slate-500">{camp.link}</p>
                        </>
                      )}
                      {camp.source === "manual" && (
                        <>
                          <p className="text-xs font-semibold text-slate-700">Datos manuales</p>
                          <p className="text-[10px] text-slate-500">Alcance: {camp.reach} | Views: {camp.views} | Int: {camp.interactions}</p>
                        </>
                      )}
                    </div>
                    <button onClick={() => handleRemoveCampaign(i)} className="ml-2 shrink-0 text-slate-400 hover:text-quemada">
                      <X size={16} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Resumen */}
      <div className="rounded-lg bg-slate-50 p-3">
        <p className="text-xs font-semibold text-slate-600">
          <strong>{totalSelected} elementos seleccionados</strong> ({selectedOwn.length} propios + {selectedExternal.length} externos + {selectedCampaigns.length} campañas)
        </p>
      </div>

      {/* Botón guardar */}
      <button
        onClick={handleSave}
        disabled={totalSelected === 0}
        className="w-full rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:bg-accent-dark disabled:opacity-40"
      >
        Continuar →
      </button>
    </div>
  );
}
