# gsnv-paint

One local creative suite with Image, CAD, Photo, Video, Document, Slides, Audio, Spreadsheet, Code and Font Maker workspaces. The web site and local launcher serve the same static browser build. Work stays on the device.

Development follows the [specification](dev/00-INDEX.md) and [module map](dev/MODULE_MAP.md). The interface uses Windows XP-inspired Luna colours, pixel-crisp Tahoma text and original cursors within a web application ([design](dev/DESIGN-XP.md)). The current workflows are:

- **Image:** a layered Paint/Photoshop-style editor with brushes, persistent selections (rectangle, ellipse, lasso, magic wand), clone and blur brushes, gradients, layers with blend modes, adjustments and filters ([details](dev/IMAGE-WORKFLOW.md)).
- **Photo:** a Lightroom-style editor that develops camera RAW files (via LibRaw) or JPEGs: Auto, presets, light/colour/presence, tone curve, colour mixer, detail, effects, crop and full-size export ([details](dev/PHOTO-WORKFLOW.md)).
- **Video:** a basic editor: media bin, clips and stills in sequence, trim, split, reorder, fades, volume, titles and export to MP4 or WebM ([details](dev/VIDEO-WORKFLOW.md)).
- **CAD:** sketches on XY/XZ/YZ, lines, rectangles, centered rectangles, circles, regular polygons and construction geometry; driving dimensions, named variables and formula-driven placement, relationship constraints, OpenCascade extrusions with holes, cuts, fillets and chamfers, or a sketch-axis revolve boss; metric or imperial units; STEP import with all-body inspection, STEP and STL export ([modeling evidence](dev/CAD-MODELING-EVIDENCE.md), [revolve](dev/CAD-REVOLVE-EVIDENCE.md), [STEP import](dev/CAD-STEP-IMPORT.md)).
- **Document:** styled text, headings, lists, tables, local images, page setup, editable projects, HTML/text export and print/PDF output.
- **Slides:** editable text, images and shapes, slide order, typed or dragged geometry, themes, presentation controls and PDF output ([details](dev/SLIDES-WORKFLOW.md)).
- **Audio:** waveform selection and playback, cut/copy/paste/delete/trim, fades, normalize, volume and sample-verified WAV export. **Effects & batch…** adds contextual effect help, ordered reverb/flanger/phaser and other effects, song-selectable before/after preview, WAV16/24 and MP3 presets from 8 to 320 kbps, and dated-folder/ZIP processing ([guided audio](dev/AUDIO-GUIDANCE.md)).
- **Spreadsheet:** multiple sheets, formulas, copy/paste/fill, formats, row/column edits, sort/filter and CSV/XLSX interchange ([supported formulas and limits](dev/SPREADSHEET-WORKFLOW.md)).
- **Code:** file tree, syntax-aware editor tabs and search, JavaScript/Python Run and Stop with bounded console output, and HTML/CSS preview ([details](dev/CODE-WORKFLOW.md)). JavaScript runs the entry file in a worker; Python supports local modules and its bundled standard library. HTML/CSS preview does not run scripts.
- **Font Maker:** draw glyphs, use a reference typeface, import paper drawings, and export TTF or OTF. Its character book stays open as you switch workspaces. Open or save editable `.goosnavfont` projects in Font Maker. To use a finished font in Image, select **Text → Import font…** and choose the exported TTF or OTF.

Image opens first. **Save…** in the toolbar opens a choice of editable project or exported file; **File → Save…** offers the same choices in a submenu. **Export…** opens the export formats directly. **Ctrl+S** still saves the editable project. Exported images, PDFs and other files do not replace the native project.

**Open / Ctrl+O** accepts a project or a supported ordinary file for the current
workspace—PNG/JPEG in Image, STEP in CAD, CSV/XLSX in Spreadsheet, and the existing
formats in the other editors. Image also has a corner navigator with a draggable
preview, zoom buttons, slider, typed percentage and Fit. Select pixels and drag
the handles to resize; use **Free transform / Ctrl+T** for rotation and precise
values. **Enter** applies and **Esc** cancels. Small selections expose handles when
Free transform is activated, so normal selection gestures stay usable.

In Paint, choose **Text (T)**, click the canvas, then **Import font…** below the
Font selector to use a local **.ttf** or **.otf** file (up to 32 MiB). Imported fonts
are remembered in this browser on this device and work offline. If storage is
unavailable, a notice explains that the font is available for the session only.
Placed text is saved as pixels, so projects and PNGs keep their appearance on
other devices without installing the font. [Font verification](dev/PAINT-FONTS.md).

