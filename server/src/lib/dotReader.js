import { dotSchema } from "./dotSchema.js";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { DATA_DIR } from "./dataDir.js";
import { saveJson } from "./jsonStore.js";
import { computeER } from "../../analysis/health.js";

const grant = "dot-reader.json";
const digest = key => createHash("sha256").update(key).digest();
const hour = 3600000;

// A failed lookup (including an unknown account) must never create a directory.
function read(id, file) {
  try {
    return JSON.parse(readFileSync(path.join(DATA_DIR, "accounts", id, file), "utf8"));
  } catch (e) {
    if (e.code === "ENOENT") return null;
    throw e;
  }
}

function status(key) {
  return { active: !!key?.hash && key.expiresAt > Date.now(),
    expiresAt: key?.expiresAt ? new Date(key.expiresAt).toISOString() : null };
}

function authorize(req, res, next) {
  const match = /^Bearer (cp_dot_(\d{5,25})_[A-Za-z0-9_-]{43})$/i.exec(req.get("authorization") || "");
  const key = match && read(match[2], grant);
  if (!status(key).active || !timingSafeEqual(digest(match[1]), Buffer.from(key.hash, "hex"))) {
    return res.set("WWW-Authenticate", "Bearer").status(401).json({ error: "invalid_reader_key" });
  }
  req.readerId = match[2];
  next();
}

const pick = (source, fields) => Object.fromEntries(fields.split(" ").map(k =>
  [k, ["number","string"].includes(typeof source?.[k]) ? source[k] : null]));

function post(p) {
  const insights = pick(p.insights, "reach views likes comments saved shares total_interactions reposts follows profile_visits ig_reels_avg_watch_time");
  const er = p.insightsError || [insights.likes, insights.saved, insights.shares, insights.total_interactions].every(x => x == null)
    ? null : computeER(insights, p.likeCount, p.commentsCount);
  return { ...pick(p, "id mediaType mediaProductType timestamp caption permalink likeCount commentsCount"),
    insights, engagementRatePct: er == null ? null : Number(er.toFixed(1)) };
}

function metrics(id, section) {
  function cached(type, project) {
    const entry = read(id, "cache-" + type + "_" + id + (type === "media" ? "_50" : "") + ".json");
    if (!entry?.value || !Number.isFinite(entry.expiresAt)) return null;
    const ttl = ["account", "media"].includes(type) ? 24 : 6;
    return { cachedAt: new Date(entry.expiresAt - ttl * hour).toISOString(),
      stale: entry.expiresAt <= Date.now(), data: project(entry.value) };
  }
  if (section === "account") return cached("account", a => ({
    profile: pick(a.profile, "username followersCount mediaCount"),
    last30Days: pick(a.insights, "reach views profile_views accounts_engaged total_interactions")
  }));
  if (section === "posts") return cached("media", m => m.media.slice(0, 50).map(post));
  const window = v => pick(v, "reachFollower reachNonFollower nonFollowerShare follows unfollows");
  const audience = {
    demographics: cached("demographics", d => Object.fromEntries(["countries","cities","age","gender"]
      .map(k => [k, (d[k] || []).map(v => pick(v, "key label value pct"))]))),
    growth: cached("growth", g => (g.daily || []).slice(-30).map(v => pick(v, "date net"))),
    signals: cached("signals", s => ({ ...pick(s, "windowDays"), current: window(s.current), previous: window(s.previous) }))
  };
  return Object.values(audience).some(Boolean) ? audience : null;
}

export function installDotReader(app, requireIgAuth) {
  const base = "/api/dot/v1";
  app.use(base, (req, res, next) => {
    res.set("Cache-Control", "private, no-store");
    next();
  });
  app.get(base + "/openapi.json", (req, res) => res.json(dotSchema));
  // Only the signed-in owner can issue, replace or revoke credentials.
  app.get(base + "/access", requireIgAuth, (req, res) => res.json(status(read(req.ig.igUserId, grant))));
  app.post(base + "/access", requireIgAuth, (req, res) => {
    const id = req.ig.igUserId;
    const token = "cp_dot_" + id + "_" + randomBytes(32).toString("base64url");
    const key = saveJson(id, grant, { hash: digest(token).toString("hex"), expiresAt: Date.now() + 90 * 24 * hour });
    res.status(201).json({ ...status(key), token });
  });
  app.delete(base + "/access", requireIgAuth, (req, res) => {
    saveJson(req.ig.igUserId, grant, {});
    res.json(status(null));
  });
  for (const section of ["account", "posts", "audience"]) {
    app.get(base + "/" + section, authorize, (req, res) => {
      if (Object.keys(req.query).length) return res.status(400).json({ error: "parameters_not_supported" });
      const result = metrics(req.readerId, section);
      if (!result) return res.status(404).json({ error: "refresh_dashboard_first" });
      res.json(result);
    });
  }
  app.use(base, (req, res) => res.status(405).json({ error: "unsupported_operation" }));
  app.use(base, (err, req, res, next) => res.status(500).json({ error: "reader_unavailable" }));
}
