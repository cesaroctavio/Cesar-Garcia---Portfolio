export const cv = "/Cesar_Garcia_CV_2026_Senior_QA.pdf";
export const contactEmail = "garcia.cpu@gmail.com";
export const linkedIn = "https://www.linkedin.com/in/cesar-ogs/";
export const gitHub = "https://github.com/cesaroctavio";
export const publicSuite = "https://github.com/cesaroctavio/playwright-qa-demo";

// Barber System, Zaris and Pet Grooming have private repos, so their cards open the live apps.
// Shots are real captures (1440x900) of each app's home page.
export const projects = [
  { id: "barber", name: "Barber System", href: "https://barber-system-ashy.vercel.app", shot: "/projects/barber-system.webp" },
  { id: "zaris", name: "Zaris", href: "https://zaris-mu.vercel.app", shot: "/projects/zaris.webp" },
  { id: "grooming", name: "Pet Grooming", href: "https://pet-grooming-system-sigma.vercel.app", shot: "/projects/pet-grooming-system.webp" },
] as const;

/** One suite runs for this many country storefronts. A real figure, kept in sync with the CV. */
export const STOREFRONTS = 17;

/** The tools of each area. Areas are named in `text`, in this order. */
export const tools = [
  ["Playwright", "TypeScript", "JavaScript", "Selenium", "Cypress", "Python"],
  ["GitHub Actions", "Jenkins", "Allure", "Prometheus"],
  ["Postman", "REST", "SOAP", "cXML"],
  ["Axe", "WCAG"],
  ["Codex", "Playwright MCP", "playwright-cli"],
  ["Jira", "Confluence", "ServiceNow"],
];

const en = {
  meta: {
    title: "Cesar Garcia | Senior QA Engineer who builds products",
    description: "Cesar Garcia, Senior QA Engineer in Tijuana. I solve real problems with software: I test it, and I build it too.",
  },
  skip: "Skip to content",
  newTab: "(opens in a new tab)",
  nav: {
    label: "Primary",
    top: "Cesar Garcia, back to top",
    language: "Language",
    menu: "Site menu",
    open: "Open menu",
    close: "Close menu",
    sections: { projects: "Projects", qa: "QA", tools: "Tools", how: "How I work", contact: "Contact" },
  },
  hero: {
    promise: "I solve real problems with software.",
    role: "Senior QA Engineer who also builds products.",
    cta: "See it running",
    demoNote: "Checkpoint is a made-up app. The 55 specs and 17 storefronts are real.",
  },
  projects: {
    title: "Things I've built",
    lead: "Three products you can open and try.",
    items: {
      barber: {
        what: "Booking and admin for a multi-barber shop.",
        solved: "What it solved: each chair has its own schedule, so two bookings never overlap. Clients and payments live in the same place.",
        shot: "Barber System home page, with a button to book",
      },
      zaris: {
        what: "Tasks, projects and notes at keyboard speed.",
        solved: "What it solved: start without an account, then sign in to sync and share.",
        shot: "Zaris home page, with a place to write the first task",
      },
      grooming: {
        what: "Booking for a one-person grooming salon.",
        solved: "What it solved: slots never overfill and the whole day runs from one private admin.",
        shot: "Pet grooming home page, with a button to book",
      },
    },
  },
  qa: {
    title: "Automation that gave time back",
    pile: "17 country storefronts, tested by one suite",
    suite: "1 suite",
    facts: [
      {
        title: "The problem",
        body: "Every country storefront had its own catalog, accounts and content. Testing each one by hand does not scale.",
      },
      {
        title: "What I built",
        body: "One Playwright suite with parameterized runners and shared fixtures, running the same specs across 17 countries.",
      },
      {
        title: "What changed",
        body: "One suite to maintain instead of seventeen, and one release check every market shares.",
      },
    ],
    publicSuite: "See a public version of how I test",
  },
  tools: {
    title: "Tools I use",
    lead: "Grab one and throw it, or pick an area.",
    leadStill: "Pick an area to see its tools.",
    label: "Areas",
    all: "All",
    areas: ["Automation", "CI and reporting", "API", "Accessibility", "AI-assisted QA", "Tracking"],
  },
  how: {
    title: "How I work",
    steps: [
      { title: "Understand the problem", body: "Who it affects and what \"done\" means, before any code." },
      { title: "Build in small steps", body: "Ship something usable early, then improve it." },
      { title: "Try to break it", body: "Edge cases, bad input and slow networks, before a user finds them." },
    ],
  },
  contact: {
    title: "Have a problem worth solving?",
    lead: "I'm always up for a good one. Write to me from Tijuana or anywhere else.",
    copy: "Copy email",
    copied: "Copied to clipboard.",
    copyFailed: "Couldn’t copy automatically. The address is selected, so you can copy it from there.",
    cv: "Download CV (PDF)",
  },
};

