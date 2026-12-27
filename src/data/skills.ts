/** Skills as a git history: every project is a branch to check out, and each
 *  commit is a piece of the work with the tools it used.
 *
 *  Evidence: each project's own `technologies`, and this repository's
 *  package.json for the portfolio. A tool on a commit means it was used there;
 *  nothing here rates how well. A test compares the two. The messages are written
 *  for this page, so they have no hashes or dates. */
export interface Project {
  id: string;
  /** How the name reads in the middle of a sentence. */
  inText: string;
  href?: string;
}
const project = (id: string, inText: string): Project => ({
  id,
  inText,
  href: `/projects/${id}/`,
});

export const projects = {
  travelwise: project("travelwise", "TravelWise"),
  homeroom: project("homeroom", "HomeRoom"),
  tindatrack: project("tindatrack", "TindaTrack"),
  portfolio: project("portfolio", "my portfolio"),
  rentease: project("rentease", "RentEase"),
  radmedics: project("radmedics", "RADMedics"),
  // The same page has both.
  oldPortfolio: {
    ...project("portfolio", "my old portfolio"),
    id: "old-portfolio",
  },
  salapiya: project("salapiya", "Salapiya"),
};

export type BranchId =
  | "travelwise"
  | "homeroom"
  | "tindatrack"
  | "portfolio"
  | "other-projects"
  | "salapiya";
export type Branch = BranchId | "main";

/** The main ones, in the order they're checked out, Salapiya first. `other-projects` isn't one of
 *  them: it stays closed until someone opens it. */
export const branches: { id: BranchId; name: string }[] = [
  { id: "salapiya", name: "Salapiya" },
  { id: "travelwise", name: "TravelWise" },
  { id: "homeroom", name: "HomeRoom" },
  { id: "tindatrack", name: "TindaTrack" },
  { id: "portfolio", name: "My portfolio" },
];

/** Made for the dark background. */
export const colors: Record<Branch, string> = {
  main: "#c8b6f2",
  travelwise: "#7db5ff",
  homeroom: "#f3b562",
  tindatrack: "#f58ec5",
  portfolio: "#6cd9a3",
  "other-projects": "#a5e8f3",
  salapiya: "#a985fa",
};

/** What each tool is called here, and the listed tools that covers. */
export const tools: Record<string, { name: string; covers: string[] }> = {
  java: { name: "Java", covers: ["Java"] },
  swing: { name: "Swing", covers: ["Swing"] },
  javafx: { name: "JavaFX", covers: ["JavaFX"] },
  mysql: { name: "MySQL", covers: ["MySQL"] },
  laravel: { name: "Laravel & PHP", covers: ["Laravel", "PHP"] },
  sqlite: { name: "SQLite", covers: ["SQLite"] },
  tailwind: { name: "Tailwind CSS", covers: ["Tailwind CSS"] },
  react: { name: "React", covers: ["React"] },
  typescript: { name: "TypeScript", covers: ["TypeScript"] },
  node: { name: "Node.js & Express", covers: ["Node.js", "Express"] },
  postgresql: { name: "PostgreSQL", covers: ["PostgreSQL"] },
  prisma: { name: "Prisma", covers: ["Prisma"] },
  vitest: { name: "Vitest", covers: ["Vitest"] },
  astro: { name: "Astro", covers: ["Astro"] },
  anime: { name: "Anime.js", covers: ["Anime.js"] },
  flutter: { name: "Flutter & Dart", covers: ["Flutter", "Dart"] },
  powersync: { name: "PowerSync", covers: ["PowerSync"] },
  supabase: { name: "Supabase", covers: ["Supabase"] },
};

export const alsoUsed = [
  "Next.js",
  "Vite",
  "Supertest",
  "React Testing Library",
  "Playwright",
  "GitHub Actions",
];

export interface Commit {
  branch: BranchId;
  kind: string;
  text: string;
  tools: string[];
  project: Project;
}

const on =
  (branch: BranchId & keyof typeof projects) =>
  (kind: string, text: string, ...used: string[]): Commit => ({
    branch,
    kind,
    text,
    tools: used,
    project: projects[branch],
  });
const travelwise = on("travelwise");
const homeroom = on("homeroom");
const tindatrack = on("tindatrack");
const portfolio = on("portfolio");
const salapiya = on("salapiya");
/** Kept on one line: there's a word joiner after the dash. */
export const boyerMoore = "Boyer–\u2060Moore";

/** The lines are worked out from this order. Each branch's commits stay
 *  together, in the same order as `branches`. */
export const commits: Commit[] = [
  salapiya("feat", "one app for Windows and Android", "flutter"),
  salapiya("feat", "keep everything on the device", "sqlite"),
  salapiya(
    "feat",
    "get two devices to agree",
    "powersync",
    "supabase",
    "postgresql",
  ),
  salapiya("fix", "count every centavo"),
  salapiya("feat", "give it a website", "react", "typescript"),
  travelwise("feat", "plan a trip around a budget", "java"),
  travelwise("feat", "build the screens", "swing"),
  travelwise("feat", `search places with ${boyerMoore}`),
  travelwise("feat", "fit a budget with branch and bound"),
  homeroom("chore", "learn Laravel along the way", "laravel"),
  homeroom("feat", "send and confirm payments", "sqlite"),
  homeroom("feat", "build most of the dashboards", "tailwind"),
  tindatrack("feat", "build the screens", "react", "typescript", "tailwind"),
  tindatrack("feat", "add the server", "node"),
  tindatrack("feat", "save every stock change", "postgresql", "prisma"),
  tindatrack("test", "sell the last item twice", "vitest"),
  portfolio(
    "feat",
    "start my portfolio over",
    "astro",
    "typescript",
    "tailwind",
  ),
  portfolio("feat", "try animation", "anime"),
  portfolio("refactor", "change it again"),
];

