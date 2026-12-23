import { observeMotionPreference, shouldReduceMotion } from "./preferences";
import { scenesQuery, setupScenes } from "./scenes";
import { setupJourney } from "./journey";
import { setupTextReveals } from "./text";
import { setupCompositions } from "./compositions";

/** Progressive enhancement with pre-paint entrance preparation and static fallback. */
let activeCleanup: (() => void) | undefined;
export function setupMotion(root: HTMLElement | null) {
  if (activeCleanup) return activeCleanup;
  const seen = new WeakSet<Element>();
  const progress = new WeakMap<HTMLElement, number>();
  let prepare = document.documentElement.dataset.motionBoot === "pending";
  let stopText = () => {};
  let disposeScene = () => {};
  let disposed = false;
  // The landing draws itself once; responsive rebuilds show the finished line.
  let entrance = !window.location.hash && window.scrollY < 50;
  // After a very late load the plain page may already be being read. Switching to
  // held scenes would change its height, so leave it until motion is next rebuilt.
  let held =
    document.documentElement.dataset.scenes === "on" ||
    shouldReduceMotion() ||
    window.scrollY < 50;
  const query = window.matchMedia("(min-width: 64rem) and (min-height: 45rem)");
  const tallQuery = window.matchMedia(scenesQuery);
  const mobileQuery = window.matchMedia("(max-width: 47.99rem)");
  const rebuild = () => {
    disposeScene();
    if (disposed || shouldReduceMotion()) return;
    const stopScenes =
      tallQuery.matches && held ? setupScenes(prepare && entrance) : () => {};
    if (!tallQuery.matches) delete document.documentElement.dataset.scenes;
    entrance = false;
    held = true;
    const stopStory = root && query.matches ? setupStory(root) : () => {};
    const stopJourney = setupJourney(prepare);
    const stopCompositions = setupCompositions(progress, prepare);
    disposeScene = () => {
      stopCompositions();
      stopStory();
      stopJourney();
      stopScenes();
    };
  };
  let reduced = shouldReduceMotion();
  if (!reduced) stopText = setupTextReveals(seen, prepare);
  // Text owns a document lifetime, independently of responsive scroll geometry.
  const stopPreference = observeMotionPreference(() => {
    const next = shouldReduceMotion();
    if (next === reduced) return;
    reduced = next;
    // Content has been readable in reduced mode. Enabling motion must not hide it.
    prepare = false;
    stopText();
    stopText = next ? () => {} : setupTextReveals(seen, false);
    rebuild();
  });
  query.addEventListener("change", rebuild);
  mobileQuery.addEventListener("change", rebuild);
  tallQuery.addEventListener("change", rebuild);
  rebuild();
  delete document.documentElement.dataset.motionBoot;
  document.dispatchEvent(new Event("portfolio:motion-ready"));
  activeCleanup = () => {
    if (disposed) return;
    disposed = true;
    stopText();
    disposeScene();
    stopPreference();
    query.removeEventListener("change", rebuild);
    mobileQuery.removeEventListener("change", rebuild);
    tallQuery.removeEventListener("change", rebuild);
    activeCleanup = undefined;
  };
  return activeCleanup;
}

function setupStory(root: HTMLElement) {
  const chapters = Array.from(
    root.querySelectorAll<HTMLElement>("[data-chapter]"),
  );
  const frames = Array.from(root.querySelectorAll<HTMLElement>("[data-frame]"));
  const links = Array.from(
    root.querySelectorAll<HTMLElement>("[data-chapter-link]"),
  );
  const fill = root.querySelector<HTMLElement>("[data-story-progress]")!;
  const light = root.querySelector<HTMLElement>("[data-story-light]")!;
  const stage = root.querySelector<HTMLElement>(".story-stage")!;
  const last = chapters.length - 1;
  if (last < 1 || frames.length !== chapters.length) return () => {};
  root.dataset.enhanced = "true";
  // Each frame is worked out from the scroll position alone, so jumping back
  // over a chapter shows the same thing as scrolling to it.
  const fade = (value: number) =>
    Math.max(0, Math.min(1, (value - 0.35) / 0.3));
  const paint = (progress: number) => {
    frames.forEach((frame, index) => {
      const entered = index === 0 ? 1 : fade(progress - index + 1);
      const left = index === last ? 0 : fade(progress - index);
      frame.style.opacity = String(Math.min(entered, 1 - left));
      frame.style.transform = `translateY(${12 * (1 - entered) - 12 * left}px)`;
    });
    light.style.opacity = String(1 - 0.75 * (progress / last));
    fill.style.transform = `scaleX(${progress / last})`;
  };
  let positions: number[] = [];
  let near = true;
  let frameId = 0;
  let alive = true;
  let lastProgress = -1;
  let fits = true;
  const render = () => {
    frameId = 0;
    if (!alive || !near || document.hidden || !fits || !positions.length)
      return;
    const y = window.scrollY;
    let segment = 0;
    while (segment < last - 1 && y >= positions[segment + 1]!) segment++;
    const fraction = Math.max(
      0,
      Math.min(
        1,
        (y - positions[segment]!) /
          Math.max(1, positions[segment + 1]! - positions[segment]!),
      ),
    );
    const progress = segment + fraction;
    if (progress === lastProgress) return;
    lastProgress = progress;
    paint(progress);
    const active = Math.min(last, Math.floor(progress + 0.35));
    links.forEach((link, index) =>
      index === active
        ? link.setAttribute("aria-current", "step")
        : link.removeAttribute("aria-current"),
    );
  };
  const schedule = () => {
    if (near && !frameId && !document.hidden)
      frameId = requestAnimationFrame(render);
  };
  const measure = () => {
    if (!alive) return;
    // Geometry is cached only on layout changes, never read on scroll ticks.
    root.dataset.enhanced = "true";
    const fontSize = parseFloat(
      getComputedStyle(document.documentElement).fontSize,
    );
    fits =
      stage.offsetHeight + 200 <= window.innerHeight &&
      window.innerWidth >= 64 * fontSize &&
      window.innerHeight >= 45 * fontSize;
    if (!fits) delete root.dataset.enhanced;
    const header =
      document.querySelector(".site-header")?.getBoundingClientRect().height ??
      80;
    positions = chapters.map(
      (chapter) =>
        chapter.getBoundingClientRect().top + window.scrollY - header - 24,
    );
    lastProgress = -1;
    render();
  };
  const observer = new IntersectionObserver(
    (entries) => {
      near = entries[0]!.isIntersecting;
      if (near) schedule();
    },
    { rootMargin: "200px" },
  );
  observer.observe(root);
  const resizeObserver = new ResizeObserver(measure);
  resizeObserver.observe(document.body);
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", measure);
  window.addEventListener("pageshow", measure);
  document.addEventListener("visibilitychange", schedule);
  void document.fonts.ready.then(measure);
  measure();
  return () => {
    alive = false;
    cancelAnimationFrame(frameId);
    observer.disconnect();
    resizeObserver.disconnect();
    window.removeEventListener("scroll", schedule);
    window.removeEventListener("resize", measure);
    window.removeEventListener("pageshow", measure);
    document.removeEventListener("visibilitychange", schedule);
    delete root.dataset.enhanced;
    fill.style.removeProperty("transform");
    light.style.removeProperty("opacity");
    frames.forEach((frame) => {
      frame.style.removeProperty("opacity");
      frame.style.removeProperty("transform");
    });
    links.forEach((link) => link.removeAttribute("aria-current"));
  };
}
