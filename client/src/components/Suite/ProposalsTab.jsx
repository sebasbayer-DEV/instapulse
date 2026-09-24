// Propuestas / cotizaciones — editor por pasos (Cliente → Servicios →
// Condiciones → Revisión) con el resumen vivo a la derecha.
//
// Los totales del panel salen de proposalTotals, la misma funcion que usa
// ProposalView para imprimir el PDF: el resumen no puede prometer un numero
// que el documento no diga.
import { useEffect, useRef, useState } from "react";
import { Plus, Loader2, ArrowLeft, Printer, Link2, Trash2, Receipt, FileSignature, X, Building2, Pencil, Sparkles, Languages, Upload, ChevronRight, ChevronDown, ChevronUp, GripVertical, Eye, Check, AlertCircle, Search, Info, Calendar, CreditCard, Percent, ShieldCheck, Copy, FileText, MessageSquare, TrendingUp, Layers, DollarSign, Package } from "lucide-react";
import { getProposals, createProposal, updateProposal, deleteProposal, duplicateProposal, createProposalCompany, updateProposalCompany, deleteProposalCompany, writeProposalWithAi, translateProposalToEnglish, getProposalTrm, importProposalReference, getProposalServices, createProposalService, updateProposalService, duplicateProposalService, deleteProposalService } from "../../lib/suiteApi.js";
import ProposalView from "./ProposalView.jsx";
import ProposalsHome from "./ProposalsHome.jsx";
import CompanyEditor from "./CompanyEditor.jsx";
import CompanyDetail from "./CompanyDetail.jsx";
import CatalogPicker from "./CatalogPicker.jsx";
import ShareLinkModal from "./ShareLinkModal.jsx";
import SendProposalModal from "./SendProposalModal.jsx";
import SuggestionReview from "./SuggestionReview.jsx";
import { CATEGORIES } from "./ServicesCatalog.jsx";
import { setProposalLink, sendProposalEmail, getEmailConfig, getProposalSuggestions, analyzeProposalSuggestions, setSuggestionStatus, suggestServicesFromFile, draftProposalEmail } from "../../lib/suiteApi.js";
import { buildInvoicePdfBase64 } from "../../lib/billingPdf.js";
import { PROPOSAL_STATUS, STATUS_ORDER } from "./proposalStatus.js";
import { appUrl } from "../../lib/basePath.js";
import { itemTotal, proposalTotals, proposalMargin } from "../../lib/money.js";
import { tx, locale } from "../../lib/i18n.js";

const input = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm";
const label = "text-[11px] font-bold text-slate-600";

// Cada bloque necesita identidad estable: indexando por posicion, reordenar o
// borrar terminaba editando la tarjeta equivocada.
let uidSeq = 0;
const uid = () => `b${++uidSeq}`;
const EMPTY_ITEM = () => ({ _uid: uid(), name:"", description:"", quantity:1, unit:"unidad", unitPrice:"", months:1, cost:"", sourceServiceId:null, priceOptions:[] });

/**
 * Un servicio del catalogo entra a la cotizacion como COPIA: se lleva nombre,
 * descripcion e items, y solo guarda de donde salio para poder contar cuantas
 * veces se usó. Editar el catalogo despues no toca esta cotizacion.
 */
const serviceToBlock = (s) => ({
  ...EMPTY_ITEM(),
  name: s.name,
  description: s.description || "",
  sourceServiceId: s.id,
  quantity: 1,
  unitPrice: s.variablePrice || s.items?.length ? "" : Number(s.basePrice) || 0,
  priceOptions: (s.items || []).map((it) => ({
    label: it.name,
    description: it.description || "",
    quantity: Number(it.defaultQuantity) || 1,
    unitPrice: Number(it.unitPrice) || 0,
    priceCop: (Number(it.defaultQuantity) || 1) * (Number(it.unitPrice) || 0),
  })),
});
const withUids = (items) => (Array.isArray(items) && items.length ? items : [{}]).map((x) => ({ ...EMPTY_ITEM(), ...x }));
const EMPTY_ROW = () => ({ label:"", description:"", quantity:1, unitPrice:"", priceCop:"" });

// Funcion y no constante: los textos siguen el idioma de la interfaz.
const paymentModes = () => [
  { id:"anticipado", label:tx("100% anticipado","100% upfront"), milestones:[{label:tx("Al aprobar la propuesta","Upon proposal approval"),percent:100}] },
  { id:"mitades",    label:"50% / 50%",       milestones:[{label:tx("Al aprobar la propuesta","Upon proposal approval"),percent:50},{label:tx("Al entregar","Upon delivery"),percent:50}] },
  { id:"mensual",    label:tx("Pago mensual","Monthly payment"),    milestones:[{label:tx("Cuota mensual","Monthly installment"),percent:100}] },
  { id:"personalizado", label:tx("Personalizado","Custom"), milestones:[{label:tx("Primer pago","First payment"),percent:50},{label:tx("Segundo pago","Second payment"),percent:50}] },
];

const fileUrl = (file) => new Promise((resolve,reject) => { const r=new FileReader(); r.onload=()=>resolve(r.result); r.onerror=reject; r.readAsDataURL(file); });
const money = (n) => new Intl.NumberFormat("es-CO", { style:"currency", currency:"COP", maximumFractionDigits:0 }).format(Number(n)||0);
const plural = (n,s,p) => `${n} ${n===1?s:p}`;

const STEPS = [
  { id:1, get label() { return tx("Cliente","Client"); } },
  { id:2, get label() { return tx("Servicios","Services"); } },
  { id:3, get label() { return tx("Condiciones","Terms"); } },
  { id:4, get label() { return tx("Revisión","Review"); } },
];

/** Textarea con negrilla: ProposalView renderiza los **dobles asteriscos**. */
function RichField({ value, onChange, rows=2, placeholder, className="" }) {
  const ref=useRef(null);
  const wrap=(before,after=before)=>{const el=ref.current;if(!el)return;const start=el.selectionStart,end=el.selectionEnd;const v=value||"";const selected=v.slice(start,end)||tx("texto","text");onChange(v.slice(0,start)+before+selected+after+v.slice(end));requestAnimationFrame(()=>{el.focus();el.setSelectionRange(start+before.length,start+before.length+selected.length)})};
  return <div className={`overflow-hidden rounded-lg border border-slate-300 bg-white ${className}`}>
    <div className="flex gap-1 border-b border-slate-200 bg-slate-50 px-2 py-1">
      <button type="button" onClick={()=>wrap("**")} title={tx("Negrilla","Bold")} className="rounded px-2 py-1 text-xs font-black text-slate-700 hover:bg-white">B</button>
      <span className="ml-auto self-center text-[9px] text-slate-400">{tx("Selecciona texto para ponerlo en negrilla","Select text to make it bold")}</span>
    </div>
    <textarea ref={ref} rows={rows} value={value||""} onChange={e=>onChange(e.target.value)} placeholder={placeholder} className="w-full resize-y bg-white px-3 py-2 text-sm outline-none"/>
  </div>;
}

