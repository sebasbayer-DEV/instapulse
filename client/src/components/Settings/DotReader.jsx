import { useEffect, useState } from "react";
import { apiFetch, apiUrl } from "../../lib/api.js";
import { tx } from "../../lib/i18n.js";

const endpoint = "/api/dot/v1/access";
async function request(method, signal) {
  const res = await apiFetch(endpoint, { method, signal, cache: "no-store" });
  if (!res.ok) throw Error();
  return res.json();
}

export default function DotReader() {
  const [state, setState] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    const ctrl = new AbortController();
    request("GET", ctrl.signal).then(setState).catch(() => {
      if (!ctrl.signal.aborted) setError(true);
    });
    return () => ctrl.abort();
  }, []);

  async function update(method) {
    if (method !== "GET" && state?.active && !window.confirm(tx(
      "La clave actual dejará de funcionar de inmediato. ¿Continuar?",
      "The current key will stop working immediately. Continue?"
    ))) return;
    setBusy(true);
    setCopied(false);
    setError(false);
    try { setState(await request(method)); }
    catch { setError(true); setState(null); }
    finally { setBusy(false); }
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-base font-extrabold text-slate-900">Dot · {tx("Acceso de solo lectura", "Read-only access")}</h2>
      <p className="mt-1 text-sm text-slate-600">{tx(
        "La clave permite consultar métricas, textos de las últimas 50 publicaciones y audiencia agregada de esta cuenta. Los datos se renuevan al actualizar el panel. La clave dura 90 días.",
        "The key grants access to metrics, captions for the latest 50 posts and aggregate audience data for this account. Refresh the dashboard to update the data. Keys expire after 90 days."
      )}</p>
      <p className="my-3 text-sm font-semibold" role="status">{error ? tx("No pudimos verificar el acceso.", "Could not verify access.") :
        !state ? tx("Consultando…", "Checking…") : state.active ? tx("Activo hasta el ", "Active until ") + new Date(state.expiresAt).toLocaleDateString() : tx("Inactivo", "Inactive")}</p>
      {state?.token && <div className="mb-4 rounded-xl bg-slate-50 p-3 text-sm">
        <p>{tx("Copia la clave ahora. Solo se muestra una vez. Guárdala como secreto Bearer en la integración, nunca en el chat.", "Copy this one-time key now. Store it as a Bearer secret in the integration, never in chat.")}</p>
        <input aria-label="Bearer" readOnly type="password" autoComplete="off" value={state.token} onFocus={e => e.target.select()} className="my-2 w-full rounded border p-2" />
        <button type="button" className="font-bold underline" onClick={async () => {
          try { await navigator.clipboard.writeText(state.token); setCopied(true); }
          catch { window.alert(tx("Selecciona el campo y copia manualmente.", "Select the field and copy manually.")); }
        }}>{copied ? tx("Clave copiada", "Key copied") : tx("Copiar clave", "Copy key")}</button>
        <button type="button" className="ml-4 underline" onClick={() => setState({ ...state, token: null })}>{tx("Ocultar", "Dismiss")}</button>
      </div>}
      <div className="flex flex-wrap items-center gap-4 text-sm font-bold">
        <button type="button" disabled={busy || (!state && !error)} onClick={() => update(error ? "GET" : "POST")} className="rounded-lg bg-slate-900 px-4 py-2 text-white disabled:opacity-50">
          {error ? tx("Reintentar", "Retry") : state?.active ? tx("Reemplazar clave", "Replace key") : tx("Crear clave", "Create key")}
        </button>
        {state?.active && <button type="button" disabled={busy} className="text-red-700" onClick={() => update("DELETE")}>{tx("Revocar acceso", "Revoke access")}</button>}
        <a href={apiUrl("/api/dot/v1/openapi.json")} target="_blank" rel="noreferrer" className="underline">{tx("Esquema OpenAPI", "OpenAPI schema")}</a>
      </div>
    </section>
  );
}
