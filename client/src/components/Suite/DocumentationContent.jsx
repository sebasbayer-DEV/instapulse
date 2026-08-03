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
      title: "Tus datos como emisor",
      description: "Se llenan una sola vez: es lo que aparece firmando cada cuenta de cobro.",
    },
    email: {
      title: "Envío de correo",
      description: "Para mandar las cuentas de cobro desde la app. Salen desde tu propio correo, así el cliente te responde a vos.",
    },
    branding: {
      title: "Mi marca",
      description: "Personaliza cómo se ven tus cuentas de cobro con logo, colores y nombre de agencia.",
    },
    documents: {
      title: "Documentos",
      description: "Administra los archivos que puedes adjuntar a tus cuentas de cobro.",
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
