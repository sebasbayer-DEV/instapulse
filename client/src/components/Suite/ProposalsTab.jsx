import { useEffect, useRef, useState } from "react";
import { Plus, Loader2, ArrowLeft, Printer, Link2, Trash2, Receipt, FileSignature, X, Building2, Pencil, Upload, Check, ChevronRight, ChevronDown, Search, Filter, GripVertical, Eye } from "lucide-react";
import { getProposals, createProposal, updateProposal, deleteProposal, createProposalCompany, updateProposalCompany, deleteProposalCompany, writeProposalWithAi, translateProposalToEnglish, getProposalTrm, importProposalReference } from "../../lib/suiteApi.js";
import ProposalView from "./ProposalView.jsx";
import { appUrl } from "../../lib/basePath.js";

const fmtDate = (iso) => iso ? new Date(iso).toLocaleDateString("es-CO", { day:"2-digit", month:"short", year:"numeric" }) : "-";
const STATUS_STYLE = { borrador:"bg-slate-100 text-slate-600", enviada:"bg-sky-500/15 text-sky-600", aceptada:"bg-sana/15 text-sana", rechazada:"bg-quemada/15 text-quemada" };
const input = "w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm";
const EMPTY_COMPANY = { name:"", legalName:"", taxId:"", address:"", city:"", phone:"", email:"", website:"", signerName:"", signerRole:"", color:"#202124", secondaryColor:"#64748b", logoDataUrl:null, signatureDataUrl:null, coverText:"Hola,\n\nGracias por la oportunidad de presentar esta propuesta. Hemos preparado una solución alineada con sus objetivos, con un alcance claro, entregables medibles y condiciones transparentes.\n\nEsperamos poder acompañarlos en este proyecto.", defaultTerms:"Vigencia de la cotización: 30 días. Los valores no incluyen impuestos ni costos de terceros, salvo que se indique expresamente." };
const EMPTY_ITEM = () => ({ name:"", description:"", quantity:1, unit:"unidad", unitPrice:"", months:1, priceOptions:[] });

const fileUrl = (file) => new Promise((resolve,reject) => { const r=new FileReader(); r.onload=()=>resolve(r.result); r.onerror=reject; r.readAsDataURL(file); });
const money = (n, currency="COP") => new Intl.NumberFormat("es-CO", { style:"currency", currency, maximumFractionDigits: currency === "COP" ? 0 : 2 }).format(Number(n)||0);

const STEPS = [
  { id: 1, label: "Cliente", icon: "👤" },
  { id: 2, label: "Servicios", icon: "📋" },
  { id: 3, label: "Condiciones", icon: "⚙️" },
  { id: 4, label: "Revisión", icon: "✅" },
];

function CompanyForm({ initial, onSave, onCancel }) {
  const [f,setF]=useState({ ...EMPTY_COMPANY, ...(initial||{}) }); const [busy,setBusy]=useState(false); const [error,setError]=useState("");
  const set=(k,v)=>setF(x=>({...x,[k]:v}));
  const upload=async(k,file)=>{ if(!file)return; const url=await fileUrl(file); if(url.length>1_400_000)return setError("La imagen es muy grande (máximo 1 MB)."); set(k,url); };
  return <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
    <div className="flex items-center justify-between"><div><h3 className="font-extrabold text-slate-900">{initial?.id?"Editar empresa emisora":"Nueva empresa emisora"}</h3><p className="text-xs text-slate-500">Estos datos, marca y firma aparecerán en sus propuestas.</p></div><button onClick={onCancel}><X size={18}/></button></div>
    <div className="mt-4 grid gap-3 sm:grid-cols-2">
      <input className={input} value={f.name} onChange={e=>set("name",e.target.value)} placeholder="Nombre comercial *"/><input className={input} value={f.legalName} onChange={e=>set("legalName",e.target.value)} placeholder="Razón social"/>
      <input className={input} value={f.taxId} onChange={e=>set("taxId",e.target.value)} placeholder="NIT / identificación fiscal"/><input className={input} value={f.email} onChange={e=>set("email",e.target.value)} placeholder="Correo"/>
    </div>
    {error&&<p className="mt-2 text-sm text-quemada">{error}</p>}
    <div className="mt-4 flex gap-2"><button disabled={busy||!f.name.trim()} onClick={async()=>{setBusy(true);try{await onSave(f)}catch(e){setError(e.message)}finally{setBusy(false)}}} className="rounded-lg bg-carbon px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">{busy?"Guardando…":"Guardar empresa"}</button><button onClick={onCancel} className="rounded-lg border px-4 py-2 text-sm">Cancelar</button></div>
  </div>;
}

