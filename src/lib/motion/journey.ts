import { clamp, offsetIn, type Tail } from "./drawing";
import { mergeEntry } from "./pullRequest";

/** How much of the way is the line itself; the dots to where it joins are the rest. */
const drawn = 0.86;

/** What follows the ordinary scroll, outside the held scenes: the line along the
 *  top bar, and the one running into the merge, beside the project's own. */
export function setupJourney() {
  const contact = document.querySelector<HTMLElement>("#contact");
  const box = contact?.querySelector<HTMLElement>("[data-merge]");
  const line = contact?.querySelector<SVGPathElement>("[data-merge-line]");
  const lane = contact?.querySelector<HTMLElement>("[data-merge-lane]");
  const dots = contact?.querySelector<SVGPathElement>("[data-merge-dots]");
  const bar = document.querySelector<HTMLElement>("[data-bar-line]");
  const steps = dots ? Math.ceil(dots.getTotalLength() / 10) : 0;
  let maxScroll = 1;
  let start = 0;
  let distance = 1;
  let frame = 0;
  let alive = true;
  const tail: Tail = {
    value: 0,
    target: (scroll) => {
      const share = (scroll - start) / distance;
      // It can only join once it's there.
      return box?.dataset.merge === "merged" && share > 0 ? 1 : share;
    },
    render: () => {
      if (!line || !dots) return;
      const share = clamp(tail.value / drawn);
      line.style.visibility = share ? "" : "hidden";
      line.style.strokeDasharray = share < 1 ? `${share} 1` : "";
      // One after the other, from the end of the line.
      const seen = Math.round(
        steps * clamp((tail.value - drawn) / (1 - drawn)),
      );
      dots.style.opacity = seen ? "" : "0";
      dots.style.strokeDasharray =
        seen < steps ? `${"0.1 9.9 ".repeat(seen)}0 1000` : "";
    },
  };
  const update = () => {
    frame = 0;
    if (!alive || document.hidden) return;
    const y = window.scrollY;
    if (bar) bar.style.transform = `scaleX(${clamp(y / maxScroll)})`;
    // With scenes, those move the line, when it has come all the way down to here.
    if (tail.moved) return;
    const next = clamp(tail.target(y));
    if (next === tail.value) return;
    tail.value = next;
    tail.render();
  };
  const schedule = () => {
    if (!frame && !document.hidden) frame = requestAnimationFrame(update);
  };
  const measure = () => {
    if (!alive) return;
    const height = window.innerHeight;
    maxScroll = Math.max(1, document.documentElement.scrollHeight - height);
    if (contact && box && line && lane) {
      const top = contact.offsetTop;
      const { enter } = mergeEntry(box, contact);
      const { x, y, width } = offsetIn(lane, contact);
      const at = y + lane.offsetHeight / 2;
      const r = Math.min(20, x - enter);
      // Down beside the box, and along its own lane. A little over the end of the
      // line above, or a gap could show between the sections.
      line.setAttribute(
        "d",
        `M${enter} -1V${at - r}q0 ${r} ${r} ${r}H${x + width}`,
      );
      // The tip starts with the section, and is there by the time the button is
      // where you'd press it, or the section fills the screen.
      start = top - height;
      const end = Math.min(maxScroll, top, top + at - height * 0.42);
      distance = Math.max(1, end - start);
    }
    update();
    tail.moved?.();
  };
  const observer = new ResizeObserver(measure);
  return {
    tail,
    start: () => {
      document.documentElement.dataset.journeyMotion = "true";
      observer.observe(document.body);
      window.addEventListener("scroll", schedule, { passive: true });
      window.addEventListener("resize", measure);
      window.addEventListener("pageshow", measure);
      document.addEventListener("visibilitychange", schedule);
      void document.fonts.ready.then(measure);
      tail.render();
      measure();
    },
    stop: () => {
      alive = false;
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", measure);
      window.removeEventListener("pageshow", measure);
      document.removeEventListener("visibilitychange", schedule);
      bar?.style.removeProperty("transform");
      line?.removeAttribute("style");
      dots?.removeAttribute("style");
      delete document.documentElement.dataset.journeyMotion;
    },
  };
}
