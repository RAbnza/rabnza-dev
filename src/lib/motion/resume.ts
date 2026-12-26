import { clamp } from "./drawing";
import { followScroll } from "./follow";

/** The line down the résumé's margin. Each dot is filled once the line is there. */
export function setupResume() {
  const parts = [...document.querySelectorAll<HTMLElement>("[data-part]")];
  if (!parts.length) return () => {};
  const root = document.documentElement;
  let dots: number[] = [];

  const stop = followScroll({
    measure: (tip) => {
      const before = dots;
      dots = parts.map(
        (part) => part.getBoundingClientRect().top + window.scrollY + 16,
      );
      const ends = { from: dots[0]!, to: dots.at(-1)! };
      if (tip === undefined) return ends;
      // Keep its place between the dots when the page is laid out again.
      const i = Math.max(
        0,
        before.findLastIndex((dot) => tip >= dot),
      );
      const share =
        i + 1 < before.length
          ? (tip - before[i]!) / (before[i + 1]! - before[i]!)
          : 0;
      return {
        ...ends,
        tip: dots[i]! + share * ((dots[i + 1] ?? dots[i]!) - dots[i]!),
      };
    },
    paint: (tip) =>
      parts.forEach((part, i) => {
        const from = dots[i]!;
        const next = dots[i + 1];
        part.toggleAttribute("data-reached", tip >= from - 0.5);
        if (next)
          part.style.setProperty(
            "--drawn",
            clamp((tip - from) / (next - from)).toFixed(4),
          );
      }),
  });
  root.dataset.resumeMotion = "true";
  return () => {
    stop();
    delete root.dataset.resumeMotion;
    parts.forEach((part) => {
      part.style.removeProperty("--drawn");
      part.removeAttribute("data-reached");
    });
  };
}
