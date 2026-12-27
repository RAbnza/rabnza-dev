/** What changes in someone's project with me on it: a line without me, the line
 *  that replaces it, and something I've built to show for it. */
export const changes = [
  {
    id: "solve",
    without: "A problem everyone just works around",
    with: "An app that takes care of it",
    proof:
      "I wanted a clear record of my own money, so I learned Flutter and built Salapiya. I use it myself.",
  },
  {
    id: "design",
    without: "A design that gets lost on the way to the code",
    with: "One person who designs it and builds it",
    proof: "I designed and built Salapiya, and this page too.",
  },
  {
    id: "release",
    without: "“Almost done”",
    with: "Out, and ready to download",
    proof:
      "Salapiya is out for Windows and Android, and up to 30 people use it.",
    link: { text: "Get Salapiya", href: "https://salapiya.vercel.app/" },
  },
] as const;

/** One picture that every change does something to. The line comes in at the top,
 *  above `line`, and leaves under it. */
export const art = {
  width: 640,
  height: 450,
  line: 290,
  /** The app's window, and later the laptop's screen. */
  screen: { x: 40, y: 46, width: 500, height: 312.5 },
  phone: { x: 494, y: 158, width: 116, height: 257.6 },
  /** Where the laptop ends. */
  floor: 392,
};

/** The line around loose notes, before there's an app. */
export const tangle =
  "M290 0C290 60 120 30 104 122S262 262 338 188S236 62 188 152S326 338 446 268" +
  "S566 104 470 96S346 262 424 344S196 424 146 330S296 226 402 226S572 330 498 388";
/** The same line around the app. */
export const outline = (() => {
  const { x, y, width, height } = art.screen;
  const r = 12;
  return (
    `M${art.line} ${y}H${x + width - r}q${r} 0 ${r} ${r}V${y + height - r}` +
    `q0 ${r} ${-r} ${r}H${x + r}q${-r} 0 ${-r} ${-r}V${y + r}` +
    `q0 ${-r} ${r} ${-r}H${art.line}`
  );
})();
