/** "Back to the movies": to exactly where the visitor was when they came from there. Otherwise it is an ordinary link, and the tab still knows its visit. */
for (const link of document.querySelectorAll<HTMLAnchorElement>('.back'))
  link.addEventListener('click', (e) => {
    // In a new tab there is nothing to go back to, and with a key held it is the visitor's own choice where it opens.
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || document.referrer !== link.href || history.length < 2) return;
    e.preventDefault();
    history.back();
  });
