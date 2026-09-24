// Fase 14: planificador de contenido (planeado vs publicado).
// Orquesta la lista, el calendario y el detalle a pantalla completa de cada
// pieza; el paquete completo (guion/copy/hashtags) se edita en el detalle y al
// marcar una pieza como publicada se vincula con el post real de Instagram
// para comparar lo estimado al planear contra lo que de verdad rindió.
import { useEffect, useState } from "react";
import { CalendarDays, List, Grid3x3 } from "lucide-react";
import {
  getPlan,
  addPlanItem,
  importIdeasToPlan,
  updatePlanItem,
  deletePlanItem,
  completePlanItem,
} from "../../lib/api.js";
import PlannerStatCards from "./PlannerStatCards.jsx";
import PlannerList from "./PlannerList.jsx";
import PlannerCalendar from "./PlannerCalendar.jsx";
import PlannerKanban from "./PlannerKanban.jsx";
import PlannerDetail from "./PlannerDetail.jsx";
import { tx } from "../../lib/i18n.js";

export default function Planner({ demo, posts, timing }) {
  const [plan, setPlan] = useState([]);
  const [view, setView] = useState("lista");
  const [selectedId, setSelectedId] = useState(null);
  const [msg, setMsg] = useState(null);

  const refresh = async () => {
    try {
      setPlan(await getPlan());
    } catch {
      /* silencioso */
    }
  };

  useEffect(() => {
    if (!demo) refresh();
  }, [demo]);

  // Auto-linkeo: cuando se cargan posts nuevos, vincula videos "publicado" sin link
  useEffect(() => {
    if (!posts || !plan.length) return;

    const autoLink = async () => {
      const published = plan.filter((p) => p.estado === "publicado" && !p.publishedMediaId);
      if (!published.length) return;

      // Buscar posts recientes no vinculados a ninguna pieza
      const sorted = [...(posts || [])]
        .filter((p) => p.timestamp)
        .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

      for (const item of published) {
        if (item.publishedMediaId) continue;

        // Buscar post que coincida por fecha aproximada (mismo día)
        if (item.fecha) {
          const itemDate = new Date(item.fecha);
          const match = sorted.find((p) => {
            const postDate = new Date(p.timestamp);
            return (
              postDate.getFullYear() === itemDate.getFullYear() &&
              postDate.getMonth() === itemDate.getMonth() &&
              postDate.getDate() === itemDate.getDate()
            );
          });

          if (match) {
            try {
              await updatePlanItem(item.id, { publishedMediaId: match.id });
            } catch {
              // Silencioso: no interrumpir
            }
          }
        }
      }
    };

    autoLink();
  }, [posts?.length, plan]);

  if (demo) {
    return (
      <p className="text-slate-600">
        {tx(
          "El planificador guarda tu calendario real; sal del modo demo para usarlo. Cada pieza guarda el paquete completo (guion, copy y hashtags listos, editables), se agenda con fecha real, tiene su propia vista de calendario y al publicarla se vincula con el post de Instagram para comparar lo estimado vs lo que rindió.",
          "The planner stores your real calendar; leave demo mode to use it. Each piece keeps the full package (script, caption and hashtags ready and editable), gets scheduled on a real date, has its own calendar view and, once published, links to the Instagram post to compare the estimate against how it actually performed."
        )}
      </p>
    );
  }

  const add = async (form) => {
    try {
      setPlan(await addPlanItem(form));
    } catch (e) {
      setMsg(`⚠️ ${e.message}`);
    }
  };

  const importIdeas = async () => {
    try {
      const r = await importIdeasToPlan();
      setPlan(r.plan);
      setMsg(tx(`✅ ${r.added} ideas importadas al plan.`, `✅ ${r.added} ideas imported to the plan.`));
    } catch (e) {
      setMsg(`⚠️ ${e.message}`);
    }
  };

  const cycle = async (item) => {
    // Encuentra el item actual en el plan si no está completo
    let current = item;
    if (!item.id) return;

    // Si el item viene del Kanban/dropdown con estado ya especificado, usa ese
    const wasEstadoSpecified = item.estado && item.estado !== plan.find(p => p.id === item.id)?.estado;

    if (!wasEstadoSpecified) {
      // Ciclar al siguiente estado
      current = plan.find((p) => p.id === item.id);
      if (!current) return;

      const ESTADO_ORDEN = ["planeado", "grabado", "editado", "publicado", "descartado"];
      const idx = ESTADO_ORDEN.indexOf(current.estado);
      item.estado = idx >= 0 && idx < ESTADO_ORDEN.length - 1 ? ESTADO_ORDEN[idx + 1] : "planeado";
    }

    setPlan(await updatePlanItem(item.id, { estado: item.estado }));
  };

  const remove = async (id) => setPlan(await deletePlanItem(id));

  const patch = async (id, changes) => {
    setPlan(await updatePlanItem(id, changes));
  };

  const duplicate = async (item) => {
    await addPlanItem({
      titulo: tx(`${item.titulo} (copia)`, `${item.titulo} (copy)`),
      fecha: item.fecha,
      hora: item.hora,
      formato: item.formato,
      categoria: item.categoria,
      hook: item.hook,
      concepto: item.concepto,
      guion: item.guion,
      copy: item.copy,
      hashtags: item.hashtags,
      notas: item.notas,
      estado: "planeado",
    });
    setPlan(await getPlan());
  };

  const completeWithAI = async (id) => {
    const r = await completePlanItem(id);
    setPlan(r.plan);
    return { completed: r.completed, item: r.item };
  };

  const quickAddOnDay = (fecha) => {
    setView("lista");
  };

  const selected = plan.find((p) => p.id === selectedId) || null;

  if (selected) {
    return (
      <PlannerDetail
        item={selected}
        posts={posts}
        onBack={() => setSelectedId(null)}
        onPatch={patch}
        onDelete={remove}
        onDuplicate={duplicate}
        onCompleteWithAI={completeWithAI}
        timing={timing}
        onItemPatched={(actualizado) =>
          setPlan((list) => list.map((p) => (p.id === actualizado.id ? actualizado : p)))
        }
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">🗓️ {tx("Planificador de contenido", "Content planner")}</h2>
          <p className="text-sm text-slate-600">{tx("Organiza, planea y compara lo publicado con lo estimado.", "Organize, plan and compare what you posted against the estimate.")}</p>
        </div>
        <div className="no-print flex gap-1 rounded-xl border border-slate-200 bg-white shadow-sm p-1">
          <button
            onClick={() => setView("lista")}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold transition ${view === "lista" ? "bg-accent text-white" : "text-slate-600 hover:text-slate-700"}`}
          >
            <List size={14} /> {tx("Lista", "List")}
          </button>
          <button
            onClick={() => setView("kanban")}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold transition ${view === "kanban" ? "bg-accent text-white" : "text-slate-600 hover:text-slate-700"}`}
          >
            <Grid3x3 size={14} /> Kanban
          </button>
          <button
            onClick={() => setView("calendario")}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold transition ${view === "calendario" ? "bg-accent text-white" : "text-slate-600 hover:text-slate-700"}`}
          >
            <CalendarDays size={14} /> {tx("Calendario", "Calendar")}
          </button>
        </div>
      </div>

      <PlannerStatCards plan={plan} timing={timing} />

      {view === "lista" && (
        <PlannerList
          plan={plan}
          posts={posts}
          onAdd={add}
          onImportIdeas={importIdeas}
          onCycle={cycle}
          onDelete={remove}
          onSelect={(item) => setSelectedId(item.id)}
          msg={msg}
          timing={timing}
        />
      )}
      {view === "kanban" && (
        <PlannerKanban
          plan={plan}
          onSelect={(itemId) => setSelectedId(itemId)}
          onChangeEstado={(item, nuevoEstado) => cycle({ ...item, estado: nuevoEstado })}
          onAdd={(opts) => {
            setView("lista");
          }}
        />
      )}
      {view === "calendario" && (
        <PlannerCalendar plan={plan} onSelect={(item) => setSelectedId(item.id)} onDayClick={quickAddOnDay} onUpdateItem={patch} />
      )}
    </div>
  );
}