Paint accepts finger and pen drawing without selecting the surrounding interface.
An extra contact cannot take over a stroke; browser-interrupted freehand strokes
keep their pixels and can be undone. On phones the tool palette has larger buttons,
panels below the canvas swipe horizontally, and the Zoom map starts collapsed.
Tap **Zoom** to open the map; the buttons, slider and **Fit** remain available.
[Touch verification and device limits](dev/PAINT-TOUCH.md).

In Image, expand **More colours** below the swatches for foreground/background
RGB sliders, exact channel values and hex entry. The navigator uses the same XP
trackbar as Layers. In Document, **Document → PDF footer…** controls optional
page numbers (off by default). Print CSS suppresses browser-added headings and
footers where supported; if a title, date or address still appears, turn off
**Print headers and footers** in the browser's print options.

Paint starts with a blank canvas. **New / Ctrl+N** defaults to US Letter at
300 ppi and offers named paper, comic, social, thumbnail, poster and maximum-square
presets, plus **Swap width and height**. Each preset sets size, background and
rendering; all remain editable. **Image → Pixel settings…** switches between hard Pixel art edges
and Smooth artwork, with optional fixed palettes and dithering. Original layer
colours remain editable; the palette constrains the finished image. **Filters →
Down-pixel…** makes crisp blocks at a chosen resolution. **Automation** records
edits, builds recipes with offline JavaScript, and processes files/folders into a
timestamped output folder or bounded ZIP. Preview before applying or running a
batch. **Help** searches tools and includes tutorials/FAQ, including custom fonts.
See [pixel behavior and limits](dev/IMAGE-WORKFLOW.md) and the
[portable actions format and batch limits](dev/IMAGE-ACTIONS-V1.md).
The [Paint upgrade checkpoint](dev/PAINT-UPGRADE-CHECKPOINT.md) records the
verified behavior, browser evidence and remaining limitations. The
[consumer gap audit](dev/CONSUMER-GAPS-2026-11.md) keeps unfinished CAD and
other original requirements visible.

Image, CAD, Photo, Video, Document, Slides, Audio, Spreadsheet and Code use shared save/open, undo/redo, stored projects and local recovery. Failed browser backups keep unsaved work open with a Save instruction. Send Image composites to the Video bin, current Video frames to Image, or transparent CAD views to Image through each workspace's menus. These are working subsets; the full original CAD/Image/Video scope and packaged release remain unfinished. [Readiness ledger](dev/CONSUMER-READINESS.md).

The [Open/navigation/transform checkpoint](dev/PAINT-OPEN-NAVIGATION-EVIDENCE.md) records this update, its regression checks and platform limits.

The [Paint icon refinement](dev/PAINT-ICON-REFINEMENT.md) reworks Paint’s tools with fuller classic Paint silhouettes, saturated pixel colours and clearer sizing. It preserves the workspace switcher and records licensing, source artwork and actual-size checks.

The preceding [Save/export UI checkpoint](dev/SAVE-EXPORT-UX.md) passes 993 unit tests and 93 combined browser checks, plus local Cloudflare hosting and a cold offline workflow through all nine editors. It adds the Save choices, Image-first startup and locally bundled pixel Paint icons. This UI work does not change the broader readiness ledger.

The [connected revolve checkpoint](dev/CAD-REVOLVE-EVIDENCE.md) passes 978 unit tests, 91 combined browser checks, nine offline checks, local Cloudflare hosting, the Linux source launcher and deployment dry-run. It adds editable native revolves and strengthens native-kernel fault handling while preserving the original plate golden. The ledger records 47 PASS, 0 FAIL and 355 UNTESTED requirements; full consumer and packaged-release acceptance remain open. Earlier [modeling/offline](dev/MODELING-OFFLINE-CHECKPOINT.md) and [profile-face](dev/CAD-PROFILE-FACE-EVIDENCE.md) results are historical. CAD Open timeouts and the test chooser-interception correction remain in the [diagnosis](dev/CAD-REOPEN-DIAGNOSIS.md); that correction changed test setup, not application behavior.

The hosted app prepares a complete offline copy, including its CAD, RAW and Python engines. Wait for **Ready offline** in the status bar before disconnecting. The status panel provides retry and update checks. Updates wait until all app tabs close; they do not reload your document. Project files and recovery are separate from the application cache. Browser storage can be cleared or evicted, in which case reconnect and use **Retry offline setup**. The local launcher already has those engines on disk and shows **Local · revision** instead; keep its terminal window open while working.

## Run it

No setup is needed. Start the launcher for your system from this folder:

