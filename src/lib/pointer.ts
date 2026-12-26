/** Left, top, width, and height, in a picture's own pixels. */
export type Box = [number, number, number, number];

/** From one side of its box to the other, as wide and as high as the box is. It goes
 *  on for a bit behind the picture under it, and the one above it if there is one, in
 *  case the text beside them is higher than they are. */
export const bend = (
  { from, to, start }: { from: number; to: number; start?: boolean },
  width: number,
  height: number,
) =>
  `M${from * width} ${start ? 0 : height * -0.3}V0C${from * width} ${height * 0.85} ${to * width} ${height * 0.15} ${to * width} ${height}V${height * 1.3}`;

/** A loop around part of a picture, drawn in one go, and then out of it: sideways
 *  from under the loop to `exit`, and down past the bottom edge. Without an `exit`
 *  it only goes around. */
export function loop(
  [left, top, width, height]: Box,
  picture: { width: number; height: number },
  exit?: number,
) {
  const right = left + width;
  const bottom = top + height;
  const r = Math.min(width * 0.35, height * 0.35, picture.width * 0.03);
  // It's traced so that it comes back along the bottom, already on its way out.
  const toRight = exit !== undefined && exit > left + width / 2;
  const [near, far, way] = toRight ? [right, left, -1] : [left, right, 1];
  // By hand, it wouldn't start exactly where it ends.
  const start = `M${near} ${bottom - r * 0.35}`;
  const around =
    `V${top + r}Q${near} ${top} ${near + way * r} ${top}` +
    `H${far - way * r}Q${far} ${top} ${far} ${top + r}` +
    `V${bottom - r}Q${far} ${bottom} ${far - way * r} ${bottom}`;
  if (exit === undefined) return `${start}${around}H${near + way * r * 0.2}`;
  const turn = Math.min(r, Math.abs(near - exit));
  return `${start}${around}H${exit + way * turn}Q${exit} ${bottom} ${exit} ${bottom + turn}V${picture.height * 1.02}`;
}
