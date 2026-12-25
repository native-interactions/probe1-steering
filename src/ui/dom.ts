/** A new element with attributes and children. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Record<string, string> = {}, ...kids: (Node | string)[]) {
  const node = document.createElement(tag);
  // Safari's Tab key skips buttons and links that do not say this themselves.
  if (tag === 'button' || tag === 'a') node.setAttribute('tabindex', '0');
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
  node.append(...kids);
  return node;
}
