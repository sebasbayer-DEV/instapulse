// Wizard Paso 2: Selecciona orígenes (Mis publicaciones + Externos + Campañas)
import { useState } from "react";
import { Plus, X, Loader2, Check } from "lucide-react";

export default function ReportsWizardStep2({ initialData, posts, onSave }) {
  const [activeTab, setActiveTab] = useState("own");
  const [selectedOwn, setSelectedOwn] = useState(initialData?.sources?.own?.map(p => p.id) || []);
  const [selectedExternal, setSelectedExternal] = useState(initialData?.sources?.external || []);
  const [externalUrl, setExternalUrl] = useState("");
  const [addingExternal, setAddingExternal] = useState(false);
  const [error, setError] = useState(null);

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
      // Simulación: en la vida real llamaría a addExternalPost
      setSelectedExternal(prev => [...prev, { url: externalUrl, type: "post", accountName: "externo" }]);
      setExternalUrl("");
    } catch (err) {
      setError(err.message);
    } finally {
      setAddingExternal(false);
    }
  };

  const handleSave = () => {
    const ownPosts = (posts || []).filter(p => selectedOwn.includes(p.id));
    onSave({
      sources: {
        own: ownPosts,
        external: selectedExternal,
        campaigns: []
      },
      accountSnapshot: { username: "tu_cuenta", followersCount: 0 }
    });
  };

  const totalSelected = selectedOwn.length + selectedExternal.length;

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
            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-600">Pegar URL de publicación</label>
              <div className="flex gap-2">
                <input
                  value={externalUrl}
                  onChange={e => setExternalUrl(e.target.value)}
                  placeholder="https://instagram.com/p/... o https://tiktok.com/..."
                  className="flex-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm"
                />
                <button
                  onClick={handleAddExternal}
                  disabled={!externalUrl.trim() || addingExternal}
                  className="rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-white hover:bg-accent-dark disabled:opacity-40"
                >
                  {addingExternal ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
                </button>
              </div>
              {error && <p className="text-xs text-quemada">{error}</p>}
            </div>

            <div className="space-y-2">
              {selectedExternal.map((ext, i) => (
                <div key={i} className="flex items-center justify-between rounded-lg border border-dashed border-slate-300 bg-slate-50 p-3">
                  <div className="flex-1 min-w-0">
                    <p className="truncate text-xs font-semibold text-slate-700">{ext.accountName}</p>
                    <p className="truncate text-[10px] text-slate-500">{ext.url}</p>
                  </div>
                  <button onClick={() => handleRemoveExternal(i)} className="ml-2 shrink-0 text-slate-400 hover:text-quemada">
                    <X size={16} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Resumen */}
      <div className="rounded-lg bg-slate-50 p-3">
        <p className="text-xs font-semibold text-slate-600">
          <strong>{totalSelected} elementos seleccionados</strong> ({selectedOwn.length} propios + {selectedExternal.length} externos)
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
