// Icono + color por formato de contenido (Reels, Carrusel, Fotos, Historias...).
import { Clapperboard, GalleryHorizontal, Image, Video, CircleDot } from "lucide-react";

const ICONS = {
  Reels: Clapperboard,
  Carruseles: GalleryHorizontal,
  Fotos: Image,
  Historias: CircleDot,
  "Videos (feed)": Video,
  // Nombres en ingles (cuando el backend responde en ingles)
  Carousels: GalleryHorizontal,
  Photos: Image,
  Stories: CircleDot,
  "Feed videos": Video,
};

const PALETTE = [
  { bg: "bg-accent/15", text: "text-accent-light", solid: "#1e40af" },
  { bg: "bg-sky-500/15", text: "text-sky-600", solid: "#0284c7" },
  { bg: "bg-emerald-500/15", text: "text-emerald-600", solid: "#10b981" },
  { bg: "bg-amber-500/15", text: "text-amber-600", solid: "#f59e0b" },
  { bg: "bg-pink-500/15", text: "text-pink-600", solid: "#ec4899" },
];

function hashOf(str) {
  let h = 0;
  for (const ch of String(str)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

export function formatIcon(formato) {
  return ICONS[formato] || Image;
}

export function formatColor(formato) {
  return PALETTE[hashOf(formato) % PALETTE.length];
}
