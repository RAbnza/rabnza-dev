import { createTimeline, eases, stagger } from "animejs";
import { landingScene } from "./landing";
import {
  clamp,
  drawable,
  offsetIn,
  prime,
  undraw,
  type Scene,
} from "./drawing";

export const scenesQuery = "(min-height: 34rem)";
const root = document.documentElement;

export function setupScenes(entrance: boolean) {
  const home = document.querySelector<HTMLElement>("#home.scene");
  const about = document.querySelector<HTMLElement>("#about.scene");
  if (!home || !about) return () => {};
  root.dataset.scenes = "on";
  const scenes = [landingScene(home, entrance), aboutScene(about)];
  const state = scenes.map(() => ({ start: 0, distance: 1, value: -1 }));
  let frame = 0;
  let alive = true;
  const target = (index: number) => {
    const { start, distance } = state[index]!;
    return clamp((window.scrollY - start) / distance);
  };
  const tick = () => {
    frame = 0;
    if (!alive || document.hidden) return;
    let moving = false;
    scenes.forEach((scene, index) => {
      const item = state[index]!;
      const goal = target(index);
      const gap = goal - item.value;
      if (!gap) return;
      // Ease towards the scroll position so a mouse wheel's steps feel smooth,
      // but don't replay a whole scene after a long jump.
      item.value =
        item.value < 0 || Math.abs(gap) > 0.35 || Math.abs(gap) < 0.0004
          ? goal
          : item.value + gap * 0.16;
      scene.render(item.value);
      if (item.value !== goal) moving = true;
    });
    if (moving) schedule();
  };
  const schedule = () => {
    if (!frame && !document.hidden) frame = requestAnimationFrame(tick);
  };
  const measure = () => {
    if (!alive) return;
    scenes.forEach((scene, index) => {
      const item = state[index]!;
      const height = scene.section.firstElementChild!.clientHeight;
      scene.layout();
      const top = scene.section.offsetTop;
      item.start = top - height * scene.lead;
      item.distance = Math.max(
        1,
        scene.section.offsetHeight - height + height * scene.lead,
      );
      item.value = target(index);
      scene.render(item.value);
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
      top: start + distance * panelRest[index]!,
      behavior: "instant",
    });
  };
  const observer = new ResizeObserver(measure);
  observer.observe(home);
  observer.observe(about);
  observer.observe(home.firstElementChild!);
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

// Where the camera sits, in timeline units: [time, panel].
const cameraStops = [
  [0, 0],
  [980, 0],
  [1430, 1],
  [2130, 1],
  [2580, 2],
  [3700, 2],
] as const;
const aboutLength = 3700;
/** A resting point for each panel, once everything in it is drawn. */
const panelRest = [900, 2050, 3450].map((time) => time / aboutLength);

function aboutScene(section: HTMLElement): Scene {
  const stage = section.firstElementChild as HTMLElement;
  const world = section.querySelector<HTMLElement>("[data-about-world]")!;
  const panels = [...section.querySelectorAll<HTMLElement>("[data-panel]")];
  const slots = [...section.querySelectorAll<HTMLElement>("[data-drawing]")];
  const connectors = [
    ...section.querySelectorAll<SVGPathElement>("[data-connector]"),
  ];
  const timeline = createTimeline({
    autoplay: false,
    defaults: { ease: "linear" },
  });
  const line = (path: SVGPathElement, at: number, duration: number) =>
    timeline.add(drawable(path), { draw: ["0 0", "0 1"], duration }, at);
  const drawing = (index: number, at: number, duration: number) => {
    const slot = slots[index]!;
    line(slot.querySelector("[data-line]")!, at, duration);
    const details = [...slot.querySelectorAll<SVGPathElement>("[data-detail]")];
    details.forEach((detail, i) =>
      line(
        detail,
        at + duration * 0.6 + (i * duration * 0.4) / details.length,
        duration * 0.35,
      ),
    );
    timeline.add(
      slot.querySelector("[data-fill]")!,
      { opacity: [0, 1], duration: duration * 0.4 },
      at + duration * 0.75,
    );
  };
  const words = (index: number, at: number) =>
    timeline.add(
      panels[index]!.querySelectorAll("[data-words] > *"),
      {
        opacity: [0, 1],
        translateY: [36, 0],
        duration: 300,
        delay: stagger(90),
        ease: "outQuad",
      },
      at,
    );
  line(connectors[0]!, 0, 200);
  words(0, 60);
  drawing(0, 200, 520);
  line(connectors[1]!, 960, 380);
  words(1, 1260);
  drawing(1, 1340, 520);
  line(connectors[2]!, 2110, 380);
  drawing(2, 2490, 240);
  line(connectors[3]!, 2730, 50);
  drawing(3, 2780, 240);
  line(connectors[4]!, 3020, 50);
  drawing(4, 3070, 240);
  words(2, 2560);
  line(connectors[5]!, 3460, 240);

  prime(timeline);

  let rests: { x: number; y: number }[] = [];
  let width = 0;
  let height = 0;
  const layout = () => {
    width = stage.clientWidth;
    height = stage.clientHeight;
    rests = panels.map((panel) => ({
      x: panel.offsetLeft,
      y: panel.offsetTop,
    }));
    const ends = slots.map((slot, index) => {
      const box = offsetIn(slot, world);
      slot.style.setProperty("--line-scale", String(400 / box.width));
      const previous = slots[index - 1];
      // A drawing that wraps to the next row is drawn right to left, the way a
      // pen would turn at the edge of the page.
      const turned =
        !!previous &&
        previous.parentElement === slot.parentElement &&
        slot.offsetTop > previous.offsetTop + 10;
      slot.toggleAttribute("data-turned", turned);
      const y = box.y + box.height * 0.9;
      const left = { x: box.x, y };
      const right = { x: box.x + box.width, y };
      return {
        in: turned ? right : left,
        out: turned ? left : right,
        turned,
        page: slot.closest<HTMLElement>("[data-panel]")!.offsetLeft,
      };
    });
    const last = panels[2]!;
    const route = (index: number) => {
      const from = ends[index - 1]!;
      const to = ends[index]!;
      const a = from.out;
      const b = to.in;
      if (to.turned) {
        const edge = Math.min(a.x + 26, to.page + width + 6);
        return `M${a.x} ${a.y}C${edge} ${a.y} ${edge} ${b.y} ${b.x} ${b.y}`;
      }
      const exit = Math.min(140, (from.page + width - a.x) * 1.6);
      if (b.y - a.y > height * 0.5 && b.x < a.x) {
        // Straight below: sweep back between the panels and down the margin.
        const gap = last.offsetTop - height * 0.08;
        const margin = Math.max(to.page + 10, b.x - 56);
        return (
          `M${a.x} ${a.y}C${a.x + exit} ${a.y} ${a.x + exit} ${gap} ${a.x - 60} ${gap}` +
          `L${margin + 120} ${gap}C${margin} ${gap} ${margin} ${gap + 60} ${margin} ${gap + 160}` +
          `L${margin} ${b.y - 60}Q${margin} ${b.y} ${b.x} ${b.y}`
        );
      }
      const reach =
        Math.abs(b.y - a.y) > height * 0.12
          ? 140
          : Math.max(12, Math.min(260, Math.abs(b.x - a.x) * 0.5));
      const enter = Math.min(reach, Math.max(12, (b.x - to.page) * 1.6));
      return `M${a.x} ${a.y}C${a.x + Math.min(reach, Math.max(12, exit))} ${a.y} ${b.x - enter} ${b.y} ${b.x} ${b.y}`;
    };
    const first = ends[0]!.in;
    connectors[0]!.setAttribute(
      "d",
      `M${width / 2} 0C${width / 2} ${first.y * 0.7} ${first.x - 70} ${first.y} ${first.x} ${first.y}`,
    );
    for (let i = 1; i < ends.length; i++)
      connectors[i]!.setAttribute("d", route(i));
    const end = ends.at(-1)!;
    const inset = Math.max(9, (width - 1200) / 4);
    const edge = last.offsetLeft + (end.turned ? inset : width - inset);
    const bottom = last.offsetTop + height;
    const { x, y } = end.out;
    connectors[5]!.setAttribute(
      "d",
      `M${x} ${y}C${edge} ${y} ${edge} ${y + 20} ${edge} ${Math.min(bottom, y + 110)}L${edge} ${bottom + 20}`,
    );
  };
  return {
    section,
    lead: 0.55,
    layout,
    render: (progress) => {
      const time = progress * aboutLength;
      timeline.seek(time, true);
      const next = Math.max(
        1,
        cameraStops.findIndex(([at]) => at >= time),
      );
      const [fromTime, from] = cameraStops[next - 1]!;
      const [toTime, to] = cameraStops[next]!;
      const raw = clamp((time - fromTime) / (toTime - fromTime));
      const eased = eases.inOutQuad(raw);
      const a = rests[from]!;
      const b = rests[to]!;
      // Pull back mid-move so the line is seen running to the next drawing.
      const scale = from === to ? 1 : 1 - 0.22 * Math.sin(Math.PI * raw);
      const x = a.x + (b.x - a.x) * eased + width / 2;
      const y = a.y + (b.y - a.y) * eased + height / 2;
      world.style.transform = `translate(${width / 2}px, ${height / 2}px) scale(${scale}) translate(${-x}px, ${-y}px)`;
    },
    revert: () => {
      timeline.revert();
      world.style.removeProperty("transform");
      undraw([...section.querySelectorAll<SVGPathElement>("path.line")]);
    },
  };
}
