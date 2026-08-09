// Propuestas / cotizaciones — editor por pasos (Cliente → Servicios →
// Condiciones → Revisión) con el documento real siempre a la vista.
//
// El panel derecho no "estima": llama a proposalTotals, la misma funcion que
// usa ProposalView para imprimir el PDF, asi que lo que muestra el resumen es
// literalmente lo que va a decir el documento.
import { useEffect, useRef, useState } from "react";
import { Plus, Loader2, ArrowLeft, Printer, Link2, Trash2, Receipt, FileSignature, X, Building2, Pencil, Sparkles, Languages, Upload, ChevronRight, ChevronDown, ChevronUp, GripVertical, Eye, Check, AlertCircle } from "lucide-react";
import { getProposals, createProposal, updateProposal, deleteProposal, createProposalCompany, updateProposalCompany, deleteProposalCompany, writeProposalWithAi, translateProposalToEnglish, getProposalTrm, importProposalReference } from "../../lib/suiteApi.js";
import ProposalView from "./ProposalView.jsx";
import { appUrl } from "../../lib/basePath.js";
import { itemTotal, proposalTotals } from "../../lib/money.js";

const fmtDate = (iso) => iso ? new Date(iso).toLocaleDateString("es-CO", { day:"2-digit", month:"short", year:"numeric" }) : "-";
const fmtTime = (ms) => new Date(ms).toLocaleTimeString("es-CO", { hour:"2-digit", minute:"2-digit" });
const STATUS_STYLE = { borrador:"bg-slate-100 text-slate-600", enviada:"bg-sky-500/15 text-sky-600", aceptada:"bg-sana/15 text-sana", rechazada:"bg-quemada/15 text-quemada" };
const input = "w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm";
const EMPTY_COMPANY = { name:"", legalName:"", taxId:"", address:"", city:"", phone:"", email:"", website:"", signerName:"", signerRole:"", color:"#202124", secondaryColor:"#64748b", logoDataUrl:null, signatureDataUrl:null, coverText:"Hola,\n\nGracias por la oportunidad de presentar esta propuesta. Hemos preparado una solución alineada con sus objetivos, con un alcance claro, entregables medibles y condiciones transparentes.\n\nEsperamos poder acompañarlos en este proyecto.", defaultTerms:"Vigencia de la cotización: 30 días. Los valores no incluyen impuestos ni costos de terceros, salvo que se indique expresamente." };

// Cada seccion necesita una identidad estable: si la lista se reordena o se
// borra algo, indexar por posicion abriria o editaria la seccion equivocada.
let uidSeq = 0;
const uid = () => `sec${++uidSeq}`;
const EMPTY_ITEM = () => ({ _uid: uid(), name:"", description:"", quantity:1, unit:"unidad", unitPrice:"", months:1, priceOptions:[] });
const withUids = (items) => (Array.isArray(items) && items.length ? items : [{}]).map((x) => ({ ...EMPTY_ITEM(), ...x }));
const EMPTY_ROW = () => ({ label:"", description:"", quantity:1, unitPrice:"", priceCop:"" });

const fileUrl = (file) => new Promise((resolve,reject) => { const r=new FileReader(); r.onload=()=>resolve(r.result); r.onerror=reject; r.readAsDataURL(file); });
const money = (n) => new Intl.NumberFormat("es-CO", { style:"currency", currency:"COP", maximumFractionDigits:0 }).format(Number(n)||0);

const STEPS = [
  { id:1, label:"Cliente" },
  { id:2, label:"Servicios" },
  { id:3, label:"Condiciones" },
  { id:4, label:"Revisión" },
];

/** Textarea con negrilla: ProposalView renderiza los **dobles asteriscos**. */
function RichField({ value, onChange, rows=2, placeholder, className="" }) {
  const ref=useRef(null);
  const wrap=(before,after=before)=>{const el=ref.current;if(!el)return;const start=el.selectionStart,end=el.selectionEnd;const selected=(value||"").slice(start,end)||"texto";const next=(value||"").slice(0,start)+before+selected+after+(value||"").slice(end);onChange(next);requestAnimationFrame(()=>{el.focus();el.setSelectionRange(start+before.length,start+before.length+selected.length)})};
  return <div className={`overflow-hidden rounded-lg border border-slate-300 bg-white ${className}`}>
    <div className="flex gap-1 border-b border-slate-200 bg-slate-50 px-2 py-1">
      <button type="button" onClick={()=>wrap("**")} title="Negrilla" className="rounded px-2 py-1 text-xs font-black text-slate-700 hover:bg-white">B</button>
      <span className="ml-auto self-center text-[9px] text-slate-400">Selecciona texto para ponerlo en negrilla</span>
    </div>
    <textarea ref={ref} rows={rows} value={value||""} onChange={e=>onChange(e.target.value)} placeholder={placeholder} className="w-full resize-y bg-white px-3 py-2 text-sm outline-none"/>
  </div>;
}

