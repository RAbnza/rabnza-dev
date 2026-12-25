/** Section-aware navigation without intercepting links or browser history. */
export function setupNavigation() {
  const links = Array.from(
    document.querySelectorAll<HTMLAnchorElement>("[data-nav-section]"),
  );
  if (!links.length || !("IntersectionObserver" in window)) return () => {};
  const sections = Array.from(
    document.querySelectorAll<HTMLElement>("[data-journey]"),
  );
  // Overlapping scenes mark which part of themselves counts as being there.
  const areas = new Map(
    sections.map((section) => [
      section.querySelector(":scope > [data-nav-area]") ?? section,
      section,
    ]),
  );
  const visible = new Set<HTMLElement>();
  const update = () => {
    const section = sections.find((section) => visible.has(section));
    const id = section?.dataset.journey;
    // The history is the work itself.
    const active = id === "capabilities" ? "work" : id;
    links.forEach((link) =>
      link.dataset.navSection === active
        ? link.setAttribute("aria-current", "location")
        : link.removeAttribute("aria-current"),
    );
  };
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        const section = areas.get(entry.target)!;
        if (entry.isIntersecting) visible.add(section);
        else visible.delete(section);
      });
      update();
    },
    { rootMargin: "-20% 0px -45% 0px" },
  );
  areas.forEach((_, area) => observer.observe(area));
  const stopBar = setupBar();
  return () => {
    observer.disconnect();
    stopBar();
  };
}

/** The top bar takes the colour of what's under it: dark for the history. */
function setupBar() {
  const root = document.documentElement;
  const bar = document.querySelector<HTMLElement>("[data-site-header]");
  const history = document.querySelector<HTMLElement>("#capabilities");
  const stage = history?.querySelector<HTMLElement>("[data-skills-stage]");
  const strip = document.querySelector<HTMLElement>("[data-bridge]");
  const theme = document.querySelector<HTMLMetaElement>(
    'meta[name="theme-color"]',
  );
  if (!bar || !history || !stage || !strip) return () => {};
  const request = strip.closest<HTMLElement>("section")!;
  const light = theme?.content ?? "";
  let from = 0;
  let to = 0;
  let frame = 0;
  const update = () => {
    frame = 0;
    const y = window.scrollY;
    // A held history comes in over the desk, some time after its section starts.
    const night =
      (root.dataset.scenes ? stage.dataset.on === "true" : y >= from) && y < to;
    if (night === (root.dataset.bar === "night")) return;
    if (night) root.dataset.bar = "night";
    else delete root.dataset.bar;
    if (theme) theme.content = night ? "#1b0e35" : light;
  };
  const schedule = () => {
    frame ||= requestAnimationFrame(update);
  };
  const measure = () => {
    const middle = bar.offsetHeight / 2;
    const above = root.dataset.scenes ? -strip.offsetHeight : 0;
    from = history.offsetTop - middle;
    to = request.offsetTop + above + strip.offsetHeight / 2 - middle;
    schedule();
  };
  const size = new ResizeObserver(measure);
  size.observe(document.body);
  const shown = new MutationObserver(schedule);
  shown.observe(stage, { attributeFilter: ["data-on"] });
  window.addEventListener("scroll", schedule, { passive: true });
  return () => {
    cancelAnimationFrame(frame);
    size.disconnect();
    shown.disconnect();
    window.removeEventListener("scroll", schedule);
    delete root.dataset.bar;
    if (theme) theme.content = light;
  };
}
