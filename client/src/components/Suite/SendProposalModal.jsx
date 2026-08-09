// Enviar la cotización por correo. El PDF se arma en el navegador (que es
// donde vive el render del documento) y el servidor solo lo adjunta.
import { useState } from "react";
import { X, Mail, Loader2, Paperclip, Link2, Info, Settings } from "lucide-react";
import ChipInput from "./ChipInput.jsx";

const input = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-ambar";
const lbl = "block text-[11px] font-bold text-slate-600";

/** Rellena {documento}, {empresa} y {cliente} de las plantillas de la empresa. */
const fill = (tpl, vars) => String(tpl || "").replace(/\{(documento|empresa|cliente)\}/g, (_, k) => vars[k] ?? "");

export default function SendProposalModal({ proposal, company, url, emailConfig, onSend, onClose, onGoConfig }) {
  const cfg = company?.sendConfig || {};
  const vars = { documento: proposal.title || "Propuesta comercial", empresa: company?.name || "", cliente: proposal.client || "" };

  const [to, setTo] = useState(proposal.clientData?.email ? [proposal.clientData.email] : []);
  const [cc, setCc] = useState([]);
  const [subject, setSubject] = useState(fill(cfg.subjectTemplate || "{documento} — {empresa}", vars));
  const [message, setMessage] = useState(fill(cfg.messageTemplate || "Hola {cliente},\n\nTe compartimos la propuesta que preparamos.\n\n{empresa}", vars));
  const [attachPdf, setAttachPdf] = useState(cfg.attachPdf !== false);
  const [includeLink, setIncludeLink] = useState(cfg.includeLink !== false && cfg.allowLink !== false);
  const [receipt, setReceipt] = useState(!!cfg.requestReadReceipt);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const send = async () => {
    setBusy(true); setError("");
    try {
      const body = includeLink ? `${message}\n\nPuedes verla aquí: ${url}` : message;
      await onSend({ to: to.join(", "), cc: cc.join(", "), subject, message: body, attachPdf, includeLink, requestReadReceipt: receipt });
    } catch (e) { setError(e.message); setBusy(false); }
  };

  if (!emailConfig?.from) {
    return (
      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
        <div className="w-full max-w-md rounded-2xl bg-white p-6 text-center shadow-2xl">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-ambar/15 text-ambar-dark"><Mail size={22} /></span>
          <h3 className="mt-3 text-lg font-extrabold text-slate-900">Falta configurar tu correo</h3>
          <p className="mt-1 text-sm text-slate-600">Para enviar propuestas hay que conectar antes la cuenta desde la que salen. Se configura una sola vez.</p>
          <div className="mt-4 flex justify-center gap-2">
            <button onClick={onClose} className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50">Cancelar</button>
            <button onClick={onGoConfig} className="flex items-center gap-1.5 rounded-lg bg-ambar px-4 py-2.5 text-sm font-extrabold text-white hover:brightness-95"><Settings size={15} /> Configurar correo</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="flex max-h-[92vh] w-full max-w-xl flex-col rounded-2xl bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 p-5">
          <div>
            <h3 className="flex items-center gap-2 text-lg font-extrabold text-slate-900"><Mail size={18} className="text-ambar-dark" /> Enviar propuesta</h3>
            <p className="text-xs text-slate-500">Desde {cfg.fromName || emailConfig.fromName || emailConfig.from}{cfg.replyTo ? ` · respuestas a ${cfg.replyTo}` : ""}</p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"><X size={18} /></button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          <div><span className={lbl}>Para</span><div className="mt-1"><ChipInput value={to} onChange={setTo} placeholder="correo@cliente.com" /></div></div>
          <div><span className={lbl}>Copia</span><div className="mt-1"><ChipInput value={cc} onChange={setCc} placeholder="Opcional" /></div></div>
          <label className="block"><span className={lbl}>Asunto</span><input className={`${input} mt-1`} value={subject} onChange={(e) => setSubject(e.target.value)} /></label>
          <label className="block"><span className={lbl}>Mensaje</span><textarea rows={7} className={`${input} mt-1 resize-y`} value={message} onChange={(e) => setMessage(e.target.value)} /></label>

          <div className="space-y-2.5 rounded-xl bg-slate-50 p-3.5">
            <label className="flex items-start gap-2.5">
              <input type="checkbox" checked={attachPdf} onChange={(e) => setAttachPdf(e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-[#E8A33D]" />
              <span className="text-sm text-slate-700"><Paperclip size={13} className="mr-1 inline text-slate-400" />Adjuntar el PDF de la propuesta</span>
            </label>
            <label className="flex items-start gap-2.5">
              <input type="checkbox" checked={includeLink} onChange={(e) => setIncludeLink(e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-[#E8A33D]" />
              <span className="text-sm text-slate-700"><Link2 size={13} className="mr-1 inline text-slate-400" />Incluir el enlace en el mensaje</span>
            </label>
            <label className="flex items-start gap-2.5">
              <input type="checkbox" checked={receipt} onChange={(e) => setReceipt(e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-[#E8A33D]" />
              <span className="min-w-0">
                <span className="block text-sm text-slate-700">Solicitar confirmación de lectura</span>
                <span className="block text-[11px] text-slate-400">Es una petición al correo del destinatario; muchos clientes no la responden. El enlace sí registra la apertura.</span>
              </span>
            </label>
          </div>

          {includeLink && company?.sendConfig?.allowLink === false && (
            <p className="flex items-start gap-2 rounded-lg bg-alerta/10 p-3 text-xs text-slate-700">
              <Info size={13} className="mt-0.5 shrink-0 text-alerta" />
              Esta empresa tiene el acceso por enlace desactivado por defecto. Revisa que el enlace de esta cotización esté activo o el cliente no podrá abrirlo.
            </p>
          )}

          {error && <p className="rounded-lg bg-quemada/10 p-3 text-sm text-quemada">{error}</p>}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-200 p-4">
          <button onClick={onClose} className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50">Cancelar</button>
          <button disabled={!to.length || busy} onClick={send} className="flex items-center gap-2 rounded-lg bg-ambar px-4 py-2.5 text-sm font-extrabold text-white hover:brightness-95 disabled:opacity-40">
            {busy ? <Loader2 size={15} className="animate-spin" /> : <Mail size={15} />} Enviar propuesta
          </button>
        </div>
      </div>
    </div>
  );
}
