import { animate, createTimeline, eases, stagger } from "animejs";
import {
  between,
  clamp,
  drawable,
  frameIn,
  freeArea,
  prime,
  undraw,
  type Camera,
  type Scene,
} from "./drawing";
import { stackedQuery } from "./landing";

/** About: one drawn desk. The page you were just on turns out to be open on a
 *  screen there; the camera pulls back from it, visits each thing on the desk,
 *  then pulls back again.
 *
 *  Time is in thousandths of a screen of scrolling, so it matches the heights
 *  in line.css: `length`, one screen, and `deskLead` make up the section's
 *  height, and the landing has to stay put until the wipe is over. */
/** Screens of scrolling before it starts. The desk is held under the landing
 *  from the very top, so it can't move while the camera is still catching up. */
const deskLead = 0.45;

type Frame = [x: number, y: number, width: number, height: number];
type Span = [from: number, to: number];
interface Stop {
  at: Span;
  frame: Frame;
  /** The note that shares the screen with this stop. */
  note: number;
}
interface Tour {
  length: number;
  stops: Stop[];
  /** When each note is on, in the order they appear in the page. */
  notes: Span[];
  /** The landing's page gives way to the app. */
  wipe: Span;
  swing: number;
  /** When the first title moves, and the time between titles. */
  anime: Span;
  books: Span;
  hat: number;
  play: number;
  music: number;
  /** A resting point for each note. */
  rests: number[];
}

const whole: Frame = [40, 24, 1420, 754];
const wide: Tour = {
  length: 9000,
  stops: [
    { at: [950, 1400], frame: whole, note: 0 },
    { at: [1950, 2800], frame: [366, 356, 508, 390], note: 1 },
    { at: [3300, 3800], frame: [980, 4, 380, 340], note: 2 },
    { at: [4350, 5000], frame: [96, 20, 880, 344], note: 3 },
    { at: [5450, 6050], frame: [90, 16, 400, 330], note: 4 },
    { at: [6600, 7200], frame: [862, 420, 300, 350], note: 5 },
    { at: [7650, 8250], frame: [1110, 420, 360, 350], note: 6 },
    { at: [8850, 9000], frame: whole, note: 7 },
  ],
  notes: [
    [820, 1500],
    [2200, 2910],
    [3180, 3910],
    [4230, 5110],
    [5330, 6160],
    [6480, 7310],
    [7530, 8360],
    [8680, 9999],
  ],
  wipe: [1850, 2400],
  swing: 3100,
  anime: [4400, 55],
  books: [4650, 40],
  hat: 5450,
  play: 6600,
  music: 7450,
  rests: [1300, 2720, 3700, 4930, 5980, 7130, 8180, 9000],
};
// Upright screens show the landing on the phone, and can't fit a shelf at a
// readable size, so the camera pans along it.
const near: Frame = [226, 90, 648, 690];
const upright: Tour = {
  length: 9800,
  stops: [
    { at: [950, 1400], frame: near, note: 0 },
    { at: [1950, 2800], frame: [214, 526, 172, 220], note: 1 },
    { at: [3300, 3800], frame: [1022, 34, 296, 272], note: 2 },
    { at: [4350, 4750], frame: [494, 90, 456, 250], note: 3 },
    { at: [5250, 5800], frame: [112, 20, 388, 320], note: 3 },
    { at: [6250, 6850], frame: [92, 22, 384, 200], note: 4 },
    { at: [7400, 8000], frame: [884, 440, 276, 330], note: 5 },
    { at: [8450, 9050], frame: [1120, 430, 340, 350], note: 6 },
    { at: [9650, 9800], frame: near, note: 7 },
  ],
  notes: [
    [820, 1500],
    [2200, 2910],
    [3180, 3910],
    [4230, 5910],
    [6130, 6960],
    [7280, 8110],
    [8330, 9160],
    [9480, 10999],
  ],
  wipe: [1850, 2400],
  swing: 3100,
  anime: [5300, 70],
  books: [4400, 45],
  hat: 6250,
  play: 7400,
  music: 8250,
  rests: [1300, 2720, 3700, 5730, 6780, 7930, 8980, 9800],
};
const tour = () => (window.matchMedia(stackedQuery).matches ? upright : wide);

