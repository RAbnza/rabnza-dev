import { eases } from "animejs";
import {
  branches,
  colors,
  laneX,
  layouts,
  rows as history,
  rowsOf,
  rowY,
  track,
  type Branch,
} from "@/data/skills";
import { leaveLog } from "@/lib/skillsSearch";
import type { DeskScene } from "./desk";
import { between, clamp, freeArea, type Camera, type Scene } from "./drawing";
import { stackedQuery } from "./landing";

/** Skills: the desk's screen turns into a terminal, and the camera goes into it.
 *  It lists the branches, then the camera follows main down as each project is
 *  checked out, and pulls back at the end so all of it can be searched. The branch
 *  with the other projects comes last and stays closed until someone asks for it.
 *
 *  Everything about the drawing follows from one number: how far down the line
 *  has been drawn.
 *
 *  Times are thousandths of a screen of scrolling and have to match the heights
 *  in line.css: `length` and one screen make up the section, and the desk has to
 *  stay put until `inside` is over. */
type Span = [from: number, to: number];

/** The last note leaves, and the camera goes into the screen. */
const leaving: Span = [150, 380];
const going: Span = [220, 950];
/** Salapiya on the screen gives way to the terminal, early on. */
const turning: Span = [230, 430];
/** The terminal fills the window while the desk is swapped for the history. */
const inside: Span = [950, 1050];
const intro: Span = [1020, 1860];
const introRest = 1500;

/** When each project's part begins and ends. */
const parts: Record<string, Span> = {
  salapiya: [1800, 3600],
  travelwise: [3600, 4520],
  homeroom: [4520, 5360],
  tindatrack: [5360, 6260],
  portfolio: [6260, 7120],
};
/** The closed branch is drawn, and stays for a moment. */
const invite: Span = [7160, 7430];
const outro: Span = [7700, 8200];
const endings = {
  wide: { length: 8400, usual: [7950, 9999] as Span, usualRest: 8400 },
  tall: { length: 8950, usual: [8000, 8630] as Span, usualRest: 8410 },
};
const search: Span = [8620, 9999];

/** Its card comes along with its commits, or after them when there isn't room for
 *  both, once the camera has made room. */
const plan = branches.map(({ id }) => {
  const [from, to] = parts[id]!;
  const at = (share: number) => from + (to - from) * share;
  const star = id === "salapiya";
  return {
    id,
    star,
    draw: [at(star ? 0.02 : 0.06), at(star ? 0.52 : 0.56)] as Span,
    turn: [at(star ? 0.6 : 0.63), at(star ? 0.73 : 0.76)] as Span,
    beside: at(0.35),
    after: at(star ? 0.66 : 0.63),
    off: to + 90,
    rest: at(0.92),
  };
});

/** The tag stops this far past the line, in rows, so the message beside the last
 *  commit is done appearing. */
const past = 0.3;

const within = (time: number, [from, to]: Span) =>
  clamp((time - from) / (to - from));

