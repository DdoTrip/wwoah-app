import { createFileRoute } from "@tanstack/react-router";

import { ContactEmail, LegalPage, LegalSection } from "@/components/legal-page";
import { legal, LEGAL_TRANSLATIONS } from "@/content/legal";
import { pageHead } from "@/lib/site";

// Google Play asks for this page: it has to work for people without the app.
export const Route = createFileRoute("/delete-account")({
  head: () =>
    pageHead({
      title: "Borrar tu cuenta | WWOAH",
      description: "Cómo borrar tu cuenta de WWOAH y tus datos, desde la app o por email.",
      path: "/delete-account",
      noindex: !legal.isFinal,
      languages: { es: "/delete-account", en: LEGAL_TRANSLATIONS["/delete-account"] },
    }),
  component: DeleteAccountPage,
});

function DeleteAccountPage() {
  return (
    <LegalPage title="Borrar tu cuenta" path="/delete-account">
      <LegalSection title="Desde la app">
        <p>
          Abre WWOAH, entra en Perfil, después en Ajustes, y pulsa Borrar cuenta. Te pediremos la
          contraseña y la cuenta se borra en ese momento.
        </p>
      </LegalSection>

      <LegalSection title="Sin la app">
        <p>
          Escribe a <ContactEmail /> desde el email de tu cuenta, con el asunto «Borrar mi cuenta».
          Podemos pedirte que confirmes que es tuya. La borraremos en un mes como máximo.
        </p>
      </LegalSection>

      <LegalSection title="Qué se borra">
        <ul>
          <li>Tu perfil, tu email, tu foto y tus preferencias.</li>
          <li>Tus vídeos, tutoriales y resultados.</li>
          <li>Tus comentarios, WOAHs, guardados, seguidores y cuentas bloqueadas.</li>
        </ul>
        <p>No se puede deshacer.</p>
      </LegalSection>

      <LegalSection title="Qué se conserva">
        <ul>
          <li>Los resultados que otras personas publicaron al recrear tus looks, sin tu vídeo.</li>
          <li>Las denuncias que enviaste, sin tu nombre ni tu cuenta.</li>
        </ul>
      </LegalSection>
    </LegalPage>
  );
}
