import { eases } from "animejs";
import { deskScene } from "./desk";
import { landingScene } from "./landing";
import { skillsScene } from "./skills";
import { clamp, type Scene } from "./drawing";

export const scenesQuery = "(min-height: 34rem)";
const root = document.documentElement;
/** What someone does to scroll for themselves. */
const taking = ["wheel", "touchstart", "pointerdown", "keydown"] as const;

export function setupScenes(entrance: boolean) {
  const home = document.querySelector<HTMLElement>("#home.scene");
  const about = document.querySelector<HTMLElement>("#about.scene");
  const skills = document.querySelector<HTMLElement>("#capabilities.scene");
  if (!home || !about || !skills) return () => {};
  root.dataset.scenes = "on";
  // In page order. Each one lies over or under the end of the one before, and
  // takes over from it.
  const desk = deskScene(about, home);
  const scenes: Scene[] = [
    landingScene(home, entrance),
    desk,
    skillsScene(skills, desk),
  ];
  const state = scenes.map(({ section }) => ({
    start: 0,
    distance: 1,
    value: -1,
    stage: section.querySelector<HTMLElement>(".scene-stage")!,
    /** The stage stays put between these two scroll positions. */
    holds: [0, 0] as [number, number],
  }));
  let frame = 0;
  let alive = true;
  /** Where a link inside a scene is taking the page. */
  let ride: { goal: HTMLElement; frame: number } | undefined;
  const target = (index: number, scroll: number) => {
    const { start, distance } = state[index]!;
    return clamp((scroll - start) / distance);
  };
  let pinned = false;
  /** Of a stage, kept because reading it here would lay out the page every frame. */
  let tall = 0;
  /** The scenes play a little after the scroll position. After a fast scroll the
   *  one still playing could already be off the screen, leaving nothing in its
   *  place, so every stage waits where it would be if the page had stopped at what
   *  is being shown. */
  const pin = (scroll: number) => {
    const now = state.find(({ value }) => value < 1) ?? state.at(-1)!;
    const shown = now.start + now.distance * Math.max(0, now.value);
    const offset = (
      { holds: [from, to] }: (typeof state)[number],
      at: number,
    ) => Math.max(0, from - at) - Math.max(0, at - to);
    // A bit early, since the page has moved again by the time this is drawn.
    const early = Math.sign(scroll - shown) * tall * 0.5;
    const next =
      Math.abs(scroll - shown) > tall * 0.25 &&
      scroll <= state.at(-1)!.holds[1] &&
      state.some(
        (item) =>
          Math.abs(offset(item, shown)) < 1 &&
          Math.abs(offset(item, scroll + early)) > 1,
      );
    if (!next && !pinned) return;
    pinned = next;
    state.forEach((item) => {
      const { style } = item.stage;
      style.position = next ? "fixed" : "";
      style.top = next ? `${offset(item, shown)}px` : "";
      style.width = next ? "100%" : "";
    });
  };
  let last = 0;
  let scrolled = window.scrollY;
  let still = true;
  const settle = (next: boolean) => {
    if (next === still) return;
    still = next;
    scenes.forEach((scene) => scene.settle?.(next));
  };
  const tick = (now: number) => {
    frame = 0;
    if (!alive || document.hidden) return;
    // A link, not a scroll: go straight there instead of playing what's between.
    const scroll = window.scrollY;
    const jumped =
      Math.abs(scroll - scrolled) > window.innerHeight * 1.2 ||
      // Past all of them, there's nothing left to see of the earlier ones.
      (scroll > state.at(-1)!.holds[1] && state.at(-2)!.value < 1);
    scrolled = scroll;
    const passed = last ? Math.min(64, now - last) : 16;
    last = now;
    let moving = false;
    scenes.forEach((scene, index) => {
      const item = state[index]!;
      const wanted = target(index, scroll);
      // One at a time: a scene waits for the one before to finish, and stays
      // finished until the one after has been undone.
      const before = state[index - 1];
      const after = state[index + 1];
      const goal =
        jumped || item.value < 0
          ? wanted
          : before && before.value < 1
            ? 0
            : after && after.value > 0
              ? 1
              : wanted;
      const gap = goal - item.value;
      if (goal !== wanted) moving = true;
      if (!gap) return;
      if (jumped || item.value < 0 || Math.abs(gap) < 0.0002) item.value = goal;
      else {
        // Glide after the scroll position, so a mouse wheel's steps don't show,
        // and never faster than the scene's pace unless it's far behind.
        const step = Math.abs(gap) * (1 - Math.exp(-passed / 150));
        const most = Math.max(
          (ride ? Infinity : (scene.pace ?? Infinity)) * passed,
          (Math.abs(gap) * passed) / 700,
        );
        item.value += Math.sign(gap) * Math.min(step, most);
        moving = true;
      }
      scene.render(item.value, scroll);
    });
    pin(scroll);
    settle(!moving);
    if (moving) schedule();
    else last = 0;
  };
  const schedule = () => {
    if (!frame && !document.hidden) frame = requestAnimationFrame(tick);
  };
  let measured = "";
  const measure = () => {
    if (!alive) return;
    // Read everything before anything is written, so the page is laid out once.
    const boxes = scenes.map(({ section }) => ({
      height: section.querySelector(".scene-stage")!.clientHeight,
      width: section.clientWidth,
      top: section.offsetTop,
      length: section.offsetHeight,
    }));
    const size = JSON.stringify(boxes) + document.fonts.status;
    if (size === measured) return;
    measured = size;
    tall = boxes[0]!.height;
    const scroll = window.scrollY;
    scenes.forEach((scene) => scene.layout());
    scenes.forEach((scene, index) => {
      const item = state[index]!;
      const { height, top, length } = boxes[index]!;
      item.start = top - height * scene.lead;
      item.distance = Math.max(1, length - height + height * scene.lead);
      item.holds = [top, top + length - height];
    });
    // Each plays until the next takes over, though it stays in place for longer.
    state.slice(1).forEach((next, index) => {
      const item = state[index]!;
      item.distance = Math.max(1, next.start - item.start);
    });
    scenes.forEach((scene, index) => {
      const item = state[index]!;
      item.value = target(index, scroll);
      scene.render(item.value, scroll);
    });
    pin(scroll);
  };
  /** Where something in a scene comes to rest. */
  const restOf = (element: HTMLElement) => {
    const index = scenes.findIndex(({ section }) => section.contains(element));
    const share = scenes[index]?.find?.(element);
    if (share === undefined) return;
    const { start, distance } = state[index]!;
    return start + distance * share;
  };
  const stopRide = () => {
    if (!ride) return;
    cancelAnimationFrame(ride.frame);
    ride = undefined;
    scenes.forEach((scene) => scene.heading?.());
  };
  /** Scrolls there, playing the scene on the way. The browser's own smooth scroll
   *  takes the same short time however far it is, which is too fast for this. */
  const rideTo = (goal: HTMLElement) => {
    stopRide();
    const from = window.scrollY;
    const screens = Math.abs(restOf(goal)! - from) / window.innerHeight;
    const lasts = 700 + 420 * screens;
    let at = from;
    let time = 0;
    let before = performance.now();
    const step = (now: number) => {
      const top = restOf(goal);
      // Any other scrolling, such as dragging the scrollbar, takes over.
      if (top === undefined || Math.abs(window.scrollY - at) > 4)
        return stopRide();
      time += Math.max(0, Math.min(50, now - before));
      before = now;
      const share = clamp(time / lasts);
      at = from + (top - from) * eases.inOutSine(share);
      window.scrollTo({ top: at, behavior: "instant" });
      if (share < 1) ride!.frame = requestAnimationFrame(step);
      else stopRide();
    };
    ride = { goal, frame: requestAnimationFrame(step) };
    scenes.forEach((scene) => scene.heading?.(goal));
  };
  // Tabbing to something off-stage brings its part of the scene into view.
  const focus = (event: FocusEvent) => {
    const element = event.target as HTMLElement;
    // Pressing something with a pointer means it's already in view.
    if (!element.matches(":focus-visible") || ride?.goal === element) return;
    const top = restOf(element);
    if (top === undefined) return;
    stopRide();
    window.scrollTo({ top, behavior: "instant" });
  };
  // A link to it from the same scene goes there without skipping what's between.
  const follow = (event: MouseEvent) => {
    if (event.button || event.ctrlKey || event.metaKey || event.shiftKey)
      return;
    const link = (event.target as Element).closest<HTMLAnchorElement>(
      '.scene a[href^="#"]',
    );
    const goal = link && document.getElementById(link.hash.slice(1));
    if (!goal || !link.closest(".scene")!.contains(goal)) return;
    if (restOf(goal) === undefined) return;
    event.preventDefault();
    rideTo(goal);
    goal.focus({ preventScroll: true });
  };
  const observer = new ResizeObserver(measure);
  scenes.forEach(({ section }) => observer.observe(section));
  observer.observe(home.querySelector(".scene-stage")!);
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("pageshow", measure);
  document.addEventListener("visibilitychange", schedule);
  document.addEventListener("focusin", focus);
  document.addEventListener("click", follow);
  for (const name of taking)
    window.addEventListener(name, stopRide, { passive: true });
  void document.fonts.ready.then(measure);
  measure();
  return () => {
    alive = false;
    cancelAnimationFrame(frame);
    observer.disconnect();
    window.removeEventListener("scroll", schedule);
    window.removeEventListener("pageshow", measure);
    document.removeEventListener("visibilitychange", schedule);
    document.removeEventListener("focusin", focus);
    document.removeEventListener("click", follow);
    for (const name of taking) window.removeEventListener(name, stopRide);
    stopRide();
    state.forEach(({ stage }) => {
      for (const name of ["position", "top", "width"])
        stage.style.removeProperty(name);
    });
    [...scenes].reverse().forEach((scene) => scene.revert());
    delete root.dataset.scenes;
    delete root.dataset.field;
  };
}
