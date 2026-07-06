// MODULO 3 — Pestaña "Cobros": perfil de facturacion (una sola vez),
// generador de cuentas de cobro con numeracion consecutiva, estados y PDF.
import { useEffect, useState } from "react";
import { Plus, Loader2, ArrowLeft, Printer, Copy, Receipt, Info } from "lucide-react";
import { getBilling, saveBillingProfile, createInvoice, updateInvoice, duplicateInvoice } from "../../lib/suiteApi.js";
import { fmtNum } from "../../lib/money.js";

const fmtDate = (iso) => (iso ? new Date(iso).toLocaleDateString("es-CO", { day: "2-digit", month: "short", year: "numeric" }) : "-");

const STATUS_STYLE = {
  borrador: "bg-slate-100 text-slate-600",
  enviada: "bg-sky-500/15 text-sky-600",
  pagada: "bg-sana/15 text-sana",
  vencida: "bg-quemada/15 text-quemada",
};

const CONCEPT_SUGGESTIONS = [
  "Creación de contenido para campaña — 3 reels + 2 historias",
  "Producción y publicación de 1 reel colaborativo",
  "Gestión de redes sociales — mes de servicio",
  "Mención en historias (3 historias con link)",
  "Paquete de contenido UGC — 4 videos",
];

function Tooltip({ text }) {
  return (
    <span className="group relative inline-flex">
      <Info size={12} className="text-slate-400" />
      <span className="pointer-events-none absolute bottom-5 left-1/2 z-10 w-56 -translate-x-1/2 rounded-lg border border-slate-300 bg-white p-2 text-[10px] leading-snug text-slate-600 opacity-0 shadow-lg transition group-hover:opacity-100">
        {text}
      </span>
    </span>
  );
}

