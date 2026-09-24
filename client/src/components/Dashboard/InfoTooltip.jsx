// Icono "i" que muestra una explicacion corta al pasar el mouse o al tocar (mobile).
import { useState } from "react";
import { Info } from "lucide-react";
import { tx } from "../../lib/i18n.js";

export default function InfoTooltip({ text }) {
  const [open, setOpen] = useState(false);

  return (
    <span className="relative inline-flex">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        className="text-slate-500 transition hover:text-accent-light"
        aria-label={tx("Más información", "More info")}
      >
        <Info size={13} />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-30 sm:hidden" onClick={() => setOpen(false)} />
          <div className="absolute left-1/2 top-5 z-40 w-52 -translate-x-1/2 animate-fadein rounded-lg border border-slate-300 bg-slate-100 p-2.5 text-[11px] leading-snug text-slate-600 shadow-xl">
            {text}
          </div>
        </>
      )}
    </span>
  );
}
