/** Rows of pictures slide sideways: swiped, or moved with the buttons. */
export function setupShots() {
  const events = new AbortController();
  const on = { signal: events.signal };
  document.querySelectorAll<HTMLElement>("[data-shots]").forEach((shots) => {
    const row = shots.querySelector<HTMLElement>("[data-shots-row]")!;
    const nav = shots.querySelector<HTMLElement>("[data-shots-nav]");
    if (!nav) return;
    nav.hidden = false;
    const count = nav.querySelector<HTMLElement>("[data-shot-count]")!;
    const total = row.children.length;
    /** Where it's sliding to, so quick clicks aren't lost on the way. */
    let goal: number | undefined;
    const at = () => Math.round(row.scrollLeft / row.clientWidth);
    // The end of the last slide can be told about after the next click.
    const arrive = () => {
      if (at() === goal) goal = undefined;
    };
    const take = () => (goal = undefined);
    row.addEventListener("scrollend", arrive, on);
    row.addEventListener("pointerdown", take, on);
    row.addEventListener("wheel", take, { passive: true, ...on });
    row.addEventListener(
      "scroll",
      () => {
        if (!row.clientWidth) return;
        const text = `${at() + 1} / ${total}`;
        if (count.textContent !== text) count.textContent = text;
      },
      { passive: true, ...on },
    );
    nav.querySelectorAll<HTMLButtonElement>("[data-shot]").forEach((button) =>
      button.addEventListener(
        "click",
        () => {
          // Past the last one it starts over.
          goal = ((goal ?? at()) + Number(button.dataset.shot) + total) % total;
          row.scrollTo({
            left: goal * row.clientWidth,
            behavior:
              document.documentElement.dataset.motion === "reduced"
                ? "instant"
                : "smooth",
          });
        },
        on,
      ),
    );
  });
  return () => events.abort();
}
