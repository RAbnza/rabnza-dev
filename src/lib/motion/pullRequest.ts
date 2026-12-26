import { eases } from "animejs";
import { art, outline, tangle } from "@/data/pullRequest";
import { clamp, offsetIn, type Scene } from "./drawing";
import { stackedQuery } from "./landing";

/** The pull request: main comes down out of the history into the light and gets
 *  tangled around some loose notes. Every change then does something to it, until
 *  it's an app on a laptop and a phone, and it goes on down into the merge.
 *
 *  Times are thousandths of a screen of scrolling, from when the stage locks, and
 *  have to match the height in pull-request.css: `length` and one screen. Before
 *  that, from `-arrival`, it's still coming up with the strip above it. */
type Span = [from: number, to: number];

const length = 2900;
/** Along the top and down to the picture, and only then around the notes: it's one
 *  line, so no part of it can start before the last one has arrived. */
const enter: Span = [-880, -110];
const tangling: Span = [enter[1], 260];
/** The title makes way for the changes. */
const clears: Span = [330, 470];
/** When each change begins, far enough apart to be read where they take turns. The
 *  rest of it follows from that. */
const starts = [480, 1300, 2090];
const change = {
  without: [0, 170] as Span,
  strike: [200, 300] as Span,
  with: [270, 420] as Span,
  proof: [360, 450] as Span,
  picture: [270, 580] as Span,
  rest: 640,
};
const leave: Span = [2680, 2890];

const within = (time: number, [from, to]: Span) =>
  clamp((time - from) / (to - from));
const after = (start: number, [from, to]: Span): Span => [
  start + from,
  start + to,
];

interface Point {
  x: number;
  y: number;
}
/** Points evenly along a path of only "M", "C" and "S". The browser can do this too,
 *  but Firefox takes long enough over so many curves to skip a few frames. */
function alongCurves(d: string, count: number): Point[] {
  const numbers = d.match(/-?[\d.]+/g)!.map(Number);
  const pairs = Array.from({ length: numbers.length / 2 }, (_, i) => ({
    x: numbers[i * 2]!,
    y: numbers[i * 2 + 1]!,
  }));
  const rest = pairs.slice(2);
  let [from, bend] = pairs as [Point, Point];
  const fine: (Point & { at: number })[] = [{ ...from, at: 0 }];
  for (let i = 0; i < rest.length; i += 2) {
    const pull = rest[i]!;
    const to = rest[i + 1]!;
    for (let step = 1; step <= 40; step++) {
      const t = step / 40;
      const u = 1 - t;
      const mix = (key: "x" | "y") =>
        u * u * u * from[key] +
        3 * u * u * t * bend[key] +
        3 * u * t * t * pull[key] +
        t * t * t * to[key];
      const last = fine.at(-1)!;
      const x = mix("x");
      const y = mix("y");
      fine.push({ x, y, at: last.at + Math.hypot(x - last.x, y - last.y) });
    }
    // The next curve carries on in the same direction.
    bend = { x: 2 * to.x - pull.x, y: 2 * to.y - pull.y };
    from = to;
  }
  const total = fine.at(-1)!.at;
  let next = 1;
  return Array.from({ length: count }, (_, i) => {
    const at = (total * i) / (count - 1);
    while (next < fine.length - 1 && fine[next]!.at < at) next++;
    const a = fine[next - 1]!;
    const b = fine[next]!;
    const share = (at - a.at) / (b.at - a.at);
    return { x: a.x + (b.x - a.x) * share, y: a.y + (b.y - a.y) * share };
  });
}

/** Where my line passes the merge box, and goes into it from the side. */
export function mergeEntry(box: HTMLElement, contact: HTMLElement) {
  const place = offsetIn(box, contact);
  // Down the middle of the gap beside it, or in the margin of a narrow screen.
  const gap = parseFloat(getComputedStyle(box.parentElement!).columnGap) || 0;
  const x = place.x > gap * 2 ? place.x - gap / 2 : place.x / 2;
  return { ...place, enter: x };
}

