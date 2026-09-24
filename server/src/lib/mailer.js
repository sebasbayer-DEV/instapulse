// ============================================================
//  Envio de correo desde la casilla del propio usuario. Sale de verdad
//  desde su direccion, asi que si el cliente responde la cuenta de cobro,
//  le llega a el.
//
//  Dos caminos segun proveedor:
//   - Gmail: SMTP con App Password (nodemailer). Ojo: Railway bloquea el
//     SMTP saliente salvo en el plan Pro, asi que en produccion este camino
//     solo anda con hosting que lo permita.
//   - Zoho:  API HTTP de Zoho Mail (OAuth self-client). Viaja por HTTPS,
//     no lo bloquea ningun hosting. Ver zohoMailApi.js.
// ============================================================

import nodemailer from "nodemailer";
import { getEmailConfigInternal } from "./emailConfig.js";
import { sendViaZohoApi } from "./zohoMailApi.js";

// Gmail rechaza adjuntos de mas de 25MB.
const MAX_ATTACHMENT_BYTES = 25 * 1024 * 1024;

// Sin timeout explicito, un puerto bloqueado (p.ej. Railway bloquea SMTP
// saliente fuera del plan Pro) deja el request colgado minutos. Con esto
// falla en ~15s y se puede intentar el puerto alternativo.
const TIMEOUTS = { connectionTimeout: 15000, greetingTimeout: 15000, socketTimeout: 30000 };

function transportFor(cfg, { altPort = false } = {}) {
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
function friendlyError(err) {
  const raw = `${err?.response || ""} ${err?.message || ""}`;
  if (/535|BadCredentials|Username and Password not accepted/i.test(raw)) {
    return "Gmail rechazó la contraseña. Verificá que sea una contraseña de aplicación y que tengas la verificación en 2 pasos activa.";
  }
  if (/ENOTFOUND|ECONNREFUSED|ETIMEDOUT|EAI_AGAIN|Connection timeout|Greeting never received/i.test(raw)) {
    return (
      "No se pudo conectar con el servidor de Gmail (se probaron los puertos 465 y 587). " +
      "Si la app corre en Railway, el SMTP saliente está bloqueado fuera del plan Pro — usá Zoho, que envía por API."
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
 * Manda un correo. `to` acepta una o varias direcciones separadas por coma.
 * attachments: [{ filename, contentBase64 }].
 */
export async function sendMail(igUserId, { to, cc, replyTo, subject, text, attachments = [], requestReadReceipt = false }) {
  const cfg = requireConfig(igUserId);

  const split = (v) => String(v || "").split(",").map((s) => s.trim()).filter(Boolean);
  const isEmail = (r) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(r);

  const recipients = split(to);
  const copies = split(cc);
  const invalid = [...recipients, ...copies].filter((r) => !isEmail(r));
  if (!recipients.length || invalid.length) {
    const err = new Error(
      invalid.length ? `Este correo no es válido: ${invalid.join(", ")}.` : "Falta el correo del destinatario."
    );
    err.status = 400;
    throw err;
  }
  const dest = recipients.join(", ");
  const destCc = copies.join(", ");

  const parsed = attachments.map((a) => ({
    filename: String(a.filename || "adjunto.pdf").slice(0, 200),
    // content puede venir como Buffer directo (desde el endpoint) o como base64 (desde el cliente)
    content: Buffer.isBuffer(a.content) ? a.content : Buffer.from(String(a.contentBase64 || ""), "base64"),
  }));
  const total = parsed.reduce((s, a) => s + a.content.length, 0);
  if (total > MAX_ATTACHMENT_BYTES) {
    const err = new Error("Los adjuntos superan los 25MB permitidos.");
    err.status = 400;
    throw err;
  }

  // ---- Zoho: API HTTP ----
  if (cfg.provider === "zoho") {
    try {
      return await sendViaZohoApi(cfg, {
        to: dest,
        cc: destCc || undefined,
        subject: String(subject || "").slice(0, 300),
        text: String(text || ""),
        attachments: parsed,
      });
    } catch (err) {
      if (err.status) throw err; // ya viene con mensaje accionable
      const e = new Error(`No se pudo enviar el correo por Zoho: ${err?.message || "error desconocido"}`);
      e.status = 502;
      throw e;
    }
  }

  // ---- Gmail: SMTP ----
  const mail = {
    from: cfg.fromName ? `"${cfg.fromName}" <${cfg.from}>` : cfg.from,
    to: dest,
    ...(destCc ? { cc: destCc } : {}),
    ...(replyTo && isEmail(replyTo) ? { replyTo } : {}),
    subject: String(subject || "").slice(0, 300),
    text: String(text || ""),
    attachments: parsed,
    // Acuse de lectura: es una PETICION al cliente de correo del destinatario.
    // Muchos no la responden nunca, por eso la interfaz lo advierte.
    ...(requestReadReceipt ? { headers: { "Disposition-Notification-To": cfg.from, "Return-Receipt-To": cfg.from } } : {}),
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
        const e = new Error(friendlyError(err2));
        e.status = 502;
        throw e;
      }
    }
    const e = new Error(friendlyError(err));
    e.status = 502;
    throw e;
  }
}

/** Mail de prueba a uno mismo: confirma la credencial sin gastarla en un cliente real. */
export async function sendTestMail(igUserId, { lang = "es" } = {}) {
  const cfg = requireConfig(igUserId);
  if (lang === "en") {
    return sendMail(igUserId, {
      to: cfg.from,
      subject: "Creator Pulse — test email ✅",
      text:
        "Your email is set up correctly in Creator Pulse.\n\n" +
        "From now on you can send your invoices with the PDF and your attached documents, straight from the app.\n\n" +
        "If you received this message, there's nothing else to do.",
    });
  }
  return sendMail(igUserId, {
    to: cfg.from,
    subject: "Creator Pulse — prueba de envío ✅",
    text:
      "Tu correo quedó configurado correctamente en Creator Pulse.\n\n" +
      "Desde ahora podés mandar tus cuentas de cobro con el PDF y tus documentos adjuntos, directo desde la app.\n\n" +
      "Si recibiste este mensaje, no hay nada más que hacer.",
  });
}