export function skillsScene(section: HTMLElement, desk: DeskScene): Scene {
  const stacked = window.matchMedia(stackedQuery).matches;
  const oneLine = window.matchMedia(
    "(min-width: 75rem) and (min-aspect-ratio: 1001/1000)",
  );
  const ending = endings[stacked ? "tall" : "wide"];
  const get = <T extends Element = HTMLElement>(selector: string) =>
    section.querySelector<T>(selector)!;
  const all = <T extends Element = HTMLElement>(selector: string) => [
    ...section.querySelectorAll<T>(selector),
  ];
  const stage = get("[data-skills-stage]");
  const ground = get("[data-skills-ground]");
  const world = get("[data-log]");
  const rowList = get("[data-log-rows]");
  const head = get("[data-log-head]");
  const list = get("[data-log-list]");
  const terminal = get("[data-skills-terminal]");
  const mini = get("[data-mini]");
  const miniExit = get("[data-mini-exit]");
  const card = get("[data-skills-card]");
  const end = get("[data-skills-end]");
  const cards = branches.map(({ id }) => get(`.pull[data-project="${id}"]`));
  const pictures = all<HTMLImageElement>("img");
  const next = document.querySelector<HTMLElement>("#pull-request");

  const endPanels = stacked ? [...end.children] : [end];
  const panels = [
    get("[data-panel]"),
    ...cards,
    ...(endPanels as HTMLElement[]),
  ];
  const rests = [
    introRest,
    ...plan.map(({ rest }) => rest),
    ending.usualRest,
    ending.length,
  ];
  // The search comes last here, and first on the ordinary page.
  const home = end.nextSibling;
  const homeParent = end.parentElement!;
  stage.append(end, card);

  const lastRow = history.length - 1;
  /** Main beside the history, and then on out of it. */
  const [main, exit] = all("[data-main]") as [HTMLElement, HTMLElement];
  let mainWas = -1;
  let exitWas = -1;
  const dots = all("[data-dot] > i").map((dot) => ({ dot, was: -1 }));
  const rows = all("[data-row]").map((row) => ({ row, was: -1 }));

  let width = 0;
  let height = 0;
  let layout = layouts.tall as (typeof layouts)["tall" | "wide"];
  let tracks: {
    path: SVGPathElement;
    dotted: boolean;
    above: (height: number) => number;
    was: number;
  }[] = [];
  /** The final view is too small for the messages, so it's lines and names. */
  let compact = false;
  let pitch = 1;
  /** Screen pixels per unit when it's drawn, so the ride is pin sharp. */
  let unit = 1;
  let exitLength = 0;
  let start: Camera;
  let whole: Camera;
  let moves: { at: Span; from: Camera; to: Camera }[] = [];
  /** Where the line is, and the tag and messages just ahead of it. */
  let draws: { at: Span; from: number; to: number; ahead: number }[] = [];
  /** The camera pulls back for the end. */
  let leave = outro;
  let spans: Span[] = [];

  // Measured when it's first needed. Until then the browser skips everything on
  // the stage, which keeps the page quick to start.
  let measured = false;
  let awake = false;
  const measure = () => {
    measured = true;
    width = stage.clientWidth;
    height = stage.clientHeight;
    const name = oneLine.matches ? "wide" : "tall";
    layout = layouts[name];
    world.style.setProperty("--u", "1px");
    const header =
      document.querySelector<HTMLElement>(".site-header")?.offsetHeight ?? 0;
    const area = (note: HTMLElement) => freeArea(note, stage, stacked, header);
    // Read everything before anything else is written.
    const room = {
      intro: area(panels[0]!),
      whole: area(panels.at(-1)!),
      cards: cards.map(area),
      none: {
        left: 0,
        top: header + 12,
        right: width,
        bottom: height - 20,
      },
    };
    const reach =
      layout.text + Math.max(...rows.map(({ row }) => reachOf(row))) + 4;
    const y = (index: number) => rowY(layout, index);
    const mainX = laneX(layout, "main");
    const textHalf = name === "wide" ? 14 : 32;
    const below = past * layout.row + headBelow() + 15;

    // Everything at once: as many pixels per row as there's room for.
    const rowsTall = history.length + 0.4;
    pitch = Math.min(
      (room.whole.bottom - room.whole.top) / rowsTall,
      layout.row,
    );
    compact = name === "tall" || (17 * pitch) / layout.row < 11;
    if (compact) pitch = Math.min(pitch, 24);
    mini.style.setProperty("--m", `${pitch / layouts.mini.row}px`);
    const overview = (
      { left, top, right, bottom }: typeof room.none,
      beside: number,
    ): Camera => {
      const step = Math.min(
        (bottom - top) / rowsTall,
        compact ? 24 : layout.row,
      );
      const scale = step / layout.row;
      const small = step / layouts.mini.row;
      const text = compact ? layouts.mini.text * small : layout.text * scale;
      const x = compact ? laneX(layouts.mini, "main") * small : mainX * scale;
      const from = left + Math.max(0, right - left - text - beside) / 2;
      return {
        scale,
        x: mainX - (from + x - width / 2) / scale,
        y:
          y(0) +
          ((lastRow + 0.4) * layout.row) / 2 -
          ((top + bottom) / 2 - height / 2) / scale,
      };
    };
    const names = 130;
    const wholeStep = pitch / layout.row;
    whole = overview(
      room.whole,
      compact ? names : (reach - layout.text) * wholeStep,
    );

    // Riding down: the same size all the way, so the camera only slides.
    const most =
      name === "wide" ? Math.min(1.6, Math.max(1.25, height / 764)) : 1.3;
    const fits = Math.min(
      ...[...room.cards, room.none].map(
        ({ left, right }) => (right - left - 8) / reach,
      ),
      most,
    );
    const needs = plan.map(({ id }) => {
      const { from, last } = rowsOf(id);
      return y(last) - y(from) + textHalf + below;
    });
    // A little smaller if that lets the commits and their card share the screen.
    const share = Math.min(
      ...room.cards
        .slice(0, 4)
        .map(({ top, bottom }, i) => (bottom - top) / needs[i]!),
    );
    const scale = share > fits * 0.88 ? Math.min(fits, share) : fits;
    const see = (
      from: number,
      to: number,
      { left, top, right, bottom }: typeof room.none,
    ): Camera => {
      const a = y(from) - textHalf;
      const b = y(to) + below;
      // Too tall for the space: keep the newest part in view.
      const middle =
        (b - a) * scale <= bottom - top + 1
          ? (a + b) / 2 - ((top + bottom) / 2 - height / 2) / scale
          : b - (bottom - height / 2) / scale;
      return {
        scale,
        x: reach / 2 - ((left + right) / 2 - width / 2) / scale,
        y: middle,
      };
    };
    unit = scale;
    world.style.setProperty("--u", `${unit}px`);
    terminal.style.setProperty("--u", `${unit}px`);

    // The list comes first, smaller if it has to share a short screen.
    for (const item of [list, terminal]) item.style.removeProperty("--fit");
    const free = room.intro.bottom - room.intro.top;
    const fit = Math.min(1, free / (list.offsetHeight + 8));
    for (const item of [list, terminal])
      item.style.setProperty("--fit", `${fit}`);
    const listTall = list.offsetHeight;
    const listEnd = list.offsetTop + listTall;
    const listMiddle =
      room.intro.top + Math.min(free / 2, listTall / 2 + height * 0.16);
    start = {
      scale,
      x: see(0, 0, room.intro).x,
      y: (listEnd - listTall / 2 - (listMiddle - height / 2)) / scale,
    };
    terminal.style.left = `${(0 - start.x) * scale + width / 2 + list.offsetLeft}px`;
    terminal.style.top = `${(0 - start.y) * scale + height / 2 + list.offsetTop}px`;

    moves = [];
    draws = [];
    spans = [intro];
    let view = start;
    let drawn = y(0) - layout.row;
    let ahead = 0;
    plan.forEach((part, i) => {
      const { from, last } = rowsOf(part.id);
      const free = room.cards[i]!;
      const apart = part.star || needs[i]! * scale > free.bottom - free.top + 1;
      const done = see(from, last, free);
      const drawing = apart
        ? { ...see(from, last, room.none), x: done.x }
        : done;
      moves.push({ at: part.draw, from: view, to: drawing });
      if (apart) moves.push({ at: part.turn, from: drawing, to: done });
      view = done;
      // The first line waits for the camera to come most of the way.
      const at: Span = i
        ? part.draw
        : [part.draw[0] + (part.draw[1] - part.draw[0]) * 0.3, part.draw[1]];
      draws.push({ at, from: drawn, to: y(last), ahead });
      drawn = y(last);
      ahead = past * layout.row;
      spans.push([apart ? part.after : part.beside, part.off]);
    });
    // Last, the closed branch, under the one before it.
    const closing = {
      ...see(rowsOf(plan.at(-1)!.id).from, lastRow, room.none),
      x: view.x,
    };
    moves.push({ at: invite, from: view, to: closing });
    draws.push({ at: invite, from: drawn, to: y(lastRow), ahead });
    view = closing;
    // On a short phone all of it only fits above the search, so the camera waits
    // for that.
    leave =
      stacked &&
      area(endPanels[0] as HTMLElement).bottom < room.whole.bottom - 60
        ? [8500, 8820]
        : outro;
    moves.push({ at: leave, from: view, to: whole });
    spans.push(ending.usual, search);

    exitLength = height / whole.scale;
    world.style.setProperty("--exit-length", `${exitLength * unit}px`);
    tracks = [...branches.map(({ id }) => id), "other-projects" as const].map(
      (id) => ({
        path: get<SVGPathElement>(`[data-track="${name}-${id}"] path`),
        dotted: id === "other-projects",
        above: track(layout, id).above,
        was: -1,
      }),
    );
    mainWas = exitWas = -1;
    [...dots, ...rows].forEach((item) => (item.was = -1));
    drawnAt = -1;
    headShown = undefined;

    next?.style.setProperty(
      "--exit",
      `${(mainX - whole.x) * whole.scale + width / 2}px`,
    );
    next?.style.setProperty(
      "--exit-width",
      `${compact ? (3.6 * pitch) / layouts.mini.row : 6 * whole.scale}px`,
    );
  };
  const reachOf = (row: HTMLElement) =>
    Math.max(
      ...[...row.children]
        .filter((part) => !part.matches(".sr-only"))
        .map((part) => {
          const box = part as HTMLElement;
          return box.offsetLeft + box.offsetWidth;
        }),
    );
  /** The tag stays just ahead of the tip, clear of the message beside it. */
  const headBelow = () => (layout === layouts.wide ? 21 : 31);

  const camera = (time: number) => {
    const move = moves.findLast(({ at }) => time >= at[0]);
    if (!move) return start;
    return between(move.from, move.to, within(time, move.at));
  };
  /** How far down the line has been drawn, and the tag ahead of it. */
  const depth = (time: number) => {
    const step = draws.findLast(({ at }) => time >= at[0]);
    if (!step) return { line: draws[0]!.from, tag: draws[0]!.from };
    const share = eases.inOutSine(within(time, step.at));
    const line = step.from + (step.to - step.from) * share;
    return {
      line,
      tag: line + step.ahead + (past * layout.row - step.ahead) * share,
    };
  };
  /** Checking a branch out moves the tag to it, and in the end it's back on main. */
  const branchAt = (deep: number): Branch =>
    (deep < rowY(layout, lastRow - 0.5) &&
      branches.findLast(({ id }) => deep >= rowY(layout, rowsOf(id).from - 0.1))
        ?.id) ||
    "main";

  /** The closed branch is dotted while it's being drawn too, as in `line.css`. */
  const dashes = (share: number) => {
    const list = [];
    for (let at = 0; at < share; at += 0.14)
      list.push(Math.min(0.09, share - at), 0.05);
    return [...list.slice(0, -1), 1].join(" ");
  };

  let drawnAt = -1;
  let drawnOn = 0;
  let headShown: Branch | undefined;
  const draw = (
    { line, tag }: ReturnType<typeof depth>,
    leaves: number,
    exact = false,
  ) => {
    const now = tag + leaves * exitLength;
    if (now === drawnAt) return;
    // As on the desk: the lines grow thirty times a second while the camera
    // moves at the screen's full rate, and only what's changing is touched.
    const clock = performance.now();
    if (!exact && drawnAt >= 0 && clock - drawnOn < 30) return;
    drawnOn = clock;
    drawnAt = now;
    const grown = clamp(
      (line - rowY(layout, 0)) / (rowY(layout, lastRow) - rowY(layout, 0)),
    );
    if (grown !== mainWas) {
      mainWas = grown;
      main.style.transform = grown === 1 ? "" : `scaleY(${grown})`;
    }
    if (leaves !== exitWas) {
      exitWas = leaves;
      exit.style.transform = leaves === 1 ? "" : `scaleY(${leaves})`;
    }
    tracks.forEach((item) => {
      // Rounded, so a branch that's done isn't left a hair short of it.
      const share = Math.round(item.above(line) * 1000) / 1000;
      if (share === item.was) return;
      item.was = share;
      item.path.style.visibility = share ? "" : "hidden";
      item.path.style.strokeDasharray =
        share < 1 ? (item.dotted ? dashes(share) : `${share} 1`) : "";
    });
    history.forEach((_, i) => {
      const y = rowY(layout, i);
      const pop = eases.outCubic(clamp((line - y) / layout.row / 0.12 + 1));
      const dot = dots[i]!;
      if (dot.was !== pop) {
        dot.was = pop;
        dot.dot.style.transform = pop === 1 ? "" : `scale(${pop})`;
      }
      const seen = eases.outQuad(
        clamp(((tag - y) / layout.row + 0.06) / (past + 0.05)),
      );
      const row = rows[i]!;
      if (row.was !== seen) {
        row.was = seen;
        row.row.style.visibility = seen ? "" : "hidden";
        row.row.style.opacity = seen === 1 ? "" : String(seen);
        row.row.style.transform =
          seen === 1 ? "" : `translateX(${(1 - seen) * 18 * unit}px)`;
      }
    });
  };

  let latest = 0;
  let open = false;
  let shown = false;
  const render = (progress: number) => {
    const time = progress * ending.length;
    latest = time;
    if (!awake && !time) return;
    awake = true;
    if (!measured) measure();

    // Into the screen. The picture lies exactly over the one on the desk.
    const spot = desk.into(
      eases.inOutSine(within(time, going)),
      within(time, leaving),
    );
    const arrived = time >= inside[0];
    if (arrived !== shown) {
      shown = arrived;
      stage.dataset.on = String(arrived);
      // Whatever was showing goes with it, back to the desk.
      if (!arrived)
        for (const part of [world, mini]) part.style.visibility = "";
      desk.hide(arrived);
    }
    const view = camera(time);
    const place = (x: number, y: number) => ({
      x: (x - view.x) * view.scale + width / 2,
      y: (y - view.y) * view.scale + height / 2,
    });
    const deep = depth(time);
    const leaves = eases.inOutSine(within(time, leave));
    if (arrived) {
      // The line goes on in the next section, so it has to reach the end of this one.
      draw(deep, leaves, leaves === 1);
      // The small version takes over where the messages would be too small.
      const near = compact
        ? clamp(
            Math.log(view.scale / whole.scale) / Math.log(unit / whole.scale),
          )
        : 1;
      const big = clamp((near - 0.3) / 0.4);
      const small = clamp((0.75 - near) / 0.4);
      world.style.visibility = big ? "visible" : "";
      world.style.opacity = big === 1 ? "" : String(big);
      const origin = place(0, 0);
      world.style.transform = `translate(${origin.x}px, ${origin.y}px) scale(${view.scale / unit})`;
      mini.style.visibility = small ? "visible" : "";
      if (small) {
        const size = (view.scale * layout.row) / pitch;
        const m = pitch / layouts.mini.row;
        const at = place(laneX(layout, "main"), rowY(layout, 0));
        mini.style.opacity = small === 1 ? "" : String(small);
        mini.style.transform = `translate(${at.x - laneX(layouts.mini, "main") * m * size}px, ${at.y - layouts.mini.top * m * size}px) scale(${size})`;
        miniExit.style.transform = leaves === 1 ? "" : `scaleY(${leaves})`;
      }
      ground.style.transform = `translate(${(-view.x * 0.4) % 60}px, ${(-view.y * 0.4) % 60}px)`;

      const branch = branchAt(deep.tag);
      const tagged = within(time, [
        draws[0]!.at[0] + 60,
        draws[0]!.at[0] + 180,
      ]);
      head.style.opacity = String(tagged);
      if (branch !== headShown) {
        headShown = branch;
        head.textContent = `HEAD → ${branch}`;
        head.style.setProperty("--c", colors[branch]);
      }
      head.style.transform = `translate(${layout.text * unit}px, ${(deep.tag + headBelow()) * unit}px) translateY(-50%)`;
    }

    // It can be reached with Tab before it's in view, so it's only see-through.
    const listed = arrived ? 1 - clamp(leaves * 2.5) : 0;
    list.style.opacity = String(listed);
    list.style.pointerEvents = listed > 0.5 ? "auto" : "none";

    // The terminal, exactly over the glass, then dissolving into the history.
    const flying = time > going[0] && time < inside[1];
    card.style.visibility = flying ? "visible" : "hidden";
    if (flying) {
      const size = spot.width / width;
      card.style.opacity = String(
        within(time, turning) * (1 - within(time, inside)),
      );
      card.style.transform = `translate(${spot.x - (width * size) / 2}px, ${spot.y - (height * size) / 2}px) scale(${size})`;
    }

    panels.forEach((note, i) => {
      const [on, off] = spans[i]!;
      const seen =
        eases.outQuad(clamp((time - on) / 240)) * clamp((off - time) / 130);
      note.style.opacity = String(seen);
      note.style.transform =
        seen === 1
          ? ""
          : `translateY(${(1 - seen) * 32}px) rotate(${(1 - seen) * (i % 2 ? 1.5 : -1.5)}deg)`;
      note.style.pointerEvents = seen > 0.5 ? "auto" : "none";
    });

    // Only the whole history can be searched.
    const usable = time >= (stacked ? search[0] : ending.usual[0]) + 60;
    if (usable !== open) {
      open = usable;
      if (!usable) section.dispatchEvent(new Event(leaveLog));
    }
  };

  // Fetched during the desk's last stops, well before they're needed.
  const observer = new IntersectionObserver(
    ([entry]) => {
      if (!entry!.isIntersecting) return;
      pictures.forEach((picture) => (picture.loading = "eager"));
      if (awake) return;
      awake = true;
      render(latest / ending.length);
    },
    { rootMargin: "200% 0px" },
  );
  observer.observe(section);

  return {
    section,
    lead: 0,
    pace: 1.5 / ending.length,
    layout: () => {
      measured = false;
    },
    render,
    settle: (resting) => {
      if (resting && shown)
        draw(depth(latest), eases.inOutSine(within(latest, leave)), true);
      const moving = resting && latest > inside[1] ? "auto" : "transform";
      for (const part of [world, mini, ground]) part.style.willChange = moving;
    },
    find: (element) => {
      if (list.contains(element)) return introRest / ending.length;
      const index = panels.findIndex((panel) => panel.contains(element));
      return index < 0 ? undefined : rests[index]! / ending.length;
    },
    // The projects on the way would only flash by.
    heading: (to) =>
      cards.forEach((card) =>
        card.toggleAttribute("data-passed", !!to && card !== to),
      ),
    revert: () => {
      observer.disconnect();
      desk.hide(false);
      section.dispatchEvent(new Event(leaveLog));
      // Back to the page's own order.
      homeParent.insertBefore(end, home);
      delete stage.dataset.on;
      world.style.removeProperty("--u");
      for (const name of ["--exit", "--exit-width"])
        next?.style.removeProperty(name);
      [
        world,
        rowList,
        ground,
        mini,
        miniExit,
        list,
        terminal,
        card,
        main,
        exit,
        head,
        ...panels,
        ...all<SVGPathElement>("[data-track] path"),
      ].forEach((element) => element.removeAttribute("style"));
      // These keep the places they were written with.
      for (const element of [
        ...dots.map(({ dot }) => dot),
        ...rows.map(({ row }) => row),
      ])
        for (const name of ["opacity", "transform", "visibility"])
          element.style.removeProperty(name);
    },
  };
}