function WizardStep({ step, current, onSelect }) {
  const isActive = step.id === current;
  const isDone = step.id < current;
  return <button
    onClick={() => onSelect(step.id)}
    className={`flex items-center gap-2 rounded-lg px-4 py-2.5 font-bold transition ${
      isActive ? "bg-white text-ambar border-2 border-ambar" : isDone ? "bg-sana/20 text-sana" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
    }`}
  >
    <span className={`text-lg font-bold ${isActive ? "text-ambar" : ""}`}>{step.id}</span>
    <span className="text-sm">{step.label}</span>
  </button>;
}

function ServiceEditor({ item, onSave, onCancel }) {
  const [f, setF] = useState(item || EMPTY_ITEM());
  const set = (k, v) => setF(x => ({...x, [k]: v}));
  const hasTable = f.priceOptions?.length > 0;

  return <div className="rounded-lg border-2 border-ambar bg-gradient-to-br from-amber-50 to-white p-4 space-y-3">
    <input className={input} value={f.name} onChange={e=>set("name",e.target.value)} placeholder="Nombre del servicio *" autoFocus/>
    <textarea rows={2} className={input} value={f.description} onChange={e=>set("description",e.target.value)} placeholder="Descripción del servicio"/>
    
    {!hasTable && <button onClick={() => set("priceOptions", [{label:"", description:"", quantity:1, unitPrice:""}])} className="flex items-center gap-1 text-sm font-bold text-ambar"><Plus size={14}/> Agregar tabla de precios</button>}
    
    {hasTable && <div className="bg-white border border-slate-200 rounded p-3 space-y-2">
      <div className="text-xs font-bold text-slate-600 uppercase mb-2">Tabla de precios</div>
      {(f.priceOptions || []).map((row, i) => (
        <div key={i} className="flex gap-2 items-end">
          <input className={input} value={row.label} onChange={e=>set("priceOptions", f.priceOptions.map((x,j)=>j===i?{...x,label:e.target.value}:x))} placeholder="Concepto" style={{flex:2}}/>
          <input className={input} value={row.quantity||1} onChange={e=>set("priceOptions", f.priceOptions.map((x,j)=>j===i?{...x,quantity:Number(e.target.value)||1}:x))} type="number" placeholder="Cant" style={{flex:1}}/>
          <input className={input} value={row.unitPrice||0} onChange={e=>set("priceOptions", f.priceOptions.map((x,j)=>j===i?{...x,unitPrice:Number(e.target.value)||0}:x))} type="number" placeholder="Valor" style={{flex:1}}/>
          <button onClick={() => set("priceOptions", f.priceOptions.filter((_,j)=>j!==i))} className="text-quemada"><Trash2 size={16}/></button>
        </div>
      ))}
      <button onClick={() => set("priceOptions", [...f.priceOptions, {label:"", description:"", quantity:1, unitPrice:""}])} className="text-xs font-bold text-ambar mt-2"><Plus size={12} className="inline mr-1"/> Agregar fila</button>
    </div>}

    <div className="flex gap-2"><button onClick={() => onSave(f)} disabled={!f.name.trim()} className="flex-1 rounded-lg bg-ambar px-3 py-2 text-sm font-bold text-white disabled:opacity-40">Guardar servicio</button><button onClick={onCancel} className="rounded-lg border px-3 py-2 text-sm">Cancelar</button></div>
  </div>;
}

