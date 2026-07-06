// ============================================================
//  Fase 8: Demografia de la audiencia (Feature 4).
//  Usa el insight `follower_demographics` (period=lifetime,
//  metric_type=total_value) con breakdowns por country, city,
//  age y gender. Devuelve segmentos y porcentajes listos para UI.
//  Requiere >= 100 seguidores; si no, degrada con {ok:false}.
// ============================================================

import { graphGet } from "./graph.js";

// Nombres legibles para los codigos ISO de pais mas comunes de la region.
const COUNTRY_NAMES = {
  CO: "Colombia", US: "Estados Unidos", MX: "México", ES: "España", AR: "Argentina",
  PE: "Perú", CL: "Chile", EC: "Ecuador", VE: "Venezuela", BR: "Brasil", PA: "Panamá",
  GT: "Guatemala", DO: "Rep. Dominicana", CR: "Costa Rica", BO: "Bolivia", UY: "Uruguay",
  PY: "Paraguay", HN: "Honduras", SV: "El Salvador", NI: "Nicaragua", PR: "Puerto Rico",
  CA: "Canadá", GB: "Reino Unido", FR: "Francia", IT: "Italia", DE: "Alemania",
};
const GENDER_NAMES = { M: "Hombres", F: "Mujeres", U: "Sin especificar" };
const countryName = (c) => COUNTRY_NAMES[c] || c;

async function fetchBreakdown({ version, igUserId, token, breakdown }) {
  const data = await graphGet({
    version,
    path: `${igUserId}/insights`,
    params: {
      metric: "follower_demographics",
      period: "lifetime",
      metric_type: "total_value",
      breakdown,
    },
    token,
  });
  const bd = data?.data?.[0]?.total_value?.breakdowns?.[0]?.results || [];
  // Cada result: { dimension_values: ["CO"], value: 1234 }
  return bd
    .map((r) => ({ key: r.dimension_values?.[0] ?? "?", value: Number(r.value) || 0 }))
    .filter((r) => r.value > 0)
    .sort((a, b) => b.value - a.value);
}

function withPct(list) {
  const total = list.reduce((s, x) => s + x.value, 0) || 1;
  return list.map((x) => ({ ...x, pct: Number(((x.value / total) * 100).toFixed(1)) }));
}

// Ordena los buckets de edad de forma natural (13-17, 18-24, ...).
function sortAge(list) {
  return [...list].sort((a, b) => parseInt(a.key) - parseInt(b.key));
}

export async function fetchDemographics({ version, igUserId, token }) {
  const breakdowns = ["country", "city", "age", "gender"];
  const out = {};
  const errors = [];
  for (const b of breakdowns) {
    try {
      out[b] = await fetchBreakdown({ version, igUserId, token, breakdown: b });
    } catch (err) {
      out[b] = [];
      errors.push({ breakdown: b, message: err.details?.message || err.message });
    }
  }

  const countries = withPct(out.country).slice(0, 8).map((c) => ({ ...c, label: countryName(c.key) }));
  const cities = withPct(out.city).slice(0, 8).map((c) => ({ ...c, label: c.key.split(",")[0] }));
  const age = withPct(sortAge(out.age));
  const gender = withPct(out.gender).map((g) => ({ ...g, label: GENDER_NAMES[g.key] || g.key }));

  const hasData = countries.length || cities.length || age.length || gender.length;

  // Frases-insight sobre la audiencia real.
  const insights = [];
  if (countries.length) {
    const top = countries[0];
    const top3share = countries.slice(0, 3).reduce((s, c) => s + c.pct, 0);
    insights.push(`El ${top.pct}% de tu audiencia está en ${top.label}${countries[1] ? `, seguido de ${countries[1].label} (${countries[1].pct}%)` : ""}. Tus 3 países principales concentran el ${Math.round(top3share)}%.`);
  }
  if (age.length) {
    const topAge = [...age].sort((a, b) => b.value - a.value)[0];
    insights.push(`Tu rango de edad dominante es ${topAge.key} años (${topAge.pct}%). Ajusta tono y referencias a ese grupo.`);
  }
  if (gender.length >= 2) {
    const g = [...gender].sort((a, b) => b.value - a.value);
    insights.push(`Predominan ${g[0].label.toLowerCase()} (${g[0].pct}%) sobre ${g[1].label.toLowerCase()} (${g[1].pct}%).`);
  }

  return {
    ok: !!hasData,
    errors,
    countries,
    cities,
    age,
    gender,
    insights,
  };
}
