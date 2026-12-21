import { expect, test } from "vitest";
import { markerGesture } from "./interaction";
const point = {
  pointerId: 1,
  clientX: 20,
  clientY: 100,
  isPrimary: true,
  button: 0,
};
test("one activation after slight movement, never after drag or cancel", () => {
  const gesture = markerGesture();
  gesture.down(point);
  expect(gesture.finish({ ...point, clientX: 23 })).toBe(true);
  expect(gesture.finish(point)).toBe(false);
  gesture.down(point);
  gesture.move({ ...point, clientY: 140 });
  expect(gesture.finish(point)).toBe(false);
  gesture.down(point);
  gesture.cancel();
  expect(gesture.finish(point)).toBe(false);
});
test("multi-touch and secondary clicks do not select markers", () => {
  const gesture = markerGesture();
  const second = { ...point, pointerId: 2, isPrimary: false };
  gesture.down(point);
  gesture.down(second);
  expect(gesture.finish(second)).toBe(false);
  expect(gesture.finish(point)).toBe(false);
  gesture.down({ ...point, button: 2 });
  expect(gesture.finish(point)).toBe(false);
});