/** What's on the closed branch. Each commit there is a whole project. */
export const others: {
  name: string;
  about: string;
  tools: string[];
  project: Project;
}[] = [
  {
    name: "rentease",
    about:
      "A team project that helps landlords keep track of rent and utilities.",
    tools: ["java", "javafx", "mysql"],
    project: projects.rentease,
  },
  {
    name: "radmedics",
    about: "The company website I worked on during my internship.",
    tools: ["laravel", "tailwind"],
    project: projects.radmedics,
  },
  {
    name: "old-portfolio",
    about: "The portfolio I had before this one.",
    tools: ["react", "tailwind"],
    project: projects.oldPortfolio,
  },
];

/** What's on each line of the history: checking a branch out, its commits, and the
 *  closed branch at the very end. */
export type Row =
  | Commit
  | { branch: "main"; checkout: BranchId; tools: string[] }
  | { branch: "other-projects"; tools: string[] };
export const rows: Row[] = [
  ...branches.flatMap(({ id }): Row[] => [
    { branch: "main", checkout: id, tools: [] },
    ...commits.filter(({ branch }) => branch === id),
  ]),
  {
    branch: "other-projects",
    tools: [...new Set(others.flatMap(({ tools }) => tools))],
  },
];

export const usedIn = (tool: string) => [
  ...new Set(
    [...commits, ...others]
      .filter(({ tools }) => tools.includes(tool))
      .map(({ project }) => project),
  ),
];

/** Sizes in the drawing's own units. */
export interface LogLayout {
  /** From one commit to the next. */
  row: number;
  /** From one line to the next. */
  lane: number;
  left: number;
  top: number;
  /** Where the messages start. */
  text: number;
}
export const layouts = {
  /** Message and tools side by side. */
  wide: { row: 40, lane: 40, left: 20, top: 30, text: 98 },
  /** Tools under the message. */
  tall: { row: 74, lane: 27, left: 14, top: 36, text: 68 },
  /** Lines only, for seeing all of it on a small screen. */
  mini: { row: 20, lane: 22, left: 9, top: 10, text: 52 },
} satisfies Record<string, LogLayout>;

/** Every branch is on the same side of main. */
export const laneX = ({ left, lane }: LogLayout, branch: Branch) =>
  branch === "main" ? left : left + lane;
export const rowY = ({ top, row }: LogLayout, index: number) =>
  top + index * row;

/** The rows a branch covers: where it leaves main, and its commits. */
export function rowsOf(id: BranchId) {
  const first = rows.findIndex(({ branch }) => branch === id);
  const last = rows.findLastIndex(({ branch }) => branch === id);
  // The closed one has no checkout above it, so it's a little shorter.
  return { from: first - (id === "other-projects" ? 0.8 : 1), first, last };
}

/** A branch's line. It only ever goes down, so a height gives a place on it. */
export function track(layout: LogLayout, id: BranchId) {
  const { from, first, last } = rowsOf(id);
  const main = laneX(layout, "main");
  const own = laneX(layout, id);
  const [top, bend, bottom] = [from, first, last].map((i) =>
    rowY(layout, i),
  ) as [number, number, number];
  const pull = (bend - top) * 0.6;
  // How far along the bend each height is, measured in small steps.
  const points = [{ x: main, y: top, along: 0 }];
  for (let i = 1; i <= 20; i++) {
    const t = i / 20;
    const ends = (1 - t) ** 3 + 3 * (1 - t) ** 2 * t;
    const x = main * ends + own * (1 - ends);
    const y =
      (1 - t) ** 3 * top +
      3 * (1 - t) ** 2 * t * (top + pull) +
      3 * (1 - t) * t ** 2 * (bend - pull) +
      t ** 3 * bend;
    const before = points.at(-1)!;
    points.push({
      x,
      y,
      along: before.along + Math.hypot(x - before.x, y - before.y),
    });
  }
  points.push({
    x: own,
    y: bottom,
    along: points.at(-1)!.along + bottom - bend,
  });
  const length = points.at(-1)!.along;
  return {
    d: `M${main} ${top}C${main} ${top + pull} ${own} ${bend - pull} ${own} ${bend}V${bottom}`,
    top,
    bottom,
    /** How much of the line is above this height, from 0 to 1. */
    above: (height: number) => {
      if (height <= top) return 0;
      const next = points.findIndex(({ y }) => y >= height);
      if (next < 1) return 1;
      const a = points[next - 1]!;
      const b = points[next]!;
      const part = (height - a.y) / (b.y - a.y);
      return (a.along + (b.along - a.along) * part) / length;
    },
  };
}
