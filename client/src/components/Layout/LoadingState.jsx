// Estado de carga: skeleton del layout de "Resumen" con shimmer + mensajes que van rotando.
import { useEffect, useState } from "react";

const MESSAGES = [
  "Descargando tus publicaciones…",
  "Calculando engagement e interacciones…",
  "Comparando con cuentas de tu tamaño…",
  "Detectando problemas y oportunidades…",
  "Preparando tu diagnóstico…",
];

function useCyclingMessage(messages, intervalMs = 1700) {
  const [i, setI] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setI((v) => (v + 1) % messages.length), intervalMs);
    return () => clearInterval(id);
  }, [messages, intervalMs]);
  return messages[i];
}

function Block({ className = "" }) {
  return <div className={`skeleton-shimmer rounded-2xl border border-slate-200 ${className}`} />;
}

export default function LoadingState() {
  const message = useCyclingMessage(MESSAGES);

  return (
    <div className="space-y-6">
      <div className="flex flex-col items-center justify-center gap-3 py-8">
        <div className="flex h-14 w-14 animate-bounce items-center justify-center rounded-2xl bg-accent/15 text-2xl">🔥</div>
        <p key={message} className="animate-fadein text-sm font-medium text-slate-600">
          {message}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-7">
        <Block className="h-64 lg:col-span-2" />
        <Block className="h-40" />
        <Block className="h-40" />
        <Block className="h-40" />
        <Block className="h-40" />
        <Block className="h-40" />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Block className="h-64 lg:col-span-2" />
        <Block className="h-64" />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Block className="h-56" />
        <Block className="h-56" />
        <Block className="h-56" />
      </div>
    </div>
  );
}
