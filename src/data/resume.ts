/** What the résumé page says. It follows the PDF, but isn't read from it, so change
 *  both together. The phone number is only in the PDF: here, bots would find it. */
export interface Entry {
  title: string;
  /** Who it was for, or what it is. */
  about?: string;
  dates?: string;
  tools?: string[];
  points: string[];
  /** Its page here, and its code. */
  href?: string;
  source?: string;
}

export const city = "Mandaluyong City";
export const role = "Computer Science graduate and full-stack developer";
export const intro =
  "I build and release full-stack apps, from the screens people use to the database behind them. I graduated cum laude in Computer Science.";

export const experience: Entry[] = [
  {
    title: "Full-stack developer intern",
    about: "RADMedics Corporation",
    dates: "August – September 2025",
    points: [
      "Built the landing, updates and contact pages of a new company website with Laravel and Tailwind CSS.",
      "Assigned and checked my fellow interns' work, taught them, and reported to the company supervisor.",
      "Handled deployment with my supervisor's guidance, including file compression, lazy loading and caching.",
    ],
  },
];

export const work: Entry[] = [
  {
    title: "Salapiya",
    about: "Offline finance tracker for Windows and Android",
    dates: "October – December 2026",
    tools: [
      "Flutter",
      "Dart",
      "React",
      "TypeScript",
      "PostgreSQL",
      "Supabase",
      "PowerSync",
    ],
    points: [
      "Built and released an app for both platforms that up to 30 people use to manage their finances.",
      "Started with a web prototype in Next.js and PostgreSQL, then rebuilt it for Windows and Android.",
      "Works fully offline with an encrypted local database, and an expense synced twice is only recorded once.",
      "Built shared groups that split bills to the exact centavo, where a payment only counts once it's confirmed.",
      "Built its download website in React and TypeScript, with automated accessibility checks.",
    ],
    href: "/projects/salapiya/",
    source: "https://github.com/RAbnza/salapiya-app",
  },
  {
    title: "TindaTrack",
    about: "Inventory and sales management system",
    dates: "August – October 2026",
    tools: [
      "React",
      "TypeScript",
      "Tailwind CSS",
      "Node.js",
      "Express",
      "PostgreSQL",
      "Prisma",
    ],
    points: [
      "Built and deployed the whole system as a prototype for my family's store, with access by role, reports and audit history.",
      "Each sale checks stock and prices on the server, then saves the sale, its items, the stock changes and the audit record together.",
      "Stock is worked out from a record of every movement, never from a number someone can edit.",
      "Prevented overselling with serializable transactions and automatic retries, tested by sending two sales for the last item at once.",
      "Built the REST APIs with Express, Prisma, Zod and JWT sign-in, tested with Vitest and Supertest.",
    ],
    href: "/projects/tindatrack/",
    source: "https://github.com/RAbnza/TindaTrack",
  },
  {
    title: "HomeRoom",
    about: "Rental management system, a team project",
    dates: "May – June 2025",
    tools: ["Laravel", "PHP", "Blade", "Tailwind CSS", "SQLite"],
    points: [
      "Built the payments for both sides: tenants submit GCash, Maya or cash payments, and landlords review and confirm them.",
      "Required a reference number and receipt photo for e-wallet payments, and showed tenants their landlord's QR code to pay.",
      "Built most of the landlord and tenant dashboards, including rent due, unpaid balances and announcements.",
    ],
    href: "/projects/homeroom/",
    source: "https://github.com/COMP-016-Web-Development-Group-1/HomeRoom",
  },
];

export const skills: { name: string; list: string[] }[] = [
  {
    name: "Languages",
    list: ["TypeScript", "JavaScript", "SQL", "PHP", "Dart", "Java"],
  },
  {
    name: "Frontend",
    list: ["React", "Next.js", "Tailwind CSS", "Flutter", "Vite"],
  },
  {
    name: "Backend",
    list: [
      "Node.js",
      "Express",
      "Laravel",
      "REST APIs",
      "PostgreSQL",
      "MySQL",
      "SQLite",
    ],
  },
  {
    name: "Testing and tools",
    list: ["Vitest", "React Testing Library", "Git"],
  },
];

export const graduated = "September 2026";
