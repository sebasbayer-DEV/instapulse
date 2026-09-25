// Paginas legales publicas: /privacidad, /terminos y /eliminar-datos.
// Meta las exige (URL de politica de privacidad, de terminos y de
// instrucciones de eliminacion de datos) para aprobar el acceso avanzado
// de la app; tambien las enlaza el pie del login. Se ven sin sesion.
import LangToggle from "../Shared/LangToggle.jsx";
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import monograma from "../../assets/monograma.png";
import { appUrl } from "../../lib/basePath.js";
import { getStoredAuth, clearStoredAuth } from "../../lib/auth.js";
import { deleteMyData, getDeletionStatus } from "../../lib/api.js";
import { tx, getLang, locale } from "../../lib/i18n.js";

const RESPONSABLE = "Sebastian Bayer Cano";
const CONTACTO = "hola@sebasbayer.com";
const ACTUALIZADO = () => tx("24 de septiembre de 2026", "September 24, 2026");

function Section({ title, children }) {
  return (
    <section className="mt-8">
      <h2 className="text-lg font-bold text-carbon">{title}</h2>
      <div className="mt-2 space-y-3 text-[15px] leading-relaxed text-slate-700">{children}</div>
    </section>
  );
}

function List({ items }) {
  return (
    <ul className="list-disc space-y-1.5 pl-5">
      {items.map((it, i) => (
        <li key={i}>{it}</li>
      ))}
    </ul>
  );
}

const Mail = () => (
  <a href={`mailto:${CONTACTO}`} className="font-medium text-ambar-dark underline">
    {CONTACTO}
  </a>
);

function Privacidad() {
  if (getLang() === "en") return <PrivacyEn />;
  return (
    <>
      <p>
        Creator Pulse es una herramienta de análisis de cuentas profesionales de Instagram operada por {RESPONSABLE} (“nosotros”), con domicilio en
        Colombia. Esta política explica qué datos usamos, para qué y cómo puedes eliminarlos. Aplica a la web de Creator Pulse y a su inicio de
        sesión con Facebook.
      </p>

      <Section title="1. Qué datos recibimos">
        <p>Cuando inicias sesión con Facebook y autorizas a Creator Pulse, Meta nos entrega, solo para las cuentas que tú eliges:</p>
        <List
          items={[
            "Tu lista de páginas de Facebook y la cuenta de Instagram profesional vinculada a cada una (nombre e identificador).",
            "Datos del perfil de Instagram: nombre de usuario, foto, número de seguidores y de publicaciones.",
            "Tus publicaciones y reels, y las publicaciones en las que te etiquetan: texto, fecha, enlace al contenido y métricas (alcance, reproducciones, me gusta, comentarios, guardados, compartidos).",
            "Estadísticas de la cuenta y de tu audiencia en forma agregada (por ejemplo, edades, ciudades y horas de actividad). No recibimos datos individuales de tus seguidores.",
            "Los comentarios de tus publicaciones (texto, fecha y me gusta, sin el nombre de quien comenta), para analizar el sentimiento de tu comunidad. Solo los leemos: Creator Pulse no publica, responde, oculta ni borra comentarios.",
            "Los portafolios comerciales a los que tienes acceso, únicamente para encontrar la página vinculada a tu Instagram.",
          ]}
        />
        <p>Además, guardamos lo que tú mismo creas dentro de Creator Pulse: notas, planificador, reportes, propuestas, cuentas de cobro y ajustes de marca.</p>
      </Section>

      <Section title="2. Para qué los usamos">
        <List
          items={[
            "Mostrarte tu diagnóstico: qué contenido funciona, a qué hora publicar, cómo crece tu cuenta y qué opina tu comunidad.",
            "Generar con inteligencia artificial análisis, ideas y planes de contenido a partir de tus propias métricas.",
            "Armar reportes, propuestas y cuentas de cobro que tú decides compartir.",
          ]}
        />
        <p>
          No vendemos tus datos, no los usamos para publicidad, no los compartimos con terceros para sus propios fines y no los usamos para
          entrenar modelos de inteligencia artificial.
        </p>
      </Section>

      <Section title="3. Tu token de acceso">
        <p>
          El token que Meta entrega al iniciar sesión se guarda solo en tu navegador y viaja con cada consulta. Nuestro servidor no lo almacena.
          Al cerrar sesión se borra de tu navegador, y puedes revocarlo cuando quieras desde Facebook, en Configuración → Integraciones comerciales.
        </p>
      </Section>

      <Section title="4. Con quién se procesan">
        <p>Usamos estos proveedores únicamente para prestar el servicio, bajo sus propias obligaciones de confidencialidad:</p>
        <List
          items={[
            "Railway (Estados Unidos): servidores donde corre Creator Pulse y se guardan los datos de tu cuenta.",
            "OpenAI (Estados Unidos): genera los análisis, ideas y textos con inteligencia artificial a partir de tus métricas y publicaciones.",
            "Deepgram (Estados Unidos): transcribe el audio de tus reels cuando lo pides.",
            "Zoho Mail: solo si conectas tu correo para enviar cuentas de cobro desde tu propia casilla.",
          ]}
        />
      </Section>

      <Section title="5. Cuánto tiempo los guardamos">
        <p>
          Guardamos los datos de tu cuenta mientras uses Creator Pulse, para no volver a consultar a Meta cada vez. Puedes eliminarlos en cualquier
          momento (ver punto 7) y se borran de inmediato.
        </p>
      </Section>

      <Section title="6. Seguridad">
        <p>
          La comunicación viaja cifrada (HTTPS), los datos de cada cuenta están separados de los de las demás y las credenciales de correo se
          guardan cifradas.
        </p>
      </Section>

      <Section title="7. Tus derechos y cómo eliminar tus datos">
        <p>
          De acuerdo con la Ley 1581 de 2012 de Colombia, puedes conocer, actualizar, rectificar y suprimir tus datos, y revocar la autorización.
          Para eliminar todo lo que Creator Pulse guarda de tu cuenta, entra a{" "}
          <a href={appUrl("/eliminar-datos")} className="font-medium text-ambar-dark underline">
            Eliminar mis datos
          </a>{" "}
          o escríbenos a <Mail />. También puedes quitar la app desde Facebook y pedir ahí la eliminación: la procesamos automáticamente.
        </p>
      </Section>

      <Section title="8. Cambios y contacto">
        <p>
          Si cambiamos esta política, publicaremos la nueva versión en esta misma página con su fecha. Para cualquier pregunta, escríbenos a <Mail />.
        </p>
      </Section>
    </>
  );
}

