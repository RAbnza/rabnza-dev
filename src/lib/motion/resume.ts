import { clamp } from "./drawing";

/** The line down the résumé's margin. Its tip stays a bit below the middle of the
 *  screen, and each dot is filled once it's there. */
export function setupResume() {
  const parts = [...document.querySelectorAll<HTMLElement>("[data-part]")];
  if (!parts.length) return () => {};
  const root = document.documentElement;
  let dots: number[] = [];
  let end = 1;
  let height = 1;
  let tip: number | undefined;
  let frame = 0;
  let last = 0;

  const target = () => {
    const y = Math.max(0, window.scrollY);
    const reach = height * 0.62;
    // Whatever is still missing at the end of the page is made up on the way there.
    const missing = Math.max(0, dots.at(-1)! - end - reach);
    const at = y >= end ? Infinity : y + reach + (missing * y) / end;
    return Math.min(dots.at(-1)!, Math.max(dots[0]!, at));
  };
  const paint = () =>
    parts.forEach((part, i) => {
      const from = dots[i]!;
      const next = dots[i + 1];
      part.toggleAttribute("data-reached", tip! >= from - 0.5);
      if (next)
        part.style.setProperty(
          "--drawn",
          clamp((tip! - from) / (next - from)).toFixed(4),
        );
    });
  const step = (now: number) => {
    const gap = target() - tip!;
    tip! +=
      Math.abs(gap) < 0.5
        ? gap
        : gap * (1 - Math.exp(-Math.min(50, now - last) / 130));
    last = now;
    paint();
    frame = Math.abs(gap) < 0.5 ? 0 : requestAnimationFrame(step);
  };
  const schedule = () => {
    if (frame) return;
    last = performance.now();
    frame = requestAnimationFrame(step);
  };
  const measure = () => {
    height = window.innerHeight;
    // Zoomed out, the last bit of the page can't always be reached.
    end = Math.max(1, root.scrollHeight - height - 2);
    const before = dots;
    dots = parts.map(
      (part) => part.getBoundingClientRect().top + window.scrollY + 16,
    );
    if (tip === undefined) tip = dots[0]!;
    // Keep its place between the dots when the page is laid out again.
    else {
      const i = Math.max(
        0,
        before.findLastIndex((dot) => tip! >= dot),
      );
      const share =
        i + 1 < before.length
          ? (tip - before[i]!) / (before[i + 1]! - before[i]!)
          : 0;
      tip = dots[i]! + share * ((dots[i + 1] ?? dots[i]!) - dots[i]!);
    }
    paint();
    schedule();
  };
  const observer = new ResizeObserver(measure);
  measure();
  root.dataset.resumeMotion = "true";
  observer.observe(document.body);
  window.addEventListener("resize", measure);
  window.addEventListener("scroll", schedule, { passive: true });
  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
    window.removeEventListener("resize", measure);
    window.removeEventListener("scroll", schedule);
    delete root.dataset.resumeMotion;
    parts.forEach((part) => {
      part.style.removeProperty("--drawn");
      part.removeAttribute("data-reached");
    });
  };
}
