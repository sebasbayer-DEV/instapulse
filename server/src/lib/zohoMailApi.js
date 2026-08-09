// ============================================================
//  Envio de correo por la API HTTP de Zoho Mail (OAuth self-client).
//
//  Por que API y no SMTP: Railway bloquea el trafico SMTP saliente en los
//  planes Free/Trial/Hobby (solo Pro lo permite), asi que nodemailer nunca
//  llega a conectar desde produccion. La API de Zoho viaja por HTTPS
//  (puerto 443) como cualquier request, y el correo sale igual desde la
//  casilla real del usuario — queda en sus Enviados de Zoho.
//
//  Credenciales: el usuario crea un "Self Client" en api-console.zoho.com,
//  copia Client ID + Client Secret y genera un grant code de corta vida.
//  Al guardar, ese code se canjea UNA vez por un refresh token permanente;
//  de ahi en adelante cada envio pide un access token fresco (cacheado
//  ~50 min en memoria).
// ============================================================

const ACCOUNTS_BASE = "https://accounts.zoho.com";
const MAIL_BASE = "https://mail.zoho.com";

function httpErr(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

/** Canjea el grant code (vence en minutos) por el refresh token permanente. */
export async function exchangeGrantCode({ clientId, clientSecret, code }) {
  const params = new URLSearchParams({
    code,
    client_id: clientId,
    client_secret: clientSecret,
    grant_type: "authorization_code",
  });
  const res = await fetch(`${ACCOUNTS_BASE}/oauth/v2/token`, { method: "POST", body: params });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.error || !body.refresh_token) {
    throw httpErr(
      400,
      `Zoho rechazó el código de autorización (${body.error || "sin refresh token"}). ` +
        "Los códigos vencen en minutos: generá uno nuevo en api-console.zoho.com y guardá enseguida."
    );
  }
  return { refreshToken: body.refresh_token };
}

// Access tokens duran 1h; se cachean por refresh token para no pedir uno
// por cada envio. Cache en memoria: si el proceso se reinicia, se repide.
const tokenCache = new Map(); // refreshToken -> { token, expiresAt }
async function getAccessToken({ clientId, clientSecret, refreshToken }) {
  const hit = tokenCache.get(refreshToken);
  if (hit && hit.expiresAt > Date.now()) return hit.token;

  const params = new URLSearchParams({
    refresh_token: refreshToken,
    client_id: clientId,
    client_secret: clientSecret,
    grant_type: "refresh_token",
  });
  const res = await fetch(`${ACCOUNTS_BASE}/oauth/v2/token`, { method: "POST", body: params });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.error || !body.access_token) {
    throw httpErr(
      502,
      "La conexión con Zoho expiró o fue revocada. Volvé a conectar tu cuenta desde “Mi documentación” (generá un código nuevo)."
    );
  }
  tokenCache.set(refreshToken, { token: body.access_token, expiresAt: Date.now() + 50 * 60 * 1000 });
  return body.access_token;
}

// El accountId de Zoho Mail no cambia: se cachea junto al token.
const accountCache = new Map(); // refreshToken -> accountId
async function getAccountId(cfg, token) {
  const hit = accountCache.get(cfg.refreshToken);
  if (hit) return hit;

  const res = await fetch(`${MAIL_BASE}/api/accounts`, {
    headers: { Authorization: `Zoho-oauthtoken ${token}` },
  });
  const body = await res.json().catch(() => ({}));
  const accounts = Array.isArray(body.data) ? body.data : [];
  if (!res.ok || !accounts.length) {
    throw httpErr(
      502,
      "Zoho no devolvió ninguna casilla de correo para esa cuenta. Verificá que el correo tenga Zoho Mail activo y que el Self Client sea de la misma cuenta."
    );
  }
  // Si hay varias casillas, se prefiere la que coincide con el "from".
  const from = String(cfg.from || "").toLowerCase();
  const match =
    accounts.find((a) =>
      [a.primaryEmailAddress, a.mailboxAddress, ...(a.emailAddress || []).map((e) => e.mailId)]
        .filter(Boolean)
        .some((addr) => String(addr).toLowerCase() === from)
    ) || accounts[0];
  accountCache.set(cfg.refreshToken, match.accountId);
  return match.accountId;
}

/** Sube un adjunto y devuelve la referencia que espera el payload de envio. */
async function uploadAttachment(accountId, token, { filename, content }) {
  const res = await fetch(
    `${MAIL_BASE}/api/accounts/${accountId}/messages/attachments?fileName=${encodeURIComponent(filename)}`,
    {
      method: "POST",
      headers: { Authorization: `Zoho-oauthtoken ${token}`, "Content-Type": "application/octet-stream" },
      body: content,
    }
  );
  const body = await res.json().catch(() => ({}));
  const data = Array.isArray(body.data) ? body.data[0] : body.data;
  
  if (!res.ok || !data?.storeName) {
    const fullDetail = JSON.stringify(body, null, 2);
    const detail = body?.data?.[0]?.error || body?.status?.description || `HTTP ${res.status}`;
    console.error(`[Zoho adjuntos] ${filename}: ${detail}\nRespuesta completa: ${fullDetail}`);
    const err = new Error(`Zoho rechazó el adjunto "${filename}": ${detail}. Se omitirá en el envío.`);
    err.skipped = true;
    throw err;
  }
  console.log(`[Zoho adjuntos] ✓ Subido: ${filename}`);
  return { storeName: data.storeName, attachmentPath: data.attachmentPath, attachmentName: data.attachmentName };
}

/**
 * Manda un correo por la API de Zoho. attachments: [{ filename, content: Buffer }].
 * Devuelve { messageId, accepted } con la misma forma que el camino SMTP.
 */
export async function sendViaZohoApi(cfg, { to, cc, subject, text, attachments = [] }) {
  const token = await getAccessToken(cfg);
  const accountId = await getAccountId(cfg, token);

  const uploaded = [];
  const skipped = [];
  for (const a of attachments) {
    try {
      uploaded.push(await uploadAttachment(accountId, token, a));
    } catch (err) {
      // Un adjunto rechazado no tumba el envio: se omite y se reporta al usuario.
      skipped.push(a.filename);
      console.warn(`[Zoho adjuntos] Omitido: ${err.message}`);
    }
  }

  const res = await fetch(`${MAIL_BASE}/api/accounts/${accountId}/messages`, {
    method: "POST",
    headers: { Authorization: `Zoho-oauthtoken ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      fromAddress: cfg.from,
      toAddress: to,
      ...(cc ? { ccAddress: cc } : {}),
      subject,
      content: text,
      mailFormat: "plaintext",
      ...(uploaded.length ? { attachments: uploaded } : {}),
    }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body?.status?.code !== 200) {
    const detail = body?.data?.moreInfo || body?.status?.description || `HTTP ${res.status}`;
    throw httpErr(502, `Zoho no pudo enviar el correo: ${detail}`);
  }
  return { messageId: body?.data?.messageId || null, accepted: to.split(",").map((s) => s.trim()), skipped };
}
