import { deskRests, deskScene } from "./desk";
import { landingScene } from "./landing";
import { clamp } from "./drawing";

export const scenesQuery = "(min-height: 34rem)";
const root = document.documentElement;

export function setupScenes(entrance: boolean) {
  const home = document.querySelector<HTMLElement>("#home.scene");
  const about = document.querySelector<HTMLElement>("#about.scene");
  if (!home || !about) return () => {};
  root.dataset.scenes = "on";
  const scenes = [landingScene(home, entrance), deskScene(about, home)];
  const state = scenes.map(() => ({ start: 0, distance: 1, value: -1 }));
  let frame = 0;
  let alive = true;
  const target = (index: number, scroll: number) => {
    const { start, distance } = state[index]!;
    return clamp((scroll - start) / distance);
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
    const jumped = Math.abs(scroll - scrolled) > window.innerHeight * 1.2;
    scrolled = scroll;
    const passed = last ? Math.min(64, now - last) : 16;
    last = now;
    let moving = false;
    scenes.forEach((scene, index) => {
      const item = state[index]!;
      const wanted = target(index, scroll);
      // One at a time: the page is finished before the desk pulls back from it,
      // and fills the window again before it comes undone.
      const [landing, desk] = state;
      const goal =
        jumped || item.value < 0
          ? wanted
          : index
            ? landing!.value < 1
              ? 0
              : wanted
            : desk!.value > 0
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
          (scene.pace ?? Infinity) * passed,
          (Math.abs(gap) * passed) / 700,
        );
        item.value += Math.sign(gap) * Math.min(step, most);
        moving = true;
      }
      scene.render(item.value, scroll);
    });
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
    const scroll = window.scrollY;
    scenes.forEach((scene) => scene.layout());
    scenes.forEach((scene, index) => {
      const item = state[index]!;
      const { height, top, length } = boxes[index]!;
      item.start = top - height * scene.lead;
      item.distance = Math.max(1, length - height + height * scene.lead);
    });
    // The landing plays until the desk takes over, though it stays in place.
    state[0]!.distance = Math.max(1, state[1]!.start - state[0]!.start);
    scenes.forEach((scene, index) => {
      const item = state[index]!;
      item.value = target(index, scroll);
      scene.render(item.value, scroll);
    });
  };
  // Tabbing to something off-stage brings its part of the scene into view.
  const focus = (event: FocusEvent) => {
    const panel = (event.target as HTMLElement).closest<HTMLElement>(
      "[data-panel]",
    );
    if (!panel) return;
    const index = [...about.querySelectorAll("[data-panel]")].indexOf(panel);
    const { start, distance } = state[1]!;
    window.scrollTo({
      top: start + distance * deskRests()[index]!,
      behavior: "instant",
    });
  };
  const observer = new ResizeObserver(measure);
  observer.observe(home);
  observer.observe(about);
  observer.observe(home.querySelector(".scene-stage")!);
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("pageshow", measure);
  document.addEventListener("visibilitychange", schedule);
  about.addEventListener("focusin", focus);
  void document.fonts.ready.then(measure);
  measure();
  return () => {
    alive = false;
    cancelAnimationFrame(frame);
    observer.disconnect();
    window.removeEventListener("scroll", schedule);
    window.removeEventListener("pageshow", measure);
    document.removeEventListener("visibilitychange", schedule);
    about.removeEventListener("focusin", focus);
    scenes.forEach((scene) => scene.revert());
    delete root.dataset.scenes;
    delete root.dataset.field;
  };
}
