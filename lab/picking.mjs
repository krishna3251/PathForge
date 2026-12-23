// Map CSS pixels to the camera's normalized [-1, 1] square, with Y pointing up.
export function pointerXY(x, y, bounds) {
  return [
    (2 * (x - bounds.left)) / bounds.width - 1,
    1 - (2 * (y - bounds.top)) / bounds.height,
  ];
}
