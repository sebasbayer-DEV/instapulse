import { useState, useRef } from "react";
import { Check, Loader2, Send, Info, Edit2 } from "lucide-react";
import { saveEmailConfig, sendTestEmail } from "../../lib/suiteApi.js";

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
      setOk("Configuración guardada.");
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
      setOk(`Correo de prueba enviado a ${await sendTestEmail()}. Revisá tu bandeja.`);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-extrabold text-slate-900">Envío de correo</h3>
        {initial?.configured && (
          <span className="flex items-center gap-1 rounded-full bg-sana/15 px-2 py-0.5 text-[11px] font-bold text-sana">
            <Check size={11} /> Configurado
          </span>
        )}
      </div>
      <p className="mt-1 text-sm text-slate-600">
        Para mandar las cuentas de cobro desde la app. Salen desde tu propio correo, así el cliente te responde a vos.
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
          placeholder={f.provider === "gmail" ? "Tu Gmail (ej. vos@gmail.com)" : "Tu correo Zoho (ej. vos@tudominio.com)"}
          className={inputCls}
        />
        <input
          value={f.fromName}
          onChange={(e) => set("fromName", e.target.value)}
          placeholder="Nombre visible (ej. Sebastian Bayer)"
          className={inputCls}
        />

        {/* Credenciales ya cargadas: bloque colapsado con lápiz para editar */}
        {!showCredFields && (
          <div className="flex items-center gap-2 sm:col-span-2">
            <div className="flex flex-1 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-500">
              <Check size={14} className="text-sana" />
              {f.provider === "gmail" ? "Contraseña guardada (••••••••)" : "Cuenta conectada con Zoho"}
            </div>
            <button
              onClick={startEditCreds}
              className="rounded-lg bg-accent/10 p-2.5 text-accent hover:bg-accent/20 transition"
              title={f.provider === "gmail" ? "Cambiar contraseña" : "Cambiar credenciales"}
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
            placeholder="Contraseña de aplicación de Gmail"
            className={`${inputCls} sm:col-span-2`}
          />
        )}

        {showCredFields && f.provider === "zoho" && (
          <>
            <input
              ref={passwordInputRef}
              value={f.clientId}
              onChange={(e) => set("clientId", e.target.value)}
              placeholder="Client ID del Self Client"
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
              placeholder="Código de autorización (vence en minutos: guardá enseguida)"
              className={`${inputCls} sm:col-span-2`}
            />
          </>
        )}
      </div>

      <button
        onClick={() => setHelp(!help)}
        className="mt-2 flex items-center gap-1 text-xs font-semibold text-accent-light hover:underline"
      >
        <Info size={12} /> Instrucciones
      </button>
      {help && (
        <ol className="mt-2 list-decimal space-y-1 rounded-xl bg-slate-50 p-4 pl-8 text-xs leading-relaxed text-slate-600">
          {f.provider === "gmail" ? (
            <>
              <li>Ve a myaccount.google.com/security y activa la verificación en 2 pasos</li>
              <li>Ve a myaccount.google.com/apppasswords</li>
              <li>Escribe un nombre (ej. Creator Pulse) y crea la contraseña</li>
              <li>Copia los 16 caracteres y pégalos acá arriba</li>
            </>
          ) : (
            <>
              <li>Entrá a <b>api-console.zoho.com</b> con tu cuenta de Zoho</li>
              <li>Tocá <b>Add Client</b> → elegí <b>Self Client</b> → Create</li>
              <li>Copiá el <b>Client ID</b> y el <b>Client Secret</b> y pegalos acá arriba</li>
              <li>
                En la pestaña <b>Generate Code</b> pegá este scope:{" "}
                <code className="rounded bg-white px-1 py-0.5 text-[10px]">{ZOHO_SCOPE}</code>, elegí duración 10
                minutos y tocá Create
              </li>
              <li>Copiá el código generado, pegalo acá arriba y guardá enseguida (vence en minutos)</li>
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
          {busy === "save" ? "Guardando..." : "Guardar"}
        </button>
        {initial?.configured && (
          <button
            onClick={test}
            disabled={busy !== null}
            className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            {busy === "test" ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />} Enviar prueba
          </button>
        )}
      </div>
      <p className="mt-3 text-[10px] leading-relaxed text-slate-400">
        Las credenciales se guardan cifradas en tu servidor y nunca se muestran de vuelta. Como el servidor tiene que
        usarlas para enviar, puede descifrarlas: es el mismo modelo de cualquier app que manda correo por vos. Podés
        revocarlas cuando quieras desde tu cuenta de Gmail o Zoho.
      </p>
    </div>
  );
}
