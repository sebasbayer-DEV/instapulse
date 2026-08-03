// MODULO 4 — Pestaña "Propuestas": cotizaciones con paquetes + metricas
// reales de la cuenta, link publico con aceptacion, y salto a cuenta de cobro.
import { useEffect, useState } from "react";
import { Plus, Loader2, ArrowLeft, Printer, Link2, Trash2, Receipt, FileSignature, X } from "lucide-react";
import { getProposals, createProposal, updateProposal, deleteProposal } from "../../lib/suiteApi.js";
import ProposalView from "./ProposalView.jsx";
import { fmtNum } from "../../lib/money.js";
import { appUrl } from "../../lib/basePath.js";

const fmtDate = (iso) => (iso ? new Date(iso).toLocaleDateString("es-CO", { day: "2-digit", month: "short" }) : "-");

const STATUS_STYLE = {
  borrador: "bg-slate-100 text-slate-600",
  enviada: "bg-sky-500/15 text-sky-600",
  aceptada: "bg-sana/15 text-sana",
  rechazada: "bg-quemada/15 text-quemada",
};

const EMPTY_PKG = () => ({ name: "", deliverables: [""], price: "", notes: "", recommended: false });

function PackageEditor({ pkg, index, onChange, onRemove, canRemove }) {
  const set = (k, v) => onChange({ ...pkg, [k]: v });
  const setDeliverable = (i, v) => {
    const d = [...pkg.deliverables];
    d[i] = v;
    onChange({ ...pkg, deliverables: d });
  };
  return (
    <div className="rounded-xl border border-slate-200 p-3.5">
      <div className="flex items-center justify-between gap-2">
        <input value={pkg.name} onChange={(e) => set("name", e.target.value)} placeholder={["Básico", "Recomendado", "Premium"][index] || "Nombre del paquete"} className="flex-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-semibold" />
        {canRemove && <button onClick={onRemove} className="text-slate-400 hover:text-quemada"><X size={15} /></button>}
      </div>
      <div className="mt-2 space-y-1.5">
        {pkg.deliverables.map((d, i) => (
          <div key={i} className="flex items-center gap-1.5">
            <input value={d} onChange={(e) => setDeliverable(i, e.target.value)} placeholder="Entregable (ej. 2 reels)" className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs" />
            {pkg.deliverables.length > 1 && (
              <button onClick={() => onChange({ ...pkg, deliverables: pkg.deliverables.filter((_, j) => j !== i) })} className="text-slate-300 hover:text-quemada"><X size={12} /></button>
            )}
          </div>
        ))}
        <button onClick={() => onChange({ ...pkg, deliverables: [...pkg.deliverables, ""] })} className="text-[11px] font-semibold text-accent-light hover:underline">+ entregable</button>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <div className="relative">
          <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">$</span>
          <input value={pkg.price} onChange={(e) => set("price", e.target.value.replace(/[^\d]/g, ""))} placeholder="Precio COP" inputMode="numeric" className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 pl-6 text-xs" />
        </div>
        <label className="flex items-center gap-1.5 text-[11px] text-slate-600">
          <input type="checkbox" checked={pkg.recommended} onChange={(e) => set("recommended", e.target.checked)} className="accent-accent" />
          Marcar como recomendado
        </label>
      </div>
      <input value={pkg.notes} onChange={(e) => set("notes", e.target.value)} placeholder="Notas (opcional)" className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs" />
    </div>
  );
}

