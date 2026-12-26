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
  "I build web, desktop and mobile apps, from the screens people use to the database behind them. I graduated cum laude in Computer Science.";

export const experience: Entry[] = [
  {
    title: "Full-stack developer intern",
    about: "RADMedics Corporation",
    dates: "August – September 2025",
    points: [
      "Built the company's website with Laravel and Tailwind CSS, with responsive pages and reusable components.",
      "Organized its content and navigation so services and resources are easy to find on any device.",
      "Deployed it and made it load faster with compressed assets, lazy loading and caching.",
    ],
  },
];

export const work: Entry[] = [
  {
    title: "Salapiya",
    about: "Money tracker for Windows and Android",
    dates: "October – December 2026",
    tools: ["Flutter", "Dart", "SQLite", "PowerSync", "Supabase", "PostgreSQL"],
    points: [
      "Works fully offline and keeps its data encrypted on the device.",
      "Built both apps from one codebase, with optional sync between devices and shared groups.",
      "Released it with its own download website, which rebuilds itself on every release.",
    ],
    href: "/projects/salapiya/",
    source: "https://github.com/RAbnza/salapiya-app",
  },
  {
    title: "TindaTrack",
    about: "Inventory and sales for small stores",
    tools: [
      "React",
      "TypeScript",
      "Node.js",
      "Express",
      "PostgreSQL",
      "Prisma",
    ],
    points: [
      "Built and deployed the whole system: products, sales, reports, audit history and access by role.",
      "Each sale checks stock and prices on the server, then saves the sale, the stock change and the audit record together.",
      "Stock comes from a record of every movement, so it can always be traced. Tested with Vitest and Supertest.",
    ],
    href: "/projects/tindatrack/",
    source: "https://github.com/RAbnza/TindaTrack",
  },
  {
    title: "Unified Traffic Violation & Demerit System",
    tools: ["React", "Vite", "Express", "MySQL", "Tailwind CSS"],
    points: [
      "Full-stack system for tickets, violations, payments, users, reports and audit records.",
      "Built the React and Express workflows, with sign-in, permissions by role and database migrations.",
    ],
  },
  {
    title: "HomeRoom",
    about: "Team project",
    tools: ["Laravel", "PHP", "Blade", "Tailwind CSS", "SQLite"],
    points: [
      "Worked on the landlord and tenant sides: rent payments, households, announcements and account history.",
      "Built reusable dashboard components with Blade and Tailwind CSS.",
    ],
    href: "/projects/homeroom/",
    source: "https://github.com/COMP-016-Web-Development-Group-1/HomeRoom",
  },
];

export const skills: { name: string; list: string[] }[] = [
  {
    name: "Languages",
    list: ["Java", "Python", "TypeScript", "JavaScript", "PHP", "Dart"],
  },
  { name: "Apps and websites", list: ["React", "Flutter", "Tailwind CSS"] },
  {
    name: "Servers and data",
    list: [
      "Node.js",
      "Express",
      "Laravel",
      "REST APIs",
      "PostgreSQL",
      "MySQL",
      "SQLite",
      "Prisma",
    ],
  },
  { name: "Tools", list: ["Git"] },
];

export const graduated = "September 2026";
