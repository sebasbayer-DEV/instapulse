// Crear / editar una empresa emisora. Organizada en pestañas para que no sea
// un formulario interminable, y con la propuesta armándose a la derecha
// mientras se escribe: el logo, los colores y la firma se ven donde van a
// aparecer de verdad, no como campos sueltos.
import { useState } from "react";
import { Building2, Palette, PenLine, Send, Upload, X, Trash2, ChevronDown, Pencil, Loader2, Eye, Info, Link2, Mail, Plus } from "lucide-react";

const input = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-ambar";
const lbl = "block text-[11px] font-bold text-slate-600";

const FONTS = [
  { id: "inter", label: "Inter (moderna)" },
  { id: "georgia", label: "Georgia (serif clásica)" },
  { id: "arial", label: "Arial (neutra)" },
];

export const EMPTY_COMPANY = {
  name: "", legalName: "", taxId: "", address: "", city: "", country: "Colombia",
  phone: "", email: "", website: "", signerName: "", signerRole: "",
  color: "#E8A33D", secondaryColor: "#1F2937", fontFamily: "inter",
  logoDataUrl: null, signatureDataUrl: null, coverImageDataUrl: null,
  coverText: "Hola,\n\nGracias por considerar nuestros servicios. A continuación encontrarás nuestra propuesta personalizada.",
  defaultTerms: "Los precios están expresados en pesos colombianos. Validez de la oferta: 30 días calendario.",
  closingText: "Gracias por su tiempo y por considerar esta propuesta. Quedamos atentos a cualquier ajuste que necesiten.",
  defaultLanguage: "es", status: "activa",
  sendConfig: {
    allowLink: true, attachPdf: true, includeLink: true, requestReadReceipt: false,
    defaultExpiryDays: 30, fromName: "", replyTo: "",
    subjectTemplate: "{documento} — {empresa}",
    messageTemplate: "Hola {cliente},\n\nTe compartimos la propuesta que preparamos. Cualquier duda quedamos atentos.\n\n{empresa}",
  },
};

const TABS = [
  { id: "fiscales", label: "Datos fiscales", icon: Building2 },
  { id: "identidad", label: "Identidad visual", icon: Palette },
  { id: "textos", label: "Firma y textos", icon: PenLine },
  { id: "envio", label: "Configuración de envío", icon: Send },
];

const fileToDataUrl = (file) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); });

function Field({ label, required, children, hint }) {
  return (
    <label className="block">
      <span className={lbl}>{label}{required && <span className="text-quemada"> *</span>}</span>
      <div className="mt-1">{children}</div>
      {hint && <span className="mt-1 block text-[10px] text-slate-400">{hint}</span>}
    </label>
  );
}

/** Zona de carga compacta: si ya hay imagen, se ve la imagen y no un recuadro vacío. */
function ImageSlot({ label, hint, value, onChange, onError, className = "h-16" }) {
  return (
    <Field label={label} hint={hint}>
      {value ? (
        <div className={`flex ${className} items-center gap-3 rounded-lg border border-slate-200 bg-white px-3`}>
          <img src={value} alt="" className="max-h-12 max-w-[190px] object-contain" />
          <button onClick={() => onChange(null)} title="Quitar" className="ml-auto text-slate-300 hover:text-quemada"><Trash2 size={16} /></button>
        </div>
      ) : (
        <label className={`flex ${className} cursor-pointer items-center justify-center gap-2 rounded-lg border-2 border-dashed border-slate-300 text-xs font-semibold text-slate-500 transition hover:border-ambar hover:text-ambar-dark`}>
          <Upload size={15} /> Subir imagen
          <input hidden type="file" accept="image/*" onChange={async (e) => {
            const f = e.target.files?.[0]; if (!f) return;
            const url = await fileToDataUrl(f);
            if (url.length > 1_400_000) return onError("La imagen es muy grande (máximo 1 MB).");
            onChange(url); e.target.value = "";
          }} />
        </label>
      )}
    </Field>
  );
}

/** Texto largo como resumen editable: se ve una línea, se abre solo si hace falta. */
function TextRow({ label, value, onChange, placeholder, rows = 5 }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-slate-100 last:border-0">
      <div className="flex items-start gap-3 py-3">
        <span className="w-48 shrink-0 pt-0.5 text-sm font-semibold text-slate-700">{label}</span>
        {open ? (
          <textarea autoFocus rows={rows} value={value || ""} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={`${input} flex-1 resize-y`} />
        ) : (
          <button onClick={() => setOpen(true)} className="min-w-0 flex-1 text-left text-sm leading-relaxed text-slate-500">
            <span className="line-clamp-2">{value || <span className="text-slate-400">{placeholder}</span>}</span>
          </button>
        )}
        <button onClick={() => setOpen((v) => !v)} title={open ? "Listo" : "Editar"} className="shrink-0 rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
          {open ? <ChevronDown size={16} /> : <Pencil size={14} />}
        </button>
      </div>
    </div>
  );
}

