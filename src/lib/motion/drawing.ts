import { createDrawable, eases, type createTimeline } from "animejs";

/** Held scenes: the stage stays put while scrolling plays it.
 *
 *  Rule for every timeline here: one tween per property per element. Anime.js
 *  can't restore a property that several tweens share when a scroll jumps back
 *  over them, so entrances and exits use separate wrapper elements. */
export interface Scene {
  section: HTMLElement;
  /** Called on every layout change, before the first render. */
  layout: () => void;
  /** `scroll` is passed in: reading it between scenes would lay out the page again. */
  render: (progress: number, scroll: number) => void;
  revert: () => void;
  /** Viewport heights the scene starts before its stage locks; negative for after. */
  lead: number;
  /** The most of the scene to play per millisecond, however fast the scroll. */
  pace?: number;
  /** Told when the scene stops and starts moving. */
  settle?: (still: boolean) => void;
  /** Where in the scene a part of it can be seen, for keyboard focus. */
  find?: (element: HTMLElement) => number | undefined;
  /** Told when a link is taking the page somewhere in it, and when that's over. */
  heading?: (to?: HTMLElement) => void;
}

/** Something on the ordinary page after the last scene, which carries on from it. */
export interface Tail {
  value: number;
  /** Below 0 before it, and over 1 past it. */
  target: (scroll: number) => number;
  render: () => void;
  /** Set by the scenes, which move it; to be called when `target` has changed. */
  moved?: () => void;
}

export const clamp = (value: number) => Math.max(0, Math.min(1, value));

/** Position inside `ancestor`, ignoring transforms. */
export function offsetIn(element: HTMLElement, ancestor: HTMLElement) {
  let x = 0;
  let y = 0;
  for (
    let node: HTMLElement | null = element;
    node && node !== ancestor;
    node = node.offsetParent as HTMLElement | null
  ) {
    // From inside the border of what it's in.
    const inside = node !== element;
    x += node.offsetLeft + (inside ? node.clientLeft : 0);
    y += node.offsetTop + (inside ? node.clientTop : 0);
  }
  return { x, y, width: element.offsetWidth, height: element.offsetHeight };
}

/** A view of a drawn world: the point in the middle of the screen, and its size. */
export interface Camera {
  x: number;
  y: number;
  scale: number;
}

/** The part of the screen a note leaves free. */
export function freeArea(
  note: HTMLElement,
  stage: HTMLElement,
  stacked: boolean,
  header: number,
) {
  const box = offsetIn(note, stage);
  const gap = stacked ? 14 : 28;
  const area = {
    left: gap,
    top: header + gap,
    right: stage.clientWidth - gap,
    bottom: stage.clientHeight - gap,
  };
  const side = stacked ? "bottom" : note.dataset.side;
  if (side === "bottom") area.bottom = box.y - gap;
  if (side === "right" || side === "end") area.right = box.x - gap;
  if (side === "left") area.left = box.x + box.width + gap;
  return area;
}

/** The camera that fits a rectangle of the world into part of the screen. */
export function frameIn(
  [x, y, w, h]: readonly [number, number, number, number],
  area: ReturnType<typeof freeArea>,
  width: number,
  height: number,
): Camera {
  const scale = Math.min(
    (area.right - area.left) / w,
    (area.bottom - area.top) / h,
  );
  return {
    scale,
    x: x + w / 2 - ((area.left + area.right) / 2 - width / 2) / scale,
    y: y + h / 2 - ((area.top + area.bottom) / 2 - height / 2) / scale,
  };
}

/** Partway from one view to another, moving in step with the zoom so both seem
 *  to come from one push. */
export function between(a: Camera, b: Camera, raw: number): Camera {
  const t = eases.inOutSine(raw);
  const scale = a.scale * (b.scale / a.scale) ** t;
  const u =
    Math.abs(Math.log(b.scale / a.scale)) > 0.1
      ? (1 / scale - 1 / a.scale) / (1 / b.scale - 1 / a.scale)
      : t;
  return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, scale };
}

/** Puts every tween at its starting value, including ones that begin later. */
export function prime(timeline: ReturnType<typeof createTimeline>) {
  timeline.seek(timeline.duration, true).seek(0, true);
}

export function drawable(path: SVGPathElement, shown = false) {
  return createDrawable(path, 0, shown ? 1 : 0)[0]!;
}

export function undraw(paths: SVGPathElement[]) {
  paths.forEach((path) => {
    for (const name of [
      "pathLength",
      "stroke-dasharray",
      "stroke-dashoffset",
      "draw",
    ])
      path.removeAttribute(name);
    path.style.removeProperty("stroke-linecap");
  });
}
