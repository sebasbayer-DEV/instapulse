// ============================================================
//  Configuracion de envio de correo, POR CUENTA (no en el .env).
//
//  Creator Pulse es multi-cuenta: cada persona usa su propio Gmail para
//  mandar SUS cuentas de cobro, asi que la credencial no puede ser una
//  variable global del servidor — se configura desde la app.
//
//  La App Password se guarda CIFRADA en reposo (aes-256-gcm). Ojo con el
//  alcance real de eso: el servidor tiene la llave, o sea que puede
//  descifrarla. Protege contra alguien que lea el JSON suelto (backup,
//  disco, sync), no contra el servidor mismo. Es el mismo modelo de
//  cualquier app que manda correo por vos, pero conviene decirlo: es
//  distinto del Access Token de Instagram, que nunca se guarda acá.
// ============================================================

import fs from "fs";
import path from "path";
import crypto from "crypto";
import { loadJson, saveJson } from "./jsonStore.js";
import { DATA_DIR } from "./dataDir.js";
import { exchangeGrantCode } from "./zohoMailApi.js";

const FILE = "email-config.json";
const SECRET_FILE = path.join(DATA_DIR, "email-secret");

// La llave sale de EMAIL_SECRET; si no está, se genera una sola vez y se
// deja en .cache/ (ya ignorado por git). Asi el usuario no tiene que
// configurar nada para que ande, y la credencial igual no queda en claro.
let cachedKey = null;
function getKey() {
  if (cachedKey) return cachedKey;
  if (process.env.EMAIL_SECRET) {
    cachedKey = crypto.createHash("sha256").update(process.env.EMAIL_SECRET).digest();
    return cachedKey;
  }
  try {
    cachedKey = Buffer.from(fs.readFileSync(SECRET_FILE, "utf8").trim(), "hex");
    if (cachedKey.length === 32) return cachedKey;
  } catch {
    // Todavia no existe: se crea abajo.
  }
  cachedKey = crypto.randomBytes(32);
  fs.mkdirSync(path.dirname(SECRET_FILE), { recursive: true });
  fs.writeFileSync(SECRET_FILE, cachedKey.toString("hex"), { mode: 0o600 });
  return cachedKey;
}

function encrypt(plain) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", getKey(), iv);
  const enc = Buffer.concat([cipher.update(String(plain), "utf8"), cipher.final()]);
  // iv:tag:ciphertext — todo lo necesario para descifrar menos la llave.
  return [iv.toString("hex"), cipher.getAuthTag().toString("hex"), enc.toString("hex")].join(":");
}

function decrypt(blob) {
  try {
    const [ivHex, tagHex, dataHex] = String(blob).split(":");
    const decipher = crypto.createDecipheriv("aes-256-gcm", getKey(), Buffer.from(ivHex, "hex"));
    decipher.setAuthTag(Buffer.from(tagHex, "hex"));
    return Buffer.concat([decipher.update(Buffer.from(dataHex, "hex")), decipher.final()]).toString("utf8");
  } catch {
    // Llave rotada o archivo corrupto: se trata como "no configurado" en
    // vez de reventar el envio con un error de cripto.
    return null;
  }
}

/** Config cruda, con los secretos ya descifrados. Uso interno del mailer. */
export function getEmailConfigInternal(igUserId) {
  const raw = loadJson(igUserId, FILE, null);
  if (!raw?.from) return null;

  if (raw.provider === "zoho") {
    // Zoho manda por API HTTP (Railway bloquea SMTP): las credenciales son
    // las del Self Client de OAuth, no una App Password.
    if (!raw.clientId || !raw.clientSecretEnc || !raw.refreshTokenEnc) return null;
    const clientSecret = decrypt(raw.clientSecretEnc);
    const refreshToken = decrypt(raw.refreshTokenEnc);
    if (!clientSecret || !refreshToken) return null;
    return {
      from: raw.from,
      fromName: raw.fromName || "",
      provider: "zoho",
      clientId: raw.clientId,
      clientSecret,
      refreshToken,
    };
  }

  if (!raw.passwordEnc) return null;
  const password = decrypt(raw.passwordEnc);
  if (!password) return null;
  return { from: raw.from, fromName: raw.fromName || "", password, provider: "gmail" };
}

/** Version segura para el frontend: NUNCA devuelve secretos. */
export function getEmailConfig(igUserId) {
  const raw = loadJson(igUserId, FILE, null);
  const configured =
    raw?.provider === "zoho"
      ? !!(raw?.from && raw?.clientId && raw?.clientSecretEnc && raw?.refreshTokenEnc)
      : !!(raw?.from && raw?.passwordEnc);
  return {
    configured,
    from: raw?.from || "",
    fromName: raw?.fromName || "",
    provider: raw?.provider || "gmail",
    // El Client ID no es secreto (el secret y el refresh token si): el form
    // lo necesita para poder guardar cambios de nombre sin re-canjear codigo.
    clientId: raw?.clientId || "",
  };
}

export async function setEmailConfig(igUserId, data) {
  const current = loadJson(igUserId, FILE, {});
  const from = String(data.from || "").trim().slice(0, 160);
  if (!from || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(from)) {
    const err = new Error("Poné una dirección de correo válida.");
    err.status = 400;
    throw err;
  }

  const provider = ["gmail", "zoho"].includes(data.provider) ? data.provider : "gmail";
  const next = {
    from,
    fromName: String(data.fromName || "").slice(0, 120),
    provider,
  };

  if (provider === "zoho") {
    const clientId = String(data.clientId || "").trim().slice(0, 200);
    const clientSecret = String(data.clientSecret || "").trim().slice(0, 200);
    const grantCode = String(data.grantCode || "").trim().slice(0, 400);

    const sameClient = current.provider === "zoho" && current.clientId === clientId;
    // Sin code nuevo solo se puede editar nombre/correo sobre una conexion
    // ya hecha; cualquier cambio de credenciales exige canjear un code.
    if (grantCode) {
      if (!clientId || !clientSecret) {
        const err = new Error("Faltan el Client ID o el Client Secret del Self Client de Zoho.");
        err.status = 400;
        throw err;
      }
      const { refreshToken } = await exchangeGrantCode({ clientId, clientSecret, code: grantCode });
      next.clientId = clientId;
      next.clientSecretEnc = encrypt(clientSecret);
      next.refreshTokenEnc = encrypt(refreshToken);
    } else if (sameClient && current.refreshTokenEnc) {
      next.clientId = current.clientId;
      next.clientSecretEnc = current.clientSecretEnc;
      next.refreshTokenEnc = current.refreshTokenEnc;
    } else {
      const err = new Error("Falta el código de autorización de Zoho (se genera en api-console.zoho.com y vence en minutos).");
      err.status = 400;
      throw err;
    }
  } else {
    // La password solo se pisa si mandan una nueva: asi se puede editar el
    // nombre visible sin tener que volver a tipear la App Password.
    next.passwordEnc = current.provider === "zoho" ? null : current.passwordEnc || null;
    // Gmail muestra la App Password en grupos de 4 ("abcd efgh ijkl mnop")
    // y la gente la pega tal cual; los espacios no van.
    const password = String(data.password || "").replace(/\s/g, "");
    if (password) next.passwordEnc = encrypt(password);

    if (!next.passwordEnc) {
      const err = new Error("Falta la contraseña de aplicación de Gmail.");
      err.status = 400;
      throw err;
    }
  }

  saveJson(igUserId, FILE, next);
  return getEmailConfig(igUserId);
}

export function deleteEmailConfig(igUserId) {
  saveJson(igUserId, FILE, {});
  return getEmailConfig(igUserId);
}
