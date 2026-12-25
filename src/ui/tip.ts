/** The page's own tooltip, drawn by the style sheet. It is for the eye: what is read out is the button's own name. */
export function tip(button: HTMLElement, text: string) {
  button.dataset.tip = text;
  const away = () => button.classList.add('no-tip');
  const again = () => button.classList.remove('no-tip');
  button.addEventListener('click', away);
  button.addEventListener('pointerenter', again);
  button.addEventListener('focus', again);
  addEventListener('keydown', (e) => e.key === 'Escape' && away());
}