function Terminos() {
  if (getLang() === "en") return <TermsEn />;
  return (
    <>
      <p>
        Estos términos regulan el uso de Creator Pulse, operado por {RESPONSABLE}. Al iniciar sesión aceptas estos términos y nuestra{" "}
        <a href={appUrl("/privacidad")} className="font-medium text-ambar-dark underline">
          política de privacidad
        </a>
        .
      </p>
      <Section title="1. El servicio">
        <p>
          Creator Pulse analiza cuentas profesionales de Instagram (Empresa o Creador) vinculadas a una página de Facebook, con los datos que Meta nos
          entrega según los permisos que autorizas.
        </p>
      </Section>
      <Section title="2. Tu cuenta">
        <List
          items={[
            "Solo puedes conectar cuentas de Instagram que te pertenezcan o que estés autorizado a administrar.",
            "Eres responsable del uso que hagas de los reportes, propuestas y cuentas de cobro que generes y compartas.",
            "Debes cumplir las condiciones de uso de Instagram y de Facebook.",
          ]}
        />
      </Section>
      <Section title="3. Análisis con inteligencia artificial">
        <p>
          Los diagnósticos, ideas y recomendaciones son orientativos. Se basan en tus métricas, pero no garantizan resultados de alcance, crecimiento
          ni ventas.
        </p>
      </Section>
      <Section title="4. Disponibilidad">
        <p>
          Hacemos lo posible por mantener Creator Pulse funcionando, pero depende de servicios de terceros como la API de Meta y puede tener
          interrupciones o cambios. Podemos modificar o suspender funciones cuando sea necesario.
        </p>
      </Section>
      <Section title="5. Terminación">
        <p>
          Puedes dejar de usar Creator Pulse cuando quieras y{" "}
          <a href={appUrl("/eliminar-datos")} className="font-medium text-ambar-dark underline">
            eliminar tus datos
          </a>
          . Podemos suspender el acceso a quien use el servicio en contra de estos términos o de las políticas de Meta.
        </p>
      </Section>
      <Section title="6. Ley aplicable y contacto">
        <p>
          Estos términos se rigen por las leyes de Colombia. Para cualquier pregunta escríbenos a <Mail />.
        </p>
      </Section>
    </>
  );
}

