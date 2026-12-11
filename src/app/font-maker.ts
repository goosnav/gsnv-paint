import { installCharacterControls } from './font-maker-controls.ts';

// Font Maker owns its .goosnavfont documents, glyph history, and IndexedDB recovery.
// Keep its browsing context mounted while switching workspaces so pending edits survive.
export function createFontMaker(document: Document): HTMLIFrameElement {
  const frame = document.createElement('iframe');
  frame.className = 'app-font-maker';
  frame.title = 'Goosnav Font Maker';
  frame.addEventListener('load', () => {
    if (frame.contentDocument) installCharacterControls(frame.contentDocument);
  });
  frame.srcdoc = `<!doctype html><html lang="en"><head>
    <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
    <title>Goosnav Font Maker</title><link rel="stylesheet" href="/font-maker/assets/editor.css">
    <link rel="stylesheet" href="/font-maker-compact.css">
    </head><body><div id="app">Opening Font Maker…</div>
    <script type="module" src="/font-maker/assets/editor.js" onerror="document.getElementById('app').textContent='Font Maker could not load. Reopen the suite to try again.'"></script>
    </body></html>`;
  return frame;
}
