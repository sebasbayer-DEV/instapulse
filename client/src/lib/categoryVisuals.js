// Icono + color deterministicos para categorias generadas dinamicamente por la IA
// (los nombres/ids no son un enum fijo, asi que mapeamos por palabras clave y,
// si no hay match, ciclamos una paleta segun el id para que sea estable).
import {
  Plane,
  User,
  Trophy,
  Landmark,
  MessageCircle,
  Camera,
  Lightbulb,
  Laugh,
  Cpu,
  Utensils,
  Music,
  Heart,
  Briefcase,
  Hash,
} from "lucide-react";

const KEYWORD_ICONS = [
  { test: /viaj|travel|trip/i, icon: Plane },
  { test: /vida personal|personal|lifestyle/i, icon: User },
  { test: /futbol|deporte|mundial|f[uú]tbol|sport|soccer|football|world cup/i, icon: Trophy },
  { test: /politic|elecci[oó]n|election/i, icon: Landmark },
  { test: /opini[oó]n|reflexi[oó]n|reflection/i, icon: MessageCircle },
  { test: /c[aá]mara|backstage|detr[aá]s|camera|behind/i, icon: Camera },
  { test: /tip|consejo|advice/i, icon: Lightbulb },
  { test: /humor|comedia|comedy|funny/i, icon: Laugh },
  { test: /tecnolog|inteligencia artificial|\bia\b|tech|artificial intelligence|\bai\b/i, icon: Cpu },
  { test: /comida|gastro|food/i, icon: Utensils },
  { test: /m[uú]sica|music/i, icon: Music },
  { test: /amor|relaci[oó]n|pareja|love|relationship|dating/i, icon: Heart },
  { test: /trabajo|negocio|emprend|work|business|entrepreneur/i, icon: Briefcase },
];

const PALETTE = [
  { bg: "bg-sky-500/15", text: "text-sky-600" },
  { bg: "bg-emerald-500/15", text: "text-emerald-600" },
  { bg: "bg-blue-500/15", text: "text-blue-600" },
  { bg: "bg-amber-500/15", text: "text-amber-600" },
  { bg: "bg-teal-500/15", text: "text-teal-600" },
  { bg: "bg-pink-500/15", text: "text-pink-600" },
  { bg: "bg-yellow-500/15", text: "text-yellow-700" },
  { bg: "bg-red-500/15", text: "text-red-600" },
  { bg: "bg-violet-500/15", text: "text-violet-600" },
];

function hashOf(str) {
  let h = 0;
  for (const ch of String(str)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

export function categoryIcon(nombre = "") {
  const found = KEYWORD_ICONS.find((k) => k.test.test(nombre));
  return found ? found.icon : Hash;
}

export function categoryColor(id) {
  return PALETTE[hashOf(id) % PALETTE.length];
}
