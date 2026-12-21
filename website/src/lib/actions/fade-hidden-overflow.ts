export const FADE_WIDTH = "2.5rem";

/**
 * Fades the right edge of a horizontally scrolling element while content is
 * hidden past it, which shows that the element scrolls. The fade disappears
 * once the element is scrolled to its end. A mask fades the content itself,
 * so it suits any background.
 * Controls that keyboard focus reaches scroll clear of the fade so keyboard
 * users can read them. A tap or click focuses its target too, and scrolling
 * then would move the content under the finger before the click lands.
 */
export function fadeHiddenOverflow(
  node: HTMLElement,
  onOverflow?: (overflowing: boolean) => void,
) {
  const originalScrollPadding = node.style.scrollPaddingInlineEnd;
  node.style.scrollPaddingInlineEnd = FADE_WIDTH;
  let keyboardFocus = false;
  const revealFocus = (event: FocusEvent) => {
    if (
      event.target instanceof HTMLElement &&
      event.target !== node &&
      event.target.matches(":focus-visible")
    ) {
      keyboardFocus = true;
      node.style.maskImage = "";
      event.target.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  };
  const update = () => {
    const hidden =
      !keyboardFocus &&
      node.scrollLeft + node.clientWidth < node.scrollWidth - 1;
    node.style.maskImage = hidden
      ? `linear-gradient(to right, #000 calc(100% - ${FADE_WIDTH}), transparent)`
      : "";
  };
  const restoreFade = () => {
    keyboardFocus = false;
    update();
  };
  const measure = () => {
    onOverflow?.(node.scrollWidth > node.clientWidth);
    update();
  };
  measure();
  const observer = new ResizeObserver(measure);
  observer.observe(node);
  for (const child of node.children) observer.observe(child);
  // The table can grow inside its fixed-width wrapper after hydration.
  const table = node.querySelector("table");
  if (table) observer.observe(table);
  node.addEventListener("scroll", update, { passive: true });
  node.addEventListener("focusin", revealFocus);
  node.addEventListener("focusout", restoreFade);
  return {
    destroy() {
      observer.disconnect();
      node.removeEventListener("scroll", update);
      node.removeEventListener("focusin", revealFocus);
      node.removeEventListener("focusout", restoreFade);
      node.style.scrollPaddingInlineEnd = originalScrollPadding;
    },
  };
}
