// ============================================================
//  Config regional para el analisis de horarios.
//  Los timestamps de la Graph API vienen en UTC; los convertimos
//  a la zona de la audiencia para saber a que hora local publicas.
// ============================================================

// Zona horaria de la audiencia (la cuenta es de Colombia -> America/Bogota).
// Cambiala si tu audiencia principal esta en otro pais.
export const TIMEZONE = "America/Bogota";

// Franjas horarias (hora local) usadas para agrupar publicaciones.
export const HOUR_RANGES = [
  { id: "madrugada", label: "Madrugada", from: 0, to: 6 }, // 00:00-05:59
  { id: "manana", label: "Mañana", from: 6, to: 9 }, // 06:00-08:59
  { id: "media_manana", label: "Media mañana", from: 9, to: 12 },
  { id: "mediodia", label: "Mediodía", from: 12, to: 15 },
  { id: "tarde", label: "Tarde", from: 15, to: 18 },
  { id: "tarde_noche", label: "Tarde-noche", from: 18, to: 21 },
  { id: "noche", label: "Noche", from: 21, to: 24 }, // 21:00-23:59
];

// Palabras vacias (stopwords) en espanol para la extraccion de temas.
export const STOPWORDS_ES = new Set([
  "el","la","los","las","un","una","unos","unas","de","del","al","a","ante","bajo","con","contra","desde","en","entre","hacia","hasta","para","por","segun","sin","sobre","tras","y","o","u","e","ni","que","como","cual","cuando","donde","quien","porque","pues","si","no","se","su","sus","mi","mis","tu","tus","me","te","lo","le","les","nos","os","es","son","fue","ser","era","soy","eres","esta","este","esto","estos","estas","estan","estar","hay","he","has","ha","han","muy","mas","menos","tan","tanto","todo","toda","todos","todas","algo","alguien","algun","alguna","nada","cada","otro","otra","otros","otras","mismo","misma","tambien","solo","ya","aun","asi","bien","aqui","ahi","alli","hoy","ayer","manana","dia","dias","vez","veces","cosa","cosas","gente","hacer","hace","puede","pueden","tener","tiene","va","van","voy","vas","ver","dice","dijo","gran","buen","buena","bueno","mejor","peor","nuevo","nueva","ese","esa","esos","esas","aquel","del","con","sus","por","les","una","uno","ustedes","nosotros","ellos","ellas","usted","yo","tu","el","ella","les","te","os",
  "pero","sino","aunque","mientras","todavia","siempre","nunca","jamas","entonces","luego","ahora","despues","antes","cuanto","cuantos","cuanta","cuantas","desde","hacia","cerca","lejos","dentro","fuera","arriba","abajo","parte","partes","forma","manera","modo","tipo","tema","temas","dice","dicen","decir","hizo","hecho","estaba","estaban","seria","serian","habia","habian","fueron","estos","estas","cual","cuales"]);
