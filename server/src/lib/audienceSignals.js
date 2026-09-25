// ============================================================
//  Señales de cuenta para el indice de salud (Meta, instagram_manage_insights):
//  - Alcance a NO seguidores: si cae, el algoritmo dejo de mostrarte fuera
//    de tu burbuja (la señal mas directa de "cuenta quemada").
//  - Seguidores ganados vs perdidos (follows_and_unfollows).
//  Se piden para los ultimos 28 dias y los 28 anteriores, para comparar.
//  Nunca rompen el reporte: lo que falle queda en null.
// ============================================================

import { graphGet } from "./graph.js";

const WINDOW_DAYS = 28;
const DAY_S = 86400;

// Suma los valores de un breakdown por su dimension (ej. FOLLOWER / NON_FOLLOWER).
function breakdownValues(data) {
  const results = data?.data?.[0]?.total_value?.breakdowns?.[0]?.results || [];
  const out = {};
  for (const r of results) {
    const key = r.dimension_values?.[0];
    if (key) out[key] = (out[key] || 0) + (Number(r.value) || 0);
  }
  return out;
}

async function fetchWindow({ version, igUserId, token, since, until }) {
  const ask = (metric) =>
    graphGet({
      version,
      path: `${igUserId}/insights`,
      params: { metric, period: "day", metric_type: "total_value", breakdown: "follow_type", since, until },
      token,
    })
      .then((d) => ({ ok: true, values: breakdownValues(d) }))
      .catch((err) => ({ ok: false, error: err.details?.message || err.message }));

  const [reach, follows] = await Promise.all([ask("reach"), ask("follows_and_unfollows")]);
  const r = reach.ok ? reach.values : null;
  const f = follows.ok ? follows.values : null;
  const reachFollower = r ? r.FOLLOWER || 0 : null;
  const reachNonFollower = r ? r.NON_FOLLOWER || 0 : null;
  const totalReach = r ? reachFollower + reachNonFollower : null;
  return {
    reachFollower,
    reachNonFollower,
    nonFollowerShare: totalReach ? reachNonFollower / totalReach : null,
    // En follows_and_unfollows, FOLLOWER = cuentas que empezaron a seguirte
    // y NON_FOLLOWER = cuentas que dejaron de seguirte.
    follows: f ? f.FOLLOWER || 0 : null,
    unfollows: f ? f.NON_FOLLOWER || 0 : null,
    errors: [reach, follows].filter((x) => !x.ok).map((x) => x.error),
  };
}

export async function fetchAudienceSignals({ version, igUserId, token }) {
  const until = Math.floor(Date.now() / 1000);
  const mid = until - WINDOW_DAYS * DAY_S;
  const since = mid - WINDOW_DAYS * DAY_S;
  const [current, previous] = await Promise.all([
    fetchWindow({ version, igUserId, token, since: mid, until }),
    fetchWindow({ version, igUserId, token, since, until: mid }),
  ]);
  return {
    ok: current.nonFollowerShare != null || current.follows != null,
    windowDays: WINDOW_DAYS,
    current,
    previous,
  };
}
