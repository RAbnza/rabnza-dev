import { bend } from "@/lib/pointer";
import { clamp } from "./drawing";
import { followScroll } from "./follow";

/** The line on the project pages: it winds from one project to the next as the page
 *  is scrolled, and circles part of a picture once that's well in view. */
export function setupProjects() {
  const bends = [
    ...document.querySelectorAll<SVGSVGElement>("[data-bend]"),
  ].map((svg) => ({
    svg,
    path: svg.querySelector("path")!,
    written: svg.innerHTML,
    from: 0,
    to: 0,
  }));
  const pointers = [
    ...document.querySelectorAll<HTMLElement>("[data-pointer]"),
  ].map((picture) => ({
    picture,
    mark: picture.querySelector<HTMLElement>("[data-mark]")!,
    at: 0,
  }));
  if (!bends.length && !pointers.length) return () => {};
  const root = document.documentElement;

  const stop = followScroll({
    measure: () => {
      const { scrollY } = window;
      const boxes = bends.map(({ svg }) => svg.getBoundingClientRect());
      const marks = pointers.map(({ mark }) => mark.getBoundingClientRect());
      const places: number[] = [];
      bends.forEach((line, i) => {
        const { top, width, height } = boxes[i]!;
        const { svg, path } = line;
        // The written one is stretched to fit, which would stretch how it's drawn.
        svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
        const { from, to, start } = svg.dataset;
        path.setAttribute(
          "d",
          bend(
            { from: Number(from), to: Number(to), start: start !== undefined },
            width,
            height,
          ),
        );
        // A long way across gets more scrolling, from behind the picture above it.
        line.from = top + scrollY - Math.min(140, width / 4);
        line.to = top + scrollY + height + Math.min(30, width / 16);
        places.push(line.from, line.to);
      });
      pointers.forEach((pointer, i) => {
        const { top, height, width } = marks[i]!;
        // Phones and larger screens each have their own pictures.
        pointer.at = width
          ? top + scrollY + height / 2 - innerHeight * 0.2
          : Infinity;
        if (width) places.push(pointer.at);
      });
      return { from: Math.min(...places), to: Math.max(...places) };
    },
    paint: (tip, height) => {
      for (const { svg, path, from, to } of bends) {
        const drawn = clamp((tip - from) / (to - from));
        path.style.strokeDashoffset = (1 - drawn).toFixed(4);
        svg.toggleAttribute("data-empty", !drawn);
      }
      for (const { picture, at } of pointers) {
        if (tip >= at - 0.5) picture.dataset.drawn = "";
        // It stays until it has left the screen.
        else if (tip < at - height * 0.22) delete picture.dataset.drawn;
      }
    },
  });
  root.dataset.projectsMotion = "true";
  return () => {
    stop();
    delete root.dataset.projectsMotion;
    bends.forEach(({ svg, written }) => {
      svg.setAttribute("viewBox", "0 0 1 1");
      svg.innerHTML = written;
      svg.removeAttribute("data-empty");
    });
    pointers.forEach(({ picture }) => delete picture.dataset.drawn);
  };
}
