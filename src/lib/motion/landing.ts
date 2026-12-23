import { createTimeline, stagger } from "animejs";
import {
  clamp,
  drawable,
  offsetIn,
  prime,
  undraw,
  type Scene,
} from "./drawing";

const root = document.documentElement;
export const stackedQuery = "(max-width: 47.99rem), (max-aspect-ratio: 1/1)";

/** The page builds itself: a line sweeps over the unfinished version and leaves
 *  the finished one. Visitors can drag it back; scrolling completes it, then
 *  pulls away to show the page on a screen. */
export function landingScene(section: HTMLElement, entrance: boolean): Scene {
  const get = <T extends Element = HTMLElement>(name: string) =>
    section.querySelector<T & HTMLElement>(`[data-landing-${name}]`)!;
  const stage = section.firstElementChild as HTMLElement;
  const screen = get("screen");
  const field = get("field");
  const handle = get("sweep");
  const outline = section.querySelector<SVGPathElement>(
    "[data-landing-outline]",
  )!;
  const stand = section.querySelector<SVGPathElement>("[data-landing-stand]")!;
  const cable = section.querySelector<SVGPathElement>("[data-landing-cable]")!;
  const stacked = window.matchMedia(stackedQuery).matches;
  // Upright screens have one wide window behind you; wide ones, a drawing on
  // each side.
  const shownPieces = stacked ? ".piece-wide" : ".piece:not(.piece-wide)";
  const layers = [
    ...section.querySelectorAll<HTMLElement>(".landing-layer"),
  ].map((layer) => ({
    layer,
    links: [...layer.querySelectorAll<SVGPathElement>("[data-landing-link]")],
    pieces: [
      ...layer.querySelectorAll<HTMLElement>(`${shownPieces} [data-drawing]`),
    ],
  }));
  const build = layers[1]!;
  const buildLines = [
    ...build.pieces.flatMap((piece, i) => [
      build.links[i]!,
      ...piece.querySelectorAll<SVGPathElement>("path.line"),
    ]),
    build.links[2]!,
  ];
  const words = section.querySelector<HTMLElement>(".landing-words p")!;
  const nameTag = section.querySelector<HTMLElement>("[data-tag-name]")!;
  const tiles = tileFloor(get<HTMLCanvasElement>("tiles"), field);
  const events = new AbortController();
  const on = { signal: events.signal };

  // The header sits above both versions, so its words change colour exactly
  // where the line crosses them.
  const headerParts = [
    ...document.querySelectorAll<HTMLElement>(
      ".site-header .wordmark > *, .site-header nav a",
    ),
  ];
  let headerBoxes: { left: number; width: number }[] = [];
  let width = 1;

  // How far the line has come in, and how far back it has settled. Dragging
  // takes over from both.
  const sweep = { in: entrance ? 0 : 1, back: entrance ? 0 : 1 };
  let rest = 70;
  let dragged: number | undefined;
  const position = () => dragged ?? sweep.in * 100 - (100 - rest) * sweep.back;
  let scrolled = 0;
  let shown = -1;
  const paint = () => {
    const start = position();
    const x = start + (100 - start) * scrolled;
    if (x === shown) return;
    field.style.setProperty("--sweep", `${x}%`);
    handle.setAttribute("aria-valuenow", String(Math.round(x)));
    const line = (x / 100) * width;
    headerParts.forEach((part, i) => {
      const box = headerBoxes[i];
      if (!box) return;
      part.style.setProperty("--cut", `${line - box.left}px`);
      part.dataset.over =
        line > box.left + box.width / 2 ? "finished" : "build";
    });
    if (shown >= 0) tiles.pass((shown / 100) * width, line);
    shown = x;
  };

  // Entrance: draw the build, sweep it finished, then come back a little so
  // it's clear there's something underneath.
  const opening = createTimeline({ autoplay: false, onUpdate: paint });
  if (entrance) {
    opening
      .add(
        drawable(outline),
        { draw: ["0 0", "0 1"], duration: 1300, ease: "inOutQuad" },
        150,
      )
      // The line runs across, making each object on its way.
      .add(
        buildLines.map((path) => drawable(path)),
        {
          draw: ["0 0", "0 1"],
          duration: 480,
          delay: stagger(170),
          ease: "inOutQuad",
        },
        250,
      )
      .add(
        section.querySelectorAll(".landing-build .tag"),
        { opacity: [0, 1], duration: 450, ease: "outQuad" },
        650,
      )
      .add(sweep, { in: [0, 1], duration: 1500, ease: "inOutCubic" }, 1350)
      .add(sweep, { back: [0, 1], duration: 1100, ease: "inOutCubic" }, 3150);
    opening.seek(0, true);
    opening.play();
  }
  /** Somewhere the line doesn't cut through a menu item or the sentence. */
  const restingPlace = () => {
    let x = width * (stacked ? 0.82 : 0.7);
    const over = headerBoxes.find(
      (box) => x > box.left - 8 && x < box.left + box.width + 8,
    );
    if (over) x = over.left - 8;
    if (stacked) {
      const range = document.createRange();
      range.selectNodeContents(words);
      const last = headerBoxes.at(-1)!;
      if (x < range.getBoundingClientRect().right + 4)
        x = last.left + last.width + 8;
    }
    return (x / width) * 100;
  };

  const move = (x: number) => {
    opening.pause();
    dragged = Math.max(0, Math.min(100, x));
    paint();
  };
  handle.addEventListener(
    "pointerdown",
    (event) => {
      handle.setPointerCapture(event.pointerId);
      handle.dataset.dragging = "true";
      // Start from where the line is, including any part scrolling has done.
      const start = event.clientX;
      const from = shown;
      const drag = new AbortController();
      const options = { signal: drag.signal };
      handle.addEventListener(
        "pointermove",
        (next) => {
          const x = from + ((next.clientX - start) / width) * 100;
          move(scrolled < 1 ? (x - 100 * scrolled) / (1 - scrolled) : 100);
        },
        options,
      );
      const end = () => {
        drag.abort();
        delete handle.dataset.dragging;
      };
      handle.addEventListener("pointerup", end, options);
      handle.addEventListener("pointercancel", end, options);
    },
    on,
  );
  handle.addEventListener(
    "keydown",
    (event) => {
      const step = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5 }[
        event.key
      ];
      if (step) move(position() + step);
      else if (event.key === "Home") move(0);
      else if (event.key === "End") move(100);
      else return;
      event.preventDefault();
    },
    on,
  );

  const scale = stacked ? 0.66 : 0.56;
  const exit = createTimeline({
    autoplay: false,
    defaults: { ease: "inOutQuad", duration: 620 },
  })
    .add(screen, { scale: [1, scale] }, 300)
    .add(field, { borderRadius: ["0px", stacked ? "44px" : "22px"] }, 300)
    .add(get("bezel"), { opacity: [0, 1], duration: 160 }, 300)
    .add(handle, { opacity: [1, 0], duration: 60 }, 280)
    .add(drawable(stand), { draw: ["0 0", "0 1"], duration: 180 }, 640)
    .add(
      drawable(cable),
      { draw: ["0 0", "0 1"], duration: 180, ease: "linear" },
      800,
    );
  prime(exit);

  return {
    section,
    lead: 0,
    layout: () => {
      width = stage.clientWidth;
      const height = stage.clientHeight;
      headerBoxes = headerParts.map((part) => {
        const box = part.getBoundingClientRect();
        return { left: box.left, width: box.width };
      });
      const size = parseFloat(
        getComputedStyle(nameTag.parentElement!).fontSize,
      );
      nameTag.textContent = `<h1> ${Math.round(size)}px`;
      const middle = width / 2;
      const bottom = height * (0.45 + 0.55 * scale) + 12;
      const foot = bottom + height * 0.07;
      stand.setAttribute(
        "d",
        stacked
          ? ""
          : `M${middle - 30} ${bottom}L${middle - 38} ${foot}L${middle - 120} ${foot}L${middle + 120} ${foot}L${middle + 38} ${foot}L${middle + 30} ${bottom}`,
      );
      cable.setAttribute(
        "d",
        `M${middle} ${stacked ? bottom : foot}L${middle} ${height}`,
      );
      // Join the drawings into one line that runs off both sides.
      for (const { layer, links, pieces } of layers) {
        const boxes = pieces.map((piece) => {
          const box = offsetIn(piece, layer);
          piece.style.setProperty("--line-scale", String(400 / box.width));
          return { ...box, y: box.y + box.height * 0.9 };
        });
        const left = boxes[0]!;
        const right = boxes.at(-1)!;
        const join = (x1: number, y1: number, x2: number, y2: number) => {
          const reach = (x2 - x1) * 0.5;
          return `M${x1} ${y1}C${x1 + reach} ${y1} ${x2 - reach} ${y2} ${x2} ${y2}`;
        };
        // On phones the ends are short: lift them only as far as they have room
        // for, and equally, so they never turn into a hook.
        const end = right.x + right.width;
        const lift = (run: number, most: number) =>
          stacked ? 30 * clamp(run / 150) : most;
        links[0]!.setAttribute(
          "d",
          join(-8, left.y - lift(left.x, 30), left.x, left.y),
        );
        links[1]!.setAttribute(
          "d",
          left === right
            ? ""
            : join(left.x + left.width, left.y, right.x, right.y),
        );
        links[2]!.setAttribute(
          "d",
          join(end, right.y, width + 8, right.y - lift(width - end, 34)),
        );
      }
      rest = restingPlace();
      tiles.layout();
      shown = -1;
      paint();
    },
    render: (progress) => {
      scrolled = clamp(progress / 0.3);
      paint();
      exit.seek(progress * 1000, true);
      root.dataset.field = progress < 0.3 ? "on" : "off";
      tiles.active(progress < 1);
    },
    revert: () => {
      events.abort();
      tiles.stop();
      opening.revert();
      exit.revert();
      undraw([outline, stand, cable, ...buildLines]);
      field.style.removeProperty("--sweep");
      headerParts.forEach((part) => {
        part.style.removeProperty("--cut");
        delete part.dataset.over;
      });
    },
  };
}

