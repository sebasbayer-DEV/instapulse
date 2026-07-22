// Badges de red social para el wizard de reportes. El proyecto no trae
// logos de marca (lucide-react no incluye Instagram/TikTok) y los reportes
// mezclan contenido de varias redes, asi que cada fuente necesita un
// glifo reconocible a simple vista en las tarjetas y el panel de fuentes.
import { Megaphone, Link2 } from "lucide-react";

function Badge({ size, className, style, children }) {
  return (
    <div
      className={`flex shrink-0 items-center justify-center rounded-lg ${className}`}
      style={{ width: size, height: size, ...style }}
    >
      {children}
    </div>
  );
}

export function InstagramMark({ size = 20, className = "" }) {
  return (
    <Badge
      size={size}
      className={className}
      style={{ background: "linear-gradient(135deg,#f9ce34 0%,#ee2a7b 55%,#6228d7 100%)" }}
    >
      <svg width={size * 0.56} height={size * 0.56} viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="18" height="18" rx="5.5" />
        <circle cx="12" cy="12" r="3.7" />
        <circle cx="17.3" cy="6.7" r="0.6" fill="white" stroke="none" />
      </svg>
    </Badge>
  );
}

export function TikTokMark({ size = 20, className = "" }) {
  return (
    <Badge size={size} className={`bg-slate-950 ${className}`}>
      <svg width={size * 0.52} height={size * 0.52} viewBox="0 0 24 24" fill="none">
        <path
          d="M16.6 3c.35 2.1 1.7 3.55 3.9 3.75v3.2c-1.45.1-2.75-.35-3.9-1.2v6.35c0 3.45-2.8 5.8-6 5.8-3.3 0-6.05-2.5-6.05-5.9 0-3.35 2.9-5.85 6.2-5.75.3 0 .6.03.9.08v3.3c-.3-.1-.6-.15-.9-.15-1.55 0-2.8 1.25-2.8 2.8 0 1.55 1.25 2.8 2.8 2.8 1.65 0 2.9-1.25 2.9-3V3h2.95Z"
          fill="white"
        />
      </svg>
    </Badge>
  );
}

export function FacebookMark({ size = 20, className = "" }) {
  return (
    <Badge size={size} className={`bg-[#1877F2] ${className}`}>
      <svg width={size * 0.46} height={size * 0.46} viewBox="0 0 24 24" fill="white">
        <path d="M15 8.5h2.5V5.2C17.1 5.1 15.9 5 14.6 5c-2.7 0-4.6 1.7-4.6 4.7v2.3H7v3.6h3v8.4h3.6v-8.4h3l.5-3.6h-3.5V10c0-1 .3-1.5 1.4-1.5Z" />
      </svg>
    </Badge>
  );
}

export function MetaAdsMark({ size = 20, className = "" }) {
  return (
    <Badge size={size} className={`bg-gradient-to-br from-blue-600 to-indigo-600 ${className}`}>
      <Megaphone size={size * 0.54} className="text-white" strokeWidth={2.2} />
    </Badge>
  );
}

export function ExternalLinkMark({ size = 20, className = "" }) {
  return (
    <Badge size={size} className={`bg-gradient-to-br from-slate-600 to-slate-800 ${className}`}>
      <Link2 size={size * 0.54} className="text-white" strokeWidth={2.2} />
    </Badge>
  );
}

/** Elige el badge correcto segun la red de un post externo (instagram/tiktok). */
export function NetworkMark({ network, size = 20, className = "" }) {
  if (network === "tiktok") return <TikTokMark size={size} className={className} />;
  return <InstagramMark size={size} className={className} />;
}
