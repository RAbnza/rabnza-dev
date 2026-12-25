/** The branch with the other projects opens in its own window, and only when
 *  someone asks for it. Without this, its links go to the projects page. */
export function setupOtherProjects() {
  const dialog = document.querySelector<HTMLDialogElement>("[data-others]");
  if (!dialog?.showModal) return () => {};
  const events = new AbortController();
  const on = { signal: events.signal };

  const page = document.documentElement;
  /** The page stays where it is behind it, and as wide as it was. */
  const open = () => {
    if (window.innerWidth > page.clientWidth)
      page.style.scrollbarGutter = "stable";
    page.style.overflow = "hidden";
    dialog.showModal();
  };
  const release = () => {
    page.style.removeProperty("overflow");
    page.style.removeProperty("scrollbar-gutter");
  };
  // Closing hands the focus back to the link, which can move the page.
  const close = () => {
    const top = window.scrollY;
    dialog.close();
    release();
    window.scrollTo({ top, behavior: "instant" });
  };
  document
    .querySelectorAll<HTMLAnchorElement>("[data-open-others]")
    .forEach((link) =>
      link.addEventListener(
        "click",
        (event) => {
          if (event.ctrlKey || event.metaKey || event.shiftKey) return;
          event.preventDefault();
          open();
        },
        on,
      ),
    );
  dialog.addEventListener(
    "cancel",
    (event) => {
      event.preventDefault();
      close();
    },
    on,
  );
  dialog.addEventListener(
    "click",
    (event) => {
      const target = event.target as Element;
      // The dialog itself is only hit outside its contents.
      if (target === dialog || target.closest("[data-close-others]")) close();
    },
    on,
  );
  return () => {
    events.abort();
    if (dialog.open) dialog.close();
    release();
  };
}
