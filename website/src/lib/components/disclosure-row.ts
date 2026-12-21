// Keep the full row as a pointer target. Keyboard and assistive technology
// users get one native disclosure button, separate from the reference links.
export function disclosureRow(row: HTMLElement) {
  function activate(event: MouseEvent) {
    if (event.defaultPrevented || !(event.target instanceof Element)) return;
    if (
      event.target.closest("a, button, input, select, textarea, [role=button]")
    )
      return;
    if (!window.getSelection()?.isCollapsed) return;
    row.querySelector<HTMLButtonElement>("button[data-disclosure]")?.click();
  }
  row.addEventListener("click", activate);
  return { destroy: () => row.removeEventListener("click", activate) };
}
