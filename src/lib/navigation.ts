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
  return () => observer.disconnect();
}
