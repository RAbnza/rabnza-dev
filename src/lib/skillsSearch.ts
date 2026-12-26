import { tools, usedIn } from "@/data/skills";

/** The scene tells the search when the whole history is no longer in view. */
export const leaveLog = "skills:leave";

/** Picking a tool lights up the commits that used it, like `git log --grep`.
 *  Separate from the animation, so it works without motion. */
export function setupSkillsSearch() {
  const section = document.querySelector<HTMLElement>("#capabilities");
  const answer = section?.querySelector<HTMLElement>("[data-search-answer]");
  const term = section?.querySelector<HTMLElement>("[data-search-term]");
  if (!section || !answer || !term) return () => {};
  const hint = [...answer.childNodes];
  const buttons = [
    ...section.querySelectorAll<HTMLButtonElement>("button[data-tool]"),
  ];
  const parts = section.querySelectorAll<HTMLElement>("[data-tools]");
  const tags = section.querySelectorAll<HTMLElement>("[data-tool-tag]");
  const names = section.querySelectorAll<HTMLElement>("[data-mini-name]");
  const events = new AbortController();
  const on = { signal: events.signal };
  let picked: string | undefined;

  /** "I used TypeScript in TindaTrack, my portfolio, and Salapiya.", with links. */
  const describe = (tool: string) => {
    const words: (string | Node)[] = [`I used ${tools[tool]!.name} in `];
    const used = usedIn(tool);
    used.forEach(({ href, inText }, i) => {
      if (i)
        words.push(
          i < used.length - 1 ? ", " : used.length > 2 ? ", and " : " and ",
        );
      if (!href) return words.push(inText);
      const link = document.createElement("a");
      link.className = "text-link";
      link.href = href;
      link.textContent = inText;
      words.push(link);
    });
    return [...words, "."];
  };
  const pick = (tool?: string) => {
    if (tool === picked) return;
    picked = tool;
    section.toggleAttribute("data-picked", !!tool);
    parts.forEach((part) =>
      part.toggleAttribute(
        "data-lit",
        !!tool && part.dataset.tools!.split(" ").includes(tool),
      ),
    );
    tags.forEach((tag) =>
      tag.toggleAttribute("data-lit", tag.dataset.toolTag === tool),
    );
    const used = tool ? usedIn(tool).map(({ id }) => id) : [];
    names.forEach((name) =>
      name.toggleAttribute("data-lit", used.includes(name.dataset.miniName!)),
    );
    buttons.forEach((button) =>
      button.setAttribute("aria-pressed", String(button.dataset.tool === tool)),
    );
    term.textContent = tool ? ` --grep="${tools[tool]!.name}"` : "";
    answer.replaceChildren(...(tool ? describe(tool) : hint));
  };

  buttons.forEach((button) => {
    button.disabled = false;
    const { tool } = button.dataset;
    button.addEventListener(
      "click",
      () => pick(picked === tool ? undefined : tool),
      on,
    );
  });
  document.addEventListener(
    "keydown",
    (event) =>
      event.key === "Escape" &&
      !document.querySelector("dialog[open]") &&
      pick(),
    on,
  );
  section.addEventListener(leaveLog, () => pick(), on);
  section.dataset.searchable = "";
  return () => {
    events.abort();
    pick();
    buttons.forEach((button) => (button.disabled = true));
    delete section.dataset.searchable;
  };
}
