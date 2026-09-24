import { useState, useRef } from "react";
import { Check, Loader2, Send, Info, Edit2 } from "lucide-react";
import { saveEmailConfig, sendTestEmail } from "../../lib/suiteApi.js";
import { tx } from "../../lib/i18n.js";

const inputCls = "rounded-lg border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm";

// Scope exacto que necesita el Self Client de Zoho para poder enviar.
const ZOHO_SCOPE = "ZohoMail.messages.CREATE,ZohoMail.accounts.READ";

export default function EmailConfigForm({ initial, onSaved }) {
  const [f, setF] = useState({
    from: initial?.from || "",
    fromName: initial?.fromName || "",
    password: "",
    provider: initial?.provider || "gmail",
    clientId: initial?.clientId || "",
    clientSecret: "",
    grantCode: "",
  });
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(null);
  const [ok, setOk] = useState(null);
  const [help, setHelp] = useState(false);
  const [editingCreds, setEditingCreds] = useState(false);
  const passwordInputRef = useRef(null);
  const set = (k, v) => {
    setF({ ...f, [k]: v });
    setOk(null);
  };
  const startEditCreds = () => {
    setEditingCreds(true);
    setTimeout(() => passwordInputRef.current?.focus(), 0);
  };

  // La credencial guardada corresponde al proveedor guardado: si cambia de
  // pestana, tiene que cargar la credencial del otro proveedor si o si.
  const configuredForProvider = initial?.configured && initial?.provider === f.provider;
  const showCredFields = !configuredForProvider || editingCreds;

  const canSave =
    f.from.trim() &&
    (f.provider === "gmail"
      ? configuredForProvider || f.password.trim()
      : (configuredForProvider && !editingCreds) || (f.clientId.trim() && f.clientSecret.trim() && f.grantCode.trim()));

  const save = async () => {
    setBusy("save");
    setError(null);
    setOk(null);
    try {
      onSaved(await saveEmailConfig(f));
      setF({ ...f, password: "", clientSecret: "", grantCode: "" });
      setEditingCreds(false);
      setOk(tx("Configuración guardada.", "Settings saved."));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(null);
    }
  };

  const test = async () => {
    setBusy("test");
    setError(null);
    setOk(null);
    try {
      const to = await sendTestEmail();
      setOk(tx(`Correo de prueba enviado a ${to}. Revisá tu bandeja.`, `Test email sent to ${to}. Check your inbox.`));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-extrabold text-slate-900">{tx("Envío de correo", "Email sending")}</h3>
        {initial?.configured && (
          <span className="flex items-center gap-1 rounded-full bg-sana/15 px-2 py-0.5 text-[11px] font-bold text-sana">
            <Check size={11} /> {tx("Configurado", "Configured")}
          </span>
        )}
      </div>
      <p className="mt-1 text-sm text-slate-600">
        {tx("Para mandar las cuentas de cobro desde la app. Salen desde tu propio correo, así el cliente te responde a vos.", "To send invoices from the app. They go out from your own email, so the client replies to you.")}
      </p>

      <div className="mt-4 flex gap-1 rounded-xl bg-slate-100 p-1">
        <button
          onClick={() => set("provider", "gmail")}
          className={f.provider === "gmail" ? "flex-1 rounded-lg px-4 py-2 text-sm font-bold transition bg-white text-slate-900 shadow-sm" : "flex-1 rounded-lg px-4 py-2 text-sm font-bold transition text-slate-500 hover:text-slate-700"}
        >
          Gmail
        </button>
        <button
          onClick={() => set("provider", "zoho")}
          className={f.provider === "zoho" ? "flex-1 rounded-lg px-4 py-2 text-sm font-bold transition bg-white text-slate-900 shadow-sm" : "flex-1 rounded-lg px-4 py-2 text-sm font-bold transition text-slate-500 hover:text-slate-700"}
        >
          Zoho Mail
        </button>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <input
          value={f.from}
          onChange={(e) => set("from", e.target.value)}
          placeholder={f.provider === "gmail" ? tx("Tu Gmail (ej. vos@gmail.com)", "Your Gmail (e.g. you@gmail.com)") : tx("Tu correo Zoho (ej. vos@tudominio.com)", "Your Zoho email (e.g. you@yourdomain.com)")}
          className={inputCls}
        />
        <input
          value={f.fromName}
          onChange={(e) => set("fromName", e.target.value)}
          placeholder={tx("Nombre visible (ej. Sebastian Bayer)", "Display name (e.g. Sebastian Bayer)")}
          className={inputCls}
        />

        {/* Credenciales ya cargadas: bloque colapsado con lápiz para editar */}
        {!showCredFields && (
          <div className="flex items-center gap-2 sm:col-span-2">
            <div className="flex flex-1 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-500">
              <Check size={14} className="text-sana" />
              {f.provider === "gmail" ? tx("Contraseña guardada (••••••••)", "Password saved (••••••••)") : tx("Cuenta conectada con Zoho", "Account connected with Zoho")}
            </div>
            <button
              onClick={startEditCreds}
              className="rounded-lg bg-accent/10 p-2.5 text-accent hover:bg-accent/20 transition"
              title={f.provider === "gmail" ? tx("Cambiar contraseña", "Change password") : tx("Cambiar credenciales", "Change credentials")}
            >
              <Edit2 size={16} />
            </button>
          </div>
        )}

        {showCredFields && f.provider === "gmail" && (
          <input
            ref={passwordInputRef}
            type="password"
            value={f.password}
            onChange={(e) => set("password", e.target.value)}
            autoComplete="new-password"
            placeholder={tx("Contraseña de aplicación de Gmail", "Gmail app password")}
            className={`${inputCls} sm:col-span-2`}
          />
        )}

        {showCredFields && f.provider === "zoho" && (
          <>
            <input
              ref={passwordInputRef}
              value={f.clientId}
              onChange={(e) => set("clientId", e.target.value)}
              placeholder={tx("Client ID del Self Client", "Self Client Client ID")}
              className={inputCls}
            />
            <input
              type="password"
              value={f.clientSecret}
              onChange={(e) => set("clientSecret", e.target.value)}
              autoComplete="new-password"
              placeholder="Client Secret"
              className={inputCls}
            />
            <input
              value={f.grantCode}
              onChange={(e) => set("grantCode", e.target.value)}
              placeholder={tx("Código de autorización (vence en minutos: guardá enseguida)", "Authorization code (expires in minutes: save right away)")}
              className={`${inputCls} sm:col-span-2`}
            />
          </>
        )}
      </div>

      <button
        onClick={() => setHelp(!help)}
        className="mt-2 flex items-center gap-1 text-xs font-semibold text-accent-light hover:underline"
      >
        <Info size={12} /> {tx("Instrucciones", "Instructions")}
      </button>
      {help && (
        <ol className="mt-2 list-decimal space-y-1 rounded-xl bg-slate-50 p-4 pl-8 text-xs leading-relaxed text-slate-600">
          {f.provider === "gmail" ? (
            <>
              <li>{tx("Ve a myaccount.google.com/security y activa la verificación en 2 pasos", "Go to myaccount.google.com/security and turn on 2-Step Verification")}</li>
              <li>{tx("Ve a myaccount.google.com/apppasswords", "Go to myaccount.google.com/apppasswords")}</li>
              <li>{tx("Escribe un nombre (ej. Creator Pulse) y crea la contraseña", "Type a name (e.g. Creator Pulse) and create the password")}</li>
              <li>{tx("Copia los 16 caracteres y pégalos acá arriba", "Copy the 16 characters and paste them above")}</li>
            </>
          ) : (
            <>
              <li>{tx("Entrá a", "Go to")} <b>api-console.zoho.com</b> {tx("con tu cuenta de Zoho", "with your Zoho account")}</li>
              <li>{tx("Tocá", "Click")} <b>Add Client</b> → {tx("elegí", "choose")} <b>Self Client</b> → Create</li>
              <li>{tx("Copiá el", "Copy the")} <b>Client ID</b> {tx("y el", "and the")} <b>Client Secret</b> {tx("y pegalos acá arriba", "and paste them above")}</li>
              <li>
                {tx("En la pestaña", "In the")} <b>Generate Code</b> {tx("pegá este scope:", "tab, paste this scope:")}{" "}
                <code className="rounded bg-white px-1 py-0.5 text-[10px]">{ZOHO_SCOPE}</code>
                {tx(", elegí duración 10 minutos y tocá Create", ", choose a 10-minute duration and click Create")}
              </li>
              <li>{tx("Copiá el código generado, pegalo acá arriba y guardá enseguida (vence en minutos)", "Copy the generated code, paste it above and save right away (it expires in minutes)")}</li>
            </>
          )}
        </ol>
      )}

      {error && <p className="mt-2 text-sm text-quemada">⚠️ {error}</p>}
      {ok && <p className="mt-2 text-sm font-semibold text-sana">✅ {ok}</p>}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          onClick={save}
          disabled={busy !== null || !canSave}
          className="rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:bg-accent-dark disabled:opacity-40"
        >
          {busy === "save" ? tx("Guardando...", "Saving...") : tx("Guardar", "Save")}
        </button>
        {initial?.configured && (
          <button
            onClick={test}
            disabled={busy !== null}
            className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            {busy === "test" ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />} {tx("Enviar prueba", "Send test")}
          </button>
        )}
      </div>
      <p className="mt-3 text-[10px] leading-relaxed text-slate-400">
        {tx(
          "Las credenciales se guardan cifradas en tu servidor y nunca se muestran de vuelta. Como el servidor tiene que usarlas para enviar, puede descifrarlas: es el mismo modelo de cualquier app que manda correo por vos. Podés revocarlas cuando quieras desde tu cuenta de Gmail o Zoho.",
          "Credentials are stored encrypted on your server and are never shown back. Since the server has to use them to send, it can decrypt them: it's the same model as any app that sends email on your behalf. You can revoke them anytime from your Gmail or Zoho account."
        )}
      </p>
    </div>
  );
}
