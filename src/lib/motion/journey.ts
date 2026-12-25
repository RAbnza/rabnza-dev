import { createTimeline } from "animejs";

/** Cached geometry, native scroll, one scheduler; each scene has its own rhythm. */
export function setupJourney(prepare = true) {
  type Scene = {
    element: HTMLElement;
    timeline: ReturnType<typeof createTimeline>;
    range: "enter" | "transition";
    start: number;
    distance: number;
    last: number;
  };
  const scenes: Scene[] = [];
  const mobile = window.matchMedia("(max-width: 47.99rem)").matches;
  const add = (
    selector: string,
    range: Scene["range"],
    build: (timeline: Scene["timeline"], element: HTMLElement) => void,
  ) => {
    document.querySelectorAll<HTMLElement>(selector).forEach((element) => {
      const timeline = createTimeline({
        autoplay: false,
        defaults: { ease: "linear" },
      });
      build(timeline, element);
      scenes.push({
        element,
        timeline,
        range,
        start: 0,
        distance: 1,
        last: -1,
      });
    });
  };
  document.documentElement.dataset.journeyMotion = "true";
  add(".work-bridge", "transition", (timeline, element) => {
    // Main carries on down into the next section.
    timeline.add(
      element.querySelector("[data-bridge-line]")!,
      { scaleY: [0, 1], duration: 620 },
      0,
    );
  });
  // The Selected Work controller retains exclusive ownership of its sticky stage.
  if (
    !window.matchMedia("(min-width: 64rem) and (min-height: 45rem)").matches
  ) {
    add(".story-inline-media", "enter", (timeline, element) => {
      timeline.add(
        element,
        {
          opacity: [0, 1],
          scale: [0.94, 1],
          translateY: [20, 0],
          duration: 1000,
        },
        0,
      );
    });
  }
  add(".daybreak-bridge", "transition", (timeline, element) => {
    timeline.add(
      element.querySelector("[data-daybreak]")!,
      {
        clipPath: [
          "ellipse(25% 0% at 50% 100%)",
          "ellipse(100% 110% at 50% 100%)",
        ],
        duration: 1000,
      },
      0,
    );
  });
  add("#more-work .project-image-link", "enter", (timeline, element) => {
    timeline
      .add(
        element,
        {
          clipPath: [
            "inset(12% 5% 0% 5% round 16px)",
            "inset(0% 0% 0% 0% round 16px)",
          ],
          opacity: [0, 1],
          duration: 1000,
        },
        0,
      )
      .add(
        element.querySelector("img")!,
        { scale: [1.12, 1], translateY: [mobile ? 12 : 24, 0], duration: 1000 },
        0,
      );
  });
  add("#contact", "enter", (timeline, element) => {
    timeline
      .add(
        element.querySelector("[data-contact-orbit]")!,
        {
          scale: [0.7, 1.2],
          translateY: [60, -30],
          duration: 1000,
        },
        0,
      )
      .add(
        element.querySelector("[data-contact-light]")!,
        {
          scale: [0.55, 1.15],
          opacity: [0.2, 0.8],
          duration: 1000,
        },
        0,
      );
  });
  const rail = document.querySelector<HTMLElement>("[data-reading-progress]");
  let maxScroll = 1;
  let frame = 0;
  let alive = true;
  const update = () => {
    frame = 0;
    if (!alive || document.hidden) return;
    const y = window.scrollY;
    if (rail)
      rail.style.transform = `scaleX(${Math.min(1, Math.max(0, y / maxScroll))})`;
    for (const scene of scenes) {
      const progress =
        !prepare && scene.range === "enter"
          ? 1
          : Math.min(1, Math.max(0, (y - scene.start) / scene.distance));
      if (progress === scene.last) continue;
      scene.last = progress;
      scene.timeline.seek(progress * scene.timeline.duration, true);
    }
  };
  const schedule = () => {
    if (!frame && !document.hidden) frame = requestAnimationFrame(update);
  };
  const measure = () => {
    if (!alive) return;
    const height = window.innerHeight;
    const header =
      document.querySelector<HTMLElement>(".site-header")?.offsetHeight ?? 0;
    const available = Math.max(1, height - header);
    maxScroll = Math.max(1, document.documentElement.scrollHeight - height);
    for (const scene of scenes) {
      // Offset geometry is unaffected by the scene's own animated transform.
      let top = 0;
      let node: HTMLElement | null = scene.element;
      while (node) {
        top += node.offsetTop;
        node = node.offsetParent as HTMLElement | null;
      }
      const size = scene.element.offsetHeight;
      // Decorative journeys follow section travel; media establish at their
      // upper third so the composition is readable before it passes the header.
      scene.start = top - header - available * 0.88;
      const focus =
        header +
        available *
          (scene.range === "transition" ? 0.35 : mobile ? 0.68 : 0.62);
      const anchor = Math.min(size * 0.3, available * 0.32);
      const end = top + anchor - focus;
      scene.distance = Math.max(1, Math.min(maxScroll, end) - scene.start);
      scene.last = -1;
    }
    update();
  };
  const observer = new ResizeObserver(measure);
  observer.observe(document.body);
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", measure);
  window.addEventListener("pageshow", measure);
  document.addEventListener("visibilitychange", schedule);
  void document.fonts.ready.then(measure);
  measure();
  return () => {
    alive = false;
    cancelAnimationFrame(frame);
    observer.disconnect();
    window.removeEventListener("scroll", schedule);
    window.removeEventListener("resize", measure);
    window.removeEventListener("pageshow", measure);
    document.removeEventListener("visibilitychange", schedule);
    scenes.forEach((scene) => scene.timeline.revert());
    rail?.style.removeProperty("transform");
    delete document.documentElement.dataset.journeyMotion;
  };
}
