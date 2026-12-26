/** A line that's drawn as far as the page is scrolled. Its tip stays a bit below
 *  the middle of the screen and glides after it, both ways, and it's always done at
 *  the end of the page. Places are measured down the page. */
export function followScroll({
  measure,
  paint,
}: {
  /** Called on every layout change. It can give the tip a new place, to keep it at
   *  the same part of the page. */
  measure: (tip?: number) => { from: number; to: number; tip?: number };
  paint: (tip: number, height: number) => void;
}) {
  let from = 0;
  let to = 0;
  let end = 1;
  let height = 1;
  let tip: number | undefined;
  let frame = 0;
  let last = 0;

  const target = () => {
    const y = Math.max(0, window.scrollY);
    const reach = height * 0.62;
    // Whatever is still missing at the end of the page is made up on the way there.
    const missing = Math.max(0, to - end - reach);
    const at = y >= end ? Infinity : y + reach + (missing * y) / end;
    return Math.min(to, Math.max(from, at));
  };
  const step = (now: number) => {
    const gap = target() - tip!;
    tip! +=
      Math.abs(gap) < 0.5
        ? gap
        : gap * (1 - Math.exp(-Math.min(50, now - last) / 130));
    last = now;
    paint(tip!, height);
    frame = Math.abs(gap) < 0.5 ? 0 : requestAnimationFrame(step);
  };
  const schedule = () => {
    if (frame) return;
    last = performance.now();
    frame = requestAnimationFrame(step);
  };
  const layout = () => {
    height = window.innerHeight;
    // Zoomed out, the last bit of the page can't always be reached.
    end = Math.max(1, document.documentElement.scrollHeight - height - 2);
    const measured = measure(tip);
    ({ from, to } = measured);
    tip = measured.tip ?? tip ?? from;
    paint(tip, height);
    schedule();
  };
  const observer = new ResizeObserver(layout);
  layout();
  observer.observe(document.body);
  window.addEventListener("resize", layout);
  window.addEventListener("scroll", schedule, { passive: true });
  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
    window.removeEventListener("resize", layout);
    window.removeEventListener("scroll", schedule);
  };
}