// ---------- English versions (faithful translations of the Spanish text) ----------
function PrivacyEn() {
  return (
    <>
      <p>
        Creator Pulse is an analytics tool for professional Instagram accounts operated by {RESPONSABLE} (“we”, “us”), domiciled in Colombia. This
        policy explains what data we use, what we use it for, and how you can delete it. It applies to the Creator Pulse website and to its
        Facebook Login.
      </p>

      <Section title="1. What data we receive">
        <p>When you log in with Facebook and authorize Creator Pulse, Meta provides us, only for the accounts you choose, with:</p>
        <List
          items={[
            "Your list of Facebook Pages and the professional Instagram account linked to each one (name and identifier).",
            "Instagram profile data: username, profile picture, number of followers and number of posts.",
            "Your posts and reels, and the posts you are tagged in: text, date, link to the content and metrics (reach, plays, likes, comments, saves, shares).",
            "Account and audience insights in aggregated form (for example, ages, cities and hours of activity). We do not receive individual data about your followers.",
            "The comments on your posts (text, date and likes, without the commenter's name), to analyze your community's sentiment. We only read them: Creator Pulse does not post, reply to, hide or delete comments.",
            "The business portfolios you have access to, solely to find the Page linked to your Instagram account.",
          ]}
        />
        <p>We also store what you create inside Creator Pulse: notes, planner, reports, proposals, invoices and brand settings.</p>
      </Section>

      <Section title="2. What we use it for">
        <List
          items={[
            "Showing you your diagnosis: what content works, when to post, how your account is growing and what your community thinks.",
            "Generating analyses, ideas and content plans with artificial intelligence based on your own metrics.",
            "Building reports, proposals and invoices that you decide to share.",
          ]}
        />
        <p>
          We do not sell your data, we do not use it for advertising, we do not share it with third parties for their own purposes, and we do not
          use it to train artificial intelligence models.
        </p>
      </Section>

      <Section title="3. Your access token">
        <p>
          The token Meta issues when you log in is stored only in your browser and is sent with each request. Our server does not store it. When
          you log out it is deleted from your browser, and you can revoke it at any time from Facebook, under Settings → Business Integrations.
        </p>
      </Section>

      <Section title="4. Who processes it">
        <p>We use these providers solely to deliver the service, under their own confidentiality obligations:</p>
        <List
          items={[
            "Railway (United States): servers where Creator Pulse runs and where your account data is stored.",
            "OpenAI (United States): generates the analyses, ideas and texts with artificial intelligence based on your metrics and posts.",
            "Deepgram (United States): transcribes the audio of your reels when you request it.",
            "Zoho Mail: only if you connect your email to send invoices from your own mailbox.",
          ]}
        />
      </Section>

      <Section title="5. How long we keep it">
        <p>
          We keep your account data for as long as you use Creator Pulse, so we don't have to query Meta every time. You can delete it at any time
          (see section 7) and it is erased immediately.
        </p>
      </Section>

      <Section title="6. Security">
        <p>
          Communications are encrypted (HTTPS), each account's data is kept separate from other accounts' data, and email credentials are stored
          encrypted.
        </p>
      </Section>

      <Section title="7. Your rights and how to delete your data">
        <p>
          Under Colombia's Law 1581 of 2012 (Ley 1581 de 2012, the Colombian personal data protection law), you can access, update, correct and
          delete your data, and revoke your authorization. To delete everything Creator Pulse stores about your account, go to{" "}
          <a href={appUrl("/eliminar-datos")} className="font-medium text-ambar-dark underline">
            Delete my data
          </a>{" "}
          or email us at <Mail />. You can also remove the app from Facebook and request deletion there: we process it automatically.
        </p>
      </Section>

      <Section title="8. Changes and contact">
        <p>
          If we change this policy, we will publish the new version on this same page with its date. For any questions, email us at <Mail />.
        </p>
      </Section>
    </>
  );
}