function CompanyForm({ initial, onSave, onCancel }) {
  const [f,setF]=useState({ ...EMPTY_COMPANY, ...(initial||{}) }); const [busy,setBusy]=useState(false); const [error,setError]=useState("");
  const set=(k,v)=>setF(x=>({...x,[k]:v}));
  const upload=async(k,file)=>{ if(!file)return; const url=await fileUrl(file); if(url.length>1_400_000)return setError("La imagen es muy grande (máximo 1 MB)."); set(k,url); };
  return <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
    <div className="flex items-center justify-between"><div><h3 className="font-extrabold text-slate-900">{initial?.id?"Editar empresa emisora":"Nueva empresa emisora"}</h3><p className="text-xs text-slate-500">Estos datos, marca y firma aparecerán en sus propuestas.</p></div><button onClick={onCancel}><X size={18}/></button></div>
    <div className="mt-4 grid gap-3 sm:grid-cols-2">
      <input className={input} value={f.name} onChange={e=>set("name",e.target.value)} placeholder="Nombre comercial *"/><input className={input} value={f.legalName} onChange={e=>set("legalName",e.target.value)} placeholder="Razón social"/>
      <input className={input} value={f.taxId} onChange={e=>set("taxId",e.target.value)} placeholder="NIT / identificación fiscal"/><input className={input} value={f.email} onChange={e=>set("email",e.target.value)} placeholder="Correo"/>
      <input className={input} value={f.address} onChange={e=>set("address",e.target.value)} placeholder="Dirección"/><input className={input} value={f.city} onChange={e=>set("city",e.target.value)} placeholder="Ciudad"/>
      <input className={input} value={f.phone} onChange={e=>set("phone",e.target.value)} placeholder="Teléfono"/><input className={input} value={f.website} onChange={e=>set("website",e.target.value)} placeholder="Sitio web"/>
      <input className={input} value={f.signerName} onChange={e=>set("signerName",e.target.value)} placeholder="Nombre de quien firma"/><input className={input} value={f.signerRole} onChange={e=>set("signerRole",e.target.value)} placeholder="Cargo de quien firma"/>
    </div>
    <div className="mt-4 grid gap-4 sm:grid-cols-2">
      {[["logoDataUrl","Logo"],["signatureDataUrl","Firma para el PDF"]].map(([k,label])=><div key={k}>
        <label className="text-xs font-semibold text-slate-600">{label}</label>
        {f[k]
          ? <div className="mt-1 flex h-20 items-center gap-3 rounded-lg border bg-slate-50 p-2"><img src={f[k]} alt="" className="max-h-16 max-w-[180px] object-contain"/><button onClick={()=>set(k,null)} className="ml-auto text-quemada"><X size={15}/></button></div>
          : <label className="mt-1 flex h-20 cursor-pointer items-center justify-center gap-2 rounded-lg border-2 border-dashed text-xs text-slate-500"><Upload size={16}/> Subir imagen<input hidden type="file" accept="image/*" onChange={e=>upload(k,e.target.files?.[0])}/></label>}
      </div>)}
    </div>
    <div className="mt-4 flex gap-5">
      <label className="text-xs font-semibold text-slate-600">Color principal <input type="color" value={f.color} onChange={e=>set("color",e.target.value)} className="ml-2 h-8 w-10 align-middle"/></label>
      <label className="text-xs font-semibold text-slate-600">Color secundario <input type="color" value={f.secondaryColor} onChange={e=>set("secondaryColor",e.target.value)} className="ml-2 h-8 w-10 align-middle"/></label>
    </div>
    <label className="mt-4 block text-xs font-semibold text-slate-600">Primera página preescrita y modificable</label><textarea rows={6} className={`${input} mt-1`} value={f.coverText} onChange={e=>set("coverText",e.target.value)}/>
    <label className="mt-3 block text-xs font-semibold text-slate-600">Condiciones predeterminadas</label><textarea rows={4} className={`${input} mt-1`} value={f.defaultTerms} onChange={e=>set("defaultTerms",e.target.value)}/>
    {error&&<p className="mt-2 text-sm text-quemada">{error}</p>}
    <div className="mt-4 flex gap-2"><button disabled={busy||!f.name.trim()} onClick={async()=>{setBusy(true);try{await onSave(f)}catch(e){setError(e.message)}finally{setBusy(false)}}} className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">{busy?"Guardando…":"Guardar empresa"}</button><button onClick={onCancel} className="rounded-lg border px-4 py-2 text-sm">Cancelar</button></div>
  </div>;
}