export interface DeskScene extends Scene {
  /** Leaves the last note and moves on into the screen, until what's on it fills
   *  the window. Both run from 0 to 1. Returns where that picture is by then: its
   *  middle and its width, on the page. */
  into: (
    share: number,
    leaving: number,
  ) => { x: number; y: number; width: number };
  /** Out of sight once the next scene covers it. */
  hide: (hidden: boolean) => void;
}

/** When each thing starts being drawn. The screens are already there. */
const drawOrder = [
  ["monitor", -900],
  ["phone", -900],
  ["shelf", 180],
  ["lamp", 260],
  ["games", 320],
  ["degree", 380],
  ["music", 440],
] as const;
const drawnBy = 1330;

/** 0 to 1 and back to 0 across `span`, starting at `from`. */
const bump = (time: number, from: number, span: number) =>
  Math.sin(Math.PI * clamp((time - from) / span));
const within = (time: number, [from, to]: Span) =>
  clamp((time - from) / (to - from));

/** A screen on the desk: its glass, and how far the body reaches around it. */
interface Screen {
  x: number;
  y: number;
  width: number;
  height: number;
  border: number;
  corner: number;
}
const roundRect = ({ x, y, width, height, border, corner }: Screen) => {
  const [l, t, r, b] = [
    x - border,
    y - border,
    x + width + border,
    y + height + border,
  ];
  const c = corner;
  return (
    `M${l + c} ${t}H${r - c}Q${r} ${t} ${r} ${t + c}V${b - c}` +
    `Q${r} ${b} ${r - c} ${b}H${l + c}Q${l} ${b} ${l} ${b - c}V${t + c}Q${l} ${t} ${l + c} ${t}Z`
  );
};

