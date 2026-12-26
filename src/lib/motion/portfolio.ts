import { observeMotionPreference, shouldReduceMotion } from "./preferences";
import { scenesQuery, setupScenes } from "./scenes";
import { setupJourney } from "./journey";
import { setupProjects } from "./projects";
import { setupResume } from "./resume";
import { setupTextReveals } from "./text";

/** Progressive enhancement with pre-paint entrance preparation and static fallback. */
let activeCleanup: (() => void) | undefined;
export function setupMotion() {
  if (activeCleanup) return activeCleanup;
  const seen = new WeakSet<Element>();
  let prepare = document.documentElement.dataset.motionBoot === "pending";
  let stopText = () => {};
  let disposeScene = () => {};
  let disposed = false;
  // The landing draws itself once; responsive rebuilds show the finished line.
  let entrance = !window.location.hash && window.scrollY < 50;
  // After a very late load the plain page may already be being read. Switching to
  // held scenes would change its height, so leave it until motion is next rebuilt.
  const waiting = document.documentElement.dataset.scenes === "on";
  let held = waiting || shouldReduceMotion();
  const tallQuery = window.matchMedia(scenesQuery);
  const mobileQuery = window.matchMedia("(max-width: 47.99rem)");
  const rebuild = () => {
    disposeScene();
    if (disposed || shouldReduceMotion()) return;
    const journey = setupJourney();
    const stopResume = setupResume();
    const stopProjects = setupProjects();
    const stopScenes =
      tallQuery.matches && held
        ? setupScenes(
            // Late, the sketch is there already and only has to be finished.
            entrance ? (prepare ? "all" : waiting ? "line" : "none") : "none",
            journey.tail,
          )
        : () => {};
    // It measures the page, so only once the scenes have given it its height.
    journey.start();
    if (!tallQuery.matches) delete document.documentElement.dataset.scenes;
    entrance = false;
    held = true;
    disposeScene = () => {
      journey.stop();
      stopResume();
      stopProjects();
      stopScenes();
    };
  };
  let reduced = shouldReduceMotion();
  if (!reduced) stopText = setupTextReveals(seen, prepare);
  // Text owns a document lifetime, independently of responsive scroll geometry.
  const stopPreference = observeMotionPreference(() => {
    const next = shouldReduceMotion();
    if (next === reduced) return;
    reduced = next;
    // Content has been readable in reduced mode. Enabling motion must not hide it.
    prepare = false;
    stopText();
    stopText = next ? () => {} : setupTextReveals(seen, false);
    rebuild();
  });
  mobileQuery.addEventListener("change", rebuild);
  tallQuery.addEventListener("change", rebuild);
  rebuild();
  delete document.documentElement.dataset.motionBoot;
  document.dispatchEvent(new Event("portfolio:motion-ready"));
  activeCleanup = () => {
    if (disposed) return;
    disposed = true;
    stopText();
    disposeScene();
    stopPreference();
    mobileQuery.removeEventListener("change", rebuild);
    tallQuery.removeEventListener("change", rebuild);
    activeCleanup = undefined;
  };
  return activeCleanup;
}
