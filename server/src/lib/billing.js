// ============================================================
//  Planes Free / Pro y suscripcion mensual con Mercado Pago.
//
//  - Todo esta APAGADO hasta que PLANS_ENABLED=1: mientras tanto todas las
//    cuentas son Pro y nadie ve nada de cobros.
//  - Pro = suscripcion de Mercado Pago "authorized" (preapproval sin plan,
//    cobro mensual automatico), o cuenta en PRO_IG_USER_IDS /
//    UNLIMITED_IG_USER_IDS (cortesias y la cuenta de Sebas).
//  - Si alguien cancela, sigue Pro hasta la fecha que ya pago.
//  - El webhook NUNCA es la fuente de verdad: solo avisa que algo cambio y
//    se consulta la suscripcion a Mercado Pago con nuestro token.
//
//  Variables: MP_ACCESS_TOKEN, MP_WEBHOOK_SECRET, PLANS_ENABLED,
//  PRO_PRICE_COP (39900), PRO_IG_USER_IDS, PUBLIC_APP_URL.
// ============================================================

import fs from "fs";
import { createHmac, timingSafeEqual } from "crypto";
import { accountCacheFile } from "./accountStore.js";

const MP_API = "https://api.mercadopago.com";
export const PRO_PRICE_COP = Number(process.env.PRO_PRICE_COP || 39900);
export const plansEnabled = () => process.env.PLANS_ENABLED === "1";
const appUrl = () => (process.env.PUBLIC_APP_URL || "https://sebasbayer.com/creatorpulse").replace(/\/$/, "");