export function deskScene(
  section: HTMLElement,
  landing: HTMLElement,
): DeskScene {
  const all = (selector: string) => [
    ...section.querySelectorAll<HTMLElement | SVGElement>(
      `.about-world ${selector}`,
    ),
  ];
  const one = <T extends Element = SVGElement>(selector: string) =>
    section.querySelector<T>(`.about-world ${selector}`)!;
  const plan = tour();
  const stacked = plan === upright;
  const stage = section.querySelector<HTMLElement>(".scene-stage")!;
  const world = section.querySelector<HTMLElement>("[data-about-world]")!;
  const notes = [...section.querySelectorAll<HTMLElement>("[data-panel]")];
  const page = landing.querySelector<HTMLElement>("[data-landing-screen]")!;
  const field = landing.querySelector<HTMLElement>("[data-landing-field]")!;
  // The screen the landing is open on.
  const host = one(`[data-part="${stacked ? "phone" : "monitor"}"]`);
  const glass = one<HTMLElement>(
    stacked ? "[data-about-phone]" : "[data-about-screen]",
  );
  const pictures = [...world.querySelectorAll("img")];
  const swing = one("[data-swing]");
  const hat = one("[data-hat]");
  const pad = one("[data-pad]");
  const song = one("[data-song]");
  const items = all("[data-item]");
  const presses = all("[data-press]");

  const slab = one<SVGPathElement>("[data-desk-line]");
  const timeline = createTimeline({
    autoplay: false,
    defaults: { ease: "linear" },
  })
    .add(drawable(slab), { draw: ["0 0", "0 1"], duration: 560 }, 80)
    .add(
      all('[data-part="desk"] > *'),
      { fillOpacity: [0, 1], strokeOpacity: [0, 1], duration: 320 },
      320,
    )
    // The lamp flickers, then stays on.
    .add(
      one("[data-glow]"),
      {
        opacity: [
          { from: 0, to: 0, duration: 1 },
          { to: 0.7, duration: 40 },
          { to: 0.15, duration: 50 },
          { to: 0.75, duration: 90 },
        ],
      },
      1130,
    );
  prime(timeline);

  // Everything standing on it is drawn, then filled, piece by piece. There are
  // too many outlines to give each its own tween, so they share the clock.
  // Upright screens can't see the right half yet, so it's simply there.
  const order = drawOrder.map(
    ([name, at]) =>
      [name, stacked && /games|degree|music/.test(name) ? -900 : at] as const,
  );
  const shapes = order.flatMap(([name, at]) => {
    const paths = all(`[data-part="${name}"] .line`);
    const gap = Math.min(50, 320 / paths.length);
    paths.forEach((path) => path.setAttribute("pathLength", "1"));
    return paths.map((path, i) => ({ path, at: at + i * gap, was: -1 }));
  });
  const inks = order.flatMap(([name, at]) =>
    all(`[data-part="${name}"] [data-ink]`).map((ink) => ({
      ink,
      at,
      was: -1,
    })),
  );
  let drawnAt = -1;
  let drawnOn = 0;
  const draw = (time: number, exact = false) => {
    // Nothing changes after this, so leave the drawing alone while the camera
    // moves over it.
    const now = Math.min(time, drawnBy);
    if (now === drawnAt) return;
    // Redrawing is the costly part, so the lines grow thirty times a second
    // while the camera moves at the screen's full rate. `settle` catches up.
    const clock = performance.now();
    if (!exact && now < drawnBy && drawnAt >= 0 && clock - drawnOn < 30) return;
    drawnOn = clock;
    drawnAt = now;
    timeline.seek(now, true);
    // Only touch the pieces being drawn right now.
    shapes.forEach((shape) => {
      const { path, at } = shape;
      const part = clamp((now - at) / 320);
      if (part === shape.was) return;
      shape.was = part;
      const line = clamp((now - at) / 240);
      path.style.visibility = line ? "" : "hidden";
      path.style.strokeDasharray = line < 1 ? `${line} 1` : "";
      path.style.fillOpacity = String(clamp((now - at - 150) / 170));
    });
    inks.forEach((item) => {
      const part = clamp((now - item.at - 300) / 190);
      if (part === item.was) return;
      item.was = part;
      item.ink.style.opacity = String(part);
    });
  };

  // The music keeps playing when the scrolling stops.
  const players = [
    ...all("[data-note]").map((note, i) =>
      animate(note, {
        translateY: [22, -44],
        translateX: [0, i % 2 ? -9 : 9, 0, i % 2 ? 7 : -7],
        rotate: [-10, 10, -8, 8],
        opacity: [0, 1, 1, 0],
        duration: 3000,
        delay: i * 750,
        ease: "linear",
        loop: true,
        autoplay: false,
      }),
    ),
    animate(all("[data-reel]"), {
      rotate: [0, 360],
      duration: 3600,
      delay: stagger(0),
      ease: "linear",
      loop: true,
      autoplay: false,
    }),
  ];
  let playing = false;
  let near = false;
  const listen = (on: boolean) => {
    if (on === playing) return;
    playing = on;
    players.forEach((player) => (on ? player.play() : player.pause()));
  };

  let cameras: { x: number; y: number; scale: number; at: Span }[] = [];
  let width = 0;
  let height = 0;
  let unit = 1;
  let release = 0;
  // Where the landing's page sits on the glass, which it may not quite fill.
  let fit = { x: 0, y: 0, width: 1 };
  let pane: Screen;

  const layout = () => {
    width = stage.clientWidth;
    height = stage.clientHeight;
    release = landing.offsetTop + landing.offsetHeight - height;
    const header =
      document.querySelector<HTMLElement>(".site-header")?.offsetHeight ?? 0;

    // Shape the screen like the window, so the page fits it.
    const shape = width / height;
    if (stacked) {
      const w = Math.max(84, Math.min(135, 180 * shape));
      pane = {
        x: 300 - w / 2,
        y: 544,
        width: w,
        height: 180,
        border: 6,
        corner: 14,
      };
    } else {
      const h = Math.max(180, Math.min(300, 448 / shape));
      // Over the middle of its stand.
      const w = Math.min(448, h * shape);
      pane = {
        x: 620 - w / 2,
        y: 676 - h,
        width: w,
        height: h,
        border: 16,
        corner: 16,
      };
    }
    const outline = roundRect(pane);
    host.querySelector("[data-body]")!.setAttribute("d", outline);
    const cast = host.querySelector("[data-cast]")!;
    cast.setAttribute("d", outline);
    cast.setAttribute("transform", "translate(-12 11)");
    host
      .querySelector("[data-glass]")
      ?.setAttribute(
        "d",
        `M${pane.x} ${pane.y}h${pane.width}v${pane.height}h-${pane.width}z`,
      );
    for (const [name, value] of [
      ["--x", pane.x],
      ["--y", pane.y],
      ["--w", pane.width],
      ["--h", pane.height],
    ] as const)
      glass.style.setProperty(name, String(value));
    const w = Math.min(pane.width, pane.height * shape);
    fit = {
      x: pane.x + (pane.width - w) / 2,
      y: pane.y + (pane.height - w / shape) / 2,
      width: w,
    };

    cameras = plan.stops.map(({ frame, note, at }) => {
      const area = freeArea(notes[note]!, stage, stacked, header);
      return { at, ...frameIn(frame, area, width, height) };
    });
    // Laid out at twice the size of the first view: sharp enough while moving,
    // without a picture too big for a phone to hold. It's redrawn at its exact
    // size whenever the camera stops.
    unit = Math.min(
      Math.max(...cameras.map(({ scale }) => scale)),
      cameras[0]!.scale * (window.devicePixelRatio > 1.3 && !stacked ? 1.5 : 2),
    );
    world.style.width = `${1500 * unit}px`;
    // Start so close that the page fills the window.
    cameras.unshift({
      at: [0, 0],
      scale: width / fit.width,
      x: fit.x + fit.width / 2,
      y: fit.y + fit.width / shape / 2,
    });
  };

  const camera = (time: number) => {
    let next = cameras.findIndex(({ at }) => at[0] > time);
    if (next < 0) next = cameras.length;
    const a = cameras[next - 1]!;
    const b = cameras[Math.min(next, cameras.length - 1)]!;
    const raw = clamp((time - a.at[1]) / Math.max(1, b.at[0] - a.at[1]));
    const view = between(a, b, raw);
    // Pull back a little on the way, as you would to look for the next thing.
    if (next > 1) view.scale *= 1 - 0.12 * Math.sin(Math.PI * raw) ** 2;
    return view;
  };

  const look = ({ x, y, scale }: Camera) => {
    world.style.transform = `translate(${width / 2}px, ${height / 2}px) scale(${scale / unit}) translate(${-x * unit}px, ${-y * unit}px)`;
  };

  let covered = false;
  let latest = 0;
  const render = (progress: number, scroll: number) => {
    const time = progress * plan.length;
    // They're hidden at first, so the browser wouldn't fetch them in time.
    if (progress > 0)
      pictures.forEach((picture) => (picture.loading = "eager"));
    latest = time;
    draw(time);

    // A moving picture keeps the size it was drawn at when it set off. Under the
    // landing, wait at the size of the first view: from right up against the
    // screen, the browser would draw the whole desk many times larger.
    covered = time === 0;
    if (covered) world.style.willChange = "transform";
    const { x, y, scale } = covered ? cameras[1]! : camera(time);
    look({ x, y, scale });

    // The landing's page stays on the glass until the app wipes it away.
    const wipe = eases.inOutSine(within(time, plan.wipe));
    glass.style.setProperty("--wipe", `${wipe * 100}%`);
    glass.dataset.on = String(wipe > 0 && wipe < 1);
    const gone = wipe === 1 || scroll > release;
    page.style.visibility = gone ? "hidden" : "";
    if (!gone) {
      const size = (scale * fit.width) / width;
      page.style.transform = time
        ? `translate(${(fit.x - x) * scale + width / 2}px, ${(fit.y - y) * scale + height / 2}px) scale(${size})`
        : "";
      // In a few steps: each change repaints the whole page, photo and all.
      const corner =
        ((stacked ? 9 : 0) * Math.round(clamp(time / 240) * 5)) / 5;
      field.style.borderRadius = corner
        ? `${(corner * width) / fit.width}px`
        : "";
      const cut = clamp((pane.x + pane.width * wipe - fit.x) / fit.width);
      page.style.clipPath = wipe ? `inset(0 0 0 ${cut * 100}%)` : "";
    }

    // Notes land like paper on the desk.
    notes.forEach((note, i) => {
      const [on, off] = plan.notes[i]!;
      const shown =
        eases.outQuad(clamp((time - on) / 260)) * clamp((off - time) / 160);
      note.style.opacity = String(shown);
      note.style.transform =
        shown === 1
          ? ""
          : `translateY(${(1 - shown) * 32}px) rotate(${(1 - shown) * (i % 2 ? 2 : -2)}deg)`;
      note.style.pointerEvents = shown > 0.5 ? "" : "none";
    });

    // The degree settles on its nail.
    const since = clamp((time - plan.swing) / 1000);
    swing.style.transform = `rotate(${since ? 6 * Math.sin(since * 16) * (1 - since) ** 1.6 : 0}deg)`;

    // Titles slide off the shelf one after another.
    items.forEach((item, i) => {
      const flat = i < 6;
      const [from, gap] = flat ? plan.anime : plan.books;
      const lift = bump(time, from + (flat ? i : i - 6) * gap, 260);
      item.style.transform = flat
        ? `translateX(${lift * 16}px)`
        : `translateY(${lift * -18}px)`;
    });
    const hop = bump(time, plan.hat, 420);
    hat.style.transform = `translateY(${hop * -24}px) rotate(${hop * -8}deg)`;

    const play = clamp((time - plan.play) / 800);
    pad.style.transform = `rotate(${Math.sin(play * 19) * 4 * Math.sin(Math.PI * play)}deg)`;
    presses.forEach((press, i) => {
      const down = bump(time, plan.play + 80 + i * 110, 150);
      press.style.transform = `scale(${1 - down * 0.4})`;
    });
    const volume = clamp((time - plan.music) / 250);
    song.style.opacity = String(volume);
    near = volume > 0;
    listen(near && onScreen && !covering);
  };

  let covering = false;
  let onScreen = true;
  const observer = new IntersectionObserver(([entry]) => {
    onScreen = entry!.isIntersecting;
    listen(near && onScreen && !covering);
  });
  observer.observe(stage);

  return {
    section,
    lead: -deskLead,
    pace: 1.5 / plan.length,
    layout,
    render,
    // Drawn at its exact size when still; moved as one picture otherwise.
    settle: (still) => {
      if (still) draw(latest, true);
      world.style.willChange = still && !covered ? "auto" : "transform";
    },
    find: (element) => {
      const index = notes.findIndex((note) => note.contains(element));
      return index < 0 ? undefined : plan.rests[index]! / plan.length;
    },
    into: (share, leaving) => {
      const view = between(cameras.at(-1)!, cameras[0]!, share);
      if (latest === plan.length) {
        look(view);
        const note = notes.at(-1)!;
        note.style.opacity = String(1 - leaving);
        note.style.transform = leaving ? `translateY(${leaving * 32}px)` : "";
        note.style.pointerEvents = leaving < 0.5 ? "" : "none";
      }
      return {
        x: (fit.x + fit.width / 2 - view.x) * view.scale + width / 2,
        y:
          (fit.y + (fit.width * height) / width / 2 - view.y) * view.scale +
          height / 2,
        width: fit.width * view.scale,
      };
    },
    hide: (hidden) => {
      stage.style.visibility = hidden ? "hidden" : "";
      covering = hidden;
      listen(near && onScreen && !covering);
    },
    revert: () => {
      observer.disconnect();
      players.forEach((player) => player.revert());
      timeline.revert();
      undraw([slab]);
      shapes.forEach(({ path }) => path.removeAttribute("pathLength"));
      [
        world,
        glass,
        page,
        swing,
        hat,
        pad,
        song,
        ...notes,
        ...items,
        ...presses,
        ...shapes.map(({ path }) => path),
        ...inks.map(({ ink }) => ink),
      ].forEach((el) => el.removeAttribute("style"));
      field.style.removeProperty("border-radius");
      stage.style.removeProperty("visibility");
      delete glass.dataset.on;
    },
  };
}