export type Text = typeof en;

const es: Text = {
  meta: {
    title: "Cesar Garcia | Senior QA Engineer que crea productos",
    description: "Cesar Garcia, Senior QA Engineer en Tijuana. Resuelvo problemas reales con software: lo pruebo y también lo construyo.",
  },
  skip: "Saltar al contenido",
  newTab: "(se abre en otra pestaña)",
  nav: {
    label: "Principal",
    top: "Cesar Garcia, volver arriba",
    language: "Idioma",
    menu: "Menú del sitio",
    open: "Abrir menú",
    close: "Cerrar menú",
    sections: { projects: "Proyectos", qa: "QA", tools: "Herramientas", how: "Cómo trabajo", contact: "Contacto" },
  },
  hero: {
    promise: "Resuelvo problemas reales con software.",
    role: "Senior QA Engineer que además crea productos.",
    cta: "Verla en acción",
    demoNote: "Checkpoint es una app inventada. Las 55 pruebas y las 17 tiendas son reales.",
  },
  projects: {
    title: "Lo que he construido",
    lead: "Tres productos que puedes abrir y probar.",
    items: {
      barber: {
        what: "Reservas y panel para una barbería con varios barberos.",
        solved: "Lo que resolvió: cada silla tiene su agenda, así que dos citas nunca se empalman. Clientes y cobros están en el mismo lugar.",
        shot: "Inicio de Barber System, con un botón para agendar",
      },
      zaris: {
        what: "Tareas, proyectos y notas a golpe de teclado.",
        solved: "Lo que resolvió: empiezas sin cuenta y, al iniciar sesión, sincronizas y compartes.",
        shot: "Inicio de Zaris, con un espacio para escribir la primera tarea",
      },
      grooming: {
        what: "Reservas para una estética de mascotas de una persona.",
        solved: "Lo que resolvió: los cupos no se pasan y el día completo se lleva desde un panel privado.",
        shot: "Inicio de la estética de mascotas, con un botón para reservar",
      },
    },
  },
  qa: {
    title: "Automatización que devolvió tiempo",
    pile: "17 tiendas por país, probadas con una sola suite",
    suite: "1 suite",
    facts: [
      {
        title: "El problema",
        body: "Cada tienda por país tenía su catálogo, sus cuentas y su contenido. Probarlas una por una a mano no escala.",
      },
      {
        title: "Lo que construí",
        body: "Una sola suite de Playwright con ejecutores parametrizados y fixtures compartidos, que corre las mismas pruebas en 17 países.",
      },
      {
        title: "Lo que cambió",
        body: "Una suite que mantener en lugar de diecisiete, y una sola revisión de release para todos los mercados.",
      },
    ],
    publicSuite: "Ver una versión pública de cómo pruebo",
  },
  tools: {
    title: "Herramientas que uso",
    lead: "Toma una y lánzala, o elige un área.",
    leadStill: "Elige un área para ver sus herramientas.",
    label: "Áreas",
    all: "Todas",
    areas: ["Automatización", "CI y reportes", "API", "Accesibilidad", "QA con IA", "Seguimiento"],
  },
  how: {
    title: "Cómo trabajo",
    steps: [
      { title: "Entender el problema", body: "A quién afecta y qué significa «terminado», antes de escribir código." },
      { title: "Construir en pasos cortos", body: "Entregar pronto algo que se pueda usar y mejorarlo." },
      { title: "Intentar romperlo", body: "Casos límite, datos malos y redes lentas, antes de que los encuentre alguien más." },
    ],
  },
  contact: {
    title: "¿Tienes un problema que valga la pena resolver?",
    lead: "Siempre me interesa uno bueno. Escríbeme, estés en Tijuana o en cualquier otro lado.",
    copy: "Copiar correo",
    copied: "Correo copiado.",
    copyFailed: "No se pudo copiar. La dirección quedó seleccionada para que la copies desde ahí.",
    cv: "Descargar CV (PDF)",
  },
};

export const text = { en, es };

/** Page order. Also the navbar's. */
export const sectionIds = ["projects", "qa", "tools", "how", "contact"] as const;
