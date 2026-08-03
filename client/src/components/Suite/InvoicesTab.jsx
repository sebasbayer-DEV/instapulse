// MODULO 3 — Pestaña "Cobros", organizada alrededor de la EMPRESA cliente.
//
// Flujo real: creás la empresa una vez (NIT, ciudad, retención, plazo) y de
// ahí en más entrás a la empresa y generás cuentas de cobro escribiendo
// SOLO concepto y monto — todo lo demás sale de la empresa y de tu perfil,
// y la fecha se calcula sola. El botón final descarga un único PDF con la
// cuenta de cobro + tus documentos (cédula, RUT...) listo para enviar.
//
// "Mi documentación" es global (tus datos de emisor son tuyos, no de cada
// empresa); las empresas son los destinatarios.
import { useEffect, useRef, useState } from "react";
import { Plus, Loader2, ArrowLeft, Copy, Receipt, Info, Building2, FileText, Upload, Trash2, Download, Pencil, Check, X, Mail, Send, Clock, Eye, Inbox, User, Palette } from "lucide-react";
import {
  getBilling, saveBillingProfile, createInvoice, updateInvoice, duplicateInvoice, deleteInvoice,
  createCompany, updateCompany, deleteCompany,
  uploadBillingDocument, updateBillingDocument, deleteBillingDocument, fetchBillingDocumentBytes,
  saveEmailConfig, sendTestEmail, sendInvoiceEmail,
  saveBranding,
} from "../../lib/suiteApi.js";
import { fmtNum } from "../../lib/money.js";
import { buildInvoicePdf, buildInvoicePdfBase64 } from "../../lib/billingPdf.js";
import InvoiceView from "./InvoiceView.jsx";
import InboxView from "./InboxView.jsx";
import DocumentSlot from "./DocumentSlot.jsx";
import DocumentationCard from "./DocumentationCard.jsx";
import ConfigurationSidebar from "./ConfigurationSidebar.jsx";
import DocumentationContent from "./DocumentationContent.jsx";
import BrandingForm from "./BrandingForm.jsx";
import EmailConfigForm from "./EmailConfigForm.jsx";
import ChipInput from "./ChipInput.jsx";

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

const DOC_KINDS = [
  { value: "cedula", label: "Cédula" },
  { value: "rut", label: "RUT" },
  { value: "seguridad_social", label: "Seguridad Social" },
  { value: "bancaria", label: "Certificación bancaria" },
  { value: "otro", label: "Otro" },
];

const EMPTY_COMPANY = {
  name: "", doc: "", city: "", email: "", contactName: "",
  defaults: { concept: "", retencion: false, retencionPct: 11, juramentada: false, dueDays: 30 },
};

const fileToDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(new Error("No se pudo leer el archivo."));
    r.readAsDataURL(file);
  });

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

const inputCls = "rounded-lg border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm";

