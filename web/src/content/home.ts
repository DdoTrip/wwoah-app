export const homeCopy = {
  navigation: {
    howItWorks: "Cómo funciona",
    creators: "Para creadores",
    earlyAccess: "Acceso anticipado",
    openMenu: "Abrir menú",
    menuTitle: "Navegación",
  },
  account: {
    signedIn: "Sesión iniciada",
    signOut: "Cerrar sesión",
  },
  hero: {
    tagline: "SEE IT. DO IT. WOAH.",
    title: "Descubre el look. Recréalo. Comparte tu resultado.",
    description:
      "Los looks que te inspiran, convertidos en tutoriales que puedes seguir y recrear a tu manera.",
    primaryAction: "Únete a la lista",
    secondaryAction: "Ver el vídeo",
    imageAlt: "Tres mujeres con looks de maquillaje editorial y delineado rosa",
  },
  presentation: {
    eyebrow: "Así es WWOAH",
    title: "Mira cómo funciona.",
    description:
      "Vídeo de la app: descubres un look, abres su tutorial, lo recreas paso a paso y publicas tu resultado.",
    play: "Reproducir el vídeo",
    pause: "Pausar el vídeo",
    soundOn: "Activar el sonido",
    soundOff: "Quitar el sonido",
  },
  howItWorks: {
    eyebrow: "De la inspiración a la acción",
    title: "No solo lo mires. Hazlo tuyo.",
    description:
      "WWOAH convierte cada look en un tutorial que puedes entender, practicar y compartir.",
    stages: [
      {
        number: "01",
        title: "DESCUBRE",
        text: "Encuentra looks y tutoriales de belleza que te inspiran.",
      },
      {
        number: "02",
        title: "APRENDE",
        text: "Consulta los pasos, el tiempo y los productos utilizados.",
      },
      { number: "03", title: "RECREA", text: "Sigue el tutorial y adapta el look a tu estilo." },
      {
        number: "04",
        title: "COMPARTE",
        text: "Publica tu resultado y conecta tu recreación con el tutorial original.",
      },
    ],
  },
  appScreens: {
    label: "Pantallas de la app",
    screens: [
      {
        id: "feed",
        caption: "Ves un look que te gusta",
        alt: "Feed de la app con el vídeo de un look rosa con brillo y el botón Recreate",
      },
      {
        id: "recipe",
        caption: "Abres su tutorial",
        alt: "Tutorial del look: quince minutos, dificultad fácil y cuatro pasos explicados",
      },
      {
        id: "recreate",
        caption: "Lo recreas paso a paso",
        alt: "Recreate en el paso dos de cuatro, con el progreso guardado y el botón Siguiente paso",
      },
      {
        id: "result",
        caption: "Enseñas tu resultado",
        alt: "Resultado publicado en vídeo, con un enlace al look original",
      },
    ],
  },
  recipe: {
    eyebrow: "El tutorial",
    title: "El cómo, detrás de cada look.",
    description:
      "Cada look lleva su tutorial, para que entiendas cómo se hizo en lugar de quedarte solo con el resultado final.",
    items: [
      "Pasos explicados uno a uno",
      "Tiempo que vas a necesitar",
      "Dificultad",
      "Productos y tonos utilizados",
    ],
  },
  recreate: {
    eyebrow: "Recreate",
    title: "La creatividad continúa en ti.",
    description:
      "Sigue los pasos a tu ritmo, haz tu propia versión y publica el resultado. Quedará unido al look original para que otras personas también se animen.",
    creatorNote:
      "Y quien creó el tutorial ve hasta dónde llega su look: cada resultado que inspira aparece junto a él.",
    flow: ["Tutorial original", "Recreate", "Tu resultado"],
  },
  creators: {
    eyebrow: "Para creadores",
    title: "Tu técnica inspira. WWOAH la pone en movimiento.",
    description:
      "Publica tutoriales que la gente puede seguir en casa, descubre las versiones que inspiras y crea una comunidad alrededor de lo que mejor sabes hacer.",
    points: [
      "Tutoriales que se pueden seguir",
      "Resultados conectados al original",
      "Una comunidad que aprende contigo",
    ],
    action: "Conoce Founding Creators",
  },
  earlyAccess: {
    status: "Próximamente",
    title: "Forma parte de los primeros en descubrir WWOAH.",
    description:
      "Estamos terminando la app para iPhone y Android. Déjanos tu email y te avisaremos cuando abramos el acceso anticipado.",
  },
} as const;