function QuotationSummary({ issuer, items, descuento, iva }) {
  const totalItems = items.reduce((sum, it) => sum + ((Number(it.quantity)||1) * (Number(it.unitPrice)||0)), 0);
  const desc = Number(descuento) || 0;
  const ivaRate = Number(iva) || 19;
  const subtotal = totalItems - desc;
  const ivaAmount = subtotal * (ivaRate / 100);
  const total = subtotal + ivaAmount;
  const rentabilidad = total > 0 ? Math.round((ivaAmount / total) * 100) : 0;

  return <div className="sticky top-0 rounded-2xl border border-slate-200 bg-gradient-to-br from-amber-50 to-white p-4 shadow-sm space-y-4 max-h-screen overflow-y-auto">
    <h3 className="text-xs font-bold uppercase text-slate-500">Resumen de cotización</h3>
    
    {issuer?<div className="p-3 rounded-lg bg-white border border-slate-200 flex items-start gap-2"><div className="text-lg">🏢</div><div><div className="font-bold text-sm text-slate-900">{issuer.name}</div><div className="text-xs text-slate-500">{issuer.taxId}</div></div></div>:<div className="text-xs text-slate-400">Selecciona empresa</div>}
    
    {items.filter(x=>x.name).length>0 && <div className="space-y-3 text-xs border-t border-slate-200 pt-3">
      <div className="text-xs font-semibold text-slate-600">{items.filter(x=>x.name).length} servicios seleccionados</div>
      <div className="space-y-1.5 max-h-40 overflow-y-auto">
        {items.filter(x=>x.name).map((it,i)=>{const qty=Number(it.quantity)||1;const price=Number(it.unitPrice)||0;const itemTotal=qty*price;return <div key={i} className="flex items-start justify-between py-1.5 border-b border-slate-200 last:border-0">
          <div className="flex-1 pr-2"><div className="font-semibold text-slate-900">{i+1}. {it.name}</div></div>
          <div className="font-bold text-ambar whitespace-nowrap text-right">{money(itemTotal)}</div>
        </div>;})}
      </div>

      <div className="border-t border-slate-200 pt-3 space-y-2 text-xs">
        <div className="flex justify-between"><span className="text-slate-600">Subtotal:</span><span className="font-bold">{money(totalItems)}</span></div>
        <div className="flex justify-between"><label className="text-slate-600">Descuento:</label><input type="number" className="w-16 rounded border border-slate-300 px-2 py-0.5 text-right text-xs" placeholder="0"/></div>
        <div className="flex justify-between"><label className="text-slate-600">IVA:</label><input type="number" className="w-12 rounded border border-slate-300 px-2 py-0.5 text-right text-xs" value={ivaRate} placeholder="19"/> %</div>
        <div className="flex justify-between text-base font-bold text-ambar border-t pt-2 mt-2"><span>Total estimado:</span><span>{money(total)}</span></div>
      </div>

      <div className="text-[10px] text-slate-500 italic">El total se actualiza automáticamente</div>

      <div className="space-y-2 pt-2">
        <button className="w-full rounded-lg bg-ambar text-white py-2 text-xs font-bold flex items-center justify-center gap-1 hover:opacity-90"><ChevronRight size={14}/> Continuar a condiciones</button>
        <button className="w-full rounded-lg border border-slate-300 text-slate-700 py-2 text-xs font-bold hover:bg-slate-50">Guardar borrador</button>
      </div>

      <div className="border-t pt-3">
        <div className="text-xs font-semibold text-slate-600 mb-2">Rentabilidad estimada</div>
        <div className="text-2xl font-bold text-sana">{rentabilidad}%</div>
        <div className="text-[10px] text-slate-500">Rango recomendado: 25% - 40%</div>
      </div>
    </div>}
  </div>;
}

