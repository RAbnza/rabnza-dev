const root = document.documentElement;

/** Slides to another part of the page as if it were right below or above this one.
 *  The browser takes a picture of what's shown, `go` moves the page and says how
 *  far, and the two pass by each other (`line.css`). Without that, it's just there. */
export function travel(go: () => number) {
  if (!document.startViewTransition) {
    go();
    return;
  }
  root.dataset.travel = "";
  const slide = document.startViewTransition(() => {
    root.dataset.travel = go() < 0 ? "up" : "down";
  });
  const done = () => {
    // Not if another one has started since.
    if (current === slide) delete root.dataset.travel;
  };
  current = slide;
  // It's skipped when the window is hidden or resized. The page has moved anyway.
  slide.ready.catch(() => {});
  slide.finished.then(done, done);
}
let current: ViewTransition | undefined;