export function pullRequestScene(section: HTMLElement): Scene {
  const stacked = window.matchMedia(stackedQuery).matches;
  const get = <T extends Element = HTMLElement>(selector: string) =>
    section.querySelector<T>(selector)!;
  const all = <T extends Element = HTMLElement>(selector: string) => [
    ...section.querySelectorAll<T>(selector),
  ];
  const stage = get(".scene-stage");
  const bridge = get("[data-bridge]");
  const bridgeLine = get("[data-bridge-line]");
  const bar = get("[data-request-bar]");
  const small = get("[data-request-small]");
  const title = get("[data-request-title]");
  const file = get("[data-diff]");
  const drawing = get("[data-request-art]");
  const screen = get("[data-screen]");
  const sweep = get<SVGPathElement>("[data-sweep]");
  const phone = get("[data-phone]");
  const morph = get<SVGPathElement>("[data-morph]");
  const slips = all<SVGGElement>("[data-slip]");
  const checks = all<SVGElement>("[data-check]");
  const pictures = all<HTMLImageElement>("img");
  const [into, out] = all<SVGPathElement>("[data-request-link]") as [
    SVGPathElement,
    SVGPathElement,
  ];
  const diffs = all("[data-change]").map((element, i) => ({
    element,
    start: starts[i]!,
    without: element.querySelector<HTMLElement>("[data-without]")!,
    strike: element.querySelector<HTMLElement>("[data-strike]")!,
    with: element.querySelector<HTMLElement>("[data-with]")!,
    proof: element.querySelector<HTMLElement>("[data-proof]")!,
  }));
  const contact = document.querySelector<HTMLElement>("#contact")!;
  const box = contact.querySelector<HTMLElement>("[data-merge]")!;

  /** "1 0.4 0.8": that part of the second change's time. */
  const spanOf = (value: string): Span => {
    const [index, a, b] = value.split(" ").map(Number) as [
      number,
      number,
      number,
    ];
    const [from, to] = after(starts[index]!, change.picture);
    return [from + (to - from) * a, from + (to - from) * b];
  };
  const lines = [
    ...all<SVGPathElement>("[data-draw]").map((path) => ({
      path,
      at: spanOf(path.dataset.draw!),
      was: -1,
    })),
    { path: into, at: enter, was: -1 },
    { path: out, at: leave, was: -1 },
  ];
  const fades = all("[data-fade]").map((element) => ({
    element,
    at: spanOf(element.dataset.fade!),
    was: -1,
  }));

  /** Two shapes of one line, as the same number of points, to go between them. */
  const count = 220;
  const outlined = (d: string) => {
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", d);
    const total = path.getTotalLength();
    return Array.from({ length: count }, (_, i) =>
      path.getPointAtLength((total * i) / (count - 1)),
    );
  };
  // On its way in from the link above.
  const app = `M${art.line} 0V${art.screen.y}${outline.slice(outline.indexOf("H"))}`;
  let shapes: [Point[], Point[]] | undefined;
  let shapeWas = -1;
  const shape = (share: number) => {
    if (share === shapeWas) return;
    shapeWas = share;
    if (share === 0 || share === 1)
      return morph.setAttribute("d", share ? app : tangle);
    shapes ??= [alongCurves(tangle, count), outlined(app)];
    const [a, b] = shapes;
    morph.setAttribute(
      "d",
      "M" +
        a
          .map((from, i) => {
            const to = b[i]!;
            const x = from.x + (to.x - from.x) * share;
            const y = from.y + (to.y - from.y) * share;
            return `${x.toFixed(1)} ${y.toFixed(1)}`;
          })
          .join("L"),
    );
  };

  let height = 0;
  let tall = 0;
  // Measured when it's first needed; until then the browser skips the stage.
  let measured = false;
  let awake = false;
  const measure = () => {
    measured = true;
    // Read everything before anything is written.
    const width = stage.clientWidth;
    height = stage.clientHeight;
    tall = bridge.offsetHeight;
    const picture = offsetIn(drawing, stage);
    const head = offsetIn(bar, stage);
    const goal = mergeEntry(box, contact).enter;
    const exit =
      parseFloat(section.style.getPropertyValue("--exit")) || width * 0.14;

    // Beside main where that comes down through it.
    small.style.marginLeft =
      exit > head.x - 12 && exit < head.x + small.offsetWidth + 12
        ? `${exit - head.x + 22}px`
        : "";

    const unit = picture.width / art.width;
    const stroke = Math.max(2.4, 5 * Math.min(1, unit * 1.1));
    for (const element of [section, contact])
      element.style.setProperty("--thick", `${stroke}px`);
    drawing.style.setProperty("--line-scale", String(stroke / unit / 4));

    // Under the bar like a rule, then down into the picture.
    const top = head.y + head.height + 2;
    const x = picture.x + art.line * unit;
    const r = Math.min(20, Math.max(8, (picture.y - top) * 0.8));
    into.setAttribute(
      "d",
      `M${exit} 0V${top - r}q0 ${r} ${r} ${r}H${x - r}q${r} 0 ${r} ${r}V${picture.y + 1}`,
    );
    // From under the laptop, clear of the words, to beside the merge box.
    const floor = picture.y + art.floor * unit;
    if (stacked) {
      const side = picture.x + 18 * unit;
      const low = picture.y + 380 * unit;
      const reach = Math.max(8, side - goal);
      out.setAttribute(
        "d",
        `M${side} ${low}C${side - reach * 0.7} ${low} ${goal} ${low + 6} ${goal} ${low + 40}V${height}`,
      );
    } else {
      const bend = (height - floor) / 2;
      const turn = Math.min(24, bend);
      const way = Math.sign(goal - x) || 1;
      out.setAttribute(
        "d",
        Math.abs(goal - x) < 2 * turn
          ? `M${x} ${floor}C${x} ${floor + bend} ${goal} ${height - bend} ${goal} ${height}`
          : `M${x} ${floor}V${height - bend - turn}q0 ${turn} ${way * turn} ${turn}` +
              `H${goal - way * turn}q${way * turn} 0 ${way * turn} ${turn}V${height}`,
      );
    }
    for (const item of [...lines, ...fades]) item.was = -1;
  };

  const drawTo = (path: SVGPathElement, share: number) => {
    path.style.visibility = share ? "" : "hidden";
    path.style.strokeDasharray = share < 1 ? `${share} 1` : "";
  };
  /** Written from left to right. */
  const write = (element: HTMLElement, share: number) => {
    element.style.opacity = share ? "" : "0";
    element.style.clipPath =
      share === 1 ? "" : `inset(0 ${(1 - share) * 100}% 0 0)`;
  };
  const show = (element: HTMLElement, share: number, lift = 14) => {
    element.style.opacity = share === 1 ? "" : String(share);
    element.style.transform =
      share === 1 ? "" : `translateY(${(1 - share) * lift}px)`;
    element.style.pointerEvents = share > 0.5 ? "" : "none";
  };

  let latest = 0;
  let playedAt = -1;
  let tangled = -1;
  const scene: Scene = {
    section,
    // It starts with the strip above it, which `layout` measures.
    lead: 1,
    pace: 1.9 / (length + 1250),
    layout: () => {
      measured = false;
      playedAt = -1;
      scene.lead = 1 + bridge.offsetHeight / stage.clientHeight;
    },
    render: (progress) => {
      latest = progress;
      if (!awake && !progress) return;
      awake = true;
      if (!measured) measure();
      if (progress === playedAt) return;
      playedAt = progress;
      const arrival = 1000 * scene.lead;
      const time = progress * (length + arrival) - arrival;

      // The tip comes in at the bottom of the screen and works its way up it.
      const tip =
        height * (1 - 0.36 * eases.inOutSine(clamp(1 + time / arrival))) +
        (Math.min(0, time) * height) / 1000;
      bridgeLine.style.transform = `scaleY(${clamp((tip + tall) / tall)})`;

      for (const item of lines) {
        const drawn = Math.round(within(time, item.at) * 1000) / 1000;
        if (drawn === item.was) continue;
        item.was = drawn;
        drawTo(item.path, drawn);
      }
      for (const item of fades) {
        const seen = within(time, item.at);
        if (seen === item.was) continue;
        item.was = seen;
        item.element.style.opacity = seen === 1 ? "" : String(seen);
        item.element.style.visibility = seen ? "" : "hidden";
      }

      const cleared = within(time, clears);
      show(title, 1 - cleared, -40);
      title.style.visibility = cleared === 1 ? "hidden" : "";
      small.style.opacity = String(within(time, [clears[0] + 60, clears[1]]));
      file.style.opacity = String(within(time, [clears[1] - 60, starts[0]!]));

      diffs.forEach((part, i) => {
        const at = (span: Span) => within(time, after(part.start, span));
        write(part.without, at(change.without));
        part.element.style.opacity = String(at([-40, 50]));
        part.strike.style.setProperty("--struck", String(at(change.strike)));
        write(part.with, at(change.with));
        show(part.proof, at(change.proof), 8);
        checks[i]!.toggleAttribute(
          "data-done",
          time >= part.start + change.picture[1],
        );
        // There's only room for one at a time on upright screens.
        const next = starts[i + 1];
        if (stacked && next !== undefined && time > next - 90)
          part.element.style.opacity = String(
            1 - within(time, [next - 90, next - 10]),
          );
        part.element.style.pointerEvents =
          time >= part.start && (!stacked || !next || time < next - 50)
            ? ""
            : "none";
      });

      const drawn = Math.round(within(time, tangling) * 1000) / 1000;
      if (drawn !== tangled) drawTo(morph, (tangled = drawn));
      const [solve, design, release] = starts.map((start) =>
        after(start, change.picture),
      ) as [Span, Span, Span];
      const free = within(time, [solve[0], solve[0] + 220]);
      shape(eases.inOutQuad(free));
      const gone = eases.inQuad(within(time, [solve[0], solve[0] + 170]));
      slips.forEach((slip) => {
        const [x, y] = slip.style.transformOrigin.split(" ").map(parseFloat);
        slip.style.opacity = gone === 1 ? "0" : String(1 - gone);
        slip.style.transform = `translate(${(290 - x!) * gone * 0.7}px, ${(200 - y!) * gone * 0.7}px) scale(${1 - gone * 0.7})`;
      });

      const filled = eases.inOutSine(within(time, design));
      screen.style.visibility = filled ? "" : "hidden";
      screen.style.clipPath =
        filled === 1 ? "" : `inset(0 ${(1 - filled) * 100}% 0 0)`;
      sweep.style.opacity = filled > 0 && filled < 1 ? "1" : "0";
      sweep.style.transform = `translateX(${filled * art.screen.width}px)`;

      const landed = eases.outCubic(
        within(time, [release[0] + 90, release[1]]),
      );
      phone.style.visibility = landed ? "" : "hidden";
      phone.style.opacity = String(clamp(landed * 2));
      phone.style.transform =
        landed === 1 ? "" : `translateY(${(1 - landed) * 45}%)`;
    },
    settle: (resting) => {
      phone.style.willChange =
        !awake || (resting && latest === 1) ? "" : "transform";
    },
    find: (element) => {
      if (contact.contains(element)) return;
      const index = diffs.findIndex((part) => part.element.contains(element));
      const arrival = 1000 * scene.lead;
      const rest = index < 0 ? 0 : starts[index]! + change.rest;
      return (Math.min(rest, length) + arrival) / (length + arrival);
    },
    revert: () => {
      observer.disconnect();
      for (const element of [
        small,
        title,
        file,
        bridgeLine,
        sweep,
        phone.querySelector("img")!,
        ...lines.map(({ path }) => path),
        ...fades.map(({ element }) => element),
        morph,
        ...diffs.flatMap((part) => [
          part.element,
          part.without,
          part.strike,
          part.with,
          part.proof,
        ]),
      ])
        element.removeAttribute("style");
      morph.setAttribute("d", outline);
      for (const element of [section, contact])
        element.style.removeProperty("--thick");
      drawing.style.removeProperty("--line-scale");
      // These keep the places they were written with.
      for (const element of [screen, phone, ...slips])
        for (const name of [
          "opacity",
          "visibility",
          "transform",
          "clip-path",
          "will-change",
        ])
          element.style.removeProperty(name);
      checks.forEach((check) => check.toggleAttribute("data-done", true));
    },
  };
  // Fetched during the end of the history, well before they're needed.
  const observer = new IntersectionObserver(
    ([entry]) => {
      if (!entry!.isIntersecting) return;
      pictures.forEach((picture) => (picture.loading = "eager"));
      if (awake) return;
      awake = true;
      scene.render(latest, window.scrollY);
    },
    { rootMargin: "150% 0px" },
  );
  observer.observe(section);
  return scene;
}
