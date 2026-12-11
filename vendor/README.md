# Pinned source distributions

`xlsx-0.20.3.tgz` is the unchanged SheetJS CE 0.20.3 distribution from [the upstream CDN](https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz), used through a local `file:` dependency and lockfile integrity.

SHA-256: `8dc73fc3b00203e72d176e85b50938627c7b086e607c682e8d3c22c02bb99fe8`. Apache-2.0 license text is in the tarball and `public/licenses/sheetjs-0.20.3.LICENSE.txt`. See `dev/DECISIONS.md` D28 for selection and `dev/SPREADSHEET-WORKFLOW.md` for the supported interchange subset.

Goosnav Font Maker 0.1.8 is the browser editor from [goosnav/font-maker at e7de38c](https://github.com/goosnav/font-maker/tree/e7de38c564e23c77e87cb88253700753f7a226b3). Paint serves its code, reference fonts, workers and licenses from `/font-maker/`. The local and hosted builds use the same assets.

Build the pinned Font Maker checkout per its README, then run `python3 dev/package-font-maker.py /path/to/font-maker` in this repository to regenerate `font-maker-0.1.8.zip`. The importer relocates browser URLs, disables standalone launcher commands and preserves the embedded Python filesystem paths. The archive SHA-256 is `b898e3ec60e2bc214aea20a90f783f64c3986e633c0813906cf1f05f6a4e9c86`.
