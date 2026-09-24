// Pagina publica del link "Me cobran" (/s/:token): la abre un proveedor
// para mandarle una cuenta de cobro al usuario que le pasó el link.
//
// Dos caras segun quien la abra:
//  - Sin sesion (un tercero cualquiera): formulario para tipear concepto,
//    monto y subir sus documentos.
//  - Con sesion Creator Pulse: ademas puede elegir una de SUS cuentas de cobro
//    ya hechas y mandarla con un click (queda enlazada de los dos lados).
import { useEffect, useMemo, useState } from "react";
import { Loader2, Send, Upload, FileText, Check, Building2, X } from "lucide-react";
import { fetchBillingRequestInfo, submitBillingRequest, getBilling } from "../../lib/suiteApi.js";
import { getStoredAuth } from "../../lib/auth.js";
import { apiUrl } from "../../lib/api.js";
import { fmtNum } from "../../lib/money.js";
import { tx } from "../../lib/i18n.js";

const inputCls = "rounded-lg border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm";

const fileToDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(new Error(tx("No se pudo leer el archivo.", "Could not read the file.")));
    r.readAsDataURL(file);
  });

export default function BillingRequestPage({ token }) {
  const [state, setState] = useState({ loading: true, error: null, recipientName: null });
  const [done, setDone] = useState(false);
  const auth = getStoredAuth();
  const loggedIn = !!auth?.igUserId;

  useEffect(() => {
    fetchBillingRequestInfo(token)
      .then((info) => setState({ loading: false, error: null, recipientName: info.recipientName }))
      .catch((e) => setState({ loading: false, error: e.message, recipientName: null }));
  }, [token]);

  if (state.loading) {
    return <Centered><Loader2 size={28} className="animate-spin text-slate-400" /></Centered>;
  }
  if (state.error) {
    return (
      <Centered>
        <div className="max-w-sm rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
          <div className="text-3xl">🔗</div>
          <p className="mt-2 text-sm font-semibold text-slate-900">{tx("Este enlace no está disponible", "This link is not available")}</p>
          <p className="mt-1 text-xs text-slate-500">{state.error}</p>
        </div>
      </Centered>
    );
  }
  if (done) {
    return (
      <Centered>
        <div className="max-w-sm rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-sana/15 text-sana"><Check size={26} /></div>
          <p className="mt-3 text-base font-extrabold text-slate-900">{tx("¡Cuenta de cobro enviada!", "Invoice sent!")}</p>
          <p className="mt-1 text-sm text-slate-600">{tx(`${state.recipientName} la recibió en su bandeja y te avisará cuando la revise.`, `${state.recipientName} received it in their inbox and will let you know once they review it.`)}</p>
        </div>
      </Centered>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 px-4 py-8">
      <div className="mx-auto max-w-lg">
        <div className="mb-4 flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent/10 text-accent-light"><Building2 size={20} /></span>
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-widest text-slate-400">{tx("Enviar cuenta de cobro a", "Send invoice to")}</p>
            <h1 className="text-lg font-extrabold text-slate-900">{state.recipientName}</h1>
          </div>
        </div>
        {loggedIn
          ? <InstaPulseSender token={token} recipientName={state.recipientName} onDone={() => setDone(true)} />
          : <ManualForm token={token} onDone={() => setDone(true)} />}
        <p className="mt-4 text-center text-[10px] text-slate-400">{tx("Enviado de forma segura con Creator Pulse", "Sent securely with Creator Pulse")}</p>
      </div>
    </div>
  );
}

function Centered({ children }) {
  return <div className="flex min-h-screen items-center justify-center bg-slate-100 px-4">{children}</div>;
}

// ---- Formulario para un tercero sin cuenta ----
function ManualForm({ token, onDone }) {
  const [f, setF] = useState({ name: "", doc: "", city: "", email: "", concept: "", amount: "" });
  const [files, setFiles] = useState([]); // { dataUrl, label, fileName }
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const set = (k, v) => setF({ ...f, [k]: v });

  const addFile = async (file) => {
    if (!file) return;
    try {
      const dataUrl = await fileToDataUrl(file);
      setFiles((prev) => [...prev, { dataUrl, label: file.name, fileName: file.name }]);
    } catch (e) { setError(e.message); }
  };

  const submit = async () => {
    setBusy(true); setError(null);
    try {
      await submitBillingRequest(token, {
        from: { name: f.name, doc: f.doc, city: f.city, email: f.email },
        concept: f.concept,
        amount: Number(f.amount) || 0,
        documents: files,
      });
      onDone();
    } catch (e) { setError(e.message); setBusy(false); }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <input value={f.name} onChange={(e) => set("name", e.target.value)} placeholder={tx("Tu nombre o razón social", "Your name or company name")} className={`${inputCls} sm:col-span-2`} />
        <input value={f.doc} onChange={(e) => set("doc", e.target.value)} placeholder="CC / NIT" className={inputCls} />
        <input value={f.city} onChange={(e) => set("city", e.target.value)} placeholder={tx("Ciudad", "City")} className={inputCls} />
        <input value={f.email} onChange={(e) => set("email", e.target.value)} placeholder={tx("Tu email (para que te respondan)", "Your email (so they can reply)")} className={`${inputCls} sm:col-span-2`} />
        <input value={f.concept} onChange={(e) => set("concept", e.target.value)} placeholder={tx("Concepto (ej. Reel colaborativo)", "Concept (e.g. Collab reel)")} className={`${inputCls} sm:col-span-2`} />
        <div className="relative sm:col-span-2">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">$</span>
          <input value={f.amount} onChange={(e) => set("amount", e.target.value.replace(/[^\d]/g, ""))} placeholder={tx("Monto (COP)", "Amount (COP)")} inputMode="numeric" className={`${inputCls} w-full pl-7`} />
        </div>
      </div>

      <div className="mt-4">
        <p className="text-xs font-semibold text-slate-600">{tx("Documentos (cédula, RUT, tu cuenta de cobro en PDF…)", "Documents (ID, RUT, your invoice as a PDF…)")}</p>
        <input type="file" accept="application/pdf,image/jpeg,image/png" onChange={(e) => addFile(e.target.files?.[0])} className="hidden" id="req-file" />
        <label htmlFor="req-file" className="mt-2 flex w-fit cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
          <Upload size={14} /> {tx("Adjuntar archivo", "Attach file")}
        </label>
        {files.length > 0 && (
          <div className="mt-2 space-y-1.5">
            {files.map((file, i) => (
              <div key={i} className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs">
                <span className="flex min-w-0 items-center gap-2 text-slate-700"><FileText size={13} className="shrink-0 text-slate-400" /><span className="truncate">{file.fileName}</span></span>
                <button onClick={() => setFiles(files.filter((_, j) => j !== i))} className="shrink-0 text-slate-400 hover:text-quemada"><X size={13} /></button>
              </div>
            ))}
          </div>
        )}
      </div>

      {error && <p className="mt-3 text-sm text-quemada">⚠️ {error}</p>}
      <button
        onClick={submit}
        disabled={busy || !f.name.trim() || !f.concept.trim() || !(Number(f.amount) > 0)}
        className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:bg-accent-dark disabled:opacity-40"
      >
        {busy ? <><Loader2 size={15} className="animate-spin" /> {tx("Enviando…", "Sending…")}</> : <><Send size={15} /> {tx("Enviar cuenta de cobro", "Send invoice")}</>}
      </button>
    </div>
  );
}

// ---- Usuario logueado: elige una de sus cuentas de cobro ----
function InstaPulseSender({ token, recipientName, onDone }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [manual, setManual] = useState(false);

  useEffect(() => {
    getBilling().then(setData).catch((e) => setError(e.message));
  }, []);

  const invoices = data?.invoices || [];
  const documents = useMemo(() => (data?.documents || []).filter((d) => d.attachByDefault), [data]);
  const selected = invoices.find((i) => i.id === selectedId) || null;

  const send = async () => {
    if (!selected) return;
    setBusy(true); setError(null);
    try {
      // Se manda la data estructurada + los documentos de "Mi documentación"
      // (los binarios se re-leen como data URL). El receptor arma su propia
      // vista; no hace falta mandarle el PDF ya compuesto.
      const docs = await Promise.all(
        documents.map(async (d) => {
          const res = await fetch(apiUrl(`/api/billing/documents/${d.id}/file`), { headers: authHeadersLite() });
          const blob = await res.blob();
          const dataUrl = await blobToDataUrl(blob);
          return { dataUrl, label: d.label, fileName: d.fileName };
        })
      );
      await submitBillingRequest(token, {
        from: { name: selected.issuer?.legalName || "", doc: `${selected.issuer?.docType || ""} ${selected.issuer?.docNumber || ""}`.trim(), city: selected.issuer?.city || "", email: selected.issuer?.email || "" },
        concept: selected.concept,
        amount: selected.amount,
        documents: docs,
        sourceInvoiceId: selected.id,
      });
      onDone();
    } catch (e) { setError(e.message); setBusy(false); }
  };

  if (error && !data) return <p className="rounded-xl bg-quemada/10 p-3 text-sm text-quemada">⚠️ {error}</p>;
  if (!data) return <div className="flex justify-center py-8"><Loader2 size={22} className="animate-spin text-slate-400" /></div>;

  if (manual) return <ManualForm token={token} onDone={onDone} />;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <p className="text-sm text-slate-600">{tx("Elegí una de tus cuentas de cobro para enviársela a", "Choose one of your invoices to send to")} <b>{recipientName}</b>:</p>
      {invoices.length === 0 ? (
        <p className="mt-3 rounded-xl bg-slate-50 p-3 text-xs text-slate-500">
          {tx("No tenés cuentas de cobro todavía. Podés", "You don't have any invoices yet. You can")} <button onClick={() => setManual(true)} className="font-bold text-accent-light underline">{tx("cargar los datos a mano", "enter the details manually")}</button>.
        </p>
      ) : (
        <div className="mt-3 space-y-1.5">
          {invoices.map((inv) => (
            <button
              key={inv.id}
              onClick={() => setSelectedId(inv.id)}
              className={`flex w-full items-center justify-between gap-3 rounded-xl border p-3 text-left transition ${selectedId === inv.id ? "border-accent bg-accent/5" : "border-slate-200 hover:bg-slate-50"}`}
            >
              <div className="min-w-0">
                <div className="text-sm font-bold text-slate-900">N° {String(inv.number).padStart(3, "0")} · {inv.client?.name}</div>
                <div className="truncate text-xs text-slate-500">{inv.concept}</div>
              </div>
              <div className="shrink-0 text-sm font-extrabold text-slate-900">${fmtNum(inv.amount)}</div>
            </button>
          ))}
        </div>
      )}

      {documents.length > 0 && selected && (
        <p className="mt-3 text-[11px] text-slate-500">{tx("Se adjuntan:", "Attached:")} {documents.map((d) => d.label).join(", ")}.</p>
      )}
      {error && <p className="mt-3 text-sm text-quemada">⚠️ {error}</p>}
      {invoices.length > 0 && (
        <button onClick={send} disabled={busy || !selected} className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:bg-accent-dark disabled:opacity-40">
          {busy ? <><Loader2 size={15} className="animate-spin" /> {tx("Enviando…", "Sending…")}</> : <><Send size={15} /> {tx("Enviar a", "Send to")} {recipientName}</>}
        </button>
      )}
      <button onClick={() => setManual(true)} className="mt-2 w-full text-center text-xs font-semibold text-slate-500 hover:text-slate-700">
        {tx("…o cargar los datos a mano", "…or enter the details manually")}
      </button>
    </div>
  );
}

// authHeaders local para no crear dependencia circular con suiteApi.
function authHeadersLite() {
  const auth = getStoredAuth();
  return auth ? { "X-IG-Access-Token": auth.accessToken, "X-IG-User-Id": auth.igUserId } : {};
}
function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = reject;
    r.readAsDataURL(blob);
  });
}
