// Enviar la cotización por correo. El PDF se arma en el navegador (que es
// donde vive el render del documento) y el servidor solo lo adjunta.
import { useState } from "react";
import { X, Mail, Loader2, Paperclip, Link2, Info, Settings, Sparkles } from "lucide-react";
import ChipInput from "./ChipInput.jsx";
import { tx } from "../../lib/i18n.js";

const input = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-ambar";
const lbl = "block text-[11px] font-bold text-slate-600";

/** Rellena {documento}, {empresa} y {cliente} de las plantillas de la empresa. */
const fill = (tpl, vars) => String(tpl || "").replace(/\{(documento|empresa|cliente)\}/g, (_, k) => vars[k] ?? "");

export default function SendProposalModal({ proposal, company, url, emailConfig, onSend, onImprove, onClose, onGoConfig }) {
  const cfg = company?.sendConfig || {};
  const vars = { documento: proposal.title || tx("Propuesta comercial", "Commercial proposal"), empresa: company?.name || "", cliente: proposal.client || "" };

  const [to, setTo] = useState(proposal.clientData?.email ? [proposal.clientData.email] : []);
  const [cc, setCc] = useState([]);
  const [subject, setSubject] = useState(fill(cfg.subjectTemplate || "{documento} — {empresa}", vars));
  const [message, setMessage] = useState(fill(cfg.messageTemplate || tx("Hola {cliente},\n\nTe compartimos la propuesta que preparamos.\n\n{empresa}", "Hi {cliente},\n\nHere is the proposal we prepared for you.\n\n{empresa}"), vars));
  const [attachPdf, setAttachPdf] = useState(cfg.attachPdf !== false);
  const [includeLink, setIncludeLink] = useState(cfg.includeLink !== false && cfg.allowLink !== false);
  const [receipt, setReceipt] = useState(!!cfg.requestReadReceipt);
  const [busy, setBusy] = useState(false);
  const [improving, setImproving] = useState(false);
  const [undo, setUndo] = useState(null);
  const [error, setError] = useState("");

  // Guarda lo anterior para poder volver: si el texto mejorado no gusta, no se
  // perdió lo que el usuario había escrito.
  const improve = async () => {
    setImproving(true); setError("");
    try {
      const draft = await onImprove({ subject, message });
      setUndo({ subject, message });
      setSubject(draft.subject); setMessage(draft.message);
    } catch (e) { setError(e.message); }
    finally { setImproving(false); }
  };

  const send = async () => {
    setBusy(true); setError("");
    try {
      const body = includeLink ? `${message}\n\n${tx("Puedes verla aquí:", "You can view it here:")} ${url}` : message;
      await onSend({ to: to.join(", "), cc: cc.join(", "), subject, message: body, attachPdf, includeLink, requestReadReceipt: receipt });
    } catch (e) { setError(e.message); setBusy(false); }
  };

  if (!emailConfig?.from) {
    return (
      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
        <div className="w-full max-w-md rounded-2xl bg-white p-6 text-center shadow-2xl">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-ambar/15 text-ambar-dark"><Mail size={22} /></span>
          <h3 className="mt-3 text-lg font-extrabold text-slate-900">{tx("Falta configurar tu correo", "Your email isn't set up yet")}</h3>
          <p className="mt-1 text-sm text-slate-600">{tx("Para enviar propuestas hay que conectar antes la cuenta desde la que salen. Se configura una sola vez.", "To send proposals, first connect the account they are sent from. You only set it up once.")}</p>
          <div className="mt-4 flex justify-center gap-2">
            <button onClick={onClose} className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50">{tx("Cancelar", "Cancel")}</button>
            <button onClick={onGoConfig} className="flex items-center gap-1.5 rounded-lg bg-ambar px-4 py-2.5 text-sm font-extrabold text-white hover:brightness-95"><Settings size={15} /> {tx("Configurar correo", "Set up email")}</button>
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
            <h3 className="flex items-center gap-2 text-lg font-extrabold text-slate-900"><Mail size={18} className="text-ambar-dark" /> {tx("Enviar propuesta", "Send proposal")}</h3>
            <p className="text-xs text-slate-500">{tx("Desde", "From")} {cfg.fromName || emailConfig.fromName || emailConfig.from}{cfg.replyTo ? tx(` · respuestas a ${cfg.replyTo}`, ` · replies to ${cfg.replyTo}`) : ""}</p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"><X size={18} /></button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          <div><span className={lbl}>{tx("Para", "To")}</span><div className="mt-1"><ChipInput value={to} onChange={setTo} placeholder={tx("correo@cliente.com", "email@client.com")} /></div></div>
          <div><span className={lbl}>{tx("Copia", "CC")}</span><div className="mt-1"><ChipInput value={cc} onChange={setCc} placeholder={tx("Opcional", "Optional")} /></div></div>
          <label className="block"><span className={lbl}>{tx("Asunto", "Subject")}</span><input className={`${input} mt-1`} value={subject} onChange={(e) => setSubject(e.target.value)} /></label>

          <div>
            <div className="flex items-center justify-between gap-2">
              <span className={lbl}>{tx("Mensaje", "Message")}</span>
              <div className="flex items-center gap-2">
                {undo && <button onClick={() => { setSubject(undo.subject); setMessage(undo.message); setUndo(null); }} className="text-[11px] font-bold text-slate-500 hover:text-slate-900">{tx("Deshacer", "Undo")}</button>}
                <button disabled={improving} onClick={improve} className="flex items-center gap-1.5 rounded-lg border border-violet-300 px-2.5 py-1 text-[11px] font-bold text-violet-700 transition hover:bg-violet-50 disabled:opacity-50">
                  {improving ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />} {tx("Mejorar con IA", "Improve with AI")}
                </button>
              </div>
            </div>
            <textarea rows={7} className={`${input} mt-1 resize-y`} value={message} onChange={(e) => setMessage(e.target.value)} />
            <p className="mt-1 text-[10px] text-slate-400">{tx("La IA parte de lo que escribiste y lo pule; no inventa precios ni fechas.", "The AI starts from what you wrote and polishes it; it doesn't make up prices or dates.")}</p>
          </div>

          <div className="space-y-2.5 rounded-xl bg-slate-50 p-3.5">
            <label className="flex items-start gap-2.5">
              <input type="checkbox" checked={attachPdf} onChange={(e) => setAttachPdf(e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-[#E8A33D]" />
              <span className="text-sm text-slate-700"><Paperclip size={13} className="mr-1 inline text-slate-400" />{tx("Adjuntar el PDF de la propuesta", "Attach the proposal PDF")}</span>
            </label>
            <label className="flex items-start gap-2.5">
              <input type="checkbox" checked={includeLink} onChange={(e) => setIncludeLink(e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-[#E8A33D]" />
              <span className="text-sm text-slate-700"><Link2 size={13} className="mr-1 inline text-slate-400" />{tx("Incluir el enlace en el mensaje", "Include the link in the message")}</span>
            </label>
            <label className="flex items-start gap-2.5">
              <input type="checkbox" checked={receipt} onChange={(e) => setReceipt(e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-[#E8A33D]" />
              <span className="min-w-0">
                <span className="block text-sm text-slate-700">{tx("Solicitar confirmación de lectura", "Request read receipt")}</span>
                <span className="block text-[11px] text-slate-400">{tx("Es una petición al correo del destinatario; muchos clientes no la responden. El enlace sí registra la apertura.", "It's a request to the recipient's email; many clients ignore it. The link does record when it's opened.")}</span>
              </span>
            </label>
          </div>

          {includeLink && company?.sendConfig?.allowLink === false && (
            <p className="flex items-start gap-2 rounded-lg bg-alerta/10 p-3 text-xs text-slate-700">
              <Info size={13} className="mt-0.5 shrink-0 text-alerta" />
              {tx("Esta empresa tiene el acceso por enlace desactivado por defecto. Revisa que el enlace de esta cotización esté activo o el cliente no podrá abrirlo.", "This company has link access turned off by default. Make sure this quote's link is active or the client won't be able to open it.")}
            </p>
          )}

          {error && <p className="rounded-lg bg-quemada/10 p-3 text-sm text-quemada">{error}</p>}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-200 p-4">
          <button onClick={onClose} className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50">{tx("Cancelar", "Cancel")}</button>
          <button disabled={!to.length || busy} onClick={send} className="flex items-center gap-2 rounded-lg bg-ambar px-4 py-2.5 text-sm font-extrabold text-white hover:brightness-95 disabled:opacity-40">
            {busy ? <Loader2 size={15} className="animate-spin" /> : <Mail size={15} />} {tx("Enviar propuesta", "Send proposal")}
          </button>
        </div>
      </div>
    </div>
  );
}
