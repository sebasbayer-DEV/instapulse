// Pagina publica de documentos compartidos (/r/, /p/, /c/): carga el
// documento por su shareToken (sin auth) y lo renderiza a pantalla
// completa. Con ?print=1 dispara el dialogo de impresion (asi funciona
// el "Descargar PDF" desde la app: abre esta vista y el usuario guarda
// como PDF desde el navegador).
import { useEffect, useRef, useState } from "react";
import { Loader2, Printer, Camera } from "lucide-react";
import { fetchSharedDoc, acceptSharedProposal } from "../../lib/suiteApi.js";
import { captureDocAsJpg } from "../../lib/captureImage.js";
import { printSinglePage } from "../../lib/printSinglePage.js";
import ReportView from "./ReportView.jsx";
import OnePagerView from "./OnePagerView.jsx";
import InvoiceView from "./InvoiceView.jsx";
import ProposalView from "./ProposalView.jsx";
import { tx } from "../../lib/i18n.js";

export default function PublicDocPage({ token, autoPrint }) {
  const [state, setState] = useState({ loading: true, error: null, type: null, doc: null });
  const [capturing, setCapturing] = useState(false);
  const docRef = useRef(null);

  const handleCapture = async () => {
    if (!docRef.current) return;
    setCapturing(true);
    try {
      await captureDocAsJpg(docRef.current, state.doc?.name || state.doc?.client || tx("informe", "report"));
    } finally {
      setCapturing(false);
    }
  };

  useEffect(() => {
    fetchSharedDoc(token)
      .then(({ type, doc }) => setState({ loading: false, error: null, type, doc }))
      .catch((e) => setState({ loading: false, error: e.message, type: null, doc: null }));
  }, [token]);

  // Auto-print: espera a que las imagenes (portadas, miniaturas de
  // creadores) terminen de cargar antes de imprimir — un timeout fijo
  // dispara el dialogo con imagenes a medio pintar, lo que deja el PDF
  // con huecos o corta contenido al calcular mal el salto de pagina.
  // Tope de 4s por si alguna imagen nunca resuelve (URL vencida/bloqueada).
  useEffect(() => {
    if (!autoPrint || !state.doc) return;
    const pending = Array.from(document.images).filter((img) => !img.complete);
    if (pending.length === 0) {
      const id = setTimeout(() => printSinglePage(), 150);
      return () => clearTimeout(id);
    }
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      printSinglePage();
    };
    const timeout = setTimeout(finish, 4000);
    let remaining = pending.length;
    const onSettle = () => {
      remaining -= 1;
      if (remaining <= 0) {
        clearTimeout(timeout);
        finish();
      }
    };
    pending.forEach((img) => {
      img.addEventListener("load", onSettle, { once: true });
      img.addEventListener("error", onSettle, { once: true });
    });
    return () => {
      clearTimeout(timeout);
      pending.forEach((img) => {
        img.removeEventListener("load", onSettle);
        img.removeEventListener("error", onSettle);
      });
    };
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
          <p className="mt-2 text-sm font-semibold text-slate-900">{tx("Este enlace no está disponible", "This link is not available")}</p>
          <p className="mt-1 text-xs text-slate-500">{state.error}</p>
        </div>
      </div>
    );
  }

  const { type, doc } = state;
  return (
    <div className="min-h-screen bg-slate-100 px-3 py-6 print:bg-white print:p-0">
      <div className="no-print mx-auto mb-4 flex w-full max-w-3xl items-center justify-end gap-2">
        <button
          onClick={handleCapture}
          disabled={capturing}
          className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-40"
          title={tx("Descarga una foto JPG del informe — más rápida que el PDF", "Download a JPG image of the report — faster than the PDF")}
        >
          {capturing ? <Loader2 size={15} className="animate-spin" /> : <Camera size={15} />}
          {tx("Capturar informe", "Capture report")}
        </button>
        <button
          onClick={printSinglePage}
          className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
        >
          <Printer size={15} /> {tx("Descargar PDF", "Download PDF")}
        </button>
      </div>
      <div ref={docRef}>
        {type === "report" && (doc.type === "onepager" ? <OnePagerView report={doc} /> : <ReportView report={doc} />)}
        {type === "invoice" && <InvoiceView invoice={doc} />}
        {type === "proposal" && (
          <ProposalView proposal={doc} onAccept={(pkgName) => acceptSharedProposal(token, pkgName)} />
        )}
      </div>
    </div>
  );
}