function Toggle({ checked, onChange, label, hint }) {
  return (
    <label className="flex cursor-pointer items-start gap-2.5">
      <input type="checkbox" checked={!!checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 accent-[#E8A33D]" />
      <span className="min-w-0">
        <span className="block text-sm text-slate-700">{label}</span>
        {hint && <span className="block text-[11px] text-slate-400">{hint}</span>}
      </span>
    </label>
  );
}

/** La propuesta como la va a ver el cliente, en chiquito y en vivo. */
function LivePreview({ f }) {
  const today = new Date().toLocaleDateString("es-CO", { day: "2-digit", month: "long", year: "numeric" });
  const fontStack = { inter: "'Inter', system-ui, sans-serif", georgia: "Georgia, serif", arial: "Arial, Helvetica, sans-serif" }[f.fontFamily] || "'Inter', system-ui, sans-serif";
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm" style={{ fontFamily: fontStack }}>
      {f.coverImageDataUrl && <img src={f.coverImageDataUrl} alt="" className="h-20 w-full object-cover" />}
      <div className="p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex min-w-0 items-center gap-2.5">
            {f.logoDataUrl
              ? <img src={f.logoDataUrl} alt="" className="h-10 max-w-[120px] object-contain" />
              : <span className="flex h-10 w-10 items-center justify-center rounded bg-slate-100 text-xs font-black text-slate-400">{(f.name || "SB").slice(0, 2).toUpperCase()}</span>}
            <div className="min-w-0">
              <div className="truncate text-sm font-extrabold text-slate-900">{f.name || "Nombre comercial"}</div>
              {f.legalName && <div className="truncate text-[9px] uppercase tracking-widest text-slate-400">{f.legalName}</div>}
            </div>
          </div>
          <div className="shrink-0 text-right text-[9px] leading-relaxed text-slate-500">
            {f.taxId && <div><b className="text-slate-700">NIT</b> {f.taxId}</div>}
            {f.address && <div>{f.address}</div>}
            {(f.city || f.country) && <div>{[f.city, f.country].filter(Boolean).join(", ")}</div>}
            {f.email && <div>{f.email}</div>}
            {f.phone && <div>{f.phone}</div>}
          </div>
        </div>

        <div className="my-3 h-px w-full" style={{ background: f.color }} />

        <div className="text-sm font-extrabold uppercase tracking-wide" style={{ color: f.color }}>Propuesta comercial</div>
        <div className="mt-2 text-[10px] text-slate-600">A la atención de: Cliente Ejemplo S.A.S.</div>
        <div className="text-[10px] text-slate-600">Fecha: {today}</div>

        <div className="mt-3 text-[10px] font-bold" style={{ color: f.color }}>Mensaje de apertura</div>
        <p className="mt-0.5 line-clamp-3 whitespace-pre-line text-[10px] leading-relaxed text-slate-600">{f.coverText || "Aquí aparece el mensaje con el que abren tus propuestas."}</p>

        <div className="mt-5">
          {f.signatureDataUrl
            ? <img src={f.signatureDataUrl} alt="" className="mb-1 h-10 max-w-[150px] object-contain" />
            : <div className="mb-1 h-10 w-32 rounded border border-dashed border-slate-200" />}
          <div className="text-[11px] font-extrabold" style={{ color: f.secondaryColor }}>{f.signerName || "Nombre de quien firma"}</div>
          <div className="text-[9px] text-slate-500">{f.signerRole || "Cargo"}</div>
        </div>
      </div>
    </div>
  );
}

/**
 * @param embedded  Se monta dentro del detalle de empresa: sin encabezado
 *                  propio, para no repetir el título y los botones de arriba.
 * @param only      Ids de pestañas visibles. Con una sola, la barra desaparece.
 */
export default function CompanyEditor({ initial, embedded, only, onSave, onSaveAndCreate, onCancel }) {
  const [f, setF] = useState({ ...EMPTY_COMPANY, ...(initial || {}), sendConfig: { ...EMPTY_COMPANY.sendConfig, ...(initial?.sendConfig || {}) } });
  const visibleTabs = TABS.filter((t) => !only || only.includes(t.id));
  const [tab, setTab] = useState(visibleTabs[0]?.id || "fiscales");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const setSend = (k, v) => setF((x) => ({ ...x, sendConfig: { ...x.sendConfig, [k]: v } }));

  const editing = !!initial?.id;
  const valid = f.name.trim().length > 0;

  const run = async (which, fn) => {
    setBusy(which); setError("");
    try { await fn(f); } catch (e) { setError(e.message); } finally { setBusy(""); }
  };

  return (
    <div className="space-y-4">
      {/* Encabezado (no en modo embebido: el detalle de empresa ya tiene el suyo) */}
      {!embedded && (
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-400">
              <button onClick={onCancel} className="hover:text-slate-700">Empresas emisoras</button> / <span className="text-slate-600">{editing ? f.name || "Empresa" : "Nueva empresa"}</span>
            </div>
            <h2 className="mt-1 text-2xl font-extrabold text-slate-900">{editing ? "Editar empresa emisora" : "Nueva empresa emisora"}</h2>
            <p className="text-sm text-slate-500">Configura la identidad que aparecerá en todas sus cotizaciones.</p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={onCancel} className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-50">Cancelar</button>
            <button disabled={!valid || !!busy} onClick={() => run("save", onSave)} className="flex items-center gap-2 rounded-lg bg-ambar px-4 py-2.5 text-sm font-extrabold text-white transition hover:brightness-95 disabled:opacity-40">
              {busy === "save" && <Loader2 size={15} className="animate-spin" />} Guardar empresa
            </button>
          </div>
        </div>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {/* Pestañas */}
          {visibleTabs.length > 1 && (
            <div className="flex flex-wrap gap-1 border-b border-slate-200">
              {visibleTabs.map((t) => (
                <button key={t.id} onClick={() => setTab(t.id)}
                  className={`-mb-px flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-bold transition ${tab === t.id ? "border-ambar text-ambar-dark" : "border-transparent text-slate-500 hover:text-slate-800"}`}>
                  <t.icon size={15} /> {t.label}
                </button>
              ))}
            </div>
          )}

          {tab === "fiscales" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="mb-4 flex items-center gap-2 font-bold text-slate-900"><Building2 size={16} className="text-ambar-dark" /> Información de la empresa</div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Nombre comercial" required><input className={input} value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="Sebas Bayer" autoFocus /></Field>
                <Field label="Razón social"><input className={input} value={f.legalName} onChange={(e) => set("legalName", e.target.value)} placeholder="Sebas Bayer SAS" /></Field>
                <Field label="NIT / identificación fiscal"><input className={input} value={f.taxId} onChange={(e) => set("taxId", e.target.value)} placeholder="1.234.567.890-1" /></Field>
                <Field label="Correo"><input className={input} value={f.email} onChange={(e) => set("email", e.target.value)} placeholder="hola@sebasbayer.com" /></Field>
                <Field label="Teléfono"><input className={input} value={f.phone} onChange={(e) => set("phone", e.target.value)} placeholder="+57 300 123 4567" /></Field>
                <Field label="Sitio web"><input className={input} value={f.website} onChange={(e) => set("website", e.target.value)} placeholder="https://sebasbayer.com" /></Field>
                <Field label="Dirección"><input className={input} value={f.address} onChange={(e) => set("address", e.target.value)} placeholder="Carrera 15 # 93A - 84, Oficina 301" /></Field>
                <div className="grid grid-cols-2 gap-4">
                  <Field label="Ciudad"><input className={input} value={f.city} onChange={(e) => set("city", e.target.value)} placeholder="Bogotá" /></Field>
                  <Field label="País"><input className={input} value={f.country} onChange={(e) => set("country", e.target.value)} placeholder="Colombia" /></Field>
                </div>
                <Field label="Nombre de quien firma"><input className={input} value={f.signerName} onChange={(e) => set("signerName", e.target.value)} placeholder="Sebastián Bayer" /></Field>
                <Field label="Cargo de quien firma"><input className={input} value={f.signerRole} onChange={(e) => set("signerRole", e.target.value)} placeholder="Representante legal" /></Field>
              </div>
            </div>
          )}

          {tab === "identidad" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="mb-4 flex items-center gap-2 font-bold text-slate-900"><Palette size={16} className="text-ambar-dark" /> Identidad visual</div>
              <div className="grid gap-4 sm:grid-cols-2">
                <ImageSlot label="Logo" hint="PNG o SVG. Recomendado 512×512 px." value={f.logoDataUrl} onChange={(v) => set("logoDataUrl", v)} onError={setError} />
                <ImageSlot label="Firma para el PDF" hint="PNG o JPG con fondo transparente." value={f.signatureDataUrl} onChange={(v) => set("signatureDataUrl", v)} onError={setError} />
                <Field label="Color principal">
                  <div className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-2">
                    <input type="color" value={f.color} onChange={(e) => set("color", e.target.value)} className="h-7 w-8 cursor-pointer border-0 bg-transparent p-0" />
                    <input value={f.color} onChange={(e) => set("color", e.target.value)} className="w-full py-2 text-sm outline-none" />
                  </div>
                </Field>
                <Field label="Color secundario">
                  <div className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-2">
                    <input type="color" value={f.secondaryColor} onChange={(e) => set("secondaryColor", e.target.value)} className="h-7 w-8 cursor-pointer border-0 bg-transparent p-0" />
                    <input value={f.secondaryColor} onChange={(e) => set("secondaryColor", e.target.value)} className="w-full py-2 text-sm outline-none" />
                  </div>
                </Field>
                <Field label="Tipografía">
                  <select className={input} value={f.fontFamily} onChange={(e) => set("fontFamily", e.target.value)}>
                    {FONTS.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
                  </select>
                </Field>
                <ImageSlot label="Portada predeterminada" hint="Opcional. Se ve como banner arriba del documento." value={f.coverImageDataUrl} onChange={(v) => set("coverImageDataUrl", v)} onError={setError} />
              </div>
            </div>
          )}

          {tab === "textos" && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="mb-3 flex items-center gap-2 font-bold text-slate-900"><PenLine size={16} className="text-ambar-dark" /> Firma</div>
                <div className="grid gap-4 sm:grid-cols-3">
                  <Field label="Nombre de quien firma"><input className={input} value={f.signerName} onChange={(e) => set("signerName", e.target.value)} /></Field>
                  <Field label="Cargo"><input className={input} value={f.signerRole} onChange={(e) => set("signerRole", e.target.value)} /></Field>
                  <Field label="Idioma predeterminado">
                    <select className={input} value={f.defaultLanguage} onChange={(e) => set("defaultLanguage", e.target.value)}><option value="es">Español</option><option value="en">English</option></select>
                  </Field>
                  <div className="sm:col-span-3">
                    <ImageSlot label="Firma para el PDF" hint="La misma que aparece al final del documento." value={f.signatureDataUrl} onChange={(v) => set("signatureDataUrl", v)} onError={setError} />
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="mb-1 flex items-center gap-2 font-bold text-slate-900">Textos predeterminados</div>
                <p className="mb-2 text-xs text-slate-500">Se cargan solos en cada cotización nueva de esta empresa. Ahí se pueden cambiar sin afectar estos.</p>
                <TextRow label="Mensaje de apertura" value={f.coverText} onChange={(v) => set("coverText", v)} placeholder="Con qué texto abren tus propuestas" />
                <TextRow label="Condiciones predeterminadas" value={f.defaultTerms} onChange={(v) => set("defaultTerms", v)} placeholder="Vigencia, impuestos, exclusiones" />
                <TextRow label="Texto final de agradecimiento" value={f.closingText} onChange={(v) => set("closingText", v)} placeholder="Con qué cierran tus propuestas" rows={3} />
              </div>
            </div>
          )}

          {tab === "envio" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="mb-1 flex items-center gap-2 font-bold text-slate-900"><Send size={16} className="text-ambar-dark" /> Configuración de envío</div>
              <p className="mb-4 text-xs text-slate-500">Valores por defecto para las cotizaciones de esta empresa. Cada cotización puede cambiarlos al momento de enviarla.</p>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-3">
                  <Toggle checked={f.sendConfig.allowLink} onChange={(v) => setSend("allowLink", v)} label="Permitir acceso mediante enlace" hint="El cliente puede abrir la cotización sin cuenta." />
                  <Toggle checked={f.sendConfig.attachPdf} onChange={(v) => setSend("attachPdf", v)} label="Adjuntar PDF al correo" />
                  <Toggle checked={f.sendConfig.includeLink} onChange={(v) => setSend("includeLink", v)} label="Incluir enlace en el correo" />
                  <Toggle checked={f.sendConfig.requestReadReceipt} onChange={(v) => setSend("requestReadReceipt", v)} label="Solicitar confirmación de lectura" hint="Pide acuse al servidor de correo del destinatario; no todos responden." />
                </div>
                <div className="space-y-4">
                  <Field label="Expiración predeterminada del enlace" hint="0 = el enlace no expira solo.">
                    <div className="flex items-center rounded-lg border border-slate-300 bg-white px-3">
                      <input type="number" min="0" max="365" value={f.sendConfig.defaultExpiryDays} onChange={(e) => setSend("defaultExpiryDays", e.target.value)} className="w-full py-2.5 text-sm outline-none" />
                      <span className="text-xs text-slate-400">días</span>
                    </div>
                  </Field>
                  <Field label="Remitente"><input className={input} value={f.sendConfig.fromName} onChange={(e) => setSend("fromName", e.target.value)} placeholder={f.name || "Nombre que verá el cliente"} /></Field>
                  <Field label="Correo de respuesta"><input className={input} value={f.sendConfig.replyTo} onChange={(e) => setSend("replyTo", e.target.value)} placeholder={f.email || "respuestas@empresa.com"} /></Field>
                </div>
              </div>

              <div className="mt-4 space-y-3">
                <Field label="Plantilla de asunto" hint="Puedes usar {documento}, {empresa} y {cliente}.">
                  <input className={input} value={f.sendConfig.subjectTemplate} onChange={(e) => setSend("subjectTemplate", e.target.value)} />
                </Field>
                <Field label="Plantilla del mensaje" hint="Puedes usar {documento}, {empresa} y {cliente}.">
                  <textarea rows={5} className={`${input} resize-y`} value={f.sendConfig.messageTemplate} onChange={(e) => setSend("messageTemplate", e.target.value)} />
                </Field>
              </div>
            </div>
          )}

          {error && <p className="rounded-lg bg-quemada/10 p-3 text-sm text-quemada">{error}</p>}

          <div className="flex flex-wrap items-center gap-2">
            <button disabled={!valid || !!busy} onClick={() => run("save", onSave)} className={embedded
              ? "flex items-center gap-2 rounded-lg bg-ambar px-4 py-2.5 text-sm font-extrabold text-white transition hover:brightness-95 disabled:opacity-40"
              : "rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-40"}>
              {busy === "save" && <Loader2 size={15} className="animate-spin" />} Guardar cambios
            </button>
            {!embedded && (
              <button disabled={!valid || !!busy} onClick={() => run("create", onSaveAndCreate)} className="flex items-center gap-2 rounded-lg bg-ambar px-4 py-2.5 text-sm font-extrabold text-white transition hover:brightness-95 disabled:opacity-40">
                {busy === "create" ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />} Guardar y crear cotización
              </button>
            )}
          </div>
        </div>

        {/* Vista previa + envío rápido */}
        <aside className="space-y-4 lg:sticky lg:top-4">
          <div>
            <div className="mb-2 flex items-center gap-1.5 text-sm font-bold text-slate-700"><Eye size={15} className="text-slate-400" /> Vista previa de la propuesta</div>
            <LivePreview f={f} />
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex items-center gap-1.5 font-bold text-slate-900"><Send size={15} className="text-ambar-dark" /> Envío rápido</div>
            <p className="mt-1 text-xs text-slate-500">Después de crear una cotización podrás compartirla sin salir del módulo.</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button disabled className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold text-slate-400" title="Disponible al guardar la empresa y crear una cotización"><Link2 size={14} /> Generar link</button>
              <button disabled className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold text-slate-400" title="Disponible al guardar la empresa y crear una cotización"><Mail size={14} /> Enviar PDF por correo</button>
            </div>
            <p className="mt-2 flex items-start gap-1.5 text-[11px] text-slate-400"><Info size={12} className="mt-0.5 shrink-0" /> Disponible al guardar la empresa y crear una cotización.</p>

            <div className="mt-4 border-t border-slate-200 pt-3">
              <div className="mb-2 text-xs font-bold text-slate-600">Opciones por defecto para futuras cotizaciones</div>
              <div className="space-y-2">
                <Toggle checked={f.sendConfig.allowLink} onChange={(v) => setSend("allowLink", v)} label="Permitir acceso mediante enlace" />
                <Toggle checked={f.sendConfig.attachPdf} onChange={(v) => setSend("attachPdf", v)} label="Adjuntar PDF al correo" />
                <Toggle checked={f.sendConfig.requestReadReceipt} onChange={(v) => setSend("requestReadReceipt", v)} label="Solicitar confirmación de lectura" />
              </div>
              <button onClick={() => setTab("envio")} className="mt-3 text-[11px] font-bold text-ambar-dark hover:underline">Ver toda la configuración de envío →</button>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