| System | Start with |
|---|---|
| macOS | double-click `run.command` |
| Windows | double-click `run.cmd` (it runs `run.ps1`) |
| Linux | `./run.sh` in a terminal |

The launcher builds the same optimized application deployed to Cloudflare and serves it only to this computer at `http://127.0.0.1:24173`. It opens a versioned local entry beneath that address, bypassing obsolete cached home pages while retaining the same browser recovery storage. The footer shows **Local · revision**, and the terminal identifies the source folder and revision. Content fingerprints detect changed, deleted or restored source files; a running copy from another build/folder produces restart instructions instead of silently reopening old code.

**Normal launches now check for updates.** A clean Git checkout of the official `main` branch fast-forwards before building, then restarts the updated launcher. If the network is unavailable, or the source folder has local changes or a different branch, it explains the situation and runs the installed source. Save work and stop an existing launcher with Ctrl+C before restarting to check for new code. Local edits and divergent commits are never overwritten.

**Already have an older copy?** Pull `main` once, or [download and extract the latest complete ZIP](https://github.com/goosnav/gsnv-paint/archive/refs/heads/main.zip), then run the launcher **inside that updated folder**. Pushing new code to GitHub cannot replace an old launcher already on your computer. ZIP folders are snapshots and must be replaced to receive later releases; Git clones update on subsequent launches. Do not copy just the command file into the old folder.

Use `./run.command --offline`, `run.cmd --offline`, or `./run.sh --offline` to skip GitHub checks and use the installed source. After the first installation, this works without an internet connection. **`update.command`** / **`update.cmd`** / `./run.sh --update` require a successful update check instead of falling back when it fails.

The web and local versions both process projects on your computer. CAD rendering uses WebGL when available; CAD, RAW, Python and image effects use local workers/WebAssembly where implemented. Cloudflare serves application files, not remote rendering or editing compute. The local launcher avoids a second full offline-cache installation and loads the production engines from disk; it does not turn single-threaded algorithms into all-core native code.

The [current launcher checkpoint](dev/LOCAL-LAUNCHER-CURRENT.md) records source updates,
cache routing, OS-wrapper repairs and verification limits. The [preceding repair](dev/LOCAL-LAUNCHER-REPAIR.md) is retained as history.

If the launcher is running in a Linux VM/container or remote shell while Safari runs on a Mac, their `127.0.0.1` addresses are different. Prefer running `./run.command` natively in Mac Terminal. Otherwise start `./run.sh --no-browser` on the SSH server and run `./connect-mac.sh user@server` **on the Mac** to tunnel port 24173 and open Safari. `./run.sh --diagnose` checks server/build identity in the launcher's network environment; see [troubleshooting](TUTORIAL.md#browser-says-cant-connect-even-though-the-launcher-reports-running). The first start needs a network connection. Keep the launcher window open while you work; press Ctrl+C in it to stop. [TUTORIAL.md](TUTORIAL.md) covers setup details, data locations and troubleshooting. Current verification covers the launcher process, build freshness and HTTP serving on Linux x64 with automatic browser opening disabled. Windows/macOS operation, OS double-click integration and the planned M1a package remain separate gates. These launchers run the source folder.

## Develop

Run `npm ci` and `npm run dev` to open the current application shell with live reload. `npm start` uses the same launcher with the installed Node/npm. `npm run test:launcher` checks production HTTP serving, freshness, updates and OS wrappers; `npm run test:launcher:browser` starts the native wrapper and verifies the full editor, drawing and PNG export with an obsolete service worker already installed. The GitHub Actions **Local launchers** workflow runs these checks on Windows, macOS and Linux. The production CAD workspace is connected. The development-only `/dev/fixtures/app-shell.html` page exercises shared controls and persistence with explicit one-pixel test data.

The Document PDF browser regression also needs Poppler's `pdftotext` on PATH. It
checks the text of real two-page PDFs with browser headers/footers enabled; a
missing extractor is a failed prerequisite, not a skipped pass.

The Paint touch regression also launches Playwright WebKit (`npx playwright
install webkit`, plus its Linux system dependencies). It checks selection and
editing in Linux WebKit; Chromium checks use touch/pen emulation. These checks do
not substitute for a physical iPhone/iPad and Apple Pencil acceptance test.

`npm run build` creates the static output in `dist/`, an integrity manifest and the offline worker. It rejects any individual asset at or above the configured 25 MiB limit. `npm test` runs unit and assembly seams; `npm run test:browser` builds first, then runs the default Chrome component and assembly checks. The default suite uses installed system Chrome, currently 154.0.8037.97 on the verification host. `npm run test:offline-build` checks manifest generation; `npm run test:offline` builds fresh disposable candidates and checks complete-browser restarts, all nine offline workflows and update recovery. `npm run test:static-host` builds and checks local Wrangler hosting, including exact cached bytes and an offline reload. Run build-owning commands sequentially, including `npm run test:launcher`: its real source-launcher smoke may rebuild shared `dist`. Keep the output frozen throughout browser and static-host verification.

After `npm run build`, the recorded combined gate selects the production Audio, Spreadsheet, Code and transfer workspaces explicitly:

```sh
AUDIO_PRODUCTION=1 SHEET_PRODUCTION=1 CODE_WORKSPACE_APP=1 BRIDGE_WORKSPACE_APP=1 node_modules/.bin/playwright test
```

Its checks combine production workflows with component fixtures. The [Save/export UI checkpoint](dev/SAVE-EXPORT-UX.md) records the latest count; the connected revolve checkpoint remains the preceding baseline.

The dedicated offline gate needs an explicit Chrome for Testing 158 override on this host. System Chrome 154 independently crashes on a download after persistent-profile restarts, even in a reproducer with no app or service worker. It is not recorded as passing that gate, and the harness does not silently switch browsers. With Playwright's browser executable already installed, inspect its version and select it explicitly:

```sh
offline_chrome_path="$(node -e "process.stdout.write(require('playwright').chromium.executablePath())")"
"$offline_chrome_path" --version
GSNV_OFFLINE_CHROME_PATH="$offline_chrome_path" npm run test:offline
```

The verified executable here is `/home/goosnav/.cache/ms-playwright/chromium-1254/chrome-linux64/chrome`, version **158.0.8127.18**. The override applies to both persistent production profiles and small offline fixtures; it does not change `npm run test:browser`. The [offline evidence](dev/OFFLINE-WORKFLOW.md) retains the separate Chrome 154 failure, Chrome 158 browser-only success and application recovery regression. See the [Save/export checkpoint](dev/SAVE-EXPORT-UX.md) for this UI result and the [connected revolve checkpoint](dev/CAD-REVOLVE-EVIDENCE.md) for the preceding full offline run, and the [shell contract](dev/APP-SHELL.md) for persistence scope.

## Cloudflare deployment

For the Cloudflare Workers build pipeline, keep the build command **`npm run build`** and deploy command **`npx wrangler deploy`**, with the repository root as the project directory. The committed `wrangler.jsonc` publishes `dist/` as static assets. It does not add application server code or require the Cloudflare Vite plugin. Wrangler is pinned in the lockfile, so deployment does not install a changing CLI version or run automatic framework setup.

`npm run test:deploy` builds and validates the deployment locally without uploading. `npx wrangler dev` serves the built files through Cloudflare's local runtime. `public/_headers` is copied into `dist/` to set the same cross-origin isolation policy as the local launcher. The same static output can be published through Pages using `npm run build` and output directory `dist`; the Wrangler configuration targets the Workers pipeline shown above.

The [deployment repair report](dev/CLOUDFLARE-DEPLOYMENT.md) records the original failure and verification limits. Cloudflare's Workers Builds check confirmed successful deployment of `9496858`; [the remote check record](dev/evidence/modeling-offline-cloudflare-check.json) identifies the exact commit/build/version. This confirms the deployment pipeline, while a browser smoke test of the live hosted URL remains separate from local Wrangler verification.

The [Phase 2 kernel spike](dev/PHASE-2.md) runs real OpenCascade WASM in a browser worker. Its development demo is `/dev/fixtures/kernel-runtime.html`; the production CAD workspace uses the same kernel runtime.

The pinned PlaneGCS package requires a declaration packaging repair, applied automatically by `npm ci`. If lifecycle scripts are disabled, run `npm run prepare:solver` explicitly. `npm run test:solver-types` checks the repaired upstream declarations with strict NodeNext resolution. See [D11](dev/DECISIONS.md#d11--planegcs-declaration-packaging).

The C02 development demo at `/dev/fixtures/solver-runtime.html` solves a real constrained rectangle, displays conflicting constraint IDs, and exercises worker disposal. Its browser test is recorded in [Phase 2](dev/PHASE-2.md). The combined engine fixture at `/dev/fixtures/engine-assembly.html` verifies both runtimes in one worker, retained geometry and solver state, clean disposal, cancellation and failure recovery. The production sketch editor now uses both engines. See the [assembly contract](dev/CAD-ENGINE-ASSEMBLY.md).

The C03 core evaluator supports typed dimension arithmetic and named-variable references. Run `node --import tsx src/cad/dimension-expressions.demo.ts` for its standalone example. C04 resolves named definitions in dependency order, reports direct consumers and rejects cycles; run `node --import tsx src/cad/named-variables.demo.ts` for that example. Both are GREEN component checkpoints in [Phase 2](dev/PHASE-2.md); the production increment connects editable dimensions to sketch and extrusion rebuilds. C05’s separate revision-exhaustion amendment remains pending.

C07 constructs points, lines, corner/center rectangles and regular polygons as pure sketch geometry, with exact connected endpoints and document-tolerance checks. Run `node --import tsx src/cad/sketch-linear-primitives.demo.ts` to inspect the plate and pocket outlines. Lines, both rectangle tools and regular polygons are connected to the interactive sketch editor.

## First CAD part

1. Choose **New** (Ctrl+N), then **Rectangle dimensions…**. Enter width 100 and height 60.
2. Choose **Extrude…** (E), enter depth 10, inspect the live solid, then confirm.
3. Use the Width/Height controls to edit driving dimensions. The solid rebuilds with the sketch.
4. Use Ctrl+Z/Ctrl+Y for history and Ctrl+S/Ctrl+O for editable `.gsnv-cad` files. On reload, choose Restore recovery if needed.
5. Choose **Export STEP** to save the solid for other CAD software. Esc cancels an export that is still running.

V selects sketch edges, L draws lines, R draws a rectangle, C draws a circle, F fits the view. Rectangle drawing replaces the current outline and keeps circles; Undo restores it. Centered rectangles and regular polygons retain editable dimensions and append to the sketch. Choose the default plane in the Part panel. Circles inside the outline become holes; Sketch → Circle dimensions… places an exact hole. Add a variable such as `width = 100`, then use `width - 10` for a hole center or `width / 2 - 10` for a centered 20 mm pocket's corner. Changing units preserves physical dimensions. Solid → Export STL saves a file for 3D printing. Import STEP opens existing models as explicitly non-parametric solids; all bodies and original STEP bytes are retained in the native project. The current parametric model supports a default-plane sketch, a blind boss, separate through/blind cuts and fillet/chamfer edge groups, or one editable revolve boss. Planar-face sketches, general face/edge selection, revolve cuts, 3MF/DXF export and drawing sheets remain unfinished. See [consumer repair evidence](dev/CONSUMER-REPAIR-CHECKPOINT.md) for the real acceptance-plate checks.

**Revolve (Shift+E)** turns one closed polygon or circle around the sketch's vertical (+V) axis. Type a signed angle up to one full turn, or use an angle variable. Edit the feature or its sketch to rebuild; save/reopen and STEP export retain the intended geometry. The current section must stay on the nonnegative U side, with circles clear of the axis. Holed sections, arbitrary axes and downstream features on revolved solids remain unsupported. A [tube tutorial](TUTORIAL.md#revolve-a-tube) and [connected evidence](dev/CAD-REVOLVE-EVIDENCE.md) cover the exact workflow.

## First image

Start drawing on the initial 800 × 600 white canvas, or choose **New / Ctrl+N**
to set its dimensions, background and pixel options. Pick a tool from the toolbox
(B brush, P pencil, E eraser, G fill, N gradient, S/M/Q/W selections, V move,
C clone), set size and opacity with the trackbars or typed boxes, and choose a
colour. Right-click a swatch for the secondary colour. The Layer, Adjustments
and Filters menus provide further edits. Ctrl+Z undoes each step. **Export… →
Save PNG image** saves a picture; Ctrl+S saves an editable `.gsnv-image` project.
See [Image workflows and native format](dev/IMAGE-WORKFLOW.md).

Paint defaults to **Pixel art**: new text and shapes have hard pixel edges, image
resize uses nearest neighbours, and the view enlarges pixels sharply. **Image →
Pixel settings…** changes document behavior and optional colour limits;
**View → View settings → Canvas rendering** changes display interpolation only.
Neither removes blur already stored in an imported image. Brush/Eraser offer
explicit soft edges, and **Pixel size** (1–32) makes larger drawing blocks.
Free transform has its own **Pixels (nearest)** or Smooth sampling choice.
Placed text is rasterized; very small fonts can lose thin details. Export PNG
to preserve exact palette colours; a limited palette uses opaque swatches or
fully transparent pixels, with dithering available for intermediate tones.


## First photo

Switch to the Photo tab, choose Import photo… (or drop a RAW/JPEG file), press Auto or pick a preset, then refine with the sliders (type exact values in the boxes; double-click a label to reset). `\` compares before/after and R crops. Photo → Export… saves a full-size JPEG or PNG. See [Photo workflow](dev/PHOTO-WORKFLOW.md).
