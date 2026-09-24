import { tx } from "../../lib/i18n.js";
export default function DocumentationContent({
  activeSection,
  data,
  template,
  onProfileSave,
  onEmailSave,
  onBrandingSave,
  onDocumentsChange,
  children,
}) {
  const sections = {
    profile: {
      title: tx("Tus datos como emisor", "Your issuer details"),
      description: tx("Se llenan una sola vez: es lo que aparece firmando cada cuenta de cobro.", "Filled in only once: this is what appears signing each invoice."),
    },
    email: {
      title: tx("Envío de correo", "Email sending"),
      description: tx("Para mandar las cuentas de cobro desde la app. Salen desde tu propio correo, así el cliente te responde a vos.", "To send invoices from the app. They go out from your own email, so the client replies to you."),
    },
    branding: {
      title: tx("Mi marca", "My brand"),
      description: tx("Personaliza cómo se ven tus cuentas de cobro con logo, colores y nombre de agencia.", "Customize how your invoices look with a logo, colors and agency name."),
    },
    documents: {
      title: tx("Documentos", "Documents"),
      description: tx("Administra los archivos que puedes adjuntar a tus cuentas de cobro.", "Manage the files you can attach to your invoices."),
    },
  };

  const section = sections[activeSection];

  return (
    <div>
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-slate-900">{section.title}</h2>
        <p className="mt-1 text-sm text-slate-600">{section.description}</p>
      </div>
      {children}
    </div>
  );
}
