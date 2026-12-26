import { deskScene } from "./desk";
import { landingScene, type Entrance } from "./landing";
import { pullRequestScene } from "./pullRequest";
import { skillsScene } from "./skills";
import { clamp, type Scene, type Tail } from "./drawing";
import { travel } from "./travel";

export const scenesQuery = "(min-height: 34rem)";
const root = document.documentElement;

export function setupScenes(entrance: Entrance, tail: Tail) {
  const home = document.querySelector<HTMLElement>("#home.scene");
  const about = document.querySelector<HTMLElement>("#about.scene");
  const skills = document.querySelector<HTMLElement>("#capabilities.scene");
  const request = document.querySelector<HTMLElement>("#pull-request.scene");
  if (!home || !about || !skills || !request) return () => {};
  root.dataset.scenes = "on";
  // In page order. The first three lie over or under each other, and take over
  // from the one before.
  const desk = deskScene(about, home);
  const scenes: Scene[] = [
    landingScene(home, entrance),
    desk,
    skillsScene(skills, desk),
    pullRequestScene(request),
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
  const target = (index: number, scroll: number) => {
    const { start, distance } = state[index]!;
    return clamp((scroll - start) / distance);
  };
  let pinned = false;
  /** Those that lie over each other. The last one pushes them off the screen. */
  const stack = state.slice(0, -1);
  /** The scenes play a little after the scroll position. In the stack, a stage could
   *  be gone before it has finished, with nothing to see yet in the next. So after a
   *  fast scroll they're put where they would be if the page had stopped at what's
   *  shown. Never for the last one: many browsers move the page before this is told,
   *  so a stage that's held while others pass it is seen jumping back. */
  const pin = (scroll: number) => {
    const first = stack.findIndex(({ value }) => value < 1);
    const index = first < 0 ? stack.length - 1 : first;
    const now = stack[index]!;
    // Caught up, also when the page is a bit above or below all of it.
    const shown =
      now.value === target(index, scroll)
        ? scroll
        : now.start + now.distance * Math.max(0, now.value);
    const offset = (
      { holds: [from, to] }: (typeof state)[number],
      at: number,
    ) => Math.max(0, from - at) - Math.max(0, at - to);
    const next =
      scroll <= stack.at(-1)!.holds[1] &&
      stack.some(
        (item) => Math.abs(offset(item, shown) - offset(item, scroll)) > 0.5,
      );
    if (!next && !pinned) return;
    pinned = next;
    stack.forEach((item) => {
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
  const tick = (now: number, leap = false) => {
    frame = 0;
    if (!alive || document.hidden) return;
    // Not a scroll: go straight there instead of playing what's between.
    const scroll = window.scrollY;
    const past = scroll > state.at(-1)!.holds[1];
    const jumped =
      leap ||
      Math.abs(scroll - scrolled) > window.innerHeight * 1.2 ||
      // Past all of them, there's nothing left to see of the earlier ones.
      (past && state.at(-2)!.value < 1);
    /** The last one is pushing the stack off the screen. */
    const pushed = scroll > stack.at(-1)!.holds[1];
    scrolled = scroll;
    const passed = last ? Math.min(64, now - last) : 16;
    last = now;
    // Scenes may skip a frame while they move, so a jump is told about as well, and
    // they finish what they draw when it's over.
    let moving = jumped;
    scenes.forEach((scene, index) => {
      const item = state[index]!;
      const wanted = target(index, scroll);
      // One at a time: a scene waits for the one before to finish, and stays
      // finished until the one after has been undone.
      const before = state[index - 1];
      const after = state[index + 1] ?? tail;
      // Under the top of the stack, which has to be there by now.
      const skipped = pushed && index < stack.length - 1;
      // On its way off the screen, or not on it yet.
      const hurries =
        past ||
        (pushed && index === stack.length - 1) ||
        (index === stack.length && !wanted);
      const goal =
        jumped || skipped || item.value < 0
          ? wanted
          : before && before.value < 1
            ? 0
            : after.value > 0
              ? 1
              : index === state.length - 1
                ? // Doesn't slow down at its end, where the tail carries on.
                  Math.max(0, (scroll - item.start) / item.distance)
                : wanted;
      const gap = goal - item.value;
      if (clamp(goal) !== wanted) moving = true;
      if (!gap || (goal > 1 && item.value === 1)) return;
      if (jumped || skipped || item.value < 0 || Math.abs(gap) < 0.0002)
        item.value = clamp(goal);
      else {
        // Glide after the scroll position, so a mouse wheel's steps don't show,
        // and never faster than the scene's pace unless it's far behind, or on
        // its way off the screen.
        const step = Math.abs(gap) * (1 - Math.exp(-passed / 150));
        const most = Math.max(
          (hurries ? Infinity : (scene.pace ?? Infinity)) * passed,
          (Math.abs(gap) * passed) / 700,
        );
        item.value = Math.min(
          1,
          item.value + Math.sign(gap) * Math.min(step, most),
        );
        moving = true;
      }
      scene.render(item.value, scroll);
    });
    if (follow(scroll, passed, jumped)) moving = true;
    pin(scroll);
    settle(!moving);
    if (moving) schedule();
    else last = 0;
  };
  /** Moves the tail along, once the last scene has finished. */
  const follow = (scroll: number, passed: number, jumped: boolean) => {
    const goal = state.at(-1)!.value < 1 ? 0 : tail.target(scroll);
    const gap = goal - tail.value;
    const next =
      jumped || Math.abs(gap) < 0.0005
        ? clamp(goal)
        : clamp(tail.value + gap * (1 - Math.exp(-passed / 150)));
    if (next === tail.value) return false;
    tail.value = next;
    tail.render();
    return true;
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
      item.holds = [top, top + length - height];
    });
    // Each plays until the next takes over, though it stays in place for longer.
    state.slice(1).forEach((next, index) => {
      const item = state[index]!;
      item.distance = Math.max(
        1,
        Math.min(item.distance, next.start - item.start),
      );
    });
    scenes.forEach((scene, index) => {
      const item = state[index]!;
      item.value = target(index, scroll);
      scene.render(item.value, scroll);
    });
    pin(scroll);
    // Then they come to rest again, and the tail follows.
    settle(false);
    schedule();
  };
  /** Where something in a scene comes to rest. */
  const restOf = (element: HTMLElement) => {
    const index = scenes.findIndex(
      ({ section }) => section !== element && section.contains(element),
    );
    const share = scenes[index]?.find?.(element);
    if (share === undefined) return;
    const { start, distance } = state[index]!;
    return start + distance * share;
  };
  /** Puts the page there at once, with everything on it drawn. */
  const jump = () => {
    cancelAnimationFrame(frame);
    tick(performance.now(), true);
    settle(true);
  };
  // Tabbing to something off-stage brings its part of the scene into view.
  const focus = (event: FocusEvent) => {
    const element = event.target as HTMLElement;
    // Pressing something with a pointer means it's already in view.
    if (!element.matches(":focus-visible")) return;
    const top = restOf(element);
    if (top === undefined) return;
    window.scrollTo({ top, behavior: "instant" });
  };
  const focusOn = (goal: HTMLElement) => {
    const given = goal.hasAttribute("tabindex");
    if (!given) goal.tabIndex = -1;
    goal.focus({ preventScroll: true });
    if (!given)
      goal.addEventListener("blur", () => goal.removeAttribute("tabindex"), {
        once: true,
      });
  };
  // A link goes straight to where it leads, instead of playing what's between.
  const press = (event: MouseEvent) => {
    if (
      event.defaultPrevented ||
      event.button ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    const link = (event.target as Element).closest<HTMLAnchorElement>(
      'a[href*="#"]',
    );
    if (!link?.hash || link.target) return;
    if (link.href.split("#")[0] !== location.href.split("#")[0]) return;
    const goal = document.getElementById(link.hash.slice(1));
    if (!goal?.closest("[data-journey]")) return;
    event.preventDefault();
    travel(() => {
      const from = window.scrollY;
      const top = restOf(goal);
      if (top === undefined) {
        // A place in the page's history, as with any other link.
        if (link.hash !== location.hash) history.pushState(null, "", link.hash);
        goal.scrollIntoView({ behavior: "instant" });
      } else window.scrollTo({ top, behavior: "instant" });
      jump();
      // The keyboard carries on from there.
      focusOn(goal);
      return window.scrollY - from;
    });
  };
  const observer = new ResizeObserver(measure);
  scenes.forEach(({ section }) => observer.observe(section));
  observer.observe(home.querySelector(".scene-stage")!);
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("pageshow", measure);
  document.addEventListener("visibilitychange", schedule);
  document.addEventListener("focusin", focus);
  document.addEventListener("click", press);
  void document.fonts.ready.then(measure);
  measure();
  tail.moved = schedule;
  return () => {
    alive = false;
    tail.moved = undefined;
    cancelAnimationFrame(frame);
    observer.disconnect();
    window.removeEventListener("scroll", schedule);
    window.removeEventListener("pageshow", measure);
    document.removeEventListener("visibilitychange", schedule);
    document.removeEventListener("focusin", focus);
    document.removeEventListener("click", press);
    state.forEach(({ stage }) => {
      for (const name of ["position", "top", "width"])
        stage.style.removeProperty(name);
    });
    [...scenes].reverse().forEach((scene) => scene.revert());
    delete root.dataset.scenes;
    delete root.dataset.field;
  };
}