function TermsEn() {
  return (
    <>
      <p>
        These terms govern the use of Creator Pulse, operated by {RESPONSABLE}. By logging in you accept these terms and our{" "}
        <a href={appUrl("/privacidad")} className="font-medium text-ambar-dark underline">
          privacy policy
        </a>
        .
      </p>
      <Section title="1. The service">
        <p>
          Creator Pulse analyzes professional Instagram accounts (Business or Creator) linked to a Facebook Page, using the data Meta provides to us
          according to the permissions you authorize.
        </p>
      </Section>
      <Section title="2. Your account">
        <List
          items={[
            "You may only connect Instagram accounts that belong to you or that you are authorized to manage.",
            "You are responsible for how you use the reports, proposals and invoices you generate and share.",
            "You must comply with Instagram's and Facebook's terms of use.",
          ]}
        />
      </Section>
      <Section title="3. Artificial intelligence analysis">
        <p>
          Diagnoses, ideas and recommendations are for guidance only. They are based on your metrics, but they do not guarantee results in reach,
          growth or sales.
        </p>
      </Section>
      <Section title="4. Availability">
        <p>
          We do our best to keep Creator Pulse running, but it depends on third-party services such as the Meta API and may experience
          interruptions or changes. We may modify or suspend features when necessary.
        </p>
      </Section>
      <Section title="5. Termination">
        <p>
          You can stop using Creator Pulse at any time and{" "}
          <a href={appUrl("/eliminar-datos")} className="font-medium text-ambar-dark underline">
            delete your data
          </a>
          . We may suspend access for anyone who uses the service in violation of these terms or Meta's policies.
        </p>
      </Section>
      <Section title="6. Governing law and contact">
        <p>
          These terms are governed by the laws of Colombia. For any questions, email us at <Mail />.
        </p>
      </Section>
    </>
  );
}

function EliminarDatos() {
  const code = new URLSearchParams(window.location.search).get("codigo");
  const auth = getStoredAuth();
  const [status, setStatus] = useState(code ? { loading: true } : null);
  const [deleting, setDeleting] = useState({ state: "idle" }); // idle | confirm | busy | done | error

  useEffect(() => {
    if (!code) return;
    getDeletionStatus(code)
      .then((r) => setStatus({ request: r }))
      .catch((e) => setStatus({ error: e.message }));
  }, [code]);

  const run = async () => {
    setDeleting({ state: "busy" });
    try {
      const newCode = await deleteMyData();
      clearStoredAuth();
      setDeleting({ state: "done", code: newCode });
    } catch (e) {
      setDeleting({ state: "error", message: e.message });
    }
  };

  return (
    <>
      {code && (
        <div className="mt-2 rounded-xl border border-slate-200 bg-white p-4 text-[15px]">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{tx("Solicitud", "Request")} {code}</div>
          {status?.loading && <Loader2 className="mt-2 animate-spin text-slate-400" size={18} />}
          {status?.request && (
            <p className="mt-1 text-slate-700">
              {tx("Estado:", "Status:")} <b className="text-sana">{status.request.status}</b> {tx("el", "on")} {new Date(status.request.at).toLocaleString(locale())}.{" "}
              {tx("Todos los datos de tu cuenta fueron eliminados de Creator Pulse.", "All of your account's data was deleted from Creator Pulse.")}
            </p>
          )}
          {status?.error && <p className="mt-1 text-alerta">{status.error}</p>}
        </div>
      )}

      <p className="mt-4">
        {tx(
          "Puedes eliminar en cualquier momento todo lo que Creator Pulse guarda de tu cuenta de Instagram: análisis, métricas guardadas, notas, planificador, reportes, propuestas, cuentas de cobro y links compartidos. El borrado es inmediato y no se puede deshacer.",
          "You can delete everything Creator Pulse stores about your Instagram account at any time: analyses, saved metrics, notes, planner, reports, proposals, invoices and shared links. Deletion is immediate and cannot be undone."
        )}
      </p>

      <Section title={tx("Opción 1: desde Creator Pulse", "Option 1: from Creator Pulse")}>
        {auth ? (
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            {deleting.state === "done" ? (
              <p>
                {tx("Listo. Eliminamos los datos de", "Done. We deleted the data for")} {auth.username ? <b>@{auth.username}</b> : tx("tu cuenta", "your account")}{" "}
                {tx("y cerramos tu sesión. Código de la solicitud:", "and logged you out. Request code:")}{" "}
                <b>{deleting.code}</b>.
              </p>
            ) : (
              <>
                <p>
                  {tx("Tienes la sesión abierta con", "You're logged in as")} {auth.username ? <b>@{auth.username}</b> : tx("tu cuenta de Instagram", "your Instagram account")}.
                </p>
                {deleting.state === "confirm" || deleting.state === "busy" ? (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <span className="text-sm text-slate-600">{tx("¿Seguro? Esto no se puede deshacer.", "Are you sure? This cannot be undone.")}</span>
                    <button
                      onClick={run}
                      disabled={deleting.state === "busy"}
                      className="inline-flex items-center gap-2 rounded-lg bg-quemada px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
                    >
                      {deleting.state === "busy" && <Loader2 size={14} className="animate-spin" />} {tx("Sí, eliminar todo", "Yes, delete everything")}
                    </button>
                    <button onClick={() => setDeleting({ state: "idle" })} className="rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-100">
                      {tx("Cancelar", "Cancel")}
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setDeleting({ state: "confirm" })}
                    className="mt-3 rounded-lg border border-quemada px-4 py-2 text-sm font-semibold text-quemada hover:bg-red-50"
                  >
                    {tx("Eliminar mis datos", "Delete my data")}
                  </button>
                )}
                {deleting.state === "error" && <p className="mt-2 text-sm text-alerta">{deleting.message}</p>}
              </>
            )}
          </div>
        ) : (
          <p>
            <a href={appUrl("/")} className="font-medium text-ambar-dark underline">
              {tx("Inicia sesión en Creator Pulse", "Log in to Creator Pulse")}
            </a>{" "}
            {tx(
              "con la cuenta que quieres borrar y vuelve a esta página: aparecerá el botón “Eliminar mis datos”.",
              "with the account you want to delete and come back to this page: the “Delete my data” button will appear."
            )}
          </p>
        )}
      </Section>

      <Section title={tx("Opción 2: desde Facebook", "Option 2: from Facebook")}>
        <List
          items={[
            tx("En Facebook, entra a Configuración y privacidad → Configuración → Integraciones comerciales.", "On Facebook, go to Settings & privacy → Settings → Business Integrations."),
            tx("Busca Creator Pulse y elige Quitar.", "Find Creator Pulse and choose Remove."),
            tx(
              "Marca la opción para pedir la eliminación de tus datos. Meta nos avisa y los borramos automáticamente; te dará un código para consultar el estado en esta página.",
              "Check the option to request deletion of your data. Meta notifies us and we delete it automatically; you'll get a code to check the status on this page."
            ),
          ]}
        />
      </Section>

      <Section title={tx("Opción 3: por correo", "Option 3: by email")}>
        <p>
          {tx("Escríbenos a", "Email us at")} <Mail />{" "}
          {tx(
            "desde el correo asociado a tu cuenta, con tu usuario de Instagram. Borramos tus datos y te confirmamos en máximo 10 días hábiles.",
            "from the email address associated with your account, including your Instagram username. We'll delete your data and confirm within 10 business days at most."
          )}
        </p>
      </Section>
    </>
  );
}

