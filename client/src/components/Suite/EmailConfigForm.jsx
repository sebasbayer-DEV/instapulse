import { useState, useRef } from "react";
import { Check, Loader2, Send, Info, Edit2 } from "lucide-react";
import { saveEmailConfig, sendTestEmail } from "../../lib/suiteApi.js";

const inputCls = "rounded-lg border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm";

export default function EmailConfigForm({ initial, onSaved }) {
  const [f, setF] = useState({
    from: initial?.from || "",
    fromName: initial?.fromName || "",
    password: "",
    provider: initial?.provider || "gmail",
  });
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(null);
  const [ok, setOk] = useState(null);
  const [help, setHelp] = useState(false);
  const [editingPassword, setEditingPassword] = useState(false);
  const passwordInputRef = useRef(null);
  const set = (k, v) => {
    setF({ ...f, [k]: v });
    setOk(null);
  };
  const startEditPassword = () => {
    setEditingPassword(true);
    set("password", "");
    setTimeout(() => passwordInputRef.current?.focus(), 0);
  };

  const save = async () => {
    setBusy("save");
    setError(null);
    setOk(null);
    try {
      onSaved(await saveEmailConfig(f));
      setF({ ...f, password: "" });
      setEditingPassword(false);
      setOk("Configuracion guardada.");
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
      setOk(`Correo de prueba enviado a ${await sendTestEmail()}. Revisa tu bandeja.`);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-extrabold text-slate-900">Envio de correo</h3>
        {initial?.configured && (
          <span className="flex items-center gap-1 rounded-full bg-sana/15 px-2 py-0.5 text-[11px] font-bold text-sana">
            <Check size={11} /> Configurado
          </span>
        )}
      </div>
      <p className="mt-1 text-sm text-slate-600">
        Para mandar las cuentas de cobro desde la app. Salen desde tu propio correo, asi el cliente te responde a vos.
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
          placeholder={f.provider === "gmail" ? "Tu Gmail (ej. vos@gmail.com)" : "Tu correo Zoho (ej. vos@zoho.com)"}
          className={inputCls}
        />
        <input
          value={f.fromName}
          onChange={(e) => set("fromName", e.target.value)}
          placeholder="Nombre visible (ej. Sebastian Bayer)"
          className={inputCls}
        />
        <div className="relative sm:col-span-2">
          {initial?.configured && !editingPassword && !f.password ? (
            <div className="flex items-center gap-2">
              <input
                type="password"
                value="••••••••"
                disabled
                className={`${inputCls} flex-1`}
              />
              <button
                onClick={startEditPassword}
                className="rounded-lg bg-accent/10 p-2.5 text-accent hover:bg-accent/20 transition"
                title="Editar contraseña"
              >
                <Edit2 size={16} />
              </button>
            </div>
          ) : (
            <input
              ref={passwordInputRef}
              type="password"
              value={f.password}
              onChange={(e) => set("password", e.target.value)}
              autoComplete="new-password"
              placeholder={`Contrasena de aplicacion de ${f.provider === "gmail" ? "Gmail" : "Zoho"}`}
              className={`${inputCls} w-full`}
            />
          )}
        </div>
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
              <li>Ve a myaccount.google.com/security y activa la verificacion en 2 pasos</li>
              <li>Ve a myaccount.google.com/apppasswords</li>
              <li>Escribe un nombre (ej. InstaPulse) y crea la contrasena</li>
              <li>Copia los 16 caracteres y pegalos aca arriba</li>
            </>
          ) : (
            <>
              <li>Ve a accounts.zoho.com/home#security y activa la verificacion en dos pasos</li>
              <li>Ve a accounts.zoho.com/home#security/app_password</li>
              <li>Escribe un nombre (ej. InstaPulse) y genera la contrasena</li>
              <li>Copia la contrasena y pegala aca arriba</li>
            </>
          )}
        </ol>
      )}

      {error && <p className="mt-2 text-sm text-quemada">⚠️ {error}</p>}
      {ok && <p className="mt-2 text-sm font-semibold text-sana">✅ {ok}</p>}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          onClick={save}
          disabled={busy !== null || !f.from.trim() || (!initial?.configured && !f.password.trim())}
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
        La contrasena se guarda cifrada en tu servidor y nunca se muestra de vuelta. Como el servidor tiene que usarla para enviar,
        puede descifrarla: es el mismo modelo de cualquier app que manda correo por vos. Podes revocarla cuando quieras desde tu cuenta de Gmail.
      </p>
    </div>
  );
}
