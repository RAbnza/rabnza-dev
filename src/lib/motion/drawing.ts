import { createDrawable, type createTimeline } from "animejs";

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
    x += node.offsetLeft;
    y += node.offsetTop;
  }
  return { x, y, width: element.offsetWidth, height: element.offsetHeight };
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