export default function ProposalsTab({ profile, stats, benchmark, strongestFormat, isDemo, proposalPrefill, onPrefillConsumed, onCreateInvoiceFromProposal }) {
  const [data, setData] = useState(null); // { proposals, defaultIntro }
  const [view, setView] = useState("list");
  const [current, setCurrent] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  // Creador
  const [client, setClient] = useState("");
  const [intro, setIntro] = useState("");
  const [packages, setPackages] = useState([EMPTY_PKG()]);

  useEffect(() => {
    if (isDemo) return;
    getProposals()
      .then((d) => {
        setData(d);
        setIntro((prev) => prev || d.defaultIntro);
        if (proposalPrefill?.packages?.length) {
          setPackages(proposalPrefill.packages.map((p) => ({ ...EMPTY_PKG(), ...p, price: String(p.price || "") })));
          setView("create");
        }
      })
      .catch((e) => setError(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDemo]);

  if (isDemo) {
    return (
      <div className="rounded-2xl border border-alerta/30 bg-alerta/10 p-5 text-sm text-slate-700">
        Los módulos de la suite trabajan sobre tu cuenta real — <b>no están disponibles en modo demo</b>.
      </div>
    );
  }
  if (error) return <p className="text-sm text-quemada">⚠️ {error}</p>;
  if (!data) return <div className="flex justify-center py-10"><Loader2 size={22} className="animate-spin text-slate-400" /></div>;

  const shareUrl = (p) => appUrl(`/p/${p.id}/${p.shareToken}`);

  const generate = async () => {
    setBusy(true);
    setError(null);
    try {
      const proposal = await createProposal({
        client,
        intro,
        packages: packages
          .filter((p) => p.name.trim() && Number(p.price) > 0)
          .map((p) => ({ ...p, price: Number(p.price), deliverables: p.deliverables.filter((d) => d.trim()) })),
        metricsSnapshot: {
          username: profile?.username,
          followersCount: profile?.followersCount,
          avgER: stats?.avgEngagementRate,
          erBadge: benchmark?.erStatus === "excelente" ? "Excelente" : benchmark?.erStatus === "sano" ? "Saludable" : null,
          avgReach: Math.round(stats?.meanReach || 0),
          bestFormat: strongestFormat || null,
        },
      });
      setData({ ...data, proposals: [proposal, ...data.proposals] });
      setCurrent(proposal);
      setView("detail");
      setClient(""); setPackages([EMPTY_PKG()]); setIntro(data.defaultIntro);
      onPrefillConsumed?.();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const setStatus = async (p, status) => {
    const updated = await updateProposal(p.id, { status });
    setData({ ...data, proposals: data.proposals.map((x) => (x.id === p.id ? updated : x)) });
    if (current?.id === p.id) setCurrent(updated);
  };

  const remove = async (id) => {
    setData({ ...data, proposals: await deleteProposal(id) });
    setView("list");
    setCurrent(null);
  };

  // ---- Detalle ----
  if (view === "detail" && current) {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button onClick={() => setView("list")} className="flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-700">
            <ArrowLeft size={13} /> Volver a propuestas
          </button>
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${STATUS_STYLE[current.status]}`}>{current.status}</span>
            <button onClick={() => navigator.clipboard?.writeText(shareUrl(current))} className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50">
              <Link2 size={13} /> Copiar link
            </button>
            <button onClick={() => window.open(`${shareUrl(current)}?print=1`, "_blank")} className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50">
              <Printer size={13} /> Descargar PDF
            </button>
            {current.status !== "aceptada" && (
              <select value={current.status} onChange={(e) => setStatus(current, e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs">
                <option value="borrador">Borrador</option>
                <option value="enviada">Enviada</option>
                <option value="aceptada">Aceptada</option>
                <option value="rechazada">Rechazada</option>
              </select>
            )}
            {current.status === "aceptada" && onCreateInvoiceFromProposal && (
              <button onClick={() => onCreateInvoiceFromProposal(current)} className="flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-white hover:bg-accent-dark">
                <Receipt size={13} /> Crear cuenta de cobro
              </button>
            )}
            <button onClick={() => remove(current.id)} className="flex items-center gap-1 rounded-lg border border-quemada/30 px-3 py-1.5 text-xs font-semibold text-quemada hover:bg-quemada/10">
              <Trash2 size={13} />
            </button>
          </div>
        </div>
        {current.status === "aceptada" && (
          <p className="rounded-lg bg-sana/10 px-3 py-2 text-xs font-semibold text-sana">
            ✓ El cliente aceptó esta propuesta{current.acceptedPackage ? ` (paquete "${current.acceptedPackage}")` : ""}
            {current.acceptedAt ? ` el ${fmtDate(current.acceptedAt)}` : ""}.
          </p>
        )}
        <div className="rounded-2xl bg-slate-100 p-3 sm:p-6">
          <ProposalView proposal={current} />
        </div>
      </div>
    );
  }

  // ---- Creador ----
  if (view === "create") {
    return (
      <div className="space-y-4">
        <button onClick={() => { setView("list"); onPrefillConsumed?.(); }} className="flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-700">
          <ArrowLeft size={13} /> Volver a propuestas
        </button>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-extrabold text-slate-900">Nueva propuesta</h2>
          {proposalPrefill?.fromLabel && <p className="mt-1 text-xs text-accent-light">Paquetes precargados desde: {proposalPrefill.fromLabel}</p>}
          <div className="mt-3 space-y-3">
            <input value={client} onChange={(e) => setClient(e.target.value)} placeholder="Cliente / marca" className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm" />
            <textarea value={intro} onChange={(e) => setIntro(e.target.value)} rows={3} className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm" />
            <p className="text-[11px] text-slate-500">
              La propuesta incluye automáticamente tus métricas reales (@{profile?.username}: {fmtNum(profile?.followersCount)} seguidores, ER {stats?.avgEngagementRate}%, alcance promedio {fmtNum(stats?.meanReach)}) en la sección "¿Por qué trabajar conmigo?".
            </p>
            <div className={`grid gap-3 ${packages.length > 1 ? "lg:grid-cols-" + Math.min(packages.length, 3) : ""}`}>
              {packages.map((pkg, i) => (
                <PackageEditor key={i} pkg={pkg} index={i} canRemove={packages.length > 1} onChange={(p) => setPackages(packages.map((x, j) => (j === i ? p : x)))} onRemove={() => setPackages(packages.filter((_, j) => j !== i))} />
              ))}
            </div>
            {packages.length < 3 && (
              <button onClick={() => setPackages([...packages, EMPTY_PKG()])} className="flex items-center gap-1 text-xs font-semibold text-accent-light hover:underline">
                <Plus size={13} /> Agregar paquete ({packages.length}/3)
              </button>
            )}
          </div>
          {error && <p className="mt-2 text-sm text-quemada">⚠️ {error}</p>}
          <button
            onClick={generate}
            disabled={busy || !client.trim() || !packages.some((p) => p.name.trim() && Number(p.price) > 0)}
            className="mt-4 flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:bg-accent-dark disabled:opacity-40"
          >
            {busy ? <Loader2 size={15} className="animate-spin" /> : <FileSignature size={15} />}
            {busy ? "Generando…" : "Generar propuesta"}
          </button>
        </div>
      </div>
    );
  }

  // ---- Lista ----
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">Propuestas y cotizaciones</h2>
          <p className="text-sm text-slate-600">Responde a las marcas con un documento profesional que incluye tus métricas reales.</p>
        </div>
        <button onClick={() => setView("create")} className="flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-sm font-semibold text-white hover:bg-accent-dark">
          <Plus size={15} /> Nueva propuesta
        </button>
      </div>
      {data.proposals.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center">
          <FileSignature size={28} className="mx-auto text-slate-300" />
          <p className="mt-2 text-sm font-semibold text-slate-600">Todavía no tenés propuestas</p>
          <p className="text-xs text-slate-500">¿Una marca preguntó precios? Respondé con un PDF profesional en vez de un WhatsApp desordenado.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {data.proposals.map((p) => (
            <button key={p.id} onClick={() => { setCurrent(p); setView("detail"); }} className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-accent/40">
              <div className="min-w-0">
                <div className="truncate text-sm font-bold text-slate-900">{p.client}</div>
                <div className="text-xs text-slate-500">
                  {p.packages.length} paquete{p.packages.length !== 1 ? "s" : ""} · desde ${fmtNum(Math.min(...p.packages.map((x) => x.price)))} COP · {fmtDate(p.createdAt)}
                </div>
              </div>
              <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${STATUS_STYLE[p.status]}`}>{p.status}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
