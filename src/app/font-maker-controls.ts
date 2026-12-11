// The embedded editor replaces the character book when it switches projects, styles or views.
export function installCharacterControls(document: Document): void {
  const workspace = document.getElementById('workspace');
  if (!workspace || !document.defaultView) return;
  const compact = document.defaultView.matchMedia('(max-width: 700px), (max-width: 1024px) and (max-height: 500px)');
  let expanded = false;
  let restoreLayout: (() => void) | undefined;

  function updateLayout() {
    restoreLayout?.();
    restoreLayout = undefined;
    const book = workspace?.querySelector<HTMLElement>('.character-book');
    if (!compact.matches || !book) return;
    const main = book.querySelector<HTMLElement>('.book-main');
    const projectButton = book.querySelector<HTMLElement>('#toggle-book-panel');
    const sidebar = book.querySelector<HTMLElement>('#book-sidebar');
    const filters = main?.querySelector<HTMLElement>('.filters');
    const metadata = main?.querySelector<HTMLElement>('.book-meta');
    if (!main || !projectButton || !sidebar || !filters || !metadata) return;

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'character-controls-toggle';
    button.textContent = 'Character controls';
    const panel = document.createElement('div');
    panel.id = 'character-controls';
    button.setAttribute('aria-controls', panel.id);
    function setExpanded(open: boolean) {
      expanded = open;
      button.setAttribute('aria-expanded', String(open));
      panel.hidden = !open;
    }
    setExpanded(expanded);
    button.onclick = () => setExpanded(!expanded);
    book.classList.add('compact-character-book');
    book.prepend(button, panel);
    panel.append(projectButton, sidebar, filters, metadata);

    restoreLayout = () => {
      book.classList.remove('compact-character-book');
      main.before(projectButton, sidebar);
      main.prepend(filters, metadata);
      panel.remove();
      button.remove();
    };
  }

  // Observe view changes only. Painting or filtering hundreds of glyphs leaves the controls in place.
  new MutationObserver(updateLayout).observe(workspace, { childList: true });
  compact.addEventListener('change', updateLayout);
  updateLayout();
}
