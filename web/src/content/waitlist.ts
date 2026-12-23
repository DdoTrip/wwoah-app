import { legal } from "@/content/legal";

export const waitlistCopy = {
  emailLabel: "Tu email",
  emailPlaceholder: "nombre@ejemplo.com",
  interestLabel: "Me interesa",
  interests: {
    user: "Descubrir y recrear looks",
    creator: "Publicar como creador",
  },
  consentStart: `Tengo ${legal.minimumAge} años o más, he leído la `,
  consentLink: "política de privacidad",
  consentEnd: " y quiero que WWOAH me escriba sobre el acceso anticipado.",
  submit: "Únete a la lista",
  submitting: "Enviando…",
  summary: {
    controller: "Responsable",
    purpose: "Finalidad",
    purposeText: "avisarte del acceso anticipado a WWOAH.",
    rights: "Tus derechos",
    rightsText:
      "puedes pedir el acceso, la corrección o el borrado de tus datos, o salir de la lista, en",
  },
  success: {
    title: "Ya estás en la lista.",
    text: "Te escribiremos cuando abramos el acceso anticipado.",
  },
  errors: {
    email: "Escribe un email válido, como nombre@ejemplo.com.",
    consent: "Marca la casilla para poder escribirte.",
    busy: "Hay muchas solicitudes ahora mismo. Inténtalo de nuevo dentro de un rato.",
    failed: "No hemos podido apuntarte. Comprueba tu conexión e inténtalo de nuevo.",
  },
  closed: "El registro todavía no está disponible. No recopilamos tu correo por ahora.",
} as const;
