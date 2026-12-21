type PointerSample = Pick<
  PointerEvent,
  "pointerId" | "clientX" | "clientY" | "isPrimary" | "button"
>;

// A cold GPU pick can hold the event loop past a gesture recognizer's tap
// deadline. Use native activation and reject movement throughout the gesture,
// including a drag that ends where it started and either end of a pinch.
export function markerGesture() {
  let start: PointerSample | null = null;
  function cancel() {
    start = null;
  }
  function move(event: PointerSample) {
    if (
      start &&
      (event.pointerId !== start.pointerId ||
        Math.hypot(
          event.clientX - start.clientX,
          event.clientY - start.clientY,
        ) >= 8)
    )
      cancel();
  }
  return {
    down(event: PointerSample) {
      start = event.isPrimary && event.button === 0 ? event : null;
    },
    move,
    cancel,
    finish(event: PointerSample) {
      move(event);
      const activate = start !== null;
      cancel();
      return activate;
    },
  };
}