const listFromEnv = (name) =>
  String(process.env[name] || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

const subFile = (igUserId) => accountCacheFile(igUserId, "subscription.json");

export function getSubscription(igUserId) {
  try {
    return JSON.parse(fs.readFileSync(subFile(igUserId), "utf8"));
  } catch {
    return null;
  }
}

function saveSubscription(igUserId, sub) {
  fs.writeFileSync(subFile(igUserId), JSON.stringify({ ...sub, updatedAt: new Date().toISOString() }, null, 2));
}

/** "pro" | "free". Con los planes apagados, todos son Pro. */
export function tierOf(igUserId) {
  if (!plansEnabled()) return "pro";
  if ([...listFromEnv("PRO_IG_USER_IDS"), ...listFromEnv("UNLIMITED_IG_USER_IDS")].includes(String(igUserId))) return "pro";
  const sub = getSubscription(igUserId);
  if (sub?.status === "authorized") return "pro";
  // Cancelada o pausada: conserva Pro hasta el final de lo que ya pago.
  if (sub?.paidUntil && Date.parse(sub.paidUntil) > Date.now()) return "pro";
  return "free";
}

/** Lo que el cliente necesita saber del plan. */
export function planInfo(igUserId) {
  const sub = getSubscription(igUserId);
  return {
    enabled: plansEnabled(),
    tier: tierOf(igUserId),
    priceCOP: PRO_PRICE_COP,
    subscription: sub
      ? { status: sub.status, payerEmail: sub.payerEmail, nextPaymentDate: sub.nextPaymentDate || null, paidUntil: sub.paidUntil || null }
      : null,
  };
}

async function mp(method, path, body) {
  const token = process.env.MP_ACCESS_TOKEN;
  if (!token) {
    const err = new Error("Los pagos todavía no están configurados.");
    err.details = { status: 503, type: "pagos_no_configurados", message: err.message, hint: "Falta MP_ACCESS_TOKEN en Railway." };
    throw err;
  }
  const res = await fetch(`${MP_API}${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data.message || data.error || `Mercado Pago respondió ${res.status}`;
    const err = new Error(msg);
    err.details = { status: 502, type: "mercadopago", message: `Mercado Pago: ${msg}`, hint: "" };
    throw err;
  }
  return data;
}

// Estado de Mercado Pago -> lo que guardamos.
function fromPreapproval(p, prev = {}) {
  const next = p.next_payment_date || null;
  const status = p.status; // pending | authorized | paused | cancelled
  return {
    ...prev,
    provider: "mercadopago",
    preapprovalId: p.id,
    status,
    payerEmail: p.payer_email || prev.payerEmail || null,
    nextPaymentDate: next,
    // Mientras este activa, lo pagado llega hasta el proximo cobro; si se
    // cancela o pausa, se congela esa fecha para respetar lo ya pagado.
    paidUntil: status === "authorized" ? next : prev.paidUntil || null,
  };
}

/** Crea la suscripcion pendiente y devuelve el enlace de Mercado Pago para autorizarla. */
export async function createSubscription({ igUserId, username, email }) {
  const p = await mp("POST", "/preapproval", {
    reason: "Creator Pulse Pro",
    external_reference: String(igUserId),
    payer_email: email,
    auto_recurring: { frequency: 1, frequency_type: "months", transaction_amount: PRO_PRICE_COP, currency_id: "COP" },
    back_url: `${appUrl()}/?billing=return`,
    status: "pending",
  });
  saveSubscription(igUserId, { ...fromPreapproval(p, getSubscription(igUserId) || {}), username: username || null, createdAt: new Date().toISOString() });
  return { url: p.init_point };
}

/** Relee la suscripcion guardada desde Mercado Pago (al volver del checkout). */
export async function syncSubscription(igUserId) {
  const sub = getSubscription(igUserId);
  if (!sub?.preapprovalId) return planInfo(igUserId);
  const p = await mp("GET", `/preapproval/${encodeURIComponent(sub.preapprovalId)}`);
  saveSubscription(igUserId, fromPreapproval(p, sub));
  return planInfo(igUserId);
}

export async function cancelSubscription(igUserId) {
  const sub = getSubscription(igUserId);
  if (!sub?.preapprovalId) return planInfo(igUserId);
  const p = await mp("PUT", `/preapproval/${encodeURIComponent(sub.preapprovalId)}`, { status: "cancelled" });
  saveSubscription(igUserId, fromPreapproval(p, sub));
  return planInfo(igUserId);
}

// Firma del webhook: x-signature = "ts=...,v1=..." y el manifiesto
// "id:<data.id en minuscula>;request-id:<x-request-id>;ts:<ts>;" (se omiten las partes que no llegan).
export function validWebhookSignature({ signature, requestId, dataId }) {
  const secret = process.env.MP_WEBHOOK_SECRET;
  if (!secret) return true; // sin secreto configurado no se valida (igual se consulta la API)
  const parts = Object.fromEntries(String(signature || "").split(",").map((kv) => kv.trim().split("=")));
  if (!parts.ts || !parts.v1) return false;
  let manifest = "";
  if (dataId) manifest += `id:${String(dataId).toLowerCase()};`;
  if (requestId) manifest += `request-id:${requestId};`;
  manifest += `ts:${parts.ts};`;
  const expected = createHmac("sha256", secret).update(manifest).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(String(parts.v1));
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Procesa un aviso de suscripcion: consulta la preapproval y actualiza la cuenta de external_reference. */
export async function handlePreapprovalNotice(preapprovalId) {
  const p = await mp("GET", `/preapproval/${encodeURIComponent(preapprovalId)}`);
  const igUserId = p.external_reference;
  if (!igUserId) return null;
  const prev = getSubscription(igUserId) || {};
  // Un aviso de una suscripcion vieja (pendiente abandonada, ya reemplazada)
  // no pisa la actual, salvo que esa vieja sea la que quedo autorizada.
  if (prev.preapprovalId && prev.preapprovalId !== p.id && p.status !== "authorized") return { igUserId, status: prev.status, ignored: true };
  saveSubscription(igUserId, fromPreapproval(p, prev));
  return { igUserId, status: p.status };
}