function Stepper({ step, onSelect }) {
  return <div className="flex items-center justify-center gap-1">
    {STEPS.map((s,i)=>{
      const active=s.id===step, done=s.id<step;
      return <div key={s.id} className="flex flex-1 items-center gap-1">
        <button onClick={()=>onSelect(s.id)} className="flex shrink-0 items-center gap-2">
          <span className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-extrabold ${active?"bg-ambar text-white":done?"bg-sana text-white":"bg-slate-200 text-slate-500"}`}>
            {done?<Check size={14}/>:s.id}
          </span>
          <span className={`text-sm font-bold ${active?"text-ambar-dark":done?"text-slate-700":"text-slate-400"}`}>{s.label}</span>
        </button>
        {i<STEPS.length-1&&<span className="mx-2 hidden h-px flex-1 border-t border-dashed border-slate-300 sm:block"/>}
      </div>;
    })}
  </div>;
}

/** Cantidad con − / + : mas rapido que escribir y evita valores invalidos. */
function QtyStepper({ value, onChange, min=1 }) {
  const n=Number(value)||min;
  return <div className="flex w-fit items-center rounded-lg border border-slate-300 bg-white">
    <button type="button" onClick={()=>onChange(String(Math.max(min,n-1)))} className="px-2.5 py-1.5 text-sm font-bold text-slate-500 hover:text-slate-900">−</button>
    <input value={value??min} onChange={e=>onChange(e.target.value)} inputMode="numeric" className="w-10 border-x border-slate-200 py-1.5 text-center text-sm outline-none"/>
    <button type="button" onClick={()=>onChange(String(n+1))} className="px-2.5 py-1.5 text-sm font-bold text-slate-500 hover:text-slate-900">+</button>
  </div>;
}

function MoneyInput({ value, onChange, placeholder="0" }) {
  return <div className="flex items-center rounded-lg border border-slate-300 bg-white px-2">
    <span className="text-xs font-bold text-slate-400">$</span>
    <input type="number" min="0" value={value??""} onChange={e=>onChange(e.target.value)} placeholder={placeholder} className="w-full bg-transparent px-1 py-2 text-sm outline-none"/>
  </div>;
}

/** Bloque de servicios: cabecera plegable + tabla de items incluidos. */
function ServiceBlock({ item, index, count, hourly, open, onToggle, onChange, onRemove, onMove, onDuplicate, drag, dragEnabled }) {
  const [armed,setArmed]=useState(false);
  const [editing,setEditing]=useState(false);
  // Un bloque que ya tiene precio abre mostrandolo; uno nuevo, no.
  const [showPrice,setShowPrice]=useState(Number(item.unitPrice)>0);
  const set=(k,v)=>onChange({...item,[k]:v});
  const rows=item.priceOptions||[];
  const hasTable=rows.length>0;
  // Por horas siempre hay total (horas x valor hora). Por servicios solo cuando
  // alguna fila lleva mas de una unidad.
  const showTotal=hourly||rows.some(o=>(Number(o.quantity)||1)>1);
  const COLS=showTotal
    ? { name:"sm:col-span-5", a:"sm:col-span-2", b:"sm:col-span-2", total:"sm:col-span-2", trash:"sm:col-span-1" }
    : { name:"sm:col-span-6", a:"sm:col-span-2", b:"sm:col-span-3", total:"", trash:"sm:col-span-1" };
  const total=itemTotal(item,hourly?"hourly":"fixed");
  const setRow=(i,patch)=>set("priceOptions",rows.map((x,j)=>j===i?{...x,...patch}:x));
  const chip=hasTable?plural(rows.length,tx("ítem","item"),tx("ítems","items")):(total>0?tx("1 ítem","1 item"):tx("Sin seleccionar","None selected"));

  return <div
    draggable={armed&&dragEnabled}
    onDragStart={e=>{e.dataTransfer.effectAllowed="move";e.dataTransfer.setData("text/plain",item._uid);drag.onStart(item._uid);}}
    onDragEnd={()=>{setArmed(false);drag.onEnd();}}
    onDragOver={e=>{if(!drag.active)return;e.preventDefault();e.dataTransfer.dropEffect="move";drag.onOver(item._uid);}}
    onDrop={e=>{if(!drag.active)return;e.preventDefault();drag.onDrop(item._uid);}}
    className={`overflow-hidden rounded-xl border bg-white transition ${drag.dragging===item._uid?"opacity-40":""} ${drag.over===item._uid&&drag.dragging!==item._uid?"border-ambar ring-2 ring-ambar/40":"border-slate-200"}`}
  >
    <div className="flex items-center gap-3 p-3.5">
      {dragEnabled&&<span onMouseDown={()=>setArmed(true)} onMouseUp={()=>setArmed(false)} onMouseLeave={()=>setArmed(false)} title={tx("Arrastra para cambiar el orden","Drag to reorder")} className="cursor-grab text-slate-300 hover:text-slate-500 active:cursor-grabbing"><GripVertical size={16}/></span>}
      <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${open?"bg-ambar text-white":"bg-slate-100 text-slate-500"}`}>{index+1}</span>
      {/* Titulo y descripcion son los campos mismos: se ven como texto y al
          tocarlos ya estas escribiendo. La descripcion se despliega mientras
          hay foco aca y al salir vuelve a ser una linea chica bajo el titulo. */}
      <div
        className="min-w-0 flex-1"
        onFocus={()=>{ setEditing(true); if(!open) onToggle(); }}
        onBlur={e=>{ if(!e.currentTarget.contains(e.relatedTarget)) setEditing(false); }}
      >
        <input
          value={item.name}
          onChange={e=>set("name",e.target.value)}
          autoFocus={!String(item.name||"").trim()}
          placeholder={tx("Bloque sin título","Untitled block")}
          className="w-full truncate rounded-lg border border-transparent bg-transparent px-2 py-1 font-bold text-slate-900 outline-none transition placeholder:font-semibold placeholder:text-slate-400 hover:bg-slate-50 focus:bg-white"
        />
        {editing
          ? <input
              value={item.description||""}
              onChange={e=>set("description",e.target.value)}
              placeholder={tx("Descripción (opcional)","Description (optional)")}
              className="mt-0.5 w-full rounded-lg border border-transparent bg-transparent px-2 py-0.5 text-xs text-slate-600 outline-none transition placeholder:text-slate-400 hover:bg-slate-50 focus:bg-white"
            />
          : item.description
            ? <p className="truncate px-2 text-xs text-slate-500">{item.description}</p>
            : null}
      </div>
      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${hasTable||total>0?"bg-ambar/15 text-ambar-dark":"bg-slate-100 text-slate-500"}`}>{chip}</span>
      <span className="shrink-0 text-sm font-extrabold text-slate-900">{money(total)} <span className="text-[10px] font-bold text-slate-400">COP</span></span>
      <div className="flex shrink-0 items-center">
        <button onClick={()=>onMove(index-1)} disabled={index===0} title={tx("Subir","Move up")} className="rounded p-1 text-slate-400 hover:bg-slate-100 disabled:opacity-25"><ChevronUp size={15}/></button>
        <button onClick={()=>onMove(index+1)} disabled={index===count-1} title={tx("Bajar","Move down")} className="rounded p-1 text-slate-400 hover:bg-slate-100 disabled:opacity-25"><ChevronDown size={15}/></button>
        <button onClick={onRemove} title={tx("Eliminar bloque","Delete block")} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-quemada"><Trash2 size={15}/></button>
        <button onClick={onToggle} title={open?tx("Plegar","Collapse"):tx("Abrir","Expand")} className="rounded p-1 text-slate-400 hover:bg-slate-100"><ChevronDown size={17} className={`transition ${open?"rotate-180":""}`}/></button>
      </div>
    </div>

    {open&&<div className="px-3.5 pb-4">
      {hasTable ? <div>
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-bold text-slate-600">{tx("Ítems incluidos","Included items")}</span>
          <label className="flex items-center gap-1.5 text-[11px] text-slate-400">{tx("Costo interno","Internal cost")}<span className="w-28"><MoneyInput value={item.cost} onChange={v=>set("cost",v)}/></span></label>
        </div>
        {/* Por horas manda el valor hora; por servicios, la cantidad. La columna
            de total solo aparece cuando multiplica algo: con cantidad 1 repetiria
            el valor unitario al lado. Las clases van literales porque Tailwind
            no ve los nombres de clase armados en tiempo de ejecucion. */}
        <div className="hidden grid-cols-12 gap-2 px-2 pb-1 text-[10px] font-bold uppercase tracking-wide text-slate-400 sm:grid">
          <span className={COLS.name}>{tx("Servicio","Service")}</span>
          <span className={`${COLS.a} text-center`}>{hourly?tx("Valor hora","Hourly rate"):tx("Cantidad","Quantity")}</span>
          <span className={`${COLS.b} text-center`}>{hourly?tx("Cantidad de horas","Number of hours"):tx("Valor unitario","Unit price")}</span>
          {showTotal&&<span className={`${COLS.total} text-right`}>{tx("Valor total","Total")}</span>}
          <span className={COLS.trash}/>
        </div>
        <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
          {rows.map((o,i)=>{
            const qty=Number(o.quantity)||1;
            const unit=Number(o.unitPrice??o.priceCop)||0;
            const qtyField=<QtyStepper value={o.quantity} onChange={v=>setRow(i,{quantity:v,priceCop:(Number(v)||1)*unit})}/>;
            const priceField=<MoneyInput value={o.unitPrice??o.priceCop} onChange={v=>setRow(i,{unitPrice:v,priceCop:qty*(Number(v)||0)})}/>;
            return <div key={i} className="grid items-center gap-2 p-2.5 sm:grid-cols-12">
              <div className={`flex items-start gap-2 ${COLS.name}`}>
                <GripVertical size={14} className="mt-2.5 shrink-0 text-slate-300"/>
                <div className="min-w-0 flex-1 space-y-1">
                  <input className={`${input} py-1.5 font-semibold`} value={o.label} onChange={e=>setRow(i,{label:e.target.value})} placeholder={tx("Nombre del ítem","Item name")}/>
                  <input className={`${input} py-1.5 text-xs`} value={o.description||""} onChange={e=>setRow(i,{description:e.target.value})} placeholder={tx("Descripción (opcional)","Description (optional)")}/>
                </div>
              </div>
              <div className={`flex justify-center ${COLS.a}`}>{hourly?priceField:qtyField}</div>
              <div className={`flex justify-center ${COLS.b}`}>{hourly?qtyField:priceField}</div>
              {showTotal&&<div className={`text-right text-sm font-extrabold text-slate-900 ${COLS.total}`}>{money(qty*unit)} <span className="text-[10px] font-bold text-slate-400">COP</span></div>}
              <div className={`flex justify-end ${COLS.trash}`}>
                <button onClick={()=>set("priceOptions",rows.filter((_,j)=>j!==i))} title={tx("Eliminar ítem","Delete item")} className="text-slate-300 hover:text-quemada"><Trash2 size={15}/></button>
              </div>
            </div>})}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button onClick={()=>set("priceOptions",[...rows,EMPTY_ROW()])} className="flex items-center gap-1 rounded-lg border-2 border-ambar px-3 py-2 text-xs font-extrabold text-ambar-dark hover:bg-ambar/10"><Plus size={14}/> {tx("Agregar ítem","Add item")}</button>
          <span className="text-[11px] text-slate-400">{tx("Añade entregables, productos o actividades a este servicio principal.","Add deliverables, products or activities to this main service.")}</span>
          <button onClick={onDuplicate} className="ml-auto flex items-center gap-1 text-[11px] font-bold text-slate-500 hover:text-slate-800"><Copy size={13}/> {tx("Duplicar bloque","Duplicate block")}</button>
        </div>
      </div> : <div>
        {/* Los campos de precio no ocupan espacio hasta que se piden: un bloque
            recien creado solo muestra los botones. */}
        {showPrice&&<div className="mb-3 flex flex-wrap items-end gap-3">
          {hourly ? <>
            <label className={label}>{tx("Valor hora","Hourly rate")}<div className="mt-1 w-36"><MoneyInput value={item.unitPrice} onChange={v=>set("unitPrice",v)}/></div></label>
            <label className={label}>{tx("Cantidad de horas","Number of hours")}<div className="mt-1"><QtyStepper value={item.quantity} onChange={v=>set("quantity",v)} min={0}/></div></label>
            <label className={label}>{tx("Meses","Months")}<div className="mt-1"><QtyStepper value={item.months} onChange={v=>set("months",v)}/></div></label>
          </> : <>
            <label className={label}>{tx("Cantidad","Quantity")}<div className="mt-1"><QtyStepper value={item.quantity} onChange={v=>set("quantity",v)} min={0}/></div></label>
            <label className={label}>{tx("Valor unitario","Unit price")}<div className="mt-1 w-36"><MoneyInput value={item.unitPrice} onChange={v=>set("unitPrice",v)}/></div></label>
          </>}
          <label className="text-[11px] text-slate-400">{tx("Costo interno","Internal cost")}<div className="mt-1 w-32"><MoneyInput value={item.cost} onChange={v=>set("cost",v)}/></div></label>
          {(hourly||(Number(item.quantity)||1)>1)&&<label className={label}>{tx("Valor total","Total")}<div className="mt-1 pb-2 text-sm font-extrabold text-slate-900">{money(total)}</div></label>}
          <button onClick={()=>{setShowPrice(false);set("unitPrice","");}} title={tx("Quitar el valor de este bloque","Remove this block's price")} className="pb-2 text-[11px] font-semibold text-slate-400 hover:text-quemada">{tx("Quitar","Remove")}</button>
        </div>}
        <div className="flex flex-wrap items-center gap-2">
          {!showPrice&&<button onClick={()=>setShowPrice(true)} className="flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-[11px] font-bold text-slate-600 hover:bg-slate-50"><Plus size={13}/> {tx("Agregar valor","Add price")}</button>}
          <button onClick={()=>set("priceOptions",[EMPTY_ROW()])} className="flex items-center gap-1 rounded-lg border border-ambar px-2.5 py-1.5 text-[11px] font-bold text-ambar-dark hover:bg-ambar/10"><Plus size={13}/> {tx("Agregar ítem","Add item")}</button>
          <span className="text-[11px] text-slate-400">{showPrice?tx("O convierte el bloque en una lista de entregables.","Or turn the block into a list of deliverables."):tx("Un valor único para todo el bloque, o una lista de entregables.","A single price for the whole block, or a list of deliverables.")}</span>
          <button onClick={onDuplicate} className="ml-auto flex items-center gap-1 text-[11px] font-bold text-slate-500 hover:text-slate-800"><Copy size={13}/> {tx("Duplicar bloque","Duplicate block")}</button>
        </div>
      </div>}
    </div>}
  </div>;
}

/** Tarjeta del cliente del panel derecho (y de la revisión final). */
function ClientCard({ issuer, clientData }) {
  return <div className="flex items-start gap-3 rounded-xl bg-ambar/[0.08] p-3.5">
    {issuer?.logoDataUrl
      ? <img src={issuer.logoDataUrl} alt="" className="h-12 w-12 shrink-0 rounded object-contain"/>
      : <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded bg-white text-lg font-black text-ambar-dark">{(issuer?.name||"?").slice(0,2).toUpperCase()}</div>}
    <div className="min-w-0 text-xs">
      <div className="truncate text-sm font-extrabold text-slate-900">{clientData?.name||tx("Sin cliente todavía","No client yet")}</div>
      {clientData?.taxId&&<div className="truncate text-slate-500">{tx("NIT","Tax ID")} {clientData.taxId}</div>}
      {clientData?.contactName&&<div className="truncate text-slate-500">{tx("Contacto","Contact")}: {clientData.contactName}</div>}
      {clientData?.email&&<div className="truncate text-slate-500">{clientData.email}</div>}
      {(clientData?.city||clientData?.address)&&<div className="truncate text-slate-500">{[clientData.city,clientData.address].filter(Boolean).join(" · ")}</div>}
    </div>
  </div>;
}

function GreenBox({ title, rows, children }) {
  return <div className="rounded-xl border border-sana/30 bg-sana/[0.07] p-3.5">
    <div className="flex items-center gap-2 text-sm font-bold text-slate-800"><Check size={15} className="text-sana"/> {title}</div>
    {rows&&<div className="mt-2.5 space-y-1.5 text-xs">
      {rows.map(([Icon,k,v])=><div key={k} className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-slate-600">{Icon&&<Icon size={13} className="text-slate-400"/>}{k}</span>
        <span className="font-bold text-slate-900">{v}</span>
      </div>)}
    </div>}
    {children}
  </div>;
}

/**
 * Encoge el documento (que tiene ancho fijo de pagina) para que entre en la
 * columna. Mide el alto real y se lo pasa al contenedor: con un transform
 * suelto el elemento sigue ocupando su tamaño sin escalar y deja un hueco
 * enorme debajo que hace imposible desplazarse bien.
 */
function ScaledDoc({ pageWidth=768, children }) {
  const boxRef=useRef(null), innerRef=useRef(null);
  const [{scale,height},setBox]=useState({ scale:1, height:0 });
  useEffect(()=>{
    const box=boxRef.current, inner=innerRef.current;
    if(!box||!inner)return;
    const measure=()=>{const s=Math.min(1,box.clientWidth/pageWidth);setBox({ scale:s, height:inner.scrollHeight*s });};
    const ro=new ResizeObserver(measure);
    ro.observe(box);ro.observe(inner);
    measure();
    return ()=>ro.disconnect();
  },[pageWidth]);
  return <div ref={boxRef} className="overflow-hidden">
    <div style={{ height }}>
      <div ref={innerRef} style={{ width:pageWidth, transform:`scale(${scale})`, transformOrigin:"top left" }}>{children}</div>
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
  const [autosaving,setAutosaving]=useState(false);
  const [savedAt,setSavedAt]=useState(null);
  const [importing,setImporting]=useState("");
  const [step,setStep]=useState(1);
  const [openUid,setOpenUid]=useState(null);
  const [drag,setDrag]=useState({ dragging:null, over:null });
  const [search,setSearch]=useState("");
  const [preview,setPreview]=useState(false);
  const [showNotes,setShowNotes]=useState(false);
  const [toast,setToast]=useState("");
  const [services,setServices]=useState([]);
  const [suggestions,setSuggestions]=useState([]);
  const [aiBusy,setAiBusy]=useState(false);
  const [companyId,setCompanyId]=useState(null);
  const [companyTab,setCompanyTab]=useState("resumen");
  const [picker,setPicker]=useState(false);
  const [linkFor,setLinkFor]=useState(null);
  const [sendFor,setSendFor]=useState(null);
  const [emailConfig,setEmailConfig]=useState(null);
  const [reviewing,setReviewing]=useState(null);
  const toastRef=useRef(null);
  const hiddenDocRef=useRef(null);
  // Aviso breve para acciones que no cambian de pantalla (copiar link, duplicar,
  // archivar): sin esto el usuario no sabe si pasó algo.
  const flash=msg=>{ clearTimeout(toastRef.current); setToast(msg); toastRef.current=setTimeout(()=>setToast(""),3500); };

  const fresh=()=>({ issuerCompanyId:"", title:"Propuesta comercial", docType:"Propuesta comercial", language:"es", pricingType:"fixed", currency:"COP", currencyDisplay:"cop", primaryCurrency:"COP", trm:"", trmDate:"", validityDays:30, startDate:"", durationMonths:3, discountPercent:0, taxRate:19, pricesIncludeTax:false, paymentPlan:{ mode:"mitades", milestones:paymentModes()[1].milestones }, internalNotes:"", delivery:{ docName:"", format:"pdf", attachBreakdown:false, includeCover:false }, clientData:{name:"",taxId:"",contactName:"",email:"",address:"",city:""}, context:"", intro:"", terms:"", items:withUids([]) });
  const [form,setForm]=useState(fresh());
  const set=(k,v)=>setForm(x=>({...x,[k]:v}));
  const createdAtRef=useRef(new Date().toISOString());
  const autosaveRef=useRef({ timer:null, last:"" });

  // Normalizado: un borrador importado con IA puede volver incompleto.
  const clientName=String(form.clientData?.name||"").trim();
  const introText=String(form.intro||"").trim();
  const contextText=String(form.context||"").trim();
  const namedItems=form.items.filter(x=>String(x.name||"").trim());
  const canSave=!!form.issuerCompanyId&&!!clientName&&namedItems.length>0;
  const editing=view==="create"||view==="edit";

  const save=async({ goDetail=true, auto=false }={})=>{
    if(auto)setAutosaving(true); else { setBusy(true); setError(""); }
    try{
      const payload={...form,client:clientName,items:namedItems};
      const p=current?.id?await updateProposal(current.id,payload):await createProposal(payload);
      setData(d=>({...d,proposals:current?.id?d.proposals.map(x=>x.id===p.id?p:x):[p,...d.proposals]}));
      setCurrent(p);setSavedAt(Date.now());
      if(goDetail){setView("detail");onPrefillConsumed?.();}
    }catch(e){setError(e.message)}
    finally{ auto?setAutosaving(false):setBusy(false) }
  };

  useEffect(()=>{
    if(isDemo)return;
    Promise.all([getProposals(),getProposalTrm().catch(()=>null),getProposalServices().catch(()=>[]),getEmailConfig().catch(()=>null),getProposalSuggestions().catch(()=>[])])
      .then(([d,rate,svcs,mail,sugs])=>{setData(d);setServices(svcs||[]);setEmailConfig(mail);setSuggestions((sugs||[]).filter(s=>s.status==="pendiente"));setForm(x=>({...x,trm:rate?.trm||"",trmDate:rate?.date||"",...(d.companies?.length?{issuerCompanyId:d.companies[0].id,intro:d.companies[0].coverText,terms:d.companies[0].defaultTerms}:{})}));})
      .catch(e=>setError(e.message));
  },[isDemo]);

  // "Usar en propuesta" de la calculadora de tarifas: cada paquete entra como
  // un bloque ya valorizado y el editor abre directo en Servicios.
  useEffect(()=>{
    if(!proposalPrefill||!data)return;
    const items=(proposalPrefill.packages||[]).map(pkg=>({
      ...EMPTY_ITEM(),
      name:pkg.name,
      description:[pkg.deliverables?.join(" · "),pkg.notes].filter(Boolean).join(". "),
      quantity:1,
      unitPrice:Number(pkg.price)||0,
    }));
    setCurrent(null);
    setForm(f=>({...f,items:items.length?items:withUids([]),issuerCompanyId:f.issuerCompanyId||data.companies?.[0]?.id||""}));
    setView("create");setStep(2);setOpenUid(null);
    onPrefillConsumed?.();
  },[proposalPrefill,data]);

  // La etiqueta "Guardado automáticamente" solo puede estar si de verdad se
  // guarda: aca se guarda, con freno de 1,5 s para no mandar un PATCH por tecla.
  useEffect(()=>{
    if(!editing||!canSave)return;
    const sig=JSON.stringify({ ...form, items:namedItems });
    if(sig===autosaveRef.current.last)return;
    clearTimeout(autosaveRef.current.timer);
    autosaveRef.current.timer=setTimeout(()=>{ autosaveRef.current.last=sig; save({ goDetail:false, auto:true }); },1500);
    return ()=>clearTimeout(autosaveRef.current.timer);
  },[form,editing,canSave]);

  if(isDemo)return <div className="rounded-2xl border border-alerta/30 bg-alerta/10 p-5 text-sm">{tx("Las propuestas requieren tu cuenta real.","Proposals require your real account.")}</div>;
  if(error&&!data)return <p className="text-quemada">{error}</p>;
  if(!data)return <div className="flex justify-center py-10"><Loader2 className="animate-spin"/></div>;

  const shareUrl=p=>appUrl(`/p/${p.id}/${p.shareToken}`);
  const issuer=data.companies?.find(x=>x.id===form.issuerCompanyId);

  // Borrador con la forma exacta que guarda el servidor, para que la vista
  // previa sea el documento de verdad y no una maqueta parecida.
  const draft={
    ...form,
    client:clientName,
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
  const margin=proposalMargin(draft);
  const totalItems=namedItems.reduce((n,x)=>n+(x.priceOptions?.length||1),0);
  const paymentLabel=paymentModes().find(m=>m.id===form.paymentPlan?.mode)?.label||"—";
  const condRows=[[Calendar,tx("Vigencia","Validity"),tx(`${form.validityDays} días`,`${form.validityDays} days`)],[CreditCard,tx("Pago","Payment"),paymentLabel],[DollarSign,tx("Moneda","Currency"),form.primaryCurrency==="USD"?tx("Dólares USD","US dollars"):tx("Pesos COP","COP pesos")],[Percent,tx("IVA","VAT"),`${Number(form.taxRate)||0}%`]];

  // Solo el catalogo de la empresa que emite esta cotizacion: no se mezclan.
  const catalog=services.filter(s=>s.companyId===form.issuerCompanyId&&s.status!=="borrador");
  const query=search.trim().toLowerCase();
  const matches=it=>!query||[it.name,it.description,...(it.priceOptions||[]).map(o=>o.label)].filter(Boolean).join(" ").toLowerCase().includes(query);
  const visible=form.items.map((it,i)=>({it,i})).filter(({it})=>matches(it));

  const saveCompany=async f=>{
    const saved=f.id?await updateProposalCompany(f.id,f):await createProposalCompany(f);
    setData(d=>({...d,companies:f.id?d.companies.map(x=>x.id===saved.id?saved:x):[saved,...d.companies]}));
    return saved;
  };

  const resetEditor=()=>{ autosaveRef.current.last=""; setSavedAt(null); setOpenUid(null); setSearch(""); setPreview(false); };

  // La cotizacion nace dentro de una empresa y hereda su portada, condiciones
  // e idioma. Se recibe la empresa entera (no su id) porque al venir de
  // "Guardar y crear cotización" todavia no esta en el estado.
  const startCreateWith=(c,blocks)=>{
    setCurrent(null);resetEditor();setCompanyEdit(null);
    setForm({...fresh(),trm:form.trm,trmDate:form.trmDate,issuerCompanyId:c?.id||"",intro:c?.coverText||"",terms:c?.defaultTerms||"",language:c?.defaultLanguage||"es",
      ...(blocks?.length?{items:blocks}:{})});
    setView("create");setStep(blocks?.length?2:1);
  };
  const startCreate=companyId=>startCreateWith(data.companies.find(x=>x.id===companyId)||data.companies[0]);

  const startEdit=p=>{
    setCurrent(p);resetEditor();
    const base=fresh();
    setForm({...base,...p,
      // Ausentes en propuestas viejas: quedan en 0 para no inflarles el total.
      discountPercent:Number(p.discountPercent)||0, taxRate:Number(p.taxRate)||0,
      paymentPlan:p.paymentPlan?.milestones?.length?p.paymentPlan:base.paymentPlan,
      delivery:{...base.delivery,...(p.delivery||{})},
      clientData:p.clientData||{...base.clientData,name:p.client},
      items:withUids(p.items)});
    setView("edit");setStep(1);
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
  const addBlock=()=>{ const next=EMPTY_ITEM(); set("items",[...form.items,next]); setOpenUid(next._uid); };
  const duplicateBlock=i=>{
    const copy={...form.items[i],_uid:uid(),name:`${form.items[i].name} ${tx("(copia)","(copy)")}`,priceOptions:(form.items[i].priceOptions||[]).map(o=>({...o}))};
    const next=[...form.items]; next.splice(i+1,0,copy); set("items",next); setOpenUid(copy._uid);
  };
  const setPaymentMode=mode=>{
    const preset=paymentModes().find(m=>m.id===mode);
    set("paymentPlan",{ mode, milestones:mode==="personalizado"&&form.paymentPlan?.milestones?.length?form.paymentPlan.milestones:preset.milestones.map(m=>({...m})) });
  };
  const setMilestone=(i,patch)=>set("paymentPlan",{...form.paymentPlan,milestones:form.paymentPlan.milestones.map((m,j)=>j===i?{...m,...patch}:m)});

  const savedLabel=autosaving
    ? <><Loader2 size={13} className="animate-spin"/> {tx("Guardando…","Saving…")}</>
    : savedAt ? <><Check size={13} className="text-sana"/> {tx("Guardado automáticamente","Saved automatically")}</>
    : <><Info size={13}/> {canSave?tx("Se guardará solo en unos segundos","Will save automatically in a few seconds"):tx("Completa empresa, cliente y un servicio","Fill in company, client and one service")}</>;

  if(companyEdit)return <CompanyEditor
    initial={companyEdit===true?null:companyEdit}
    onSave={async f=>{ const saved=await saveCompany(f); setCompanyEdit(null); flash(tx(`Empresa "${saved.name}" guardada.`,`Company "${saved.name}" saved.`)); }}
    onSaveAndCreate={async f=>{ startCreateWith(await saveCompany(f)); }}
    onCancel={()=>setCompanyEdit(null)}
  />;

  // ---------- Detalle ----------
  if(view==="detail"&&current)return <div className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <button onClick={()=>setView("list")} className="flex items-center gap-1 text-xs font-semibold text-slate-500"><ArrowLeft size={13}/> {tx("Volver","Back")}</button>
      <div className="flex flex-wrap gap-2">
        <button onClick={()=>startEdit(current)} className="flex items-center gap-1 rounded-lg border px-3 py-2 text-xs"><Pencil size={13}/> {tx("Editar","Edit")}</button>
        <button onClick={()=>navigator.clipboard?.writeText(shareUrl(current))} className="flex items-center gap-1 rounded-lg border px-3 py-2 text-xs"><Link2 size={13}/> {tx("Copiar link","Copy link")}</button>
        <button onClick={()=>window.open(`${shareUrl(current)}?print=1`)} className="flex items-center gap-1 rounded-lg border px-3 py-2 text-xs"><Printer size={13}/> PDF</button>
        <select value={current.status} onChange={async e=>{const p=await updateProposal(current.id,{status:e.target.value});setCurrent(p);setData({...data,proposals:data.proposals.map(x=>x.id===p.id?p:x)})}} className="rounded-lg border px-2 text-xs">
          {STATUS_ORDER.map(s=><option key={s} value={s}>{PROPOSAL_STATUS[s].label}</option>)}
        </select>
        {current.status==="aceptada"&&onCreateInvoiceFromProposal&&<button onClick={()=>onCreateInvoiceFromProposal(current)} title={tx("Crear cuenta de cobro","Create invoice")} className="flex items-center gap-1 rounded-lg bg-accent px-3 py-2 text-xs font-bold text-white"><Receipt size={13}/> {tx("Cobrar","Invoice")}</button>}
      </div>
    </div>
    <div className="rounded-2xl bg-slate-100 p-3 sm:p-6"><ProposalView proposal={current}/></div>
  </div>;

  // ---------- Editor ----------
  if(editing){
    const STEP_HEAD={
      1:[tx("Crear cotización","Create quote"),null],
      2:[tx("Servicios","Services"),tx("Organiza la propuesta en bloques claros y añade los entregables de cada uno.","Organize the proposal into clear blocks and add each one's deliverables.")],
      3:[tx("Crear cotización","Create quote"),null],
      4:[tx("Crear cotización","Create quote"),null],
    };
    const [headTitle,headSub]=STEP_HEAD[step];

    return <div className="space-y-4">
      {importing&&<div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm">
        <div className="w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-2xl">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-violet-100"><Loader2 size={28} className="animate-spin text-violet-700"/></div>
          <h3 className="mt-4 text-base font-extrabold text-slate-900">{tx("Analizando cotización","Analyzing quote")}</h3>
          <p className="mt-2 break-all text-xs font-semibold text-violet-700">{importing}</p>
          <p className="mt-3 text-sm leading-relaxed text-slate-600">{tx("La IA está identificando los bloques, descripciones y tablas de precios. Puede tardar aproximadamente un minuto.","AI is identifying the blocks, descriptions and price tables. This may take about a minute.")}</p>
          <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full w-2/3 animate-pulse rounded-full bg-violet-600"/></div>
          <p className="mt-3 text-[11px] text-slate-400">{tx("No cierres esta ventana mientras termina la carga.","Don't close this window while the upload finishes.")}</p>
        </div>
      </div>}

      {/* Cabecera */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-400">
            <button onClick={()=>{setView("list");setCurrent(null);resetEditor()}} className="hover:text-slate-700">{tx("Propuestas","Proposals")}</button> / <span className="text-slate-600">{current?tx("Editar cotización","Edit quote"):tx("Nueva cotización","New quote")}</span>
          </div>
          <div className="mt-1 flex flex-wrap items-baseline gap-3">
            <h2 className="text-2xl font-extrabold text-slate-900">{headTitle}</h2>
            {headSub&&<span className="text-sm text-slate-500">{headSub}</span>}
            <span className="flex items-center gap-1.5 text-xs text-slate-500">{savedLabel}</span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {step!==4&&<label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50">
            <Sparkles size={14} className="text-ambar-dark"/> {tx("Importar con IA","Import with AI")}
            <input hidden type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={e=>{const f=e.target.files?.[0];importFile(f,()=>{e.target.value=""})}}/>
          </label>}
          <button onClick={()=>setPreview(v=>!v)} className={`flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold ${preview?"border-ambar bg-ambar/10 text-ambar-dark":"border-slate-300 text-slate-700 hover:bg-slate-50"}`}>{preview?<><ArrowLeft size={14}/> {tx("Volver a editar","Back to editing")}</>:<><Eye size={14}/> {tx("Vista previa","Preview")}</>}</button>
          <button disabled={busy||!canSave} onClick={()=>save({goDetail:true})} className="flex items-center gap-1.5 rounded-lg bg-ambar px-4 py-2 text-sm font-extrabold text-white transition hover:brightness-95 disabled:opacity-40">
            {busy?<Loader2 size={15} className="animate-spin"/>:null} {step===4?tx("Generar propuesta","Generate proposal"):tx("Guardar y continuar","Save and continue")} <ChevronRight size={15}/>
          </button>
        </div>
      </div>

      <Stepper step={step} onSelect={setStep}/>

      {preview ? <div className="space-y-3">
        {/* La salida esta arriba Y abajo: el documento es largo y obligar a
            subir hasta el tope para volver a editar es una trampa. */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button onClick={()=>setPreview(false)} className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50"><ArrowLeft size={15}/> {tx("Volver a editar","Back to editing")}</button>
          <span className="flex items-center gap-1.5 text-xs text-slate-500"><Eye size={13}/> {tx("Así recibe el cliente la cotización.","This is how the client receives the quote.")}</span>
        </div>
        <div className="overflow-x-auto rounded-2xl bg-slate-100 p-3 sm:p-6"><ProposalView proposal={draft}/></div>
        <button onClick={()=>setPreview(false)} className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50"><ArrowLeft size={15}/> {tx("Volver a editar","Back to editing")}</button>
      </div> : <div className="grid items-start gap-5 lg:grid-cols-3">

        {/* ---------------- Columna izquierda ---------------- */}
        <div className="space-y-4 lg:col-span-2">

          {step===1&&<>
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <h3 className="mb-4 text-lg font-extrabold text-slate-900">{tx("Cliente y empresa","Client and company")}</h3>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className={label}>{tx("Empresa que cotiza","Issuing company")}
                  <select className={`${input} mt-1`} value={form.issuerCompanyId} onChange={e=>{const c=data.companies.find(x=>x.id===e.target.value);setForm(x=>({...x,issuerCompanyId:e.target.value,intro:x.intro||c?.coverText||"",terms:x.terms||c?.defaultTerms||""}))}}>
                    <option value="">{tx("Selecciona…","Select…")}</option>{data.companies.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </label>
                <label className={label}>{tx("Tipo","Type")}
                  <select className={`${input} mt-1`} value={form.docType} onChange={e=>{set("docType",e.target.value);set("title",e.target.value)}}>
                    {[["Propuesta comercial","Commercial proposal"],["Cotización","Quote"],["Contrato de servicios","Service agreement"],["Renovación","Renewal"]].map(([t,en])=><option key={t} value={t}>{tx(t,en)}</option>)}
                  </select>
                </label>
                {[["name",tx("Empresa / cliente *","Company / client *")],["taxId",tx("NIT","Tax ID")],["email",tx("Correo","Email")],["contactName",tx("Contacto","Contact")],["address",tx("Dirección","Address")],["city",tx("Ciudad","City")]].map(([k,lbl])=>
                  <label key={k} className={label}>{lbl.replace(" *","")}{lbl.includes("*")&&<span className="text-quemada"> *</span>}
                    <input className={`${input} mt-1`} value={form.clientData?.[k]||""} onChange={e=>set("clientData",{...form.clientData,[k]:e.target.value})}/>
                  </label>)}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-end gap-4">
                <h3 className="text-lg font-extrabold text-slate-900">{tx("Configuración comercial","Commercial settings")}</h3>
                <div className="flex overflow-hidden rounded-lg border border-slate-300">
                  {[["fixed",tx("Servicios cerrados","Fixed services")],["hourly",tx("Horas y meses","Hours and months")]].map(([id,lbl])=>
                    <button key={id} onClick={()=>set("pricingType",id)} className={`px-3 py-2 text-xs font-bold ${form.pricingType===id?"bg-carbon text-white":"bg-white text-slate-600"}`}>{lbl}</button>)}
                </div>
                <label className={`${label} min-w-[150px] flex-1`}>{tx("Moneda principal","Main currency")}
                  <select className={`${input} mt-1`} value={form.primaryCurrency} onChange={e=>set("primaryCurrency",e.target.value)}><option value="COP">{tx("Pesos COP","COP pesos")}</option><option value="USD">{tx("Dólares USD","US dollars")}</option></select>
                </label>
                <label className={`${label} min-w-[150px] flex-1`}>{tx("Valores a mostrar","Amounts to show")}
                  <select className={`${input} mt-1`} value={form.currencyDisplay} onChange={e=>set("currencyDisplay",e.target.value)}><option value="cop">{tx("Solo pesos COP","COP pesos only")}</option><option value="usd">{tx("Solo dólares USD","US dollars only")}</option><option value="both">{tx("COP y USD","COP and USD")}</option></select>
                </label>
                <label className={`${label} min-w-[130px]`}>{tx("TRM COP por USD","Exchange rate COP per USD")}
                  <input type="number" className={`${input} mt-1`} value={form.trm} onChange={e=>set("trm",e.target.value)}/>
                </label>
                <p className="flex items-start gap-1 pb-2 text-[11px] text-slate-500"><Info size={13} className="mt-0.5 shrink-0"/> {tx("TRM oficial","Official rate")} {form.trmDate?new Date(form.trmDate).toLocaleDateString(locale()):tx("editable","editable")}.<br/>{tx("Se congela al guardar.","Locked when saved.")}</p>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <h3 className="mb-4 text-lg font-extrabold text-slate-900">{tx("Texto de apertura","Opening text")}</h3>
              <div className="rounded-xl border border-ambar/40 bg-ambar/[0.07] p-4">
                <span className="flex items-center gap-1.5 text-xs font-bold text-ambar-dark"><Sparkles size={14}/> {tx("Contexto para redactar la apertura","Context for writing the opening")}</span>
                <textarea rows={3} className={`${input} mt-2`} value={form.context} onChange={e=>set("context",e.target.value)} placeholder={tx("Objetivo, problema, alcance y tono de la propuesta…","Goal, problem, scope and tone of the proposal…")}/>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button disabled={busy||!contextText} onClick={async()=>{setBusy(true);setError("");try{set("intro",await writeProposalWithAi({context:contextText,language:form.language,companyName:issuer?.name,clientName,title:form.title}))}catch(e){setError(e.message)}finally{setBusy(false)}}} className="flex items-center gap-1.5 rounded-lg bg-ambar px-3 py-2 text-xs font-extrabold text-white disabled:opacity-40">
                    {busy?<Loader2 size={13} className="animate-spin"/>:<Sparkles size={13}/>} {tx("Redactar con IA","Write with AI")}
                  </button>
                  <select value={form.language} onChange={e=>set("language",e.target.value)} className="rounded-lg border border-slate-300 px-3 text-xs"><option value="es">Español</option><option value="en">English</option></select>
                </div>
              </div>
              <label className={`${label} mt-4 block`}>{tx("Mensaje de apertura","Opening message")}</label>
              <RichField rows={7} className="mt-1" value={form.intro} onChange={v=>set("intro",v)} placeholder={tx("Hola, …","Hi, …")}/>
              <button disabled={busy||!introText} onClick={async()=>{setBusy(true);setError("");try{const t=await translateProposalToEnglish(form);setForm(x=>({...x,...t,language:"en",items:x.items.map((it,i)=>({...it,...(t.items?.[i]||{})}))}))}catch(e){setError(e.message)}finally{setBusy(false)}}} className="mt-3 flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700 disabled:opacity-40"><Languages size={14}/> {tx("Traducir al inglés","Translate to English")}</button>
              <button onClick={()=>setStep(2)} className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-ambar px-4 py-2.5 text-sm font-extrabold text-white hover:brightness-95">{tx("Continuar a servicios","Continue to services")} <ChevronRight size={15}/></button>
            </div>
          </>}

          {step===2&&<>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[220px] flex-1">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/>
                <input value={search} onChange={e=>setSearch(e.target.value)} className={`${input} pl-9`} placeholder={tx("Buscar servicios o bloques…","Search services or blocks…")}/>
              </div>
              {!!catalog.length&&<button onClick={()=>setPicker(true)} className="flex items-center gap-1.5 rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-50"><Package size={16}/> {tx("Añadir del catálogo","Add from catalog")}</button>}
              <button onClick={addBlock} className="flex items-center gap-1.5 rounded-lg border-2 border-ambar px-4 py-2.5 text-sm font-extrabold text-ambar-dark transition hover:bg-ambar/10"><Plus size={16}/> {tx("Agregar servicio principal","Add main service")}</button>
            </div>
            {query&&<p className="text-xs text-slate-500">{tx(`${visible.length} de ${form.items.length} bloques · el orden no se puede cambiar mientras buscas`,`${visible.length} of ${form.items.length} blocks · order can't be changed while searching`)}</p>}

            {picker&&<CatalogPicker
              services={catalog}
              onClose={()=>setPicker(false)}
              onAdd={blocks=>{ set("items",[...form.items,...blocks]); setPicker(false); flash(blocks.length===1?tx("Servicio agregado a la cotización.","Service added to the quote."):tx(`${blocks.length} servicios agregados a la cotización.`,`${blocks.length} services added to the quote.`)); }}
            />}

            <div className="space-y-2.5">
              {visible.map(({it,i})=><ServiceBlock
                key={it._uid} item={it} index={i} count={form.items.length}
                hourly={form.pricingType==="hourly"}
                open={openUid===it._uid} dragEnabled={!query}
                onToggle={()=>setOpenUid(openUid===it._uid?null:it._uid)}
                onChange={v=>set("items",form.items.map((x,j)=>j===i?v:x))}
                onRemove={()=>{setOpenUid(null);set("items",form.items.filter((_,j)=>j!==i))}}
                onMove={to=>moveItem(i,to)}
                onDuplicate={()=>duplicateBlock(i)}
                drag={{ active:!!drag.dragging, dragging:drag.dragging, over:drag.over,
                  onStart:u=>setDrag({dragging:u,over:null}),
                  onOver:u=>setDrag(d=>d.over===u?d:{...d,over:u}),
                  onDrop:u=>{moveByUid(drag.dragging,u);setDrag({dragging:null,over:null})},
                  onEnd:()=>setDrag({dragging:null,over:null}) }}
              />)}
            </div>

            {!form.items.length&&<p className="rounded-xl border-2 border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">{tx("Todavía no hay bloques de servicios.","No service blocks yet.")}</p>}
            {!!form.items.length&&!visible.length&&<p className="rounded-xl border-2 border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">{tx(`Ningún bloque coincide con “${search}”.`,`No block matches “${search}”.`)}</p>}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button onClick={()=>setStep(1)} className="flex items-center gap-1.5 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50"><ArrowLeft size={15}/> {tx("Volver a cliente","Back to client")}</button>
              <button onClick={()=>setStep(3)} className="flex items-center gap-2 rounded-lg bg-ambar px-5 py-2.5 text-sm font-extrabold text-white hover:brightness-95">{tx("Continuar a condiciones","Continue to terms")} <ChevronRight size={15}/></button>
            </div>
          </>}

          {step===3&&<>
            <div>
              <h3 className="text-lg font-extrabold text-slate-900">{tx("Condiciones comerciales","Commercial terms")}</h3>
              <p className="text-sm text-slate-500">{tx("Define cómo se aprueba, paga y ejecuta esta propuesta.","Define how this proposal is approved, paid and delivered.")}</p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="mb-3 flex items-center gap-2 font-bold text-slate-900"><Calendar size={16} className="text-ambar-dark"/> {tx("1. Vigencia y fechas","1. Validity and dates")}</div>
              <div className="grid gap-4 sm:grid-cols-3">
                <label className={label}>{tx("Vigencia de la cotización","Quote validity")}
                  <div className="mt-1 flex items-center rounded-lg border border-slate-300 bg-white px-3"><input type="number" min="1" className="w-full py-2.5 text-sm outline-none" value={form.validityDays} onChange={e=>set("validityDays",e.target.value)}/><span className="text-xs text-slate-400">{tx("días","days")}</span></div>
                </label>
                <label className={label}>{tx("Fecha estimada de inicio","Estimated start date")}
                  <input type="date" className={`${input} mt-1`} value={form.startDate||""} onChange={e=>set("startDate",e.target.value)}/>
                </label>
                <label className={label}>{tx("Duración estimada","Estimated duration")}
                  <div className="mt-1 flex items-center rounded-lg border border-slate-300 bg-white px-3"><input type="number" min="0" className="w-full py-2.5 text-sm outline-none" value={form.durationMonths} onChange={e=>set("durationMonths",e.target.value)}/><span className="text-xs text-slate-400">{tx("meses","months")}</span></div>
                </label>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="mb-3 flex items-center gap-2 font-bold text-slate-900"><CreditCard size={16} className="text-ambar-dark"/> {tx("2. Forma de pago","2. Payment method")}</div>
              <div className="grid gap-2 sm:grid-cols-4">
                {paymentModes().map(m=><button key={m.id} onClick={()=>setPaymentMode(m.id)} className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-xs font-bold transition ${form.paymentPlan?.mode===m.id?"border-ambar bg-ambar/10 text-ambar-dark":"border-slate-300 text-slate-600 hover:bg-slate-50"}`}>
                  <span className={`flex h-3.5 w-3.5 items-center justify-center rounded-full border-2 ${form.paymentPlan?.mode===m.id?"border-ambar":"border-slate-300"}`}>{form.paymentPlan?.mode===m.id&&<span className="h-1.5 w-1.5 rounded-full bg-ambar"/>}</span>
                  {m.label}
                </button>)}
              </div>
              <div className="mt-3 space-y-2">
                {(form.paymentPlan?.milestones||[]).map((m,i)=><div key={i} className="flex items-center gap-2">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-xs font-bold text-slate-500">{i+1}</span>
                  <input className={input} value={m.label} onChange={e=>setMilestone(i,{label:e.target.value})} placeholder={tx("Descripción del hito","Milestone description")}/>
                  <div className="flex w-28 shrink-0 items-center rounded-lg border border-slate-300 bg-white px-3"><input type="number" min="0" max="100" className="w-full py-2.5 text-right text-sm outline-none" value={m.percent} onChange={e=>setMilestone(i,{percent:e.target.value})}/><span className="text-xs text-slate-400">%</span></div>
                  <span className="w-28 shrink-0 text-right text-xs font-bold text-slate-700">{money(totals.total*(Number(m.percent)||0)/100)}</span>
                  {form.paymentPlan.mode==="personalizado"&&<button onClick={()=>set("paymentPlan",{...form.paymentPlan,milestones:form.paymentPlan.milestones.filter((_,j)=>j!==i)})} className="text-slate-300 hover:text-quemada"><Trash2 size={15}/></button>}
                </div>)}
                {form.paymentPlan?.mode==="personalizado"&&<button onClick={()=>set("paymentPlan",{...form.paymentPlan,milestones:[...form.paymentPlan.milestones,{label:"",percent:0}]})} className="flex items-center gap-1 text-xs font-bold text-ambar-dark"><Plus size={13}/> {tx("Agregar hito","Add milestone")}</button>}
                {(()=>{const sum=(form.paymentPlan?.milestones||[]).reduce((s,m)=>s+(Number(m.percent)||0),0);return sum!==100&&<p className="flex items-center gap-1.5 text-xs text-alerta"><AlertCircle size={13}/> {tx(`Los hitos suman ${sum}%. Deberían sumar 100%.`,`Milestones add up to ${sum}%. They should add up to 100%.`)}</p>})()}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="mb-3 flex items-center gap-2 font-bold text-slate-900"><Percent size={16} className="text-ambar-dark"/> {tx("3. Impuestos y moneda","3. Taxes and currency")}</div>
              <div className="flex flex-wrap items-end gap-4">
                <label className={`${label} min-w-[130px]`}>{tx("IVA","VAT")}
                  <select className={`${input} mt-1`} value={form.taxRate} onChange={e=>set("taxRate",e.target.value)}>{[0,5,19].map(v=><option key={v} value={v}>{v}%</option>)}</select>
                </label>
                <label className={`${label} min-w-[170px]`}>{tx("Moneda principal","Main currency")}
                  <select className={`${input} mt-1`} value={form.primaryCurrency} onChange={e=>set("primaryCurrency",e.target.value)}><option value="COP">{tx("Pesos COP","COP pesos")}</option><option value="USD">{tx("Dólares USD","US dollars")}</option></select>
                </label>
                <label className="flex items-center gap-2 pb-2.5 text-xs font-semibold text-slate-700">
                  <input type="checkbox" checked={!!form.pricesIncludeTax} onChange={e=>set("pricesIncludeTax",e.target.checked)} className="h-4 w-4 rounded border-slate-300"/>
                  {tx("Los valores incluyen impuestos","Prices include taxes")}
                </label>
              </div>
              <p className="mt-3 flex items-start gap-2 rounded-lg border border-sky-200 bg-sky-50 p-3 text-xs text-slate-700"><Info size={14} className="mt-0.5 shrink-0 text-sky-600"/> {tx("Los costos de terceros (p. ej., herramientas, licencias o plataformas) no están incluidos, salvo que se especifique lo contrario.","Third-party costs (e.g., tools, licenses or platforms) are not included unless otherwise specified.")}</p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-2 font-bold text-slate-900"><ShieldCheck size={16} className="text-ambar-dark"/> {tx("4. Términos legales","4. Legal terms")}</span>
                <button onClick={()=>set("terms",issuer?.defaultTerms||"")} className="flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-slate-800"><FileText size={13}/> {tx("Usar plantilla de la empresa","Use company template")}</button>
              </div>
              <RichField rows={7} value={form.terms} onChange={v=>set("terms",v)} placeholder={tx("Confidencialidad, alcance, condiciones de pago, vigencia…","Confidentiality, scope, payment terms, validity…")}/>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white">
              <button onClick={()=>setShowNotes(v=>!v)} className="flex w-full items-center justify-between gap-2 p-4 text-left">
                <span className="flex items-center gap-2 text-sm font-bold text-slate-700"><MessageSquare size={15} className="text-slate-400"/> {tx("Notas internas (no visibles para el cliente)","Internal notes (not visible to the client)")}</span>
                <ChevronDown size={16} className={`text-slate-400 transition ${showNotes?"rotate-180":""}`}/>
              </button>
              {showNotes&&<div className="px-4 pb-4"><textarea rows={4} className={input} value={form.internalNotes} onChange={e=>set("internalNotes",e.target.value)} placeholder={tx("Riesgos, márgenes, recordatorios para el equipo…","Risks, margins, reminders for the team…")}/></div>}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <button onClick={()=>setStep(2)} className="flex items-center gap-1.5 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50"><ArrowLeft size={15}/> {tx("Volver a servicios","Back to services")}</button>
              <button onClick={()=>setStep(4)} className="flex items-center gap-2 rounded-lg bg-ambar px-5 py-2.5 text-sm font-extrabold text-white hover:brightness-95">{tx("Continuar a revisión","Continue to review")} <ChevronRight size={15}/></button>
            </div>
          </>}

          {step===4&&<>
            <div>
              <h3 className="text-lg font-extrabold text-slate-900">{tx("Revisa antes de generar","Review before generating")}</h3>
              <p className="text-sm text-slate-500">{tx("Confirma los datos, servicios y condiciones de la propuesta.","Confirm the proposal's details, services and terms.")}</p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 font-bold text-slate-900"><Building2 size={16} className="text-ambar-dark"/> {tx("1. Cliente y apertura","1. Client and opening")}</span>
                <button onClick={()=>setStep(1)} className="flex items-center gap-1 text-xs font-bold text-ambar-dark hover:underline"><Pencil size={12}/> {tx("Editar cliente","Edit client")}</button>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="text-xs text-slate-500">
                  <div className="text-sm font-extrabold text-slate-900">{clientName||tx("Sin cliente","No client")}</div>
                  {form.clientData?.taxId&&<div>{tx("NIT","Tax ID")} {form.clientData.taxId}</div>}
                  {form.clientData?.contactName&&<div>{form.clientData.contactName}</div>}
                  {form.clientData?.email&&<div>{form.clientData.email}</div>}
                  {(form.clientData?.city||form.clientData?.address)&&<div>{[form.clientData.city,form.clientData.address].filter(Boolean).join(" · ")}</div>}
                </div>
                <div className="border-l border-slate-200 pl-4">
                  <div className={label}>{tx("Mensaje de apertura (vista previa)","Opening message (preview)")}</div>
                  <p className="mt-1 line-clamp-4 whitespace-pre-line text-xs leading-relaxed text-slate-600">{introText||tx("Sin texto de apertura.","No opening text.")}</p>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 font-bold text-slate-900"><Layers size={16} className="text-ambar-dark"/> {tx("2. Servicios incluidos","2. Included services")}</span>
                <button onClick={()=>setStep(2)} className="flex items-center gap-1 text-xs font-bold text-ambar-dark hover:underline"><Pencil size={12}/> {tx("Editar servicios","Edit services")}</button>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {namedItems.map((x,i)=><button key={x._uid||i} onClick={()=>{setOpenUid(x._uid);setStep(2)}} className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 text-left hover:bg-slate-50">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-ambar/15 text-xs font-extrabold text-ambar-dark">{i+1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold text-slate-900">{x.name}</span>
                    <span className="block text-[11px] text-slate-500">{plural(x.priceOptions?.length||1,tx("ítem","item"),tx("ítems","items"))}</span>
                  </span>
                  <span className="shrink-0 text-sm font-extrabold text-slate-900">{money(itemTotal(x,form.pricingType))} <span className="text-[10px] text-slate-400">COP</span></span>
                  <ChevronRight size={15} className="shrink-0 text-slate-300"/>
                </button>)}
              </div>
              <p className="mt-3 text-right text-sm font-bold text-sana">{tx("Total","Total")}: {plural(totalItems,tx("servicio","service"),tx("servicios","services"))}</p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 font-bold text-slate-900"><ShieldCheck size={16} className="text-ambar-dark"/> {tx("3. Condiciones comerciales","3. Commercial terms")}</span>
                <button onClick={()=>setStep(3)} className="flex items-center gap-1 text-xs font-bold text-ambar-dark hover:underline"><Pencil size={12}/> {tx("Editar condiciones","Edit terms")}</button>
              </div>
              <div className="grid gap-2 sm:grid-cols-4">
                {condRows.map(([Icon,k,v])=>
                  <div key={k} className="flex items-center gap-2.5 rounded-xl border border-slate-200 p-3">
                    <Icon size={16} className="shrink-0 text-ambar-dark"/>
                    <div className="min-w-0"><div className="text-[11px] text-slate-500">{k}</div><div className="truncate text-sm font-bold text-slate-900">{v}</div></div>
                  </div>)}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="mb-3 flex items-center gap-2 font-bold text-slate-900"><FileText size={16} className="text-ambar-dark"/> {tx("4. Entrega de la propuesta","4. Proposal delivery")}</div>
              <div className="grid gap-4 sm:grid-cols-3">
                <label className={`${label} sm:col-span-1`}>{tx("Nombre del documento","Document name")}
                  <input className={`${input} mt-1`} value={form.delivery?.docName||""} onChange={e=>set("delivery",{...form.delivery,docName:e.target.value})} placeholder={`${form.docType} — ${clientName||tx("Cliente","Client")}`}/>
                </label>
                <label className={label}>{tx("Formato","Format")}
                  <select className={`${input} mt-1`} value={form.delivery?.format||"pdf"} onChange={e=>set("delivery",{...form.delivery,format:e.target.value})}><option value="pdf">PDF</option><option value="docx">DOCX</option></select>
                </label>
                <label className={label}>{tx("Idioma","Language")}
                  <select className={`${input} mt-1`} value={form.language} onChange={e=>set("language",e.target.value)}><option value="es">Español</option><option value="en">English</option></select>
                </label>
              </div>
              <div className="mt-3 flex flex-wrap gap-5">
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700"><input type="checkbox" checked={!!form.delivery?.attachBreakdown} onChange={e=>set("delivery",{...form.delivery,attachBreakdown:e.target.checked})} className="h-4 w-4 rounded border-slate-300"/> {tx("Adjuntar desglose de servicios","Attach service breakdown")}</label>
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700"><input type="checkbox" checked={!!form.delivery?.includeCover} onChange={e=>set("delivery",{...form.delivery,includeCover:e.target.checked})} className="h-4 w-4 rounded border-slate-300"/> {tx("Incluir portada personalizada","Include custom cover")}</label>
              </div>
            </div>

            {canSave
              ? <p className="flex items-center gap-2 rounded-xl border border-sana/30 bg-sana/[0.07] p-4 text-sm font-semibold text-slate-700"><Check size={16} className="text-sana"/> {tx("Todo está listo para generar. Revisa el resumen final y genera la propuesta.","Everything is ready. Check the final summary and generate the proposal.")}</p>
              : <p className="flex items-center gap-2 rounded-xl border border-alerta/30 bg-alerta/10 p-4 text-sm font-semibold text-slate-700"><AlertCircle size={16} className="text-alerta"/> {tx("Faltan datos obligatorios: empresa que cotiza, cliente y al menos un servicio.","Required data missing: issuing company, client and at least one service.")}</p>}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <button onClick={()=>setStep(3)} className="flex items-center gap-1.5 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50"><ArrowLeft size={15}/> {tx("Volver a condiciones","Back to terms")}</button>
            </div>
          </>}

          {error&&<p className="rounded-lg bg-quemada/10 p-3 text-sm text-quemada">{error}</p>}
        </div>

        {/* ---------------- Panel derecho ---------------- */}
        <aside className="lg:sticky lg:top-4">
          <div className="space-y-3.5 rounded-2xl border border-slate-200 bg-white p-4">
            <h3 className="font-extrabold text-slate-900">{step===4?tx("Resumen final","Final summary"):tx("Resumen de cotización","Quote summary")}</h3>
            <ClientCard issuer={issuer} clientData={form.clientData}/>

            {step===1 ? <>
              <div>
                <div className="mb-2 text-sm font-bold text-slate-700">{tx("Progreso de la cotización","Quote progress")}</div>
                <div className="space-y-1.5">
                  {STEPS.map(s=><div key={s.id} className="flex items-center justify-between gap-2 text-sm">
                    <span className="flex items-center gap-2">
                      <span className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-extrabold ${s.id<step?"bg-sana text-white":s.id===step?"bg-ambar text-white":"bg-slate-200 text-slate-500"}`}>{s.id<step?<Check size={11}/>:s.id}</span>
                      <span className={s.id===step?"font-bold text-slate-900":"text-slate-600"}>{s.label}</span>
                    </span>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${s.id<step?"bg-sana/15 text-sana":s.id===step?"bg-ambar/15 text-ambar-dark":"bg-slate-100 text-slate-500"}`}>{s.id<step?tx("Listo","Done"):s.id===step?tx("En progreso","In progress"):tx("Pendiente","Pending")}</span>
                  </div>)}
                </div>
              </div>
              <div className="border-t border-slate-200 pt-3">
                <div className="mb-2 text-sm font-bold text-slate-700">{tx("Configuración comercial","Commercial settings")}</div>
                <div className="space-y-1.5 text-xs">
                  {[[tx("Moneda principal","Main currency"),form.primaryCurrency==="USD"?tx("Dólares USD","US dollars"):tx("Pesos COP","COP pesos")],[tx("Valores a mostrar","Amounts to show"),{cop:tx("Solo pesos COP","COP pesos only"),usd:tx("Solo dólares USD","US dollars only"),both:tx("COP y USD","COP and USD")}[form.currencyDisplay]],[tx("TRM COP por USD","Exchange rate COP per USD"),form.trm||"—"]].map(([k,v])=>
                    <div key={k} className="flex justify-between gap-2"><span className="text-slate-600">{k}</span><span className="font-bold text-slate-900">{v}</span></div>)}
                </div>
                <p className="mt-2 flex items-start gap-1 text-[11px] text-slate-400"><Info size={12} className="mt-0.5 shrink-0"/> {tx("TRM oficial","Official rate")} {form.trmDate?new Date(form.trmDate).toLocaleDateString(locale()):tx("editable","editable")}. {tx("Se congela al guardar.","Locked when saved.")}</p>
              </div>
              {clientName&&form.issuerCompanyId
                ? <GreenBox title={tx("Datos del cliente completos","Client details complete")}><p className="mt-1 text-xs text-slate-600">{tx("Listo para continuar con los servicios.","Ready to continue with services.")}</p></GreenBox>
                : <div className="rounded-xl border border-alerta/30 bg-alerta/10 p-3.5 text-xs text-slate-700">{tx("Completa la empresa que cotiza y el nombre del cliente.","Fill in the issuing company and the client name.")}</div>}
            </> : <>
              <div className="flex items-center gap-2 rounded-xl border border-sana/30 bg-sana/[0.07] p-2.5 text-sm font-bold text-slate-800">
                <Check size={15} className="text-sana"/> {plural(totalItems,tx("servicio seleccionado","service selected"),tx("servicios seleccionados","services selected"))}
              </div>

              <div>
                <div className="mb-1.5 text-xs font-bold text-slate-600">{tx("Subtotal por categoría","Subtotal by category")}</div>
                <div className="space-y-1 text-xs">
                  {namedItems.map((x,i)=><div key={x._uid||i} className="flex items-baseline justify-between gap-2">
                    <span className="min-w-0 truncate text-slate-700">{x.name}</span>
                    <span className="shrink-0 text-[10px] text-slate-400">{plural(x.priceOptions?.length||1,tx("ítem","item"),tx("ítems","items"))}</span>
                    <span className="shrink-0 font-bold text-slate-900">{money(itemTotal(x,form.pricingType))}</span>
                  </div>)}
                  {!namedItems.length&&<p className="text-slate-400">{tx("Todavía no hay servicios.","No services yet.")}</p>}
                </div>
              </div>

              <div className="space-y-2 border-t border-slate-200 pt-3 text-sm">
                <div className="flex items-center justify-between"><span className="text-slate-600">Subtotal</span><span className="font-bold text-slate-900">{money(totals.subtotal)}</span></div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-600">{tx("Descuento","Discount")}</span>
                  <span className="flex items-center gap-1.5">
                    <input type="number" min="0" max="100" value={form.discountPercent} onChange={e=>set("discountPercent",e.target.value)} className="w-14 rounded border border-slate-300 px-2 py-1 text-right text-xs"/>
                    <span className="text-xs text-slate-400">%</span>
                    <span className="w-20 text-right font-bold text-slate-900">−{money(totals.discount)}</span>
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-600">{tx("IVA","VAT")}</span>
                  <span className="flex items-center gap-1.5">
                    <input type="number" min="0" max="100" value={form.taxRate} onChange={e=>set("taxRate",e.target.value)} className="w-14 rounded border border-slate-300 px-2 py-1 text-right text-xs"/>
                    <span className="text-xs text-slate-400">%</span>
                    <span className="w-20 text-right font-bold text-slate-900">{money(totals.tax)}</span>
                  </span>
                </div>
                <div className="flex items-baseline justify-between border-t border-slate-200 pt-2.5">
                  <span className="font-bold text-slate-900">{tx("Total","Total")}</span>
                  <span className="text-xl font-extrabold text-ambar-dark">{money(totals.total)} <span className="text-[11px] font-bold text-slate-400">COP</span></span>
                </div>
              </div>

              {step===3&&<GreenBox title={tx("Condiciones configuradas","Terms configured")} rows={condRows}/>}
              {step===4&&<GreenBox title={tx("Configuración aplicada","Settings applied")} rows={condRows}/>}

              <div className="space-y-2">
                {step===2&&<button onClick={()=>setStep(3)} className="flex w-full items-center justify-center gap-2 rounded-lg bg-ambar px-4 py-2.5 text-sm font-extrabold text-white hover:brightness-95">{tx("Continuar a condiciones","Continue to terms")} <ChevronRight size={15}/></button>}
                {step===3&&<button onClick={()=>setStep(4)} className="flex w-full items-center justify-center gap-2 rounded-lg bg-ambar px-4 py-2.5 text-sm font-extrabold text-white hover:brightness-95">{tx("Continuar a revisión","Continue to review")} <ChevronRight size={15}/></button>}
                {step===4&&<button disabled={busy||!canSave} onClick={()=>save({goDetail:true})} className="flex w-full items-center justify-center gap-2 rounded-lg bg-ambar px-4 py-2.5 text-sm font-extrabold text-white hover:brightness-95 disabled:opacity-40">{busy?<Loader2 size={15} className="animate-spin"/>:null} {tx("Generar propuesta","Generate proposal")} <ChevronRight size={15}/></button>}
                <button disabled={!canSave||autosaving} onClick={()=>save({goDetail:false})} className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40"><FileText size={14}/> {tx("Guardar borrador","Save draft")}</button>
                {step===4&&<p className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400"><Info size={12}/> {tx(`Se generará un ${String(form.delivery?.format||"pdf").toUpperCase()} listo para compartir.`,`A ready-to-share ${String(form.delivery?.format||"pdf").toUpperCase()} will be generated.`)}</p>}
              </div>

              {step===2&&<div className="rounded-xl border border-sana/30 bg-sana/[0.07] p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700"><TrendingUp size={14} className="text-sana"/> {tx("Rentabilidad estimada","Estimated profitability")}</div>
                {margin
                  ? <><div className="mt-1 text-2xl font-extrabold text-sana">{margin.percent}%</div>
                      <div className="text-[11px] text-slate-500">{tx("Margen bruto sobre el total · costo","Gross margin on total · cost")} {money(margin.cost)}</div></>
                  : <p className="mt-1 text-[11px] leading-relaxed text-slate-500">{tx(<>Abre un bloque y carga su <b>costo interno</b>; aquí aparece tu margen real.</>,<>Open a block and enter its <b>internal cost</b>; your real margin shows up here.</>)}</p>}
              </div>}

              {step===4&&<div className="border-t border-slate-200 pt-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-600">{tx("Vista previa del documento","Document preview")}</span>
                  <button onClick={()=>setPreview(true)} className="text-[11px] font-bold text-ambar-dark hover:underline">{tx("Ampliar","Expand")}</button>
                </div>
                <div className="flex flex-wrap gap-1.5 pb-2 text-[10px] text-slate-500">
                  {[[totalItems,tx("Servicios","Services")],[tx(`${form.validityDays} días`,`${form.validityDays} days`),tx("Vigencia","Validity")],[paymentLabel,tx("Pago","Payment")],[`${Number(form.taxRate)||0}%`,tx("IVA","VAT")]].map(([v,k])=>
                    <span key={k} className="rounded bg-slate-100 px-1.5 py-1"><b className="text-slate-800">{v}</b> {k}</span>)}
                </div>
                {/* Documento real y desplazable: el PDF es largo y una miniatura
                    fija no deja comprobar como quedo el final. */}
                <div className="max-h-[420px] overflow-y-auto rounded-xl border border-slate-200 bg-slate-100 p-2">
                  <ScaledDoc><ProposalView proposal={draft}/></ScaledDoc>
                </div>
                <p className="mt-1.5 text-center text-[10px] text-slate-400">{tx("Desplázate dentro del recuadro para ver el documento completo","Scroll inside the box to see the full document")}</p>
              </div>}
            </>}
          </div>
        </aside>
      </div>}
    </div>;
  }

  // ---------- Acciones sobre cotizaciones, iguales en la pantalla principal y en el detalle ----------
  const proposalActions={
    onNewCompany:()=>setCompanyEdit(true),
    onEditCompany:c=>setCompanyEdit(c),
    onOpenCompany:(c,tab)=>{setCompanyId(c.id);setCompanyTab(tab||"resumen");setView("company")},
    onBack:()=>{setCompanyId(null);setView("list")},
    onDeleteCompany:async c=>{
      const suyas=data.proposals.filter(p=>p.issuerCompanyId===c.id).length;
      const svcs=services.filter(s=>s.companyId===c.id).length;
      const detalle=[suyas&&`${suyas} ${suyas===1?tx("cotización","quote"):tx("cotizaciones","quotes")}`,svcs&&`${svcs} ${svcs===1?tx("servicio","service"):tx("servicios","services")} ${tx("en su catálogo","in its catalog")}`].filter(Boolean).join(tx(" y "," and "));
      const aviso=detalle
        ? tx(`"${c.name}" tiene ${detalle}.\n\nLas cotizaciones quedan sin empresa emisora y el catálogo se elimina.\n\n¿Eliminar de todos modos?`,`"${c.name}" has ${detalle}.\n\nThe quotes will be left without an issuing company and the catalog will be deleted.\n\nDelete anyway?`)
        : tx(`¿Eliminar la empresa "${c.name}"?`,`Delete the company "${c.name}"?`);
      if(!confirm(aviso))return;
      const companies=await deleteProposalCompany(c.id);
      setData(d=>({...d,companies}));
      setServices(s=>s.filter(x=>x.companyId!==c.id));
      if(companyId===c.id){setCompanyId(null);setView("list")}
      flash(tx("Empresa eliminada.","Company deleted."));
    },
    onNewProposal:c=>startCreateWith(c||data.companies[0]),
    onOpenProposal:p=>{setCurrent(p);setView("detail")},
    onEditProposal:startEdit,
    onDuplicate:async p=>{
      try{ const proposals=await duplicateProposal(p.id); setData(d=>({...d,proposals})); flash(tx(`Copia de "${p.title||"la cotización"}" creada como borrador.`,`Copy of "${p.title||"the quote"}" created as a draft.`)); }
      catch(e){ setError(e.message) }
    },
    onShareLink:p=>setLinkFor(p),
    onSendPdf:p=>setSendFor(p),
    onPrint:p=>window.open(`${shareUrl(p)}?print=1`),
    onArchive:async p=>{
      const upd=await updateProposal(p.id,{archived:!p.archived});
      setData(d=>({...d,proposals:d.proposals.map(x=>x.id===upd.id?upd:x)}));
      flash(upd.archived?tx("Cotización archivada.","Quote archived."):tx("Cotización desarchivada.","Quote unarchived."));
    },
    onDelete:async p=>{
      if(confirm(tx(`¿Eliminar la cotización "${p.title||p.client}"?\n\nEsta acción no se puede deshacer y el link público deja de funcionar.`,`Delete the quote "${p.title||p.client}"?\n\nThis can't be undone and the public link will stop working.`))){
        const proposals=await deleteProposal(p.id);
        setData(d=>({...d,proposals}));
        flash(tx("Cotización eliminada.","Quote deleted."));
      }
    },
    // ---- Catálogo de servicios ----
    onCreateService:async payload=>{ setServices(await createProposalService(payload)); flash(tx("Servicio guardado en el catálogo.","Service saved to the catalog.")); },
    onUpdateService:async(id,patch)=>{ setServices(await updateProposalService(id,patch)); flash(tx("Servicio actualizado.","Service updated.")); },
    onDuplicateService:async id=>{ setServices(await duplicateProposalService(id)); flash(tx("Servicio duplicado.","Service duplicated.")); },
    onDeleteService:async id=>{ setServices(await deleteProposalService(id)); flash(tx("Servicio eliminado del catálogo.","Service removed from the catalog.")); },
    onUseService:(company,service)=>{ startCreateWith(company,[serviceToBlock(service)]); flash(tx(`"${service.name}" agregado a una cotización nueva.`,`"${service.name}" added to a new quote.`)); },
    // La IA solo PROPONE: deja sugerencias pendientes que hay que revisar.
    onImportServicesAi:async company=>{
      setAiBusy("quotes");setError("");
      try{
        const r=await analyzeProposalSuggestions(company.id);
        setSuggestions(r.suggestions||[]);
        const n=(r.suggestions||[]).filter(s=>s.status==="pendiente").length;
        flash(n?tx(`${n} ${n===1?"servicio detectado":"servicios detectados"} en ${r.analyzed} ${r.analyzed===1?"cotización":"cotizaciones"}. Revísalos antes de guardarlos.`,`${n} ${n===1?"service detected":"services detected"} in ${r.analyzed} ${r.analyzed===1?"quote":"quotes"}. Review them before saving.`):tx("La IA no encontró servicios repetidos que valga la pena guardar.","AI found no recurring services worth saving."));
      }catch(e){ setError(e.message); flash(e.message) }
      finally{ setAiBusy(false) }
    },
    // Mismo destino que el análisis de cotizaciones: sugerencias por revisar.
    onImportServicesFile:async(company,file)=>{
      setAiBusy("file");setError("");
      try{
        const fileDataUrl=await fileUrl(file);
        const r=await suggestServicesFromFile({ companyId:company.id, fileDataUrl, fileName:file.name, mimeType:file.type });
        setSuggestions(r.suggestions||[]);
        flash(r.found?tx(`${r.found} ${r.found===1?"servicio encontrado":"servicios encontrados"} en "${file.name}". Revísalos antes de guardarlos.`,`${r.found} ${r.found===1?"service found":"services found"} in "${file.name}". Review them before saving.`):tx(`No se encontraron servicios en "${file.name}".`,`No services found in "${file.name}".`));
      }catch(e){ setError(e.message); flash(e.message) }
      finally{ setAiBusy(false) }
    },
    onReviewSuggestion:s=>setReviewing(s),
    onSeeAllSuggestions:()=>flash(tx(`${suggestions.length} sugerencias en total. Revísalas una por una desde el panel.`,`${suggestions.length} suggestions in total. Review them one by one from the panel.`)),
  };

  const resolveSuggestion=async(id,status)=>{ setSuggestions(await setSuggestionStatus(id,status)); };

  const patchProposal=p=>setData(d=>({...d,proposals:d.proposals.map(x=>x.id===p.id?p:x)}));

  const applyLink=async patch=>{
    const p=await setProposalLink(linkFor.id,patch);
    patchProposal(p);setLinkFor(p);
    flash(patch.rotate?tx("Enlace nuevo generado. El anterior dejó de funcionar.","New link generated. The previous one no longer works."):p.link?.enabled?tx("Enlace actualizado.","Link updated."):tx("Enlace desactivado.","Link disabled."));
  };

  const sendProposal=async payload=>{
    // El PDF se arma capturando el documento ya renderizado (fuera de pantalla).
    let pdfBase64=null;
    if(payload.attachPdf){
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      pdfBase64=(await buildInvoicePdfBase64({ element:hiddenDocRef.current, documents:[] })).base64;
    }
    const p=await sendProposalEmail(sendFor.id,{...payload,pdfBase64,fileName:`${(sendFor.title||"propuesta").replace(/[^\w\s-]/g,"").trim()||"propuesta"}.pdf`});
    patchProposal(p);setSendFor(null);
    flash(tx(`Propuesta enviada a ${payload.to}.`,`Proposal sent to ${payload.to}.`));
  };

  const sendCompany=sendFor&&data.companies.find(c=>c.id===sendFor.issuerCompanyId);

  const toastEl=<>
    {toast&&<div className="fixed bottom-6 left-1/2 z-[120] -translate-x-1/2 rounded-xl bg-carbon px-4 py-2.5 text-sm font-semibold text-white shadow-lg">{toast}</div>}
    {linkFor&&<ShareLinkModal proposal={linkFor} url={shareUrl(linkFor)} onApply={applyLink} onClose={()=>setLinkFor(null)}/>}
    {sendFor&&<SendProposalModal
      proposal={sendFor} company={sendCompany} url={shareUrl(sendFor)} emailConfig={emailConfig}
      onSend={sendProposal} onImprove={payload=>draftProposalEmail(sendFor.id,payload)} onClose={()=>setSendFor(null)}
      onGoConfig={()=>{setSendFor(null);flash(tx("La configuración de correo está en el módulo Cobros.","Email settings are in the Billing module."))}}
    />}
    {reviewing&&<SuggestionReview
      suggestion={reviewing}
      categories={CATEGORIES}
      existingServices={services.filter(s=>s.companyId===reviewing.companyId)}
      proposals={data.proposals}
      onSaveNew={async payload=>{
        setServices(await createProposalService({...payload,companyId:reviewing.companyId}));
        await resolveSuggestion(reviewing.id,"guardada");
        setReviewing(null);flash(tx(`"${payload.name}" guardado en el catálogo.`,`"${payload.name}" saved to the catalog.`));
      }}
      onMerge={async(id,payload)=>{
        setServices(await updateProposalService(id,payload));
        await resolveSuggestion(reviewing.id,"guardada");
        setReviewing(null);flash(tx("Servicio del catálogo actualizado con lo detectado.","Catalog service updated with the detected data."));
      }}
      onDiscard={async()=>{
        await resolveSuggestion(reviewing.id,"descartada");
        setReviewing(null);flash(tx("Sugerencia descartada. No volverá a proponerse.","Suggestion discarded. It won't be suggested again."));
      }}
      onClose={()=>setReviewing(null)}
    />}
    {/* Render fuera de pantalla para poder capturar el PDF del documento. */}
    {sendFor&&<div className="pointer-events-none fixed -left-[9999px] top-0" aria-hidden><div ref={hiddenDocRef}><ProposalView proposal={sendFor}/></div></div>}
  </>;

  // ---------- Detalle de una empresa ----------
  const openCompany=data.companies.find(c=>c.id===companyId);
  if(view==="company"&&openCompany)return <>
    {toastEl}
    <CompanyDetail
      company={openCompany}
      proposals={data.proposals}
      services={services}
      suggestions={suggestions}
      aiBusy={aiBusy}
      initialTab={companyTab}
      key={openCompany.id+companyTab}
      actions={proposalActions}
      onSaveCompany={async f=>{ const saved=await saveCompany(f); flash(tx(`Empresa "${saved.name}" guardada.`,`Company "${saved.name}" saved.`)); }}
    />
  </>;

  // ---------- Pantalla principal: empresas con sus cotizaciones adentro ----------
  return <>
    {toastEl}
    <ProposalsHome companies={data.companies} proposals={data.proposals} actions={proposalActions}/>
  </>;
}