function Stepper({ step, onSelect }) {
  return <div className="flex flex-wrap items-center gap-1">
    {STEPS.map((s,i)=>{
      const active=s.id===step, done=s.id<step;
      return <div key={s.id} className="flex items-center gap-1">
        <button onClick={()=>onSelect(s.id)} className={`flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-bold transition ${active?"bg-ambar/15 text-ambar-dark":"text-slate-500 hover:bg-slate-100"}`}>
          <span className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-extrabold ${active?"bg-ambar text-carbon":done?"bg-sana text-white":"bg-slate-200 text-slate-600"}`}>
            {done?<Check size={13}/>:s.id}
          </span>
          {s.label}
        </button>
        {i<STEPS.length-1&&<span className="hidden h-px w-6 bg-slate-200 sm:block"/>}
      </div>;
    })}
  </div>;
}

/**
 * Una seccion de la cotizacion. Se pliega para que la lista se lea como un
 * indice numerado y se arrastra desde el asa (solo desde el asa: si la tarjeta
 * entera fuera draggable, no se podria seleccionar texto en sus campos).
 */
function SectionCard({ item, index, count, hourly, open, onToggle, onChange, onRemove, onMove, drag }) {
  const [armed,setArmed]=useState(false);
  const set=(k,v)=>onChange({...item,[k]:v});
  const rows=item.priceOptions||[];
  const hasTable=rows.length>0;
  const total=itemTotal(item,hourly?"hourly":"fixed");
  const setRow=(i,patch)=>set("priceOptions",rows.map((x,j)=>j===i?{...x,...patch}:x));

  return <div
    draggable={armed}
    onDragStart={(e)=>{e.dataTransfer.effectAllowed="move";e.dataTransfer.setData("text/plain",item._uid);drag.onStart(item._uid);}}
    onDragEnd={()=>{setArmed(false);drag.onEnd();}}
    onDragOver={(e)=>{if(!drag.active)return;e.preventDefault();e.dataTransfer.dropEffect="move";drag.onOver(item._uid);}}
    onDrop={(e)=>{if(!drag.active)return;e.preventDefault();drag.onDrop(item._uid);}}
    className={`overflow-hidden rounded-xl border bg-white transition ${drag.dragging===item._uid?"opacity-40":""} ${drag.over===item._uid&&drag.dragging!==item._uid?"border-ambar ring-2 ring-ambar/40":"border-slate-200"}`}
  >
    <div className="flex items-center gap-2 p-3">
      <span
        onMouseDown={()=>setArmed(true)} onMouseUp={()=>setArmed(false)} onMouseLeave={()=>setArmed(false)}
        title="Arrastra para cambiar el orden"
        className="cursor-grab text-slate-300 hover:text-slate-500 active:cursor-grabbing"
      ><GripVertical size={16}/></span>

      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-ambar text-xs font-extrabold text-carbon">{index+1}</span>

      <button onClick={onToggle} className="min-w-0 flex-1 text-left">
        <div className="truncate text-sm font-bold text-slate-900">{item.name||<span className="text-slate-400">Sección sin título</span>}</div>
        <div className="truncate text-xs text-slate-500">{hasTable?`${rows.length} ${rows.length===1?"servicio":"servicios"} en tabla`:(item.description?item.description.replace(/\*\*/g,""):"Sin descripción")}</div>
      </button>

      <div className="shrink-0 text-right text-sm font-extrabold text-ambar-dark">{total>0?money(total):"—"}</div>

      <div className="flex shrink-0 items-center">
        <button onClick={()=>onMove(index-1)} disabled={index===0} title="Subir" className="rounded p-1 text-slate-400 hover:bg-slate-100 disabled:opacity-25"><ChevronUp size={15}/></button>
        <button onClick={()=>onMove(index+1)} disabled={index===count-1} title="Bajar" className="rounded p-1 text-slate-400 hover:bg-slate-100 disabled:opacity-25"><ChevronDown size={15}/></button>
        <button onClick={onRemove} title="Eliminar sección" className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-quemada"><Trash2 size={15}/></button>
        <button onClick={onToggle} title={open?"Plegar":"Abrir"} className="rounded p-1 text-slate-400 hover:bg-slate-100"><ChevronDown size={16} className={`transition ${open?"rotate-180":""}`}/></button>
      </div>
    </div>

    {open&&<div className="border-t border-slate-200 bg-slate-50 p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-[11px] font-bold text-slate-600">Nombre del servicio
          <input className={`${input} mt-1 bg-white font-bold`} value={item.name} onChange={e=>set("name",e.target.value)} placeholder={hourly?"Equipo / perfiles":"Ej. Contenido para TikTok e Instagram"} autoFocus/>
        </label>
        <label className="text-[11px] font-bold text-slate-600">Descripción
          <RichField value={item.description} onChange={v=>set("description",v)} placeholder="Qué incluye esta sección" className="mt-1"/>
        </label>
      </div>

      {hasTable ? <div className="mt-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div><span className="text-[11px] font-extrabold uppercase tracking-wide text-slate-500">Tabla de precios</span><p className="text-[11px] text-slate-500">Cada fila es un servicio dentro de esta sección.</p></div>
          <button onClick={()=>set("priceOptions",[...rows,EMPTY_ROW()])} className="flex items-center gap-1 rounded-lg bg-accent px-3 py-1.5 text-xs font-bold text-white"><Plus size={13}/> Agregar fila</button>
        </div>
        <div className="hidden grid-cols-12 gap-2 px-1 pb-1 text-[10px] font-bold uppercase text-slate-400 sm:grid">
          <span className="col-span-3">Servicio</span><span className="col-span-4">Descripción</span><span className="col-span-1">Cant.</span><span className="col-span-2">Valor unitario</span><span className="col-span-2 text-right">Total</span>
        </div>
        <div className="space-y-2">
          {rows.map((o,i)=>{const qty=Number(o.quantity)||1;const unit=Number(o.unitPrice??o.priceCop)||0;return <div key={i} className="rounded-lg border border-slate-200 bg-white p-2">
            <div className="grid gap-2 sm:grid-cols-12">
              <input className={`${input} sm:col-span-3`} value={o.label} onChange={e=>setRow(i,{label:e.target.value})} placeholder="Servicio"/>
              <div className="sm:col-span-4"><RichField rows={1} value={o.description} onChange={v=>setRow(i,{description:v})} placeholder="Descripción"/></div>
              <input className={`${input} sm:col-span-1`} type="number" min="1" value={o.quantity??1} onChange={e=>setRow(i,{quantity:e.target.value,priceCop:(Number(e.target.value)||1)*unit})}/>
              <input className={`${input} sm:col-span-2`} type="number" min="0" value={o.unitPrice??o.priceCop??""} onChange={e=>setRow(i,{unitPrice:e.target.value,priceCop:qty*(Number(e.target.value)||0)})} placeholder="COP"/>
              <div className="flex items-center justify-end gap-2 sm:col-span-2">
                <span className="text-xs font-extrabold text-slate-700">{money(qty*unit)}</span>
                <button onClick={()=>set("priceOptions",rows.filter((_,j)=>j!==i))} title="Eliminar fila" className="text-slate-400 hover:text-quemada"><X size={14}/></button>
              </div>
            </div>
          </div>})}
        </div>
        <button onClick={()=>set("priceOptions",[])} className="mt-2 text-[11px] font-semibold text-slate-500 hover:text-quemada">Quitar la tabla y cobrar esta sección con un solo valor</button>
      </div> : <div className="mt-4">
        <div className="grid gap-3 sm:grid-cols-4">
          <label className="text-[11px] font-bold text-slate-600">Cantidad<input className={`${input} mt-1 bg-white`} type="number" min="0" value={item.quantity??1} onChange={e=>set("quantity",e.target.value)}/></label>
          <label className="text-[11px] font-bold text-slate-600">Valor unitario (COP)<input className={`${input} mt-1 bg-white`} type="number" min="0" value={item.unitPrice??""} onChange={e=>set("unitPrice",e.target.value)} placeholder="0"/></label>
          {hourly&&<label className="text-[11px] font-bold text-slate-600">Meses<input className={`${input} mt-1 bg-white`} type="number" min="1" value={item.months??1} onChange={e=>set("months",e.target.value)}/></label>}
          <div className="self-end pb-2 text-right text-sm font-extrabold text-ambar-dark">{money(total)}</div>
        </div>
        <button onClick={()=>set("priceOptions",[EMPTY_ROW()])} className="mt-3 flex items-center gap-1 rounded-lg border-2 border-dashed border-slate-300 px-3 py-2 text-xs font-bold text-slate-600 hover:border-ambar hover:text-ambar-dark"><Plus size={13}/> Convertir en tabla de precios (varios servicios)</button>
      </div>}

      <div className="mt-4 flex justify-end border-t border-slate-200 pt-3">
        <button onClick={onToggle} className="flex items-center gap-1 rounded-lg bg-accent px-4 py-2 text-xs font-bold text-white"><Check size={14}/> Listo</button>
      </div>
    </div>}
  </div>;
}

/** Resumen vivo. Los numeros salen de proposalTotals — los mismos del PDF. */
function SummaryPanel({ issuer, items, pricingType, totals, discount, taxRate, onDiscount, onTax, onContinue, onSaveDraft, savingDraft, canSave, savedAt }) {
  const named = items.filter((x)=>String(x.name||"").trim());
  return <div className="sticky top-4 space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
    <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-500">Resumen de cotización</h3>

    {issuer
      ? <div className="flex items-start gap-2 rounded-xl bg-ambar/10 p-3">
          {issuer.logoDataUrl?<img src={issuer.logoDataUrl} alt="" className="h-8 w-8 shrink-0 rounded object-contain"/>:<Building2 size={18} className="mt-0.5 shrink-0 text-ambar-dark"/>}
          <div className="min-w-0"><div className="truncate text-sm font-extrabold text-slate-900">{issuer.name}</div>{issuer.taxId&&<div className="truncate text-xs text-slate-500">NIT {issuer.taxId}</div>}</div>
        </div>
      : <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-500">Elige la empresa que envía en el paso 1.</p>}

    <div className="text-xs font-semibold text-slate-600">{named.length} {named.length===1?"servicio":"servicios"} en la cotización</div>

    {named.length>0
      ? <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
          {named.map((x,i)=><div key={x._uid||i} className="flex items-baseline justify-between gap-2 text-xs">
            <span className="min-w-0 truncate text-slate-700"><span className="font-bold text-slate-400">{i+1}.</span> {x.name}</span>
            <span className="shrink-0 font-bold text-slate-900">{money(itemTotal(x,pricingType))}</span>
          </div>)}
        </div>
      : <p className="rounded-xl border-2 border-dashed border-slate-200 p-4 text-center text-xs text-slate-400">Agrega servicios en el paso 2 y aparecerán aquí.</p>}

    <div className="space-y-2 border-t border-slate-200 pt-3 text-xs">
      <div className="flex items-center justify-between"><span className="text-slate-600">Subtotal</span><span className="font-bold text-slate-900">{money(totals.subtotal)}</span></div>
      <div className="flex items-center justify-between gap-2">
        <label className="text-slate-600" htmlFor="prop-desc">Descuento</label>
        <div className="flex items-center gap-1"><input id="prop-desc" type="number" min="0" value={discount} onChange={e=>onDiscount(e.target.value)} className="w-24 rounded border border-slate-300 px-2 py-1 text-right text-xs"/></div>
      </div>
      <div className="flex items-center justify-between gap-2">
        <label className="text-slate-600" htmlFor="prop-iva">IVA</label>
        <div className="flex items-center gap-1"><input id="prop-iva" type="number" min="0" max="100" value={taxRate} onChange={e=>onTax(e.target.value)} className="w-14 rounded border border-slate-300 px-2 py-1 text-right text-xs"/><span className="text-slate-500">%</span><span className="w-20 text-right font-bold text-slate-900">{money(totals.tax)}</span></div>
      </div>
      <div className="flex items-end justify-between border-t border-slate-200 pt-2">
        <span className="text-xs font-bold text-slate-700">Total</span>
        <span className="text-xl font-extrabold text-ambar-dark">{money(totals.total)}</span>
      </div>
    </div>

    <div className="space-y-2 pt-1">
      <button onClick={onContinue} className="flex w-full items-center justify-center gap-1 rounded-lg bg-ambar px-3 py-2.5 text-sm font-extrabold text-carbon transition hover:brightness-95">Continuar a condiciones <ChevronRight size={15}/></button>
      <button onClick={onSaveDraft} disabled={!canSave||savingDraft} className="flex w-full items-center justify-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-40">
        {savingDraft?<Loader2 size={13} className="animate-spin"/>:null} Guardar borrador
      </button>
      <p className="text-center text-[10px] text-slate-400">{savedAt?`Guardado a las ${fmtTime(savedAt)}`:"Los cambios no se guardan solos"}</p>
    </div>
  </div>;
}

export default function ProposalsTab({ isDemo, proposalPrefill, onPrefillConsumed, onCreateInvoiceFromProposal }) {
  const [data,setData]=useState(null);
  const [view,setView]=useState("list");
  const [current,setCurrent]=useState(null);
  const [companyEdit,setCompanyEdit]=useState(null);
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const [savingDraft,setSavingDraft]=useState(false);
  const [savedAt,setSavedAt]=useState(null);
  const [importing,setImporting]=useState("");
  const [step,setStep]=useState(1);
  const [openUid,setOpenUid]=useState(null);
  const [drag,setDrag]=useState({ dragging:null, over:null });
  const [preview,setPreview]=useState(false);

  const fresh=()=>({ issuerCompanyId:"", title:"Propuesta comercial", language:"es", pricingType:"fixed", currency:"COP", currencyDisplay:"cop", primaryCurrency:"COP", trm:"", trmDate:"", validityDays:30, discount:0, taxRate:19, clientData:{name:"",taxId:"",contactName:"",email:"",address:"",city:""}, context:"", intro:"", terms:"", items:withUids([]) });
  const [form,setForm]=useState(fresh());
  const set=(k,v)=>setForm(x=>({...x,[k]:v}));
  const createdAtRef=useRef(new Date().toISOString());

  useEffect(()=>{
    if(isDemo)return;
    Promise.all([getProposals(),getProposalTrm().catch(()=>null)])
      .then(([d,rate])=>{setData(d);setForm(x=>({...x,trm:rate?.trm||"",trmDate:rate?.date||"",...(d.companies?.length?{issuerCompanyId:d.companies[0].id,intro:d.companies[0].coverText,terms:d.companies[0].defaultTerms}:{})}));})
      .catch(e=>setError(e.message));
  },[isDemo]);

  // "Usar en propuesta" de la calculadora de tarifas: cada paquete entra como
  // una seccion ya valorizada y el editor abre directo en Servicios.
  useEffect(()=>{
    if(!proposalPrefill||!data)return;
    const items=(proposalPrefill.packages||[]).map(pkg=>({
      ...EMPTY_ITEM(),
      name:pkg.name,
      description:[pkg.deliverables?.join(" · "),pkg.notes].filter(Boolean).join(". "),
      quantity:1,
      unitPrice:Number(pkg.price)||0,
    }));
    const company=data.companies?.[0];
    setCurrent(null);
    setForm(f=>({...f,items:items.length?items:withUids([]),issuerCompanyId:f.issuerCompanyId||company?.id||""}));
    setView("create");setStep(2);setOpenUid(null);
    onPrefillConsumed?.();
  },[proposalPrefill,data]);

  if(isDemo)return <div className="rounded-2xl border border-alerta/30 bg-alerta/10 p-5 text-sm">Las propuestas requieren tu cuenta real.</div>;
  if(error&&!data)return <p className="text-quemada">{error}</p>;
  if(!data)return <div className="flex justify-center py-10"><Loader2 className="animate-spin"/></div>;

  const shareUrl=p=>appUrl(`/p/${p.id}/${p.shareToken}`);
  const issuer=data.companies?.find(x=>x.id===form.issuerCompanyId);

  // Borrador con la forma exacta que el servidor guarda, para que la vista
  // previa sea el documento de verdad y no una maqueta parecida.
  const draft={
    ...form,
    client:String(form.clientData?.name||""),
    clientData:form.clientData||{},
    issuer:issuer||null,
    branding:issuer?{ color:issuer.color, agencyName:issuer.name, logoDataUrl:issuer.logoDataUrl }:{ color:"#202124", agencyName:"", logoDataUrl:null },
    packages:[],
    metricsSnapshot:current?.metricsSnapshot||null,
    createdAt:current?.createdAt||createdAtRef.current,
    trm:Number(form.trm)||1,
    status:current?.status||"borrador",
  };
  const totals=proposalTotals(draft);
  const namedItems=form.items.filter(x=>String(x.name||"").trim());
  // Un borrador importado con IA puede volver con campos incompletos, asi que
  // todo lo que se lee del formulario se normaliza antes de usarse.
  const clientName=String(form.clientData?.name||"").trim();
  const introText=String(form.intro||"").trim();
  const contextText=String(form.context||"").trim();
  const canSave=!!form.issuerCompanyId&&!!clientName&&namedItems.length>0;

  const saveCompany=async f=>{
    const saved=f.id?await updateProposalCompany(f.id,f):await createProposalCompany(f);
    const companies=f.id?data.companies.map(x=>x.id===saved.id?saved:x):[saved,...data.companies];
    setData({...data,companies});setCompanyEdit(null);
    setForm(x=>({...x,issuerCompanyId:saved.id,intro:x.intro||saved.coverText,terms:x.terms||saved.defaultTerms}));
  };

  const startCreate=()=>{
    const c=data.companies[0];
    setCurrent(null);setSavedAt(null);
    setForm({...fresh(),trm:form.trm,trmDate:form.trmDate,issuerCompanyId:c?.id||"",intro:c?.coverText||"",terms:c?.defaultTerms||""});
    setView("create");setStep(1);setOpenUid(null);setPreview(false);
  };

  const startEdit=p=>{
    setCurrent(p);setSavedAt(null);
    // taxRate/discount ausentes en propuestas viejas: se respetan en 0 para no
    // inflarles el total con un IVA que nunca tuvieron.
    setForm({...fresh(),...p,discount:Number(p.discount)||0,taxRate:Number(p.taxRate)||0,clientData:p.clientData||{...fresh().clientData,name:p.client},items:withUids(p.items)});
    setView("edit");setStep(1);setOpenUid(null);setPreview(false);
  };

  const save=async({ goDetail=true }={})=>{
    goDetail?setBusy(true):setSavingDraft(true);
    setError("");
    try{
      const payload={...form,client:clientName,items:namedItems};
      const p=current?.id?await updateProposal(current.id,payload):await createProposal(payload);
      setData(d=>({...d,proposals:current?.id?d.proposals.map(x=>x.id===p.id?p:x):[p,...d.proposals]}));
      setCurrent(p);setSavedAt(Date.now());
      if(goDetail){setView("detail");onPrefillConsumed?.();}
    }catch(e){setError(e.message)}
    finally{goDetail?setBusy(false):setSavingDraft(false)}
  };

  const importFile=async(file,resetInput)=>{
    if(!file)return;
    setBusy(true);setImporting(file.name);setError("");
    try{
      const fileDataUrl=await fileUrl(file);
      const imported=await importProposalReference({ fileDataUrl, fileName:file.name, mimeType:file.type });
      setForm(x=>({
        ...x,...imported,
        items:withUids((imported.items||[]).map(it=>({
          ...it,
          quantity:Number(it.quantity)||1,
          unitPrice:Number(it.unitPrice)||0,
          priceOptions:(it.priceOptions||[]).map(o=>({...o,quantity:Number(o.quantity)||1,unitPrice:Number(o.unitPrice??o.priceCop)||0,priceCop:Number(o.priceCop)||Number(o.quantity||1)*Number(o.unitPrice||0)})),
        }))),
      }));
      setStep(2);setOpenUid(null);
    }catch(e){setError(e.message)}
    finally{setBusy(false);setImporting("");resetInput?.()}
  };

  const moveItem=(from,to)=>{
    if(to<0||to>=form.items.length||from===to)return;
    const next=[...form.items];
    const [moved]=next.splice(from,1);
    next.splice(to,0,moved);
    set("items",next);
  };
  const moveByUid=(fromUid,toUid)=>{
    const from=form.items.findIndex(x=>x._uid===fromUid);
    const to=form.items.findIndex(x=>x._uid===toUid);
    if(from>=0&&to>=0)moveItem(from,to);
  };
  const addSection=()=>{
    const next=EMPTY_ITEM();
    set("items",[...form.items,next]);
    setOpenUid(next._uid); // se abre para escribirla de una vez
  };

  if(companyEdit)return <CompanyForm initial={companyEdit===true?null:companyEdit} onSave={saveCompany} onCancel={()=>setCompanyEdit(null)}/>;

  // ---------- Detalle ----------
  if(view==="detail"&&current)return <div className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <button onClick={()=>setView("list")} className="flex items-center gap-1 text-xs font-semibold text-slate-500"><ArrowLeft size={13}/> Volver</button>
      <div className="flex flex-wrap gap-2">
        <button onClick={()=>startEdit(current)} className="flex items-center gap-1 rounded-lg border px-3 py-2 text-xs"><Pencil size={13}/> Editar</button>
        <button onClick={()=>navigator.clipboard?.writeText(shareUrl(current))} className="flex items-center gap-1 rounded-lg border px-3 py-2 text-xs"><Link2 size={13}/> Copiar link</button>
        <button onClick={()=>window.open(`${shareUrl(current)}?print=1`)} className="flex items-center gap-1 rounded-lg border px-3 py-2 text-xs"><Printer size={13}/> PDF</button>
        <select value={current.status} onChange={async e=>{const p=await updateProposal(current.id,{status:e.target.value});setCurrent(p);setData({...data,proposals:data.proposals.map(x=>x.id===p.id?p:x)})}} className="rounded-lg border px-2 text-xs">
          <option value="borrador">Borrador</option><option value="enviada">Enviada</option><option value="aceptada">Aceptada</option><option value="rechazada">Rechazada</option>
        </select>
        {current.status==="aceptada"&&onCreateInvoiceFromProposal&&<button onClick={()=>onCreateInvoiceFromProposal(current)} title="Crear cuenta de cobro" className="flex items-center gap-1 rounded-lg bg-accent px-3 py-2 text-xs font-bold text-white"><Receipt size={13}/> Cobrar</button>}
      </div>
    </div>
    <div className="rounded-2xl bg-slate-100 p-3 sm:p-6"><ProposalView proposal={current}/></div>
  </div>;

  // ---------- Editor ----------
  if(view==="create"||view==="edit")return <div className="space-y-4">
    {importing&&<div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-2xl">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-violet-100"><Loader2 size={28} className="animate-spin text-violet-700"/></div>
        <h3 className="mt-4 text-base font-extrabold text-slate-900">Analizando cotización</h3>
        <p className="mt-2 break-all text-xs font-semibold text-violet-700">{importing}</p>
        <p className="mt-3 text-sm leading-relaxed text-slate-600">La IA está identificando las secciones, descripciones y tablas de precios. Puede tardar aproximadamente un minuto.</p>
        <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full w-2/3 animate-pulse rounded-full bg-violet-600"/></div>
        <p className="mt-3 text-[11px] text-slate-400">No cierres esta ventana mientras termina la carga.</p>
      </div>
    </div>}

    <div className="flex flex-wrap items-center justify-between gap-3">
      <button onClick={()=>{setView("list");setCurrent(null);setPreview(false)}} className="flex items-center gap-1 text-xs font-semibold text-slate-500"><ArrowLeft size={13}/> Volver</button>
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex cursor-pointer items-center gap-1 rounded-lg border border-violet-300 px-3 py-2 text-xs font-bold text-violet-700 hover:bg-violet-50">
          <Upload size={14}/> Importar cotización con IA
          <input hidden type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={e=>{const f=e.target.files?.[0];importFile(f,()=>{e.target.value=""})}}/>
        </label>
        <button onClick={()=>setPreview(v=>!v)} className={`flex items-center gap-1 rounded-lg border px-3 py-2 text-xs font-bold ${preview?"border-ambar bg-ambar/15 text-ambar-dark":"border-slate-300 text-slate-700 hover:bg-slate-50"}`}><Eye size={14}/> {preview?"Volver a editar":"Vista previa"}</button>
        <button disabled={busy||!canSave} onClick={()=>save({goDetail:true})} className="flex items-center gap-2 rounded-lg bg-ambar px-4 py-2 text-sm font-extrabold text-carbon transition hover:brightness-95 disabled:opacity-40">
          {busy?<Loader2 size={15} className="animate-spin"/>:<FileSignature size={15}/>} {current?"Guardar cambios":"Generar propuesta"}
        </button>
      </div>
    </div>

    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-extrabold text-slate-900">{current?"Editar cotización":"Crear cotización"}</h2>
        <Stepper step={step} onSelect={setStep}/>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          {preview ? <div>
            <p className="mb-3 flex items-center gap-1.5 text-xs text-slate-500"><Eye size={13}/> Así se va a ver el documento que reciba el cliente.</p>
            <div className="overflow-x-auto rounded-2xl bg-slate-100 p-3 sm:p-5"><ProposalView proposal={draft}/></div>
          </div> : <>

          {step===1&&<div className="space-y-4">
            <h3 className="font-extrabold text-slate-900">Cliente y empresa que cotiza</h3>
            <div className="grid gap-3 sm:grid-cols-3">
              <select className={input} value={form.issuerCompanyId} onChange={e=>{const c=data.companies.find(x=>x.id===e.target.value);setForm(x=>({...x,issuerCompanyId:e.target.value,intro:c?.coverText||x.intro,terms:c?.defaultTerms||x.terms}))}}>
                <option value="">Empresa que envía *</option>
                {data.companies.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <input className={`${input} sm:col-span-2`} value={form.title} onChange={e=>set("title",e.target.value)} placeholder="Título de la propuesta"/>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {[["name","Empresa / cliente *"],["taxId","NIT"],["contactName","Contacto"],["email","Correo"],["address","Dirección"],["city","Ciudad"]].map(([k,p])=>
                <input key={k} className={input} value={form.clientData[k]||""} onChange={e=>set("clientData",{...form.clientData,[k]:e.target.value})} placeholder={p}/>)}
            </div>

            <h3 className="pt-2 font-extrabold text-slate-900">Cómo se cobra</h3>
            <div className="flex flex-wrap gap-2">
              <button onClick={()=>set("pricingType","fixed")} className={`rounded-lg px-3 py-2 text-xs font-bold ${form.pricingType==="fixed"?"bg-accent text-white":"border border-slate-300 text-slate-700"}`}>Servicios cerrados</button>
              <button onClick={()=>set("pricingType","hourly")} className={`rounded-lg px-3 py-2 text-xs font-bold ${form.pricingType==="hourly"?"bg-accent text-white":"border border-slate-300 text-slate-700"}`}>Horas y meses</button>
            </div>
            <div className="grid gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 sm:grid-cols-4">
              <label className="text-xs font-bold text-emerald-900">Valores a mostrar<select className={`${input} mt-1 bg-white`} value={form.currencyDisplay} onChange={e=>set("currencyDisplay",e.target.value)}><option value="cop">Solo pesos COP</option><option value="usd">Solo dólares USD</option><option value="both">COP y USD</option></select></label>
              <label className="text-xs font-bold text-emerald-900">Valor principal<select className={`${input} mt-1 bg-white`} value={form.primaryCurrency} onChange={e=>set("primaryCurrency",e.target.value)}><option value="COP">Pesos COP</option><option value="USD">Dólares USD</option></select></label>
              <label className="text-xs font-bold text-emerald-900">TRM COP por USD<input type="number" className={`${input} mt-1 bg-white`} value={form.trm} onChange={e=>set("trm",e.target.value)}/></label>
              <div className="self-end pb-2 text-xs text-emerald-800">TRM oficial {form.trmDate?new Date(form.trmDate).toLocaleDateString("es-CO"):"editable"}. Se congela al guardar.</div>
            </div>
            <button onClick={()=>setStep(2)} className="flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-bold text-white">Continuar a servicios <ChevronRight size={14}/></button>
          </div>}

          {step===2&&<div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div><h3 className="font-extrabold text-slate-900">Servicios</h3><p className="text-xs text-slate-500">Arrastra desde el asa para cambiar el orden; la numeración se ajusta sola.</p></div>
              <button onClick={addSection} className="flex items-center gap-1 rounded-lg border-2 border-ambar px-4 py-2 text-sm font-extrabold text-ambar-dark transition hover:bg-ambar/10"><Plus size={16}/> Agregar servicio</button>
            </div>

            <div className="space-y-2">
              {form.items.map((it,i)=><SectionCard
                key={it._uid}
                item={it}
                index={i}
                count={form.items.length}
                hourly={form.pricingType==="hourly"}
                open={openUid===it._uid}
                onToggle={()=>setOpenUid(openUid===it._uid?null:it._uid)}
                onChange={v=>set("items",form.items.map((x,j)=>j===i?v:x))}
                onRemove={()=>{setOpenUid(null);set("items",form.items.filter((_,j)=>j!==i))}}
                onMove={to=>moveItem(i,to)}
                drag={{
                  active:!!drag.dragging,
                  dragging:drag.dragging,
                  over:drag.over,
                  onStart:u=>setDrag({dragging:u,over:null}),
                  onOver:u=>setDrag(d=>d.over===u?d:{...d,over:u}),
                  onDrop:u=>{moveByUid(drag.dragging,u);setDrag({dragging:null,over:null})},
                  onEnd:()=>setDrag({dragging:null,over:null}),
                }}
              />)}
            </div>

            {!form.items.length&&<p className="rounded-xl border-2 border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">Todavía no hay servicios.</p>}
            <button onClick={()=>setStep(3)} className="flex w-full items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-bold text-white">Continuar a condiciones <ChevronRight size={14}/></button>
          </div>}

          {step===3&&<div className="space-y-4">
            <h3 className="font-extrabold text-slate-900">Condiciones y textos</h3>

            <div className="rounded-xl border border-violet-200 bg-violet-50 p-4">
              <label className="text-xs font-bold text-violet-900">Contexto para que la IA redacte la apertura</label>
              <textarea rows={3} className={`${input} mt-2 bg-white`} value={form.context} onChange={e=>set("context",e.target.value)} placeholder="Objetivo del cliente, problema, alcance, tono y cualquier dato que deba mencionar…"/>
              <div className="mt-2 flex flex-wrap gap-2">
                <button disabled={busy||!contextText} onClick={async()=>{setBusy(true);setError("");try{set("intro",await writeProposalWithAi({context:contextText,language:form.language,companyName:issuer?.name,clientName,title:form.title}))}catch(e){setError(e.message)}finally{setBusy(false)}}} className="flex items-center gap-1 rounded-lg bg-violet-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-40">
                  {busy?<Loader2 size={13} className="animate-spin"/>:<Sparkles size={13}/>} Redactar con IA
                </button>
                <select value={form.language} onChange={e=>set("language",e.target.value)} className="rounded-lg border border-slate-300 px-3 text-xs"><option value="es">Español</option><option value="en">English</option></select>
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-600">Primera página / texto de apertura</label>
              <textarea rows={6} className={`${input} mt-1`} value={form.intro} onChange={e=>set("intro",e.target.value)} placeholder="Texto con el que abre la propuesta"/>
              <button disabled={busy||!introText} onClick={async()=>{setBusy(true);setError("");try{const t=await translateProposalToEnglish(form);setForm(x=>({...x,...t,language:"en",items:x.items.map((it,i)=>({...it,...(t.items?.[i]||{})}))}))}catch(e){setError(e.message)}finally{setBusy(false)}}} className="mt-2 flex items-center gap-1 rounded-lg border border-sky-300 px-3 py-2 text-xs font-bold text-sky-700 disabled:opacity-40"><Languages size={14}/> Traducir toda la propuesta al inglés</button>
            </div>

            <div className="grid gap-3 sm:grid-cols-4">
              <div className="sm:col-span-3">
                <label className="text-xs font-bold text-slate-600">Términos y condiciones</label>
                <textarea rows={5} className={`${input} mt-1`} value={form.terms} onChange={e=>set("terms",e.target.value)} placeholder="Notas, alcance, exclusiones y condiciones"/>
              </div>
              <label className="text-xs font-bold text-slate-600">Vigencia (días)<input type="number" min="1" className={`${input} mt-1`} value={form.validityDays} onChange={e=>set("validityDays",e.target.value)}/></label>
            </div>

            <button onClick={()=>setStep(4)} className="flex w-full items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-bold text-white">Revisar <ChevronRight size={14}/></button>
          </div>}

          {step===4&&<div className="space-y-4">
            <h3 className="font-extrabold text-slate-900">Revisión</h3>
            <ul className="space-y-2 text-sm">
              {[
                ["Empresa que envía", issuer?.name, !!form.issuerCompanyId],
                ["Cliente", clientName, !!clientName],
                ["Servicios", `${namedItems.length} ${namedItems.length===1?"servicio":"servicios"}`, namedItems.length>0],
                ["Total de la cotización", money(totals.total), totals.total>0],
                ["Texto de apertura", introText?"Listo":"Vacío", !!introText],
              ].map(([label,value,ok])=><li key={label} className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 p-3">
                <span className="flex items-center gap-2">
                  {ok?<Check size={15} className="text-sana"/>:<AlertCircle size={15} className="text-alerta"/>}
                  <span className="font-semibold text-slate-700">{label}</span>
                </span>
                <span className={`truncate text-right text-sm ${ok?"font-bold text-slate-900":"text-alerta"}`}>{value||"Falta"}</span>
              </li>)}
            </ul>
            {!canSave&&<p className="text-xs text-alerta">Faltan datos obligatorios: empresa que envía, cliente y al menos un servicio con nombre.</p>}
            <button disabled={busy||!canSave} onClick={()=>save({goDetail:true})} className="flex w-full items-center justify-center gap-2 rounded-lg bg-ambar px-4 py-2.5 text-sm font-extrabold text-carbon transition hover:brightness-95 disabled:opacity-40">
              {busy?<Loader2 size={15} className="animate-spin"/>:<FileSignature size={15}/>} {current?"Guardar cambios":"Generar propuesta"}
            </button>
          </div>}

          </>}

          {error&&<p className="rounded-lg bg-quemada/10 p-3 text-sm text-quemada">{error}</p>}
        </div>

        <div className="lg:col-span-1">
          <SummaryPanel
            issuer={issuer}
            items={form.items}
            pricingType={form.pricingType}
            totals={totals}
            discount={form.discount}
            taxRate={form.taxRate}
            onDiscount={v=>set("discount",v)}
            onTax={v=>set("taxRate",v)}
            onContinue={()=>{setPreview(false);setStep(3)}}
            onSaveDraft={()=>save({goDetail:false})}
            savingDraft={savingDraft}
            canSave={canSave}
            savedAt={savedAt}
          />
        </div>
      </div>
    </div>
  </div>;

  // ---------- Lista ----------
  return <div className="space-y-5">
    <div className="flex flex-wrap justify-between gap-3">
      <div><h2 className="text-lg font-extrabold">Propuestas y cotizaciones</h2><p className="text-sm text-slate-600">Crea propuestas cerradas o por horas con la identidad de cada empresa.</p></div>
      <div className="flex gap-2">
        <button onClick={()=>setCompanyEdit(true)} className="flex items-center gap-1 rounded-lg border px-3 py-2 text-sm"><Building2 size={15}/> Nueva empresa</button>
        <button disabled={!data.companies.length} onClick={startCreate} className="flex items-center gap-1 rounded-lg bg-ambar px-3 py-2 text-sm font-extrabold text-carbon transition hover:brightness-95 disabled:opacity-40"><Plus size={15}/> Nueva propuesta</button>
      </div>
    </div>

    <div>
      <h3 className="mb-2 text-xs font-extrabold uppercase text-slate-500">Empresas emisoras</h3>
      {!data.companies.length
        ? <div className="rounded-xl border-2 border-dashed p-5 text-center text-sm text-slate-500">Crea primero la empresa que enviará y firmará las propuestas.</div>
        : <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{data.companies.map(c=><div key={c.id} className="flex items-center gap-3 rounded-xl border bg-white p-3">
            {c.logoDataUrl?<img src={c.logoDataUrl} alt="" className="h-10 w-10 object-contain"/>:<Building2 className="text-slate-400"/>}
            <div className="min-w-0 flex-1"><div className="truncate text-sm font-bold">{c.name}</div><div className="truncate text-xs text-slate-500">{c.email||c.legalName||"Sin datos de contacto"}</div></div>
            <button onClick={()=>setCompanyEdit(c)} title="Editar"><Pencil size={14}/></button>
            <button onClick={async()=>{if(confirm("¿Eliminar esta empresa emisora?"))setData({...data,companies:await deleteProposalCompany(c.id)})}} title="Eliminar" className="text-quemada"><Trash2 size={14}/></button>
          </div>)}</div>}
    </div>

    <div>
      <h3 className="mb-2 text-xs font-extrabold uppercase text-slate-500">Propuestas</h3>
      {!data.proposals.length
        ? <div className="rounded-xl border-2 border-dashed p-8 text-center text-sm text-slate-500">Todavía no hay propuestas.</div>
        : <div className="space-y-2">{data.proposals.map(p=><div key={p.id} className="flex items-center gap-2 rounded-xl border bg-white p-4 transition hover:bg-slate-50">
            <button onClick={()=>{setCurrent(p);setView("detail")}} className="min-w-0 flex-1 text-left">
              <div className="truncate font-bold">{p.client}</div>
              <div className="truncate text-xs text-slate-500">{p.issuer?.name||p.branding?.agencyName||"Empresa"} · {p.pricingType==="hourly"?"Horas y meses":"Precio cerrado"} · {fmtDate(p.createdAt)}</div>
            </button>
            <span className="shrink-0 text-sm font-extrabold text-ambar-dark">{money(proposalTotals(p).total)}</span>
            <span className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-bold uppercase ${STATUS_STYLE[p.status]}`}>{p.status}</span>
            <button onClick={async()=>{if(confirm(`¿Eliminar la propuesta de ${p.client}?`))setData({...data,proposals:await deleteProposal(p.id)})}} title="Eliminar propuesta" className="shrink-0 rounded p-1 text-slate-400 hover:text-quemada"><Trash2 size={15}/></button>
          </div>)}</div>}
    </div>
  </div>;
}
