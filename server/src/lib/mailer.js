// ============================================================
//  Envio de correo por la cuenta de Gmail del propio usuario (SMTP con
//  App Password). Sale de verdad desde su direccion, asi que si el
//  cliente responde la cuenta de cobro, le llega a el.
// ============================================================

import nodemailer from "nodemailer";
import { getEmailConfigInternal } from "./emailConfig.js";

// Gmail rechaza adjuntos de mas de 25MB.
const MAX_ATTACHMENT_BYTES = 25 * 1024 * 1024;

// Sin timeout explicito, un puerto bloqueado (p.ej. Railway Trial bloquea
// SMTP saliente) deja el request colgado minutos. Con esto falla en ~15s
// y se puede intentar el puerto alternativo.
const TIMEOUTS = { connectionTimeout: 15000, greetingTimeout: 15000, socketTimeout: 30000 };

function transportFor(cfg, { altPort = false } = {}) {
  if (cfg.provider === "zoho") {
    // Zoho separa hosts: smtp.zoho.com para cuentas personales (@zoho.com)
    // y smtppro.zoho.com para cuentas de organizacion con dominio propio.
    const personal = /@(zoho|zohomail)\./i.test(cfg.from);
    return nodemailer.createTransport({
      host: personal ? "smtp.zoho.com" : "smtppro.zoho.com",
      // 465 TLS directo; si esta bloqueado se reintenta por 587 STARTTLS.
      port: altPort ? 587 : 465,
      secure: !altPort,
      requireTLS: true,
      auth: { user: cfg.from, pass: cfg.password },
      ...TIMEOUTS,
    });
  }
  // Default: Gmail
  return nodemailer.createTransport({
    service: "gmail",
    ...(altPort ? { port: 587, secure: false, requireTLS: true } : {}),
    auth: { user: cfg.from, pass: cfg.password },
    ...TIMEOUTS,
  });
}

function isConnectError(err) {
  return /ETIMEDOUT|ECONNREFUSED|ENOTFOUND|EAI_AGAIN|Connection timeout|Greeting never received/i.test(
    `${err?.code || ""} ${err?.message || ""}`
  );
}

// Los errores crudos de SMTP son ilegibles ("535-5.7.8 Username and
// Password not accepted..."). Los traducimos a algo accionable.
function friendlyError(err, provider) {
  const raw = `${err?.response || ""} ${err?.message || ""}`;
  if (/535|BadCredentials|Username and Password not accepted/i.test(raw)) {
    const service = provider === "zoho" ? "Zoho" : "Gmail";
    return `${service} rechazo la contrasena. Verifica que sea una contrasena de aplicacion y que tengas la verificacion en 2 pasos activa.`;
  }
  if (/ENOTFOUND|ECONNREFUSED|ETIMEDOUT|EAI_AGAIN|Connection timeout|Greeting never received/i.test(raw)) {
    const service = provider === "zoho" ? "Zoho" : "Gmail";
    return (
      `No se pudo conectar con el servidor de ${service} (se probaron los puertos 465 y 587). ` +
      "Si la app corre en Railway, el plan Trial bloquea el correo saliente (SMTP): hay que pasar al plan Hobby o superior."
    );
  }
  if (/552|Message size|too large/i.test(raw)) {
    return "El correo pesa demasiado para Gmail (máximo 25MB con los adjuntos).";
  }
  if (/5\.7\.0|Daily user sending quota|limit/i.test(raw)) {
    return "Gmail bloqueó el envío por límite de cuota diaria. Probá de nuevo más tarde.";
  }
  return `No se pudo enviar el correo: ${err?.message || "error desconocido"}`;
}

function requireConfig(igUserId) {
  const cfg = getEmailConfigInternal(igUserId);
  if (!cfg) {
    const err = new Error("Configurá tu correo en “Mi documentación” antes de enviar.");
    err.status = 400;
    throw err;
  }
  return cfg;
}

/**
 * Manda un correo. attachments: [{ filename, contentBase64 }].
 */
export async function sendMail(igUserId, { to, subject, text, attachments = [] }) {
  const cfg = requireConfig(igUserId);

  const dest = String(to || "").trim();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(dest)) {
    const err = new Error("El correo del destinatario no es válido.");
    err.status = 400;
    throw err;
  }

  const parsed = attachments.map((a) => ({
    filename: String(a.filename || "adjunto.pdf").slice(0, 200),
    content: Buffer.from(String(a.contentBase64 || ""), "base64"),
  }));
  const total = parsed.reduce((s, a) => s + a.content.length, 0);
  if (total > MAX_ATTACHMENT_BYTES) {
    const err = new Error("Los adjuntos superan los 25MB que permite Gmail.");
    err.status = 400;
    throw err;
  }

  const mail = {
    from: cfg.fromName ? `"${cfg.fromName}" <${cfg.from}>` : cfg.from,
    to: dest,
    subject: String(subject || "").slice(0, 300),
    text: String(text || ""),
    attachments: parsed,
  };
  try {
    const info = await transportFor(cfg).sendMail(mail);
    return { messageId: info.messageId, accepted: info.accepted || [] };
  } catch (err) {
    // Puerto 465 inalcanzable (firewall/red del hosting): un solo reintento
    // por 587 con STARTTLS antes de darse por vencido.
    if (isConnectError(err)) {
      try {
        const info = await transportFor(cfg, { altPort: true }).sendMail(mail);
        return { messageId: info.messageId, accepted: info.accepted || [] };
      } catch (err2) {
        const e = new Error(friendlyError(err2, cfg.provider));
        e.status = 502;
        throw e;
      }
    }
    const e = new Error(friendlyError(err, cfg.provider));
    e.status = 502;
    throw e;
  }
}

/** Mail de prueba a uno mismo: confirma la credencial sin gastarla en un cliente real. */
export async function sendTestMail(igUserId) {
  const cfg = requireConfig(igUserId);
  return sendMail(igUserId, {
    to: cfg.from,
    subject: "InstaPulse — prueba de envío ✅",
    text:
      "Tu correo quedó configurado correctamente en InstaPulse.\n\n" +
      "Desde ahora podés mandar tus cuentas de cobro con el PDF y tus documentos adjuntos, directo desde la app.\n\n" +
      "Si recibiste este mensaje, no hay nada más que hacer.",
  });
}