// ---- Perfil de facturacion (emisor) — vive dentro de "Mi documentación" ----
function ProfileForm({ initial, template, onSaved }) {
  const [f, setF] = useState(
    initial || { legalName: "", docType: "CC", docNumber: "", address: "", city: "", phone: "", email: "", bank: { name: "", accountType: "ahorros", accountNumber: "" }, signatureDataUrl: null }
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState(false);
  const set = (k, v) => { setF({ ...f, [k]: v }); setSaved(false); };
  const setBank = (k, v) => { setF({ ...f, bank: { ...f.bank, [k]: v } }); setSaved(false); };

  const handleSignatureFile = async (file) => {
    if (!file) return;
    try {
      const r = new FileReader();
      r.onload = () => {
        const url = r.result;
        if (url.length > 700_000) {
          setError("La firma es muy grande (máx. 500KB).");
          return;
        }
        set("signatureDataUrl", url);
      };
      r.onerror = () => setError("No se pudo cargar la firma.");
      r.readAsDataURL(file);
    } catch (e) {
      setError("No se pudo cargar la firma.");
    }
  };

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      onSaved(await saveBillingProfile(f));
      setSaved(true);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h3 className="text-base font-extrabold text-slate-900">Tus datos como emisor</h3>
      <p className="mt-1 text-sm text-slate-600">Se llenan una sola vez: es lo que aparece firmando cada cuenta de cobro.</p>
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <input value={f.legalName} onChange={(e) => set("legalName", e.target.value)} placeholder="Nombre completo o razón social" className={`${inputCls} sm:col-span-2`} />
        <select value={f.docType} onChange={(e) => set("docType", e.target.value)} className={inputCls}>
          {(template?.docTypes || []).map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
        </select>
        <input value={f.docNumber} onChange={(e) => set("docNumber", e.target.value)} placeholder="Número de documento" className={inputCls} />
        <input value={f.address} onChange={(e) => set("address", e.target.value)} placeholder="Dirección" className={inputCls} />
        <input value={f.city} onChange={(e) => set("city", e.target.value)} placeholder="Ciudad" className={inputCls} />
        <input value={f.phone} onChange={(e) => set("phone", e.target.value)} placeholder="Teléfono" className={inputCls} />
        <input value={f.email} onChange={(e) => set("email", e.target.value)} placeholder="Email" className={inputCls} />
        <input value={f.bank.name} onChange={(e) => setBank("name", e.target.value)} placeholder="Banco (ej. Bancolombia)" className={inputCls} />
        <select value={f.bank.accountType} onChange={(e) => setBank("accountType", e.target.value)} className={inputCls}>
          <option value="ahorros">Cuenta de ahorros</option>
          <option value="corriente">Cuenta corriente</option>
        </select>
        <input value={f.bank.accountNumber} onChange={(e) => setBank("accountNumber", e.target.value)} placeholder="Número de cuenta" className={inputCls} />
      </div>

      <h4 className="mt-6 text-xs font-extrabold uppercase tracking-wide text-slate-500">Tu firma (opcional)</h4>
      <p className="text-[11px] text-slate-500">Se incrustará automáticamente en cada cuenta de cobro nueva.</p>
      <div className="mt-3">
        {f.signatureDataUrl ? (
          <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
            <img src={f.signatureDataUrl} alt="Firma" className="h-12 object-contain" />
            <div className="min-w-0 flex-1 text-xs text-slate-500">Firma cargada</div>
            <button onClick={() => set("signatureDataUrl", null)} className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-quemada">
              <X size={15} />
            </button>
          </div>
        ) : (
          <label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 py-6 text-center hover:border-accent/40 hover:bg-accent/5">
            <Upload size={18} className="text-slate-400" />
            <span className="text-xs font-semibold text-accent-light">Subir firma</span>
            <span className="text-[10px] text-slate-400">PNG, JPG o SVG · Máx. 500KB</span>
            <input type="file" accept="image/png,image/jpeg,image/jpg,image/svg+xml" className="hidden" onChange={(e) => handleSignatureFile(e.target.files?.[0])} />
          </label>
        )}
      </div>

      {error && <p className="mt-2 text-sm text-quemada">⚠️ {error}</p>}
      <div className="mt-4 flex items-center gap-3">
        <button onClick={save} disabled={busy || !f.legalName.trim() || !f.docNumber.trim()} className="rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:bg-accent-dark disabled:opacity-40">
          {busy ? "Guardando…" : "Guardar datos"}
        </button>
        {saved && <span className="flex items-center gap-1 text-xs font-semibold text-sana"><Check size={13} /> Guardado</span>}
      </div>
    </div>
  );
}


// ---- Linea de tiempo de trazabilidad ----
const EVENT_LABEL = { creada: "Creada", enviada: "Enviada", pagada: "Marcada como pagada", borrador: "Vuelta a borrador", vista: "Vista por el cliente" };
function Timeline({ events = [] }) {
  if (!events.length) return null;
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <h4 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-slate-500">
        <Clock size={13} /> Trazabilidad
      </h4>
      <ol className="mt-3 space-y-2.5">
        {[...events].reverse().map((e, i) => (
          <li key={i} className="flex gap-2.5">
            <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-800">{EVENT_LABEL[e.type] || e.type}</div>
              {e.note && <div className="text-[11px] text-slate-500">{e.note}</div>}
              <div className="text-[10px] text-slate-400">
                {new Date(e.at).toLocaleString("es-CO", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}
                {e.actor && ` · ${e.actor}`}
              </div>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

// ---- Gestor de documentos (cedula, RUT, certificacion bancaria...) ----
function DocumentsManager({ documents, onChange }) {
  const FIXED_KINDS = ["cedula", "rut", "seguridad_social", "bancaria"];
  const [error, setError] = useState(null);
  const [uploading, setUploading] = useState(null);

  const handleReplace = async (kind, { dataUrl, fileName, label }) => {
    setError(null);
    setUploading(kind);
    try {
      const existing = documents.find((d) => d.kind === kind);
      if (existing) await deleteBillingDocument(existing.id);
      const doc = await uploadBillingDocument({ dataUrl, kind, label, fileName });
      onChange(documents.filter((d) => d.kind !== kind).concat(doc));
    } catch (e) {
      setError(e.message);
    } finally {
      setUploading(null);
    }
  };

  const handleDelete = async (id, kind) => {
    setError(null);
    try {
      onChange(await deleteBillingDocument(id));
    } catch (e) {
      setError(e.message);
    }
  };

  const handleUpdate = () => {
    setError(null);
    onChange(documents);
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="text-base font-extrabold text-slate-900">Mis documentos</h3>
        <p className="mt-1 text-sm text-slate-600">Cédula, RUT, seguridad social y certificación bancaria. Se adjuntan al PDF de la cuenta de cobro en un solo archivo.</p>
        {error && <p className="mt-2 text-sm text-quemada">⚠️ {error}</p>}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {FIXED_KINDS.map((kind) => {
          const docLabel = DOC_KINDS.find((d) => d.value === kind)?.label || kind;
          const doc = documents.find((d) => d.kind === kind);
          return (
            <DocumentSlot
              key={kind}
              doc={doc}
              kind={kind}
              label={docLabel}
              onUpdate={handleUpdate}
              onReplace={(data) => handleReplace(kind, data)}
              onDelete={() => handleDelete(doc?.id, kind)}
              isUploading={uploading === kind}
              uploadError={uploading === kind && error ? error : null}
            />
          );
        })}
      </div>

      {/* Lista de "Otros" documentos */}
      {documents.some((d) => d.kind === "otro") && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h4 className="text-sm font-extrabold text-slate-900">Otros documentos</h4>
          <div className="mt-3 space-y-2">
            {documents
              .filter((d) => d.kind === "otro")
              .map((d) => (
                <div key={d.id} className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-slate-800">{d.label}</div>
                    <div className="text-[11px] text-slate-500">{d.fileName}</div>
                  </div>
                  <button onClick={() => handleDelete(d.id, "otro")} className="shrink-0 rounded-lg border border-quemada/30 p-1.5 text-quemada hover:bg-quemada/10">
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ---- Alta / edicion de empresa cliente ----
function CompanyForm({ initial, isEdit, onSave, onCancel }) {
  const [f, setF] = useState({ ...EMPTY_COMPANY, ...(initial || {}), defaults: { ...EMPTY_COMPANY.defaults, ...(initial?.defaults || {}) } });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const set = (k, v) => setF({ ...f, [k]: v });
  const setDef = (k, v) => setF({ ...f, defaults: { ...f.defaults, [k]: v } });

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await onSave(f);
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h3 className="text-base font-extrabold text-slate-900">{isEdit ? "Editar empresa" : "Nueva empresa"}</h3>
      <p className="mt-1 text-sm text-slate-600">Estos datos se guardan una vez y se aplican solos a cada cuenta de cobro que le hagas.</p>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <input value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="Razón social (ej. Marapao S.A.S.)" className={`${inputCls} sm:col-span-2`} />
        <input value={f.doc} onChange={(e) => set("doc", e.target.value)} placeholder="NIT (ej. NIT 900.123.456-7)" className={inputCls} />
        <input value={f.city} onChange={(e) => set("city", e.target.value)} placeholder="Ciudad" className={inputCls} />
        <input value={f.contactName} onChange={(e) => set("contactName", e.target.value)} placeholder="Contacto (opcional)" className={inputCls} />
        <input value={f.email} onChange={(e) => set("email", e.target.value)} placeholder="Email de contacto (opcional)" className={inputCls} />
      </div>

      <h4 className="mt-5 text-xs font-extrabold uppercase tracking-wide text-slate-500">Cómo se cobra a esta empresa</h4>
      <p className="text-[11px] text-slate-500">Se aplica automáticamente a cada cuenta nueva — no lo volvés a tocar.</p>
      <div className="mt-3 space-y-3">
        <div className="sm:col-span-2">
          <input list="concept-suggestions" value={f.defaults.concept} onChange={(e) => setDef("concept", e.target.value)} placeholder="Concepto habitual (opcional, se precarga en cada cuenta)" className={`${inputCls} w-full`} />
          <datalist id="concept-suggestions">
            {CONCEPT_SUGGESTIONS.map((c) => <option key={c} value={c} />)}
          </datalist>
        </div>
        <label className="flex flex-wrap items-center gap-2 text-xs text-slate-700">
          Plazo de pago
          <input type="number" min="0" max="365" value={f.defaults.dueDays} onChange={(e) => setDef("dueDays", e.target.value)} className="w-20 rounded border border-slate-300 bg-white px-2 py-1 text-xs" />
          días desde la emisión
          <Tooltip text="La fecha de vencimiento se calcula sola sumando estos días a la fecha de cada cuenta. Poné 0 si se cobra a la vista (sin fecha límite)." />
        </label>
        <label className="flex flex-wrap items-start gap-2 text-xs text-slate-700">
          <input type="checkbox" checked={f.defaults.juramentada} onChange={(e) => setDef("juramentada", e.target.checked)} className="mt-0.5 accent-accent" />
          <span className="flex items-center gap-1.5">
            Incluir declaración juramentada de no obligado a facturar electrónicamente
            <Tooltip text="Texto estándar que muchos pagadores en Colombia piden a quienes no facturan electrónicamente. Se incluye al pie del documento." />
          </span>
        </label>
        <label className="flex flex-wrap items-start gap-2 text-xs text-slate-700">
          <input type="checkbox" checked={f.defaults.retencion} onChange={(e) => setDef("retencion", e.target.checked)} className="mt-0.5 accent-accent" />
          <span className="flex items-center gap-1.5">
            Mostrar cálculo informativo de retención en la fuente
            <Tooltip text="Solo muestra el cálculo como referencia — la retención la aplica y paga el pagador. No se descuenta del valor cobrado." />
          </span>
          {f.defaults.retencion && (
            <span className="flex items-center gap-1">
              <input value={f.defaults.retencionPct} onChange={(e) => setDef("retencionPct", e.target.value)} type="number" min="0" max="20" step="0.5" className="w-16 rounded border border-slate-300 bg-white px-2 py-1 text-xs" />%
            </span>
          )}
        </label>
      </div>

      {error && <p className="mt-2 text-sm text-quemada">⚠️ {error}</p>}
      <div className="mt-4 flex gap-2">
        <button onClick={submit} disabled={busy || !f.name.trim()} className="rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:bg-accent-dark disabled:opacity-40">
          {busy ? "Guardando…" : isEdit ? "Guardar cambios" : "Crear empresa"}
        </button>
        <button onClick={onCancel} className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50">Cancelar</button>
      </div>
    </div>
  );
}

// ---- Nueva cuenta de cobro: SOLO concepto y monto ----
function InvoiceQuickForm({ company, prefill, onCreated, onCancel }) {
  const [concept, setConcept] = useState(prefill?.concept || company.defaults?.concept || "");
  const [amount, setAmount] = useState(prefill?.amount || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      onCreated(await createInvoice({
        companyId: company.id,
        concept,
        amount: Number(amount) || 0,
        reportId: prefill?.reportId || null,
        proposalId: prefill?.proposalId || null,
      }));
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };

  const retPct = Number(company.defaults?.retencionPct) || 0;
  const retencionValor = company.defaults?.retencion ? (Number(amount) * retPct) / 100 : 0;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h3 className="text-base font-extrabold text-slate-900">Nueva cuenta de cobro para {company.name}</h3>
      {prefill?.fromLabel && <p className="mt-1 text-xs text-accent-light">Precargada desde: {prefill.fromLabel}</p>}

      <div className="mt-4 space-y-3">
        <div>
          <label className="text-xs font-semibold text-slate-600">Concepto</label>
          <input list="concept-suggestions" value={concept} onChange={(e) => setConcept(e.target.value)} placeholder="ej. Gestión de redes sociales — mes de julio" className={`${inputCls} mt-1 w-full`} />
          <datalist id="concept-suggestions">
            {CONCEPT_SUGGESTIONS.map((c) => <option key={c} value={c} />)}
          </datalist>
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-600">Monto</label>
          <div className="relative mt-1">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">$</span>
            <input value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d]/g, ""))} placeholder="2500000" inputMode="numeric" className={`${inputCls} w-full pl-7`} />
          </div>
        </div>
      </div>

      {/* Lo que se aplica solo, a la vista: que no sea una caja negra. */}
      <div className="mt-4 rounded-xl bg-slate-50 p-3 text-[11px] leading-relaxed text-slate-600">
        <b className="text-slate-800">Se completa solo:</b> {company.doc || "sin NIT"} · {company.city || "sin ciudad"} · fecha de hoy
        {company.defaults?.dueDays > 0 ? ` · vence en ${company.defaults.dueDays} días` : " · sin fecha límite (a la vista)"}
        {company.defaults?.retencion && retPct > 0 && ` · retención informativa ${retPct}%`}
        {company.defaults?.juramentada && " · declaración juramentada"}
        {Number(amount) > 0 && (
          <>
            <br />
            <b className="text-slate-800">Valor: ${fmtNum(amount)} COP</b>
            {retencionValor > 0 && <> · retención informativa: ${fmtNum(retencionValor)}</>}
          </>
        )}
      </div>

      {error && <p className="mt-2 text-sm text-quemada">⚠️ {error}</p>}
      <div className="mt-4 flex gap-2">
        <button onClick={submit} disabled={busy || !concept.trim() || !(Number(amount) > 0)} className="rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:bg-accent-dark disabled:opacity-40">
          {busy ? "Generando…" : "Generar cuenta de cobro"}
        </button>
        <button onClick={onCancel} className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50">Cancelar</button>
      </div>
      <p className="mt-3 text-[10px] italic text-slate-400">Este documento es una plantilla de apoyo y no constituye asesoría contable ni tributaria.</p>
    </div>
  );
}

// ---- Modal: que documentos van en el PDF de ESTA cuenta ----
function AttachModal({ invoice, documents, onGenerate, onCancel }) {
  const [selected, setSelected] = useState(() => new Set(documents.filter((d) => d.attachByDefault).map((d) => d.id)));
  const toggle = (id) => {
    const next = new Set(selected);
    next.has(id) ? next.delete(id) : next.add(id);
    setSelected(next);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" onClick={onCancel}>
      <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-extrabold text-slate-900">PDF de la cuenta N° {String(invoice.number).padStart(3, "0")}</h3>
            <p className="text-xs text-slate-600">Elegí qué documentos van adjuntos en el archivo.</p>
          </div>
          <button onClick={onCancel} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"><X size={16} /></button>
        </div>

        {documents.length === 0 ? (
          <p className="mt-4 rounded-xl bg-slate-50 p-3 text-xs text-slate-500">
            No tenés documentos cargados. Podés subir tu cédula y RUT en la pestaña <b>Mi documentación</b> — igual podés generar el PDF con la cuenta sola.
          </p>
        ) : (
          <div className="mt-4 space-y-1.5">
            {documents.map((d) => (
              <label key={d.id} className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 p-2.5 hover:bg-slate-50">
                <input type="checkbox" checked={selected.has(d.id)} onChange={() => toggle(d.id)} className="accent-accent" />
                <FileText size={14} className="text-slate-400" />
                <span className="min-w-0 flex-1 truncate text-sm text-slate-700">{d.label}</span>
                <span className="text-[10px] text-slate-400">{Math.round(d.size / 1024)}KB</span>
              </label>
            ))}
          </div>
        )}

        <div className="mt-5 flex justify-end gap-2">
          <button onClick={onCancel} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50">Cancelar</button>
          <button
            onClick={() => onGenerate(documents.filter((d) => selected.has(d.id)))}
            className="flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white hover:bg-accent-dark"
          >
            <Download size={14} /> Descargar PDF
          </button>
        </div>
      </div>
    </div>
  );
}

// ---- Modal: enviar la cuenta por correo ----
function SendModal({ invoice, company, documents, emailConfig, onSend, onCancel, onGoConfig }) {
  const n = String(invoice.number).padStart(3, "0");
  const [to, setTo] = useState(company?.email ? [company.email] : []);
  const [subject, setSubject] = useState(`Cuenta de cobro N° ${n} — ${invoice.issuer?.legalName || ""}`.trim());
  const [message, setMessage] = useState(
    `Hola${company?.contactName ? ` ${company.contactName}` : ""},\n\n` +
      `Adjunto la cuenta de cobro N° ${n} por $${fmtNum(invoice.amount)} COP, correspondiente a: ${invoice.concept}.\n\n` +
      `En el mismo PDF van mis documentos de soporte.\n\n` +
      `Quedo atento a cualquier novedad.\n\n${invoice.issuer?.legalName || ""}`
  );
  const [selected, setSelected] = useState(() => new Set(documents.filter((d) => d.attachByDefault).map((d) => d.id)));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const toggle = (id) => { const s = new Set(selected); s.has(id) ? s.delete(id) : s.add(id); setSelected(s); };

  const submit = async () => {
    setBusy(true); setError(null);
    try {
      await onSend({ to: to.join(", "), subject, message, docs: documents.filter((d) => selected.has(d.id)) });
    } catch (e) { setError(e.message); setBusy(false); }
  };

  // Sin correo configurado no hay nada que hacer acá: lo mandamos a configurarlo.
  if (!emailConfig?.configured) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" onClick={onCancel}>
        <div className="w-full max-w-sm rounded-2xl bg-white p-5 text-center shadow-xl" onClick={(e) => e.stopPropagation()}>
          <Mail size={26} className="mx-auto text-slate-300" />
          <h3 className="mt-2 text-base font-extrabold text-slate-900">Configurá tu correo primero</h3>
          <p className="mt-1 text-sm text-slate-600">Para enviar desde la app necesitás conectar tu Gmail una sola vez.</p>
          <div className="mt-4 flex justify-center gap-2">
            <button onClick={onCancel} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50">Cancelar</button>
            <button onClick={onGoConfig} className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white hover:bg-accent-dark">Ir a configurarlo</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/40 p-4" onClick={onCancel}>
      <div className="my-8 w-full max-w-lg rounded-2xl bg-white p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-extrabold text-slate-900">Enviar cuenta N° {n}</h3>
            <p className="text-xs text-slate-600">Desde {emailConfig.from}</p>
          </div>
          <button onClick={onCancel} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"><X size={16} /></button>
        </div>

        <div className="mt-4 space-y-3">
          <div>
            <label className="text-xs font-semibold text-slate-600">Para</label>
            <ChipInput value={to} onChange={setTo} placeholder="Agregar correo..." disabled={busy} />
            {!company?.email && (
              <p className="mt-1 text-[10px] text-slate-400">Tip: guardá el correo en la empresa y se precarga solo la próxima vez.</p>
            )}
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">Asunto</label>
            <input value={subject} onChange={(e) => setSubject(e.target.value)} className={`${inputCls} mt-1 w-full`} />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">Mensaje</label>
            <textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={7} className={`${inputCls} mt-1 w-full resize-y`} />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">Adjunto</label>
            <div className="mt-1 rounded-xl border border-slate-200 p-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                <FileText size={13} className="text-slate-400" /> La cuenta de cobro
                <span className="text-[10px] font-normal text-slate-400">(siempre va)</span>
              </div>
              {documents.length > 0 && (
                <div className="mt-2 space-y-1 border-t border-slate-100 pt-2">
                  {documents.map((d) => (
                    <label key={d.id} className="flex cursor-pointer items-center gap-2 text-xs text-slate-600">
                      <input type="checkbox" checked={selected.has(d.id)} onChange={() => toggle(d.id)} className="accent-accent" />
                      {d.label}
                    </label>
                  ))}
                </div>
              )}
              <p className="mt-2 text-[10px] text-slate-400">Todo va en un solo PDF.</p>
            </div>
          </div>
        </div>

        {error && <p className="mt-2 text-sm text-quemada">⚠️ {error}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <button onClick={onCancel} disabled={busy} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40">Cancelar</button>
          <button onClick={submit} disabled={busy || to.length === 0} className="flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white hover:bg-accent-dark disabled:opacity-40">
            {busy ? <><Loader2 size={14} className="animate-spin" /> Enviando…</> : <><Send size={14} /> Enviar</>}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function InvoicesTab({ isDemo, invoicePrefill, onPrefillConsumed }) {
  const [data, setData] = useState(null); // { profile, invoices, companies, documents, emailConfig, template }
  const [mode, setMode] = useState("emito"); // emito ("Yo cobro") | recibo ("Me cobran")
  const [section, setSection] = useState("empresas"); // empresas | documentacion
  const [currentId, setCurrentId] = useState(null); // empresa abierta
  const [openInvoiceId, setOpenInvoiceId] = useState(null); 
  const [activeDocumentationSection, setActiveDocumentationSection] = useState("profile");// cuenta abierta (vista previa)
  const [companyForm, setCompanyForm] = useState(null); // { initial } | { draftName } | null
  const [creatingInvoice, setCreatingInvoice] = useState(false);
  const [attachFor, setAttachFor] = useState(null); // cuenta a exportar
  const [sendFor, setSendFor] = useState(null); // cuenta a enviar por correo
  const [pdfJob, setPdfJob] = useState(null); // { invoice, docs } — dispara el render oculto
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const hiddenDocRef = useRef(null);
  const previewRef = useRef(null); // la cuenta ya renderizada en la vista previa

  useEffect(() => {
    if (isDemo) return;
    getBilling().then(setData).catch((e) => setError(e.message));
  }, [isDemo]);

  // Prefill desde un informe o una propuesta aceptada: si ya existe una
  // empresa con ese nombre entramos directo a crear la cuenta; si no,
  // abrimos el alta de empresa con el nombre puesto.
  useEffect(() => {
    if (!data || !invoicePrefill) return;
    const target = (invoicePrefill.clientName || "").trim().toLowerCase();
    const match = data.companies.find((c) => c.name.trim().toLowerCase() === target);
    setSection("empresas");
    if (match) {
      setCurrentId(match.id);
      setCreatingInvoice(true);
    } else if (target) {
      setCompanyForm({ draftName: invoicePrefill.clientName });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, invoicePrefill]);

  // Descarga el PDF combinado. Si la cuenta ya esta en pantalla (vista
  // previa) se captura ESE nodo; si se pide desde la lista, se monta un
  // render oculto solo para esta captura.
  const pdfNeedsHiddenRender = !!pdfJob && pdfJob.invoice.id !== openInvoiceId;
  useEffect(() => {
    if (!pdfJob) return;
    let cancelled = false;
    (async () => {
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      try {
        const { skipped } = await buildInvoicePdf({
          element: pdfJob.invoice.id === openInvoiceId ? previewRef.current : hiddenDocRef.current,
          documents: pdfJob.docs,
          fetchBytes: fetchBillingDocumentBytes,
          fileName: `cuenta-cobro-${String(pdfJob.invoice.number).padStart(3, "0")}-${pdfJob.invoice.client.name}`,
        });
        if (!cancelled && skipped.length) setError(`El PDF se descargó, pero no se pudieron adjuntar: ${skipped.join(", ")}.`);
      } catch {
        if (!cancelled) setError("No se pudo generar el PDF combinado.");
      } finally {
        if (!cancelled) setPdfJob(null);
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pdfJob]);

  if (isDemo) {
    return (
      <div className="rounded-2xl border border-alerta/30 bg-alerta/10 p-5 text-sm text-slate-700">
        Los módulos de la suite trabajan sobre tu cuenta real — <b>no están disponibles en modo demo</b>.
      </div>
    );
  }
  if (error && !data) return <p className="text-sm text-quemada">⚠️ {error}</p>;
  if (!data) return <div className="flex justify-center py-10"><Loader2 size={22} className="animate-spin text-slate-400" /></div>;

  // ================= LADO "ME COBRAN" (bandeja) =================
  if (mode === "recibo") {
    return (
      <div className="space-y-4">
        <ModeSwitch mode={mode} setMode={setMode} />
        <InboxView />
      </div>
    );
  }

  const current = data.companies.find((c) => c.id === currentId) || null;
  const invoicesOf = (id) => data.invoices.filter((i) => i.companyId === id);

  const saveCompany = async (form) => {
    if (companyForm?.initial) {
      const updated = await updateCompany(companyForm.initial.id, form);
      setData({ ...data, companies: data.companies.map((c) => (c.id === updated.id ? updated : c)) });
    } else {
      const created = await createCompany(form);
      setData({ ...data, companies: [created, ...data.companies] });
      setCurrentId(created.id);
      // Veniamos de un informe/propuesta: seguimos derecho a la cuenta.
      if (invoicePrefill) setCreatingInvoice(true);
    }
    setCompanyForm(null);
  };

  const removeCompany = async (c) => {
    if (!window.confirm(`¿Eliminar "${c.name}"? Las cuentas de cobro ya emitidas se conservan.`)) return;
    setData({ ...data, companies: await deleteCompany(c.id) });
    setCurrentId(null);
  };

  const setStatus = async (inv, status) => {
    const updated = await updateInvoice(inv.id, { status });
    setData({ ...data, invoices: data.invoices.map((i) => (i.id === inv.id ? updated : i)) });
  };

  const duplicate = async (inv) => {
    const copy = await duplicateInvoice(inv.id);
    setData({ ...data, invoices: [copy, ...data.invoices] });
  };

  const removeInvoice = async (inv) => {
    if (!window.confirm(`¿Eliminar la cuenta N° ${String(inv.number).padStart(3, "0")}?`)) return;
    setData({ ...data, invoices: await deleteInvoice(inv.id) });
    if (openInvoiceId === inv.id) setOpenInvoiceId(null); // no quedarse en el detalle de algo borrado
  };

  const closeInvoiceForm = () => { setCreatingInvoice(false); onPrefillConsumed?.(); };

  // Envio por correo. Si el detalle esta abierto se captura la vista previa
  // de pantalla; si se envia desde la lista, se usa el render oculto (mismo
  // mecanismo que el PDF descargable). Se deja propagar el error a
  // proposito: el modal lo muestra en contexto.
  const handleSend = async ({ to, subject, message, docs }) => {
    const inv = sendFor;
    const n = String(inv.number).padStart(3, "0");
    // Doble rAF: garantiza que el render oculto ya este pintado antes de
    // capturarlo con html2canvas.
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    // Solo la cuenta de cobro (sin documentos incrustados): cada doc va por separado
    const { base64 } = await buildInvoicePdfBase64({
      element: inv.id === openInvoiceId ? previewRef.current : hiddenDocRef.current,
      documents: [],
      fetchBytes: fetchBillingDocumentBytes,
    });
    const res = await sendInvoiceEmail(inv.id, {
      to, subject, message,
      pdfBase64: base64,
      fileName: `cuenta-cobro-${n}.pdf`,
      documentIds: docs.map((d) => d.id),
    });
    // res puede tener skipped desde el servidor (Zoho)
    const serverSkipped = res.skipped || [];
    setData((d) => ({ ...d, invoices: d.invoices.map((i) => (i.id === res.id ? res : i)) }));
    setSendFor(null);
    setNotice(
      `Cuenta N° ${n} enviada a ${to}.` + (serverSkipped.length ? ` Ojo: no se pudieron adjuntar ${serverSkipped.join(", ")}.` : "")
    );
  };

  // ---- Banner de estado compartido por todas las vistas ----
  const banners = (
    <>
      {error && (
        <p className="flex items-start justify-between gap-2 rounded-lg bg-quemada/10 px-3 py-2 text-sm text-quemada">
          <span>⚠️ {error}</span>
          <button onClick={() => setError(null)}><X size={14} /></button>
        </p>
      )}
      {notice && (
        <p className="flex items-start justify-between gap-2 rounded-lg bg-sana/10 px-3 py-2 text-sm text-sana">
          <span>{notice}</span>
          <button onClick={() => setNotice(null)}><X size={14} /></button>
        </p>
      )}
      {pdfJob && (
        <p className="flex items-center gap-2 rounded-lg bg-accent/10 px-3 py-2 text-sm font-semibold text-accent-light">
          <Loader2 size={14} className="animate-spin" /> Armando el PDF con los documentos…
        </p>
      )}
    </>
  );

  // Render oculto de la cuenta, solo cuando el PDF o el envio se piden
  // desde la lista y no hay una vista previa en pantalla de donde capturar.
  // html2canvas necesita el documento pintado de verdad (display:none no
  // sirve: no tiene medidas), por eso se saca de vista con left negativo.
  const sendNeedsHiddenRender = !!sendFor && sendFor.id !== openInvoiceId;
  const hiddenInvoice = pdfNeedsHiddenRender ? pdfJob.invoice : sendNeedsHiddenRender ? sendFor : null;
  const hiddenDoc = hiddenInvoice && (
    <div ref={hiddenDocRef} className="pointer-events-none fixed left-[-10000px] top-0 w-[768px]" aria-hidden="true">
      <InvoiceView invoice={hiddenInvoice} />
    </div>
  );

  const pdfButton = (inv) => (
    <button
      onClick={() => setAttachFor(inv)}
      disabled={!!pdfJob}
      className="flex items-center gap-1 rounded-lg bg-accent px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-accent-dark disabled:opacity-40"
      title="Descarga un único PDF con la cuenta de cobro y tus documentos adjuntos"
    >
      <Download size={12} /> PDF + documentos
    </button>
  );

  const modals = (
    <>
      {hiddenDoc}
      {attachFor && (
        <AttachModal
          invoice={attachFor}
          documents={data.documents}
          onCancel={() => setAttachFor(null)}
          onGenerate={(docs) => { setPdfJob({ invoice: attachFor, docs }); setAttachFor(null); }}
        />
      )}
      {sendFor && (
        <SendModal
          invoice={sendFor}
          company={data.companies.find((c) => c.id === sendFor.companyId)}
          documents={data.documents}
          emailConfig={data.emailConfig}
          onSend={handleSend}
          onCancel={() => setSendFor(null)}
          onGoConfig={() => { setSendFor(null); setSection("documentacion"); }}
        />
      )}
    </>
  );

  // ================= MI DOCUMENTACION =================
  if (section === "documentacion") {
    const getCardStatus = (key) => {
      if (key === "profile") return data.profile?.legalName ? "Completo" : "Requiere atención";
      if (key === "email") return data.emailConfig?.configured ? "Completo" : "Requiere atención";
      if (key === "branding") return data.branding?.agencyName ? "Completo" : "Requiere atención";
      if (key === "documents") return "Completo";
      return "Requiere atención";
    };

    return (
      <div className="space-y-6">
        <ModeSwitch mode={mode} setMode={setMode} />
        <SectionTabs section={section} setSection={setSection} onBack={() => { setCurrentId(null); setOpenInvoiceId(null); }} />
        {banners}

        {/* Encabezado de tarjetas */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <DocumentationCard
            icon={User}
            label="Perfil emisor"
            status={getCardStatus("profile")}
            onClick={() => setActiveDocumentationSection("profile")}
            isActive={activeDocumentationSection === "profile"}
          />
          <DocumentationCard
            icon={Mail}
            label="Correo de envío"
            status={getCardStatus("email")}
            onClick={() => setActiveDocumentationSection("email")}
            isActive={activeDocumentationSection === "email"}
          />
          <DocumentationCard
            icon={Palette}
            label="Marca"
            status={getCardStatus("branding")}
            onClick={() => setActiveDocumentationSection("branding")}
            isActive={activeDocumentationSection === "branding"}
          />
          <DocumentationCard
            icon={FileText}
            label="Documentos"
            count={data.documents?.length || 0}
            status={getCardStatus("documents")}
            onClick={() => setActiveDocumentationSection("documents")}
            isActive={activeDocumentationSection === "documents"}
          />
        </div>

        {/* Layout principal: sidebar + content */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
          <div className="lg:col-span-1">
            <ConfigurationSidebar
              activeSection={activeDocumentationSection}
              onSelectSection={setActiveDocumentationSection}
            />
          </div>
          <div className="lg:col-span-3">
            <DocumentationContent activeSection={activeDocumentationSection}>
              {activeDocumentationSection === "profile" && (
                <ProfileForm initial={data.profile} template={data.template} onSaved={(profile) => setData({ ...data, profile })} />
              )}
              {activeDocumentationSection === "email" && (
                <EmailConfigForm initial={data.emailConfig} onSaved={(emailConfig) => setData({ ...data, emailConfig })} />
              )}
              {activeDocumentationSection === "branding" && (
                <BrandingForm initial={data.branding} onSaved={(branding) => setData({ ...data, branding })} />
              )}
              {activeDocumentationSection === "documents" && (
                <DocumentsManager documents={data.documents} onChange={(documents) => setData({ ...data, documents })} />
              )}
            </DocumentationContent>
          </div>
        </div>

        {modals}
      </div>
    );
  }

  // ================= ALTA / EDICION DE EMPRESA =================
  if (companyForm) {
    return (
      <div className="space-y-4">
        <button onClick={() => setCompanyForm(null)} className="flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-700">
          <ArrowLeft size={13} /> Volver
        </button>
        {banners}
        <CompanyForm
          initial={companyForm.initial || (companyForm.draftName ? { ...EMPTY_COMPANY, name: companyForm.draftName } : null)}
          isEdit={!!companyForm.initial}
          onSave={saveCompany}
          onCancel={() => setCompanyForm(null)}
        />
        {modals}
      </div>
    );
  }

  // ================= UNA CUENTA DE COBRO (vista previa + acciones) =================
  const openInvoice = data.invoices.find((i) => i.id === openInvoiceId) || null;
  if (openInvoice) {
    const n = String(openInvoice.number).padStart(3, "0");
    return (
      <div className="space-y-4">
        <button onClick={() => setOpenInvoiceId(null)} className="flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-700">
          <ArrowLeft size={13} /> Volver a {openInvoice.client?.name || "la empresa"}
        </button>
        {banners}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-extrabold text-slate-900">Cuenta de cobro N° {n}</h2>
            <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${STATUS_STYLE[openInvoice.status]}`}>{openInvoice.status}</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <select value={["borrador", "enviada", "pagada"].includes(openInvoice.status) ? openInvoice.status : "enviada"} onChange={(e) => setStatus(openInvoice, e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-700">
              <option value="borrador">Borrador</option>
              <option value="enviada">Enviada</option>
              <option value="pagada">Pagada</option>
            </select>
            <button onClick={() => duplicate(openInvoice)} title="Duplicar (cobro mensual)" className="flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50">
              <Copy size={12} /> Duplicar
            </button>
            <button
              onClick={() => setAttachFor(openInvoice)}
              disabled={!!pdfJob}
              className="flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40"
              title="Descarga un único PDF con la cuenta de cobro y tus documentos adjuntos"
            >
              <Download size={12} /> Descargar PDF
            </button>
            <button
              onClick={() => setSendFor(openInvoice)}
              className="flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-accent-dark"
              title="Manda la cuenta con el PDF adjunto desde tu propio correo"
            >
              <Mail size={14} /> Enviar por correo
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_260px]">
          {/* La vista previa ES el nodo que se captura para el PDF: lo que
              ves es literalmente lo que se manda. */}
          <div ref={previewRef} className="rounded-2xl bg-slate-100 p-4">
            <InvoiceView invoice={openInvoice} />
          </div>
          <div className="space-y-3">
            <Timeline events={openInvoice.events} />
            <button onClick={() => removeInvoice(openInvoice)} className="flex w-full items-center justify-center gap-1 rounded-lg border border-quemada/30 px-3 py-2 text-xs font-semibold text-quemada hover:bg-quemada/10">
              <Trash2 size={13} /> Eliminar cuenta
            </button>
          </div>
        </div>
        {modals}
      </div>
    );
  }

  // ================= DENTRO DE UNA EMPRESA =================
  if (current) {
    const list = invoicesOf(current.id);
    const totalCobrado = list.filter((i) => i.status === "pagada").reduce((s, i) => s + i.amount, 0);

    return (
      <div className="space-y-4">
        <button onClick={() => { setCurrentId(null); setCreatingInvoice(false); }} className="flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-700">
          <ArrowLeft size={13} /> Volver a empresas
        </button>
        {banners}

        <div className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent-light"><Building2 size={20} /></span>
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">{current.name}</h2>
              <p className="text-xs text-slate-500">
                {[current.doc, current.city, current.contactName, current.email].filter(Boolean).join(" · ") || "Sin datos adicionales"}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                {list.length} cuenta{list.length === 1 ? "" : "s"} · cobrado: <b className="text-slate-700">${fmtNum(totalCobrado)} COP</b>
                {current.defaults?.dueDays > 0 ? ` · plazo ${current.defaults.dueDays} días` : " · a la vista"}
                {current.defaults?.retencion && ` · retención ${current.defaults.retencionPct}%`}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <button onClick={() => setCompanyForm({ initial: current })} className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50">
              <Pencil size={13} /> Editar
            </button>
            <button onClick={() => removeCompany(current)} className="flex items-center gap-1 rounded-lg border border-quemada/30 px-3 py-2 text-xs font-semibold text-quemada hover:bg-quemada/10">
              <Trash2 size={13} /> Eliminar
            </button>
            {!creatingInvoice && (
              <button onClick={() => setCreatingInvoice(true)} className="flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-sm font-semibold text-white hover:bg-accent-dark">
                <Plus size={15} /> Nueva cuenta de cobro
              </button>
            )}
          </div>
        </div>

        {!data.profile && (
          <p className="rounded-xl border border-alerta/30 bg-alerta/10 p-3 text-xs text-slate-700">
            Antes de emitir, completá tus datos de emisor en{" "}
            <button onClick={() => setSection("documentacion")} className="font-bold underline">Mi documentación</button>.
          </p>
        )}

        {creatingInvoice && data.profile && (
          <InvoiceQuickForm
            company={current}
            prefill={invoicePrefill}
            onCancel={closeInvoiceForm}
            onCreated={(invoice) => {
              setData({ ...data, invoices: [invoice, ...data.invoices] });
              closeInvoiceForm();
              // Derecho a la vista previa: la ves como quedó y desde ahí la
              // descargás o la mandás, sin pasos intermedios.
              setOpenInvoiceId(invoice.id);
            }}
          />
        )}

        {list.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center">
            <Receipt size={28} className="mx-auto text-slate-300" />
            <p className="mt-2 text-sm font-semibold text-slate-600">Todavía no le cobraste a esta empresa</p>
            <p className="text-xs text-slate-500">Solo tenés que escribir concepto y monto: el resto ya está guardado.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {list.map((inv) => (
              <div key={inv.id} className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-4 shadow-sm ${inv.status === "vencida" ? "border-quemada/40" : "border-slate-200"}`}>
                {/* Toda la ficha abre la vista previa; los botones de la
                    derecha siguen siendo atajos que no pasan por ahí. */}
                <button onClick={() => setOpenInvoiceId(inv.id)} className="group min-w-0 flex-1 text-left">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-extrabold text-slate-900 group-hover:text-accent-light">N° {String(inv.number).padStart(3, "0")}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${STATUS_STYLE[inv.status]}`}>{inv.status}</span>
                    {inv.sentTo && <span className="hidden items-center gap-1 text-[10px] text-slate-400 sm:flex"><Mail size={10} /> {inv.sentTo}</span>}
                  </div>
                  <div className="mt-0.5 truncate text-xs text-slate-500">
                    {inv.concept} · ${fmtNum(inv.amount)} COP · {fmtDate(inv.createdAt)}
                    {inv.dueDate && ` · vence ${fmtDate(inv.dueDate)}`}
                  </div>
                </button>
                <div className="flex flex-wrap items-center gap-1.5">
                  <select value={["borrador", "enviada", "pagada"].includes(inv.status) ? inv.status : "enviada"} onChange={(e) => setStatus(inv, e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-700">
                    <option value="borrador">Borrador</option>
                    <option value="enviada">Enviada</option>
                    <option value="pagada">Pagada</option>
                  </select>
                  <button onClick={() => setOpenInvoiceId(inv.id)} title="Ver la cuenta y enviarla" className="flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50">
                    <Eye size={12} /> Ver
                  </button>
                  {data.emailConfig?.configured ? (
                    <button onClick={() => setSendFor(inv)} title="Enviar por correo" className="flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50">
                      <Mail size={12} /> Enviar
                    </button>
                  ) : null}
                  <button onClick={() => duplicate(inv)} title="Duplicar (cobro mensual)" className="flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50">
                    <Copy size={12} /> Duplicar
                  </button>
                  {pdfButton(inv)}
                  <button onClick={() => removeInvoice(inv)} title="Eliminar" className="rounded-lg border border-quemada/30 p-1.5 text-quemada hover:bg-quemada/10">
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
        <p className="text-[10px] italic text-slate-400">Este documento es una plantilla de apoyo y no constituye asesoría contable ni tributaria.</p>
        {modals}
      </div>
    );
  }

  // ================= LISTA DE EMPRESAS =================
  return (
    <div className="space-y-4">
      <ModeSwitch mode={mode} setMode={setMode} />
      <SectionTabs section={section} setSection={setSection} onBack={() => setCurrentId(null)} />
      {banners}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">Empresas</h2>
          <p className="text-sm text-slate-600">Cada empresa guarda sus datos: después solo escribís concepto y monto.</p>
        </div>
        <button onClick={() => setCompanyForm({})} className="flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-sm font-semibold text-white hover:bg-accent-dark">
          <Plus size={15} /> Nueva empresa
        </button>
      </div>

      {data.companies.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center">
          <Building2 size={28} className="mx-auto text-slate-300" />
          <p className="mt-2 text-sm font-semibold text-slate-600">Creá tu primera empresa</p>
          <p className="mx-auto mt-1 max-w-md text-xs text-slate-500">
            Cargás una vez el NIT, la ciudad y cómo te pagan. De ahí en más, cada cuenta de cobro es solo concepto y monto — y el PDF sale con tu cédula y RUT adjuntos.
          </p>
          <button onClick={() => setCompanyForm({})} className="mx-auto mt-4 flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white hover:bg-accent-dark">
            <Plus size={15} /> Crear empresa
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {data.companies.map((c) => {
            const list = invoicesOf(c.id);
            const pendiente = list.filter((i) => i.status !== "pagada").reduce((s, i) => s + i.amount, 0);
            const vencidas = list.filter((i) => i.status === "vencida").length;
            return (
              <button key={c.id} onClick={() => setCurrentId(c.id)} className="rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-accent/40 hover:shadow">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent-light"><Building2 size={18} /></span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-extrabold text-slate-900">{c.name}</div>
                    <div className="truncate text-[11px] text-slate-500">{[c.doc, c.city].filter(Boolean).join(" · ") || "Sin NIT ni ciudad"}</div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-600">{list.length} cuenta{list.length === 1 ? "" : "s"}</span>
                      {pendiente > 0 && <span className="rounded-full bg-sky-500/15 px-2 py-0.5 font-semibold text-sky-600">${fmtNum(pendiente)} por cobrar</span>}
                      {vencidas > 0 && <span className="rounded-full bg-quemada/15 px-2 py-0.5 font-semibold text-quemada">{vencidas} vencida{vencidas === 1 ? "" : "s"}</span>}
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
      {modals}
    </div>
  );
}

// Navegacion entre las dos mitades del modulo.
// Switch entre los dos lados del módulo: las cuentas que EMITÍS ("Yo cobro")
// y la bandeja de las que te MANDAN ("Me cobran").
function ModeSwitch({ mode, setMode }) {
  const btn = (id, label, Icon) => (
    <button
      onClick={() => setMode(id)}
      className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-sm font-bold transition ${
        mode === id ? "bg-accent text-white shadow-sm" : "text-slate-500 hover:text-slate-700"
      }`}
    >
      <Icon size={15} /> {label}
    </button>
  );
  return (
    <div className="flex gap-1 rounded-xl bg-slate-100 p-1">
      {btn("emito", "Yo cobro", Receipt)}
      {btn("recibo", "Me cobran", Inbox)}
    </div>
  );
}

function SectionTabs({ section, setSection, onBack }) {
  const tab = (id, label, Icon) => (
    <button
      onClick={() => { setSection(id); onBack?.(); }}
      className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
        section === id ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"
      }`}
    >
      <Icon size={14} /> {label}
    </button>
  );
  return (
    <div className="inline-flex gap-1 rounded-xl bg-slate-100 p-1">
      {tab("empresas", "Empresas", Building2)}
      {tab("documentacion", "Mi documentación", FileText)}
    </div>
  );
}
