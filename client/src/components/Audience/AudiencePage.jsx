// Pagina "Audiencia": stat cards + demografia + mejores dias/horas + crecimiento + sentimiento.
import AudienceStatCards from "./AudienceStatCards.jsx";
import Demographics from "./Demographics.jsx";
import BestTimesSection from "./BestTimesSection.jsx";
import GrowthTrajectory from "../GrowthTrajectory.jsx";
import Sentiment from "../Sentiment.jsx";

function Section({ title, children }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white shadow-sm p-5 print-card">
      <h2 className="mb-3 text-lg font-bold text-slate-900">{title}</h2>
      {children}
    </section>
  );
}

export default function AudiencePage({ demographics, timing, growth, sentiment, followersCount, onAnalyzeSentiment, sentimenting, demo }) {
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-bold text-slate-900">👥 Audiencia</h2>
        <p className="text-sm text-slate-600">Conoce a tu audiencia y los mejores momentos para conectar.</p>
      </div>

      <AudienceStatCards demographics={demographics} followersCount={followersCount} growth={growth} />

      <Section title="🌎 Quiénes te siguen (demografía)">
        <Demographics demographics={demographics} />
      </Section>

      {timing && (
        <Section title="🗓️ Mejores días y horas para publicar">
          <BestTimesSection timing={timing} />
        </Section>
      )}

      {growth?.ok && (
        <Section title="📈 Crecimiento de seguidores">
          <GrowthTrajectory growth={growth} />
        </Section>
      )}

      <Section title="💬 Sentimiento de tus comentarios">
        <Sentiment sentiment={sentiment} onAnalyze={onAnalyzeSentiment} loading={sentimenting} demo={demo} />
      </Section>
    </div>
  );
}
