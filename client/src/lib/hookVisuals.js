// Icono + color deterministicos para tipos de hook generados dinamicamente por
// la IA (mismo enfoque que categoryVisuals.js, palabras clave + paleta ciclica).
import { Heart, HelpCircle, Zap, Sparkles, Eye, MousePointerClick, Quote, AlertTriangle, Anchor } from "lucide-react";

const KEYWORD_ICONS = [
  { test: /historia|personal|an[eé]cdota|story|anecdote/i, icon: Heart },
  { test: /pregunta|question/i, icon: HelpCircle },
  { test: /afirmaci[oó]n|polémic|intrigante|bold|statement|claim/i, icon: Zap },
  { test: /sorprend|dato|hecho|surpris|fact|stat/i, icon: Sparkles },
  { test: /negaci[oó]n|intriga|nadie|nunca|negation|intrigu|nobody|never/i, icon: Eye },
  { test: /acci[oó]n|cta|llamado|call to action|action/i, icon: MousePointerClick },
  { test: /cita|frase|quote/i, icon: Quote },
  { test: /polémic|controver|alerta|warning/i, icon: AlertTriangle },
];

const PALETTE = [
  { bg: "bg-violet-500/15", text: "text-violet-600", solid: "#7c3aed" },
  { bg: "bg-sky-500/15", text: "text-sky-600", solid: "#0284c7" },
  { bg: "bg-emerald-500/15", text: "text-emerald-600", solid: "#10b981" },
  { bg: "bg-amber-500/15", text: "text-amber-600", solid: "#f59e0b" },
  { bg: "bg-pink-500/15", text: "text-pink-600", solid: "#ec4899" },
  { bg: "bg-slate-500/15", text: "text-slate-600", solid: "#64748b" },
];

function hashOf(str) {
  let h = 0;
  for (const ch of String(str)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

export function hookIcon(nombre = "") {
  const found = KEYWORD_ICONS.find((k) => k.test.test(nombre));
  return found ? found.icon : Anchor;
}

export function hookColor(id) {
  return PALETTE[hashOf(id) % PALETTE.length];
}