const PAGES = {
  // title es un getter: se lee en el idioma actual.
  "/privacidad": { get title() { return tx("Política de privacidad", "Privacy policy"); }, Body: Privacidad },
  "/terminos": { get title() { return tx("Términos de servicio", "Terms of service"); }, Body: Terminos },
  "/eliminar-datos": { get title() { return tx("Eliminar mis datos", "Delete my data"); }, Body: EliminarDatos },
};

export const LEGAL_PATHS = Object.keys(PAGES);

export default function LegalPage({ path }) {
  const { title, Body } = PAGES[path];
  useEffect(() => {
    document.title = `${title} · Creator Pulse`;
  }, [title]);

  return (
    <div className="min-h-screen bg-marfil">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-4 sm:px-6">
          <a href={appUrl("/")} className="flex items-center gap-2">
            <img src={monograma} alt="" className="h-7 w-7 rounded" />
            <span className="text-xs font-bold tracking-marca text-carbon">CREATOR PULSE</span>
          </a>
          <LangToggle className="ml-auto mr-4" />
          <nav className="hidden gap-4 text-xs text-slate-500 sm:flex">
            {Object.entries(PAGES).map(([p, pg]) => (
              <a key={p} href={appUrl(p)} className={p === path ? "font-semibold text-carbon" : "hover:text-slate-700"}>
                {pg.title}
              </a>
            ))}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <h1 className="text-3xl font-bold text-carbon">{title}</h1>
        <p className="mt-1 text-sm text-slate-500">{tx("Última actualización:", "Last updated:")} {ACTUALIZADO()}</p>
        <div className="mt-6 text-[15px] leading-relaxed text-slate-700">
          <Body />
        </div>
      </main>
    </div>
  );
}