/** The finished floor: the build's grid squares, filled in. They light up as
 *  the line or the cursor passes. Drawn only while the landing is on screen. */
function tileFloor(canvas: HTMLCanvasElement, field: HTMLElement) {
  const context = canvas.getContext("2d")!;
  const events = new AbortController();
  let size = 60;
  let columns = 0;
  let rows = 0;
  let energy = new Float32Array(0);
  let shade = new Float32Array(0);
  let frame = 0;
  let last = 0;
  let running = false;
  const draw = (now: number) => {
    frame = running && !document.hidden ? requestAnimationFrame(draw) : 0;
    // Thirty frames a second is plenty for a slow shimmer.
    if (now - last < 32) return;
    last = now;
    context.clearRect(0, 0, canvas.width, canvas.height);
    for (let row = 0; row < rows; row++)
      for (let column = 0; column < columns; column++) {
        const i = row * columns + column;
        const lit = energy[i]!;
        energy[i] = lit < 0.01 ? 0 : lit * 0.93;
        const wave = Math.sin(now / 1500 + column * 0.55 - row * 0.4);
        const base = shade[i]! + wave * 0.035;
        const gap = 1.5 + (1 - Math.min(1, lit)) * 1.5;
        const x = column * size + gap;
        const y = row * size + gap;
        const side = size - gap * 2;
        context.beginPath();
        context.roundRect(x, y, side, side, 5);
        context.fillStyle =
          base >= 0
            ? `rgb(255 255 255 / ${Math.min(0.75, base + lit * 0.45)})`
            : `rgb(107 70 156 / ${Math.min(0.3, -base)})`;
        context.fill();
        if (base < 0 && lit) {
          context.fillStyle = `rgb(255 255 255 / ${lit * 0.4})`;
          context.fill();
        }
      }
  };
  const start = () => {
    if (running && !frame) frame = requestAnimationFrame(draw);
  };
  document.addEventListener("visibilitychange", start, {
    signal: events.signal,
  });
  field.addEventListener(
    "pointermove",
    (event) => {
      const column = Math.floor(event.clientX / size);
      const row = Math.floor(event.clientY / size);
      for (let r = row - 1; r <= row + 1; r++)
        for (let c = column - 1; c <= column + 1; c++)
          if (r >= 0 && c >= 0 && r < rows && c < columns) {
            const near = r === row && c === column ? 1 : 0.4;
            const i = r * columns + c;
            energy[i] = Math.max(energy[i]!, near);
          }
    },
    { signal: events.signal, passive: true },
  );
  return {
    layout: () => {
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      const width = field.clientWidth;
      const height = field.clientHeight;
      size = parseFloat(getComputedStyle(field).getPropertyValue("--tile"));
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      columns = Math.ceil(width / size);
      rows = Math.ceil(height / size);
      energy = new Float32Array(columns * rows);
      shade = Float32Array.from({ length: columns * rows }, (_, i) => {
        // Fixed, so the pattern is the same on every visit and resize.
        const noise = Math.sin(i * 12.9898 + (i % columns) * 78.233) * 43758.5;
        const value = noise - Math.floor(noise);
        return value > 0.6 ? (value - 0.6) * 0.62 : -value * 0.13;
      });
      last = 0;
      start();
    },
    /** The line moved between two positions; light the columns it crossed. */
    pass: (from: number, to: number) => {
      const first = Math.floor(Math.min(from, to) / size);
      const end = Math.floor(Math.max(from, to) / size);
      if (end - first > 8) return;
      for (let column = first; column <= end; column++)
        for (let row = 0; row < rows; row++)
          if (column >= 0 && column < columns)
            energy[row * columns + column] =
              0.55 + 0.45 * Math.abs(Math.sin(row * 2.7 + column));
    },
    active: (value: boolean) => {
      running = value;
      start();
    },
    stop: () => {
      running = false;
      cancelAnimationFrame(frame);
      events.abort();
    },
  };
}