// ---- Perfil de facturacion (se llena una sola vez) ----
function ProfileForm({ initial, template, onSaved }) {
  const [f, setF] = useState(
    initial || { legalName: "", docType: "CC", docNumber: "", address: "", city: "", phone: "", email: "", bank: { name: "", accountType: "ahorros", accountNumber: "" } }
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const set = (k, v) => setF({ ...f, [k]: v });
  const setBank = (k, v) => setF({ ...f, bank: { ...f.bank, [k]: v } });

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      onSaved(await saveBillingProfile(f));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h3 className="text-base font-extrabold text-slate-900">Tu perfil de facturación</h3>
      <p className="mt-1 text-sm text-slate-600">Se llena una sola vez: son tus datos como emisor de las cuentas de cobro.</p>
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <input value={f.legalName} onChange={(e) => set("legalName", e.target.value)} placeholder="Nombre completo o razón social" className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm sm:col-span-2" />
        <select value={f.docType} onChange={(e) => set("docType", e.target.value)} className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm">
          {(template?.docTypes || []).map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
        </select>
        <input value={f.docNumber} onChange={(e) => set("docNumber", e.target.value)} placeholder="Número de documento" className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm" />
        <input value={f.address} onChange={(e) => set("address", e.target.value)} placeholder="Dirección" className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm" />
        <input value={f.city} onChange={(e) => set("city", e.target.value)} placeholder="Ciudad" className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm" />
        <input value={f.phone} onChange={(e) => set("phone", e.target.value)} placeholder="Teléfono" className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm" />
        <input value={f.email} onChange={(e) => set("email", e.target.value)} placeholder="Email" className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm" />
        <input value={f.bank.name} onChange={(e) => setBank("name", e.target.value)} placeholder="Banco (ej. Bancolombia)" className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm" />
        <select value={f.bank.accountType} onChange={(e) => setBank("accountType", e.target.value)} className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm">
          <option value="ahorros">Cuenta de ahorros</option>
          <option value="corriente">Cuenta corriente</option>
        </select>
        <input value={f.bank.accountNumber} onChange={(e) => setBank("accountNumber", e.target.value)} placeholder="Número de cuenta" className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm" />
      </div>
      {error && <p className="mt-2 text-sm text-quemada">⚠️ {error}</p>}
      <button onClick={save} disabled={busy || !f.legalName.trim() || !f.docNumber.trim()} className="mt-4 rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:bg-accent-dark disabled:opacity-40">
        {busy ? "Guardando…" : "Guardar perfil"}
      </button>
    </div>
  );
}

// ---- Formulario de nueva cuenta de cobro ----
function InvoiceForm({ template, prefill, onCreated, onCancel }) {
  const [f, setF] = useState({
    clientName: prefill?.clientName || "",
    clientDoc: "",
    clientCity: "",
    concept: prefill?.concept || "",
    amount: prefill?.amount || "",
    dueDate: "",
    juramentada: false,
    retencion: false,
    retencionPct: 11,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const set = (k, v) => setF({ ...f, [k]: v });

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const invoice = await createInvoice({
        client: { name: f.clientName, doc: f.clientDoc, city: f.clientCity },
        concept: f.concept,
        amount: Number(f.amount) || 0,
        dueDate: f.dueDate || null,
        options: { juramentada: f.juramentada, retencion: f.retencion, retencionPct: Number(f.retencionPct) || 0 },
        reportId: prefill?.reportId || null,
        proposalId: prefill?.proposalId || null,
      });
      onCreated(invoice);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h3 className="text-base font-extrabold text-slate-900">Nueva cuenta de cobro</h3>
      {prefill?.fromLabel && <p className="mt-1 text-xs text-accent-light">Precargada desde: {prefill.fromLabel}</p>}
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <input value={f.clientName} onChange={(e) => set("clientName", e.target.value)} placeholder="Cliente (nombre / razón social)" className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm" />
        <input value={f.clientDoc} onChange={(e) => set("clientDoc", e.target.value)} placeholder="NIT / CC del cliente" className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm" />
        <input value={f.clientCity} onChange={(e) => set("clientCity", e.target.value)} placeholder="Ciudad del cliente" className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm" />
        <div className="sm:col-span-3">
          <input list="concept-suggestions" value={f.concept} onChange={(e) => set("concept", e.target.value)} placeholder="Concepto (ej. Creación de contenido para campaña X — 3 reels + 2 historias)" className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm" />
          <datalist id="concept-suggestions">
            {CONCEPT_SUGGESTIONS.map((c) => <option key={c} value={c} />)}
          </datalist>
        </div>
        <div className="relative">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">$</span>
          <input value={f.amount} onChange={(e) => set("amount", e.target.value.replace(/[^\d]/g, ""))} placeholder="Valor (COP)" inputMode="numeric" className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2.5 pl-7 text-sm" />
        </div>
        <label className="flex items-center gap-2 text-xs text-slate-600">
          Vence
          <input type="date" value={f.dueDate} onChange={(e) => set("dueDate", e.target.value)} className="flex-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm" />
        </label>
      </div>

      <div className="mt-4 space-y-2.5">
        <label className="flex items-start gap-2 text-xs text-slate-700">
          <input type="checkbox" checked={f.juramentada} onChange={(e) => set("juramentada", e.target.checked)} className="mt-0.5 accent-accent" />
          <span className="flex items-center gap-1.5">
            Incluir declaración juramentada de no obligado a facturar electrónicamente
            <Tooltip text="Texto estándar que muchos pagadores en Colombia piden a quienes no facturan electrónicamente. Se incluye al pie del documento." />
          </span>
        </label>
        <label className="flex items-start gap-2 text-xs text-slate-700">
          <input type="checkbox" checked={f.retencion} onChange={(e) => set("retencion", e.target.checked)} className="mt-0.5 accent-accent" />
          <span className="flex items-center gap-1.5">
            Mostrar cálculo informativo de retención en la fuente
            <Tooltip text="Solo muestra el cálculo como referencia — la retención la aplica y paga el pagador. No se descuenta del valor cobrado." />
          </span>
          {f.retencion && (
            <span className="flex items-center gap-1">
              <input value={f.retencionPct} onChange={(e) => set("retencionPct", e.target.value)} type="number" min="0" max="20" step="0.5" className="w-16 rounded border border-slate-300 bg-white px-2 py-1 text-xs" />%
            </span>
          )}
        </label>
      </div>

      {f.amount > 0 && (
        <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
          Valor: <b className="text-slate-900">${fmtNum(f.amount)} COP</b>
          {f.retencion && f.retencionPct > 0 && <> · Retención informativa ({f.retencionPct}%): <b className="text-slate-900">${fmtNum((f.amount * f.retencionPct) / 100)}</b></>}
        </p>
      )}

      {error && <p className="mt-2 text-sm text-quemada">⚠️ {error}</p>}
      <div className="mt-4 flex gap-2">
        <button onClick={submit} disabled={busy || !f.clientName.trim() || !f.concept.trim() || !(Number(f.amount) > 0)} className="rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:bg-accent-dark disabled:opacity-40">
          {busy ? "Generando…" : "Generar cuenta de cobro"}
        </button>
        <button onClick={onCancel} className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50">Cancelar</button>
      </div>
      <p className="mt-3 text-[10px] italic text-slate-400">Este documento es una plantilla de apoyo y no constituye asesoría contable ni tributaria.</p>
    </div>
  );
}

export default function InvoicesTab({ isDemo, invoicePrefill, onPrefillConsumed }) {
  const [data, setData] = useState(null); // { profile, invoices, template }
  const [view, setView] = useState("list"); // list | profile | create
  const [error, setError] = useState(null);

  useEffect(() => {
    if (isDemo) return;
    getBilling()
      .then((d) => {
        setData(d);
        if (!d.profile) setView("profile");
        else if (invoicePrefill) setView("create");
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

  const setStatus = async (inv, status) => {
    const updated = await updateInvoice(inv.id, { status });
    setData({ ...data, invoices: data.invoices.map((i) => (i.id === inv.id ? updated : i)) });
  };

  const duplicate = async (inv) => {
    const copy = await duplicateInvoice(inv.id);
    setData({ ...data, invoices: [copy, ...data.invoices] });
  };

  const openPdf = (inv) => window.open(`${window.location.origin}/c/${inv.id}/${inv.shareToken}?print=1`, "_blank");

  if (view === "profile") {
    return (
      <div className="space-y-4">
        {data.profile && (
          <button onClick={() => setView("list")} className="flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-700">
            <ArrowLeft size={13} /> Volver a cobros
          </button>
        )}
        <ProfileForm initial={data.profile} template={data.template} onSaved={(profile) => { setData({ ...data, profile }); setView(invoicePrefill ? "create" : "list"); }} />
      </div>
    );
  }

  if (view === "create") {
    return (
      <div className="space-y-4">
        <button onClick={() => { setView("list"); onPrefillConsumed?.(); }} className="flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-700">
          <ArrowLeft size={13} /> Volver a cobros
        </button>
        <InvoiceForm
          template={data.template}
          prefill={invoicePrefill}
          onCancel={() => { setView("list"); onPrefillConsumed?.(); }}
          onCreated={(invoice) => {
            setData({ ...data, invoices: [invoice, ...data.invoices] });
            setView("list");
            onPrefillConsumed?.();
            openPdf(invoice);
          }}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">Cuentas de cobro</h2>
          <p className="text-sm text-slate-600">Documentos listos para enviar, con numeración consecutiva automática.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setView("profile")} className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-600 shadow-sm hover:bg-slate-50">
            Mi perfil
          </button>
          <button onClick={() => setView("create")} className="flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-sm font-semibold text-white hover:bg-accent-dark">
            <Plus size={15} /> Nueva cuenta
          </button>
        </div>
      </div>

      {data.invoices.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center">
          <Receipt size={28} className="mx-auto text-slate-300" />
          <p className="mt-2 text-sm font-semibold text-slate-600">Todavía no generaste cuentas de cobro</p>
          <p className="text-xs text-slate-500">La primera será la N° 001. Tus datos de emisor ya quedaron guardados.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {data.invoices.map((inv) => (
            <div key={inv.id} className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-4 shadow-sm ${inv.status === "vencida" ? "border-quemada/40" : "border-slate-200"}`}>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-extrabold text-slate-900">N° {String(inv.number).padStart(3, "0")}</span>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${STATUS_STYLE[inv.status]}`}>{inv.status}</span>
                </div>
                <div className="mt-0.5 truncate text-xs text-slate-500">
                  {inv.client.name} · ${fmtNum(inv.amount)} COP · {fmtDate(inv.createdAt)}
                  {inv.dueDate && ` · vence ${fmtDate(inv.dueDate)}`}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <select value={["borrador", "enviada", "pagada"].includes(inv.status) ? inv.status : "enviada"} onChange={(e) => setStatus(inv, e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-700">
                  <option value="borrador">Borrador</option>
                  <option value="enviada">Enviada</option>
                  <option value="pagada">Pagada</option>
                </select>
                <button onClick={() => duplicate(inv)} title="Duplicar (cobro mensual)" className="flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50">
                  <Copy size={12} /> Duplicar
                </button>
                <button onClick={() => openPdf(inv)} className="flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50">
                  <Printer size={12} /> PDF
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
      <p className="text-[10px] italic text-slate-400">Este documento es una plantilla de apoyo y no constituye asesoría contable ni tributaria.</p>
    </div>
  );
}
