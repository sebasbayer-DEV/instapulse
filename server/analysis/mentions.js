// ============================================================
//  Fase 12: análisis de menciones y colaboraciones (Feature 5).
//  Detecta a quién MENCIONAS (@) en tus captions y si esas
//  publicaciones rinden mejor (señal de colaboración). 100% local.
// ============================================================

const num = (x) => (typeof x === "number" && !isNaN(x) ? x : 0);
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);

function computeER(insights = {}, likeCount, commentsCount) {
  const reach = num(insights.reach);
  if (reach <= 0) return null;
  const likes = insights.likes != null ? num(insights.likes) : num(likeCount);
  const comments = insights.comments != null ? num(insights.comments) : num(commentsCount);
  const hasComp = insights.likes != null || insights.saved != null || insights.shares != null;
  const sum = hasComp ? likes + comments + num(insights.saved) + num(insights.shares) : num(insights.total_interactions);
  return (sum / reach) * 100;
}

const extractMentions = (c = "") => [...new Set((c.match(/@[\w.]+/g) || []).map((m) => m.slice(1).toLowerCase()))];

export function analyzeMentions(posts) {
  const usable = posts.filter((p) => p.insights && typeof p.insights.reach === "number" && !p.insightsError);
  if (usable.length < 4) return { ok: false, reason: "Pocas publicaciones para medir el efecto de las menciones." };

  const withM = [];
  const withoutM = [];
  const perHandle = new Map(); // handle -> { count, er:[] }

  for (const p of usable) {
    const er = computeER(p.insights, p.likeCount, p.commentsCount);
    const mentions = extractMentions(p.caption || "");
    if (mentions.length) {
      if (er != null) withM.push(er);
      for (const h of mentions) {
        if (!perHandle.has(h)) perHandle.set(h, { count: 0, er: [] });
        const e = perHandle.get(h);
        e.count += 1;
        if (er != null) e.er.push(er);
      }
    } else if (er != null) {
      withoutM.push(er);
    }
  }

  const erWith = mean(withM);
  const erWithout = mean(withoutM);
  const lift = erWithout > 0 && withM.length ? Math.round((erWith / erWithout - 1) * 100) : 0;

  const topMentioned = [...perHandle.entries()]
    .map(([handle, v]) => ({ handle, count: v.count, avgER: Number(mean(v.er).toFixed(2)) }))
    .sort((a, b) => b.count - a.count || b.avgER - a.avgER)
    .slice(0, 8);

  let recomendacion;
  if (!withM.length) {
    recomendacion = "Aún no mencionas a otras cuentas. Colaborar y etiquetar a otros suele abrir tu contenido a nuevas audiencias.";
  } else if (lift > 10) {
    recomendacion = `Tus posts con menciones/colaboraciones rinden ${lift}% mejor. Busca más colaboraciones con cuentas afines.`;
  } else if (lift < -10) {
    recomendacion = `Tus posts con menciones rinden ${Math.abs(lift)}% peor. Cuida que las colaboraciones sean realmente relevantes para tu audiencia.`;
  } else {
    recomendacion = "Las menciones no cambian mucho tu rendimiento; prueba colaboraciones con cuentas de tu nicho para amplificar alcance.";
  }

  return {
    ok: true,
    conMencion: { count: withM.length, avgER: Number(erWith.toFixed(2)) },
    sinMencion: { count: withoutM.length, avgER: Number(erWithout.toFixed(2)) },
    lift,
    topMentioned,
    recomendacion,
  };
}
