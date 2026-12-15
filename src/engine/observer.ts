// jQuery .text(...) replaces the text node even when the number stays the same.
export function observe(span: HTMLElement, changed: () => void) {
  const observer = new MutationObserver((records) => {
    if (records.some((r) => span === r.target || span.contains(r.target)))
      changed();
  });
  observer.observe(span, {
    subtree: true,
    childList: true,
    characterData: true,
  });
  return () => observer.disconnect();
}
