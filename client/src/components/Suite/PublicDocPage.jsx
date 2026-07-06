// Pagina publica de documentos compartidos (/r/, /p/, /c/): carga el
// documento por su shareToken (sin auth) y lo renderiza a pantalla
// completa. Con ?print=1 dispara el dialogo de impresion (asi funciona
// el "Descargar PDF" desde la app: abre esta vista y el usuario guarda
// como PDF desde el navegador).
import { useEffect, useState } from "react";
import { Loader2, Printer } from "lucide-react";
import { fetchSharedDoc, acceptSharedProposal } from "../../lib/suiteApi.js";
import ReportView from "./ReportView.jsx";
import InvoiceView from "./InvoiceView.jsx";
import ProposalView from "./ProposalView.jsx";

export default function PublicDocPage({ token, autoPrint }) {
  const [state, setState] = useState({ loading: true, error: null, type: null, doc: null });

  useEffect(() => {
    fetchSharedDoc(token)
      .then(({ type, doc }) => setState({ loading: false, error: null, type, doc }))
      .catch((e) => setState({ loading: false, error: e.message, type: null, doc: null }));
  }, [token]);

  // Auto-print: espera un tick a que las imagenes/graficos pinten.
  useEffect(() => {
    if (autoPrint && state.doc) {
      const id = setTimeout(() => window.print(), 700);
      return () => clearTimeout(id);
    }
  }, [autoPrint, state.doc]);

  if (state.loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100">
        <Loader2 size={28} className="animate-spin text-slate-400" />
      </div>
    );
  }
  if (state.error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100 px-4">
        <div className="max-w-sm rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
          <div className="text-3xl">🔗</div>
          <p className="mt-2 text-sm font-semibold text-slate-900">Este enlace no está disponible</p>
          <p className="mt-1 text-xs text-slate-500">{state.error}</p>
        </div>
      </div>
    );
  }

  const { type, doc } = state;
  return (
    <div className="min-h-screen bg-slate-100 px-3 py-6 print:bg-white print:p-0">
      <div className="no-print mx-auto mb-4 flex w-full max-w-3xl items-center justify-end">
        <button
          onClick={() => window.print()}
          className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
        >
          <Printer size={15} /> Descargar PDF
        </button>
      </div>
      {type === "report" && <ReportView report={doc} />}
      {type === "invoice" && <InvoiceView invoice={doc} />}
      {type === "proposal" && (
        <ProposalView proposal={doc} onAccept={(pkgName) => acceptSharedProposal(token, pkgName)} />
      )}
    </div>
  );
}