export default function ProposalsTab({ isDemo, proposalPrefill, onPrefillConsumed, onCreateInvoiceFromProposal }) {
  const [data,setData]=useState(null),[view,setView]=useState("list"),[current,setCurrent]=useState(null),[companyEdit,setCompanyEdit]=useState(null),[error,setError]=useState(""),[busy,setBusy]=useState(false),[step,setStep]=useState(1),[expandedItems,setExpandedItems]=useState(new Set()),[creatingService,setCreatingService]=useState(false),[draggedIdx,setDraggedIdx]=useState(null);
  const fresh=()=>({ issuerCompanyId:"", title:"Propuesta comercial", language:"es", pricingType:"fixed", currency:"COP", currencyDisplay:"both", primaryCurrency:"COP", trm:"", trmDate:"", validityDays:30, clientData:{name:"",taxId:"",contactName:"",email:"",address:"",city:""}, context:"", intro:"", terms:"", items:[EMPTY_ITEM()], descuento:0, iva:19 });
  const [form,setForm]=useState(fresh()); 
  const set=(k,v)=>setForm(x=>({...x,[k]:v}));
  
  useEffect(()=>{if(isDemo)return;Promise.all([getProposals(),getProposalTrm().catch(()=>null)]).then(([d,rate])=>{setData(d);setForm(x=>({...x,trm:rate?.trm||"",trmDate:rate?.date||"",...(d.companies?.length?{issuerCompanyId:d.companies[0].id,intro:d.companies[0].coverText,terms:d.companies[0].defaultTerms}:{})}));}).catch(e=>setError(e.message));},[isDemo]);

  const saveCompany=async f=>{const saved=f.id?await updateProposalCompany(f.id,f):await createProposalCompany(f);const companies=f.id?data.companies.map(x=>x.id===saved.id?saved:x):[saved,...data.companies];setData({...data,companies});setCompanyEdit(null);setForm(x=>({...x,issuerCompanyId:saved.id,intro:saved.coverText,terms:saved.defaultTerms}));};
  const startEdit=p=>{setCurrent(p);setForm({ ...fresh(), ...p, clientData:p.clientData||{...fresh().clientData,name:p.client}, items:p.items?.length?p.items:[EMPTY_ITEM()] });setView("edit");setStep(1);};
  const submit=async()=>{setBusy(true);setError("");try{const payload={...form,items:form.items.filter(x=>x.name.trim()&&Number(x.unitPrice||0)>=0)};const p=current?.id?await updateProposal(current.id,payload):await createProposal(payload);setData({...data,proposals:current?.id?data.proposals.map(x=>x.id===p.id?p:x):[p,...data.proposals]});setCurrent(p);setView("detail");onPrefillConsumed?.();}catch(e){setError(e.message)}finally{setBusy(false)}};

  const addService = (newService) => {
    set("items", [...form.items, newService]);
    setCreatingService(false);
    setExpandedItems(new Set());
  };

  const reorderItems = (fromIdx, toIdx) => {
    if (fromIdx === toIdx) return;
    const newItems = [...form.items];
    const [moved] = newItems.splice(fromIdx, 1);
    newItems.splice(toIdx, 0, moved);
    set("items", newItems);
  };

  if(isDemo)return <div className="rounded-2xl border border-alerta/30 bg-alerta/10 p-5 text-sm">Las propuestas requieren tu cuenta real.</div>;
  if(error&&!data)return <p className="text-quemada">{error}</p>;
  if(!data)return <div className="flex justify-center py-10"><Loader2 className="animate-spin"/></div>;

  const shareUrl=p=>appUrl(`/p/${p.id}/${p.shareToken}`);
  const issuer=data.companies?.find(x=>x.id===form.issuerCompanyId);
  const filteredItems = form.items.filter(x=>x.name);

  if(companyEdit)return <CompanyForm initial={companyEdit===true?null:companyEdit} onSave={saveCompany} onCancel={()=>setCompanyEdit(null)}/>;

  if(view==="detail"&&current)return <div className="space-y-4"><div className="flex flex-wrap items-center justify-between gap-2"><button onClick={()=>setView("list")} className="flex items-center gap-1 text-xs font-semibold text-slate-500"><ArrowLeft size={13}/> Volver</button><div className="flex flex-wrap gap-2"><button onClick={()=>startEdit(current)} className="flex items-center gap-1 rounded-lg border px-3 py-2 text-xs"><Pencil size={13}/> Editar</button><button onClick={()=>navigator.clipboard?.writeText(shareUrl(current))} className="flex items-center gap-1 rounded-lg border px-3 py-2 text-xs"><Link2 size={13}/> Copiar link</button><button onClick={()=>window.open(`${shareUrl(current)}?print=1`)} className="flex items-center gap-1 rounded-lg border px-3 py-2 text-xs"><Printer size={13}/> PDF</button><select value={current.status} onChange={async e=>{const p=await updateProposal(current.id,{status:e.target.value});setCurrent(p);setData({...data,proposals:data.proposals.map(x=>x.id===p.id?p:x)})}} className="rounded-lg border px-2 text-xs"><option value="borrador">Borrador</option><option value="enviada">Enviada</option><option value="aceptada">Aceptada</option><option value="rechazada">Rechazada</option></select></div></div><div className="rounded-2xl bg-slate-100 p-6"><ProposalView proposal={current}/></div></div>;

  if(view==="create"||view==="edit")return <div className="space-y-4">
    <div className="flex items-center justify-between"><button onClick={()=>{setView("list");setCurrent(null);setStep(1);}} className="flex items-center gap-1 text-xs font-semibold text-slate-500"><ArrowLeft size={13}/> Volver</button><div className="flex gap-2"><label className="flex items-center gap-1 rounded-lg border px-3 py-2 text-xs font-semibold text-slate-600 cursor-pointer hover:bg-slate-50"><Upload size={14}/> Importar propuesta<input type="file" accept=".pdf,.docx" className="hidden"/></label><button disabled={busy||!form.issuerCompanyId||!form.clientData.name.trim()||filteredItems.length===0} onClick={submit} className="flex items-center gap-2 rounded-lg bg-ambar px-4 py-2.5 text-sm font-bold text-white disabled:opacity-40"><FileSignature size={15}/> Guardar y continuar</button></div></div>
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="mb-6 flex items-center justify-between"><h2 className="text-lg font-extrabold">{current?"Editar propuesta":"Crear cotización"}</h2><p className="text-xs text-slate-500">✓ Guardado automáticamente</p></div>
      <div className="mb-6 flex flex-wrap gap-2">{STEPS.map(s=><WizardStep key={s.id} step={s} current={step} onSelect={setStep}/>)}</div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
        <div className="lg:col-span-2.5 space-y-6">
          {step===1&&<div className="space-y-4">
            <h3 className="font-bold text-slate-900">Datos del cliente</h3>
            <select className={input} value={form.issuerCompanyId} onChange={e=>{const c=data.companies.find(x=>x.id===e.target.value);setForm(x=>({...x,issuerCompanyId:e.target.value,intro:c?.coverText||x.intro,terms:c?.defaultTerms||x.terms}))}}><option value="">Empresa que envía *</option>{data.companies.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select>
            <input className={input} value={form.title} onChange={e=>set("title",e.target.value)} placeholder="Título de la propuesta"/>
            <div className="grid gap-3 sm:grid-cols-2">{[["name","Empresa / cliente *"],["taxId","NIT"],["contactName","Contacto"],["email","Correo"],["address","Dirección"],["city","Ciudad"]].map(([k,p])=><input key={k} className={input} value={form.clientData[k]} onChange={e=>set("clientData",{...form.clientData,[k]:e.target.value})} placeholder={p}/>)}</div>
            <button onClick={()=>setStep(2)} className="flex items-center gap-2 rounded-lg bg-carbon px-4 py-2 text-sm font-bold text-white">Continuar <ChevronRight size={14}/></button>
          </div>}

          {step===2&&<div className="space-y-4">
            <h3 className="font-bold text-slate-900">Selecciona los servicios</h3>
            <div className="flex gap-2"><div className="relative flex-1"><Search size={16} className="absolute left-3 top-3 text-slate-400"/><input type="text" className={`${input} pl-10`} placeholder="Buscar servicio..."/></div><button className="flex items-center gap-1 rounded-lg border px-3 py-2 text-sm text-slate-600"><Filter size={16}/> Todos los canales</button></div>
            
            {!creatingService ? <button onClick={() => setCreatingService(true)} className="flex items-center gap-1 rounded-lg border-2 border-ambar text-ambar px-4 py-2 text-sm font-bold hover:bg-amber-50 transition"><Plus size={16}/> Agregar servicio principal</button>
            : <ServiceEditor item={null} onSave={addService} onCancel={() => setCreatingService(false)}/>}
            
            <div className="space-y-2">
              {filteredItems.map((it,i)=>{
                const isExp=expandedItems.has(i);
                const qty=Number(it.quantity)||1;
                const price=Number(it.unitPrice)||0;
                const itemTotal=qty*price;
                return <div 
                  key={i} 
                  draggable 
                  onDragStart={(e)=>{setDraggedIdx(i);e.dataTransfer.effectAllowed="move";}}
                  onDragOver={(e)=>{e.preventDefault();e.dataTransfer.dropEffect="move";}}
                  onDrop={(e)=>{e.preventDefault();if(draggedIdx!==null&&draggedIdx!==i){reorderItems(draggedIdx,i);}setDraggedIdx(null);}}
                  onDragEnd={()=>setDraggedIdx(null)}
                  className={`rounded-lg border transition cursor-move ${draggedIdx===i?"border-ambar bg-amber-50":"border-slate-200"}`}
                >
                  <button onClick={()=>{const s=new Set(expandedItems);if(s.has(i))s.delete(i);else s.add(i);setExpandedItems(s);}} className="w-full flex items-center justify-between p-3 hover:bg-slate-50 transition">
                    <div className="flex items-center gap-3 flex-1"><GripVertical size={16} className="text-slate-400"/><span className="text-xs font-bold bg-ambar text-white px-2.5 py-1 rounded min-w-6 text-center">{i+1}</span><div className="text-left"><div className="font-bold text-sm text-slate-900">{it.name}</div><div className="text-xs text-slate-500">{it.description}</div></div></div>
                    <div className="text-right"><div className="font-bold text-ambar text-sm">{money(itemTotal)}</div><ChevronDown size={16} className={`transition ${isExp?"rotate-180":""}`}/></div>
                  </button>
                  {isExp&&<div className="bg-slate-50 p-3 border-t space-y-2">
                    {it.priceOptions?.length>0?<div className="text-xs space-y-1">{it.priceOptions.map((p,j)=><div key={j} className="flex justify-between"><span>{p.label}</span><span className="font-bold">{money((Number(p.quantity)||1)*(Number(p.unitPrice)||0))}</span></div>)}</div>:<div className="text-xs text-slate-500">Sin detalles</div>}
                    <div className="flex gap-2 pt-2"><input type="number" className={input} value={it.quantity||1} onChange={e=>set("items",form.items.map((x,j)=>j===i?{...x,quantity:Number(e.target.value)||1}:x))} placeholder="Cantidad" style={{flex:1}}/><input type="number" className={input} value={it.unitPrice||0} onChange={e=>set("items",form.items.map((x,j)=>j===i?{...x,unitPrice:Number(e.target.value)||0}:x))} placeholder="Valor" style={{flex:1}}/><button onClick={()=>set("items",form.items.filter((_,j)=>j!==i))} className="text-quemada"><Trash2 size={16}/></button></div>
                  </div>}
                </div>;
              })}
            </div>
            <button onClick={()=>set("items",[...form.items,EMPTY_ITEM()])} className="flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-sm font-bold text-slate-700"><Plus size={14}/> Añadir servicio</button>

            <button onClick={()=>setStep(3)} className="flex items-center gap-2 rounded-lg bg-carbon px-4 py-2 text-sm font-bold text-white w-full justify-center">Continuar <ChevronRight size={14}/></button>
          </div>}

          {step===3&&<div className="space-y-4">
            <h3 className="font-bold text-slate-900">Condiciones</h3>
            <div><label className="text-xs font-bold text-slate-600">Apertura de la propuesta</label><textarea rows={4} className={`${input} mt-2`} value={form.intro} onChange={e=>set("intro",e.target.value)} placeholder="Texto inicial de la propuesta"/></div>
            <div><label className="text-xs font-bold text-slate-600">Términos y condiciones</label><textarea rows={4} className={`${input} mt-2`} value={form.terms} onChange={e=>set("terms",e.target.value)} placeholder="Vigencia, exclusiones, etc."/></div>
            <div className="grid grid-cols-2 gap-3"><div><label className="text-xs font-bold text-slate-600">Vigencia (días)</label><input type="number" className={`${input} mt-2`} value={form.validityDays} onChange={e=>set("validityDays",e.target.value)}/></div><div><label className="text-xs font-bold text-slate-600">TRM</label><input type="number" className={`${input} mt-2`} value={form.trm} onChange={e=>set("trm",e.target.value)}/></div></div>
            <button onClick={()=>setStep(4)} className="flex items-center gap-2 rounded-lg bg-carbon px-4 py-2 text-sm font-bold text-white w-full justify-center">Revisar <ChevronRight size={14}/></button>
          </div>}

          {step===4&&<div className="space-y-4">
            <h3 className="font-bold text-slate-900">Revisión</h3>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2 text-sm">
              <div><span className="font-bold">Cliente:</span> {form.clientData.name}</div>
              <div><span className="font-bold">Empresa:</span> {issuer?.name}</div>
              <div><span className="font-bold">Servicios:</span> {filteredItems.length}</div>
              <div className="pt-2 border-t"><span className="font-bold">Total:</span> <span className="text-lg text-ambar font-bold">{money(filteredItems.reduce((sum, it) => sum + ((Number(it.quantity)||1) * (Number(it.unitPrice)||0)), 0))}</span></div>
            </div>
            <button disabled={busy||!form.issuerCompanyId||!form.clientData.name.trim()||filteredItems.length===0} onClick={submit} className="flex items-center gap-2 rounded-lg bg-ambar px-4 py-2.5 text-sm font-bold text-white w-full justify-center disabled:opacity-40">{busy?<Loader2 size={15} className="animate-spin"/>:<FileSignature size={15}/>} {current?"Guardar cambios":"Generar propuesta"}</button>
          </div>}
        </div>

        <div className="lg:col-span-1.5">
          <QuotationSummary issuer={issuer} items={filteredItems} descuento={form.descuento} iva={form.iva}/>
        </div>
      </div>
    </div>
  </div>;

  return <div className="space-y-5">
    <div className="flex flex-wrap justify-between gap-3"><div><h2 className="text-lg font-extrabold">Propuestas y cotizaciones</h2><p className="text-sm text-slate-600">Crea propuestas por pasos con la identidad de cada empresa.</p></div><div className="flex gap-2"><button onClick={()=>setCompanyEdit(true)} className="flex items-center gap-1 rounded-lg border px-3 py-2 text-sm"><Building2 size={15}/> Nueva empresa</button><button disabled={!data.companies.length} onClick={()=>{setCurrent(null);const c=data.companies[0];setForm({...fresh(),trm:form.trm,trmDate:form.trmDate,issuerCompanyId:c?.id||"",intro:c?.coverText||"",terms:c?.defaultTerms||""});setView("create");setStep(1)}} className="flex items-center gap-1 rounded-lg bg-ambar px-3 py-2 text-sm font-bold text-white disabled:opacity-40"><Plus size={15}/> Nueva propuesta</button></div></div>
    <div><h3 className="mb-2 text-xs font-extrabold uppercase text-slate-500">Empresas emisoras</h3>{!data.companies.length?<div className="rounded-xl border-2 border-dashed p-5 text-center text-sm text-slate-500">Crea primero la empresa que enviará y firmará las propuestas.</div>:<div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{data.companies.map(c=><div key={c.id} className="flex items-center gap-3 rounded-xl border bg-white p-3">{c.logoDataUrl?<img src={c.logoDataUrl} className="h-10 w-10 object-contain"/>:<Building2 className="text-slate-400"/>}<div className="min-w-0 flex-1"><div className="truncate text-sm font-bold">{c.name}</div><div className="truncate text-xs text-slate-500">{c.email||c.legalName||"Sin datos de contacto"}</div></div><button onClick={()=>setCompanyEdit(c)}><Pencil size={14}/></button><button onClick={async()=>{if(confirm("¿Eliminar esta empresa emisora?"))setData({...data,companies:await deleteProposalCompany(c.id)})}} className="text-quemada"><Trash2 size={14}/></button></div>)}</div>}</div>
    <div><h3 className="mb-2 text-xs font-extrabold uppercase text-slate-500">Propuestas</h3>{!data.proposals.length?<div className="rounded-xl border-2 border-dashed p-8 text-center text-sm text-slate-500">Todavía no hay propuestas.</div>:<div className="space-y-2">{data.proposals.map(p=><button key={p.id} onClick={()=>{setCurrent(p);setView("detail")}} className="flex w-full items-center justify-between rounded-xl border bg-white p-4 text-left hover:bg-slate-50 transition"><div><div className="font-bold">{p.client}</div><div className="text-xs text-slate-500">{p.issuer?.name||p.branding?.agencyName||"Empresa"} · {p.pricingType==="hourly"?"Horas y meses":"Precio cerrado"} · {fmtDate(p.createdAt)}</div></div><span className={`rounded-full px-2 py-1 text-[10px] font-bold uppercase ${STATUS_STYLE[p.status]}`}>{p.status}</span></button>)}</div>}</div>
  </div>;
}
