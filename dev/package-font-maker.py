"""Import the browser build from goosnav/font-maker 0.1.8 into Paint's static suite."""
import argparse
import hashlib
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo


def package(source, output):
    static = source / "app/static"
    entry, = (static / "assets").glob("index-*.js")
    style, = (static / "assets").glob("index-*.css")
    if hashlib.sha256(entry.read_bytes()).hexdigest() != "a9ea582afeaba81431f2207cea55ad53be6f12149eed30e380efd3242b8a2283":
        raise ValueError("Unexpected Font Maker build. Review the mount paths before updating.")

    files = {}
    for folder in ("assets", "brand", "engine", "fonts", "licenses", "runtime"):
        for path in sorted((static / folder).rglob("*")):
            if not path.is_file():
                continue
            name = path.relative_to(static).as_posix()
            data = path.read_bytes()
            if path == entry:
                # The pinned Vite build uses root paths for its preload table and workers.
                for prefix in (b"/assets/", b"/engine/", b"/fonts/", b"/catalog.json"):
                    data = data.replace(prefix, b"/font-maker" + prefix)
                data = data.replace(b'"assets/', b'"font-maker/assets/')
                # The Paint launcher has no Font Maker session API. Use IndexedDB in every edition.
                data = data.replace(b"if(location.hostname===`127.0.0.1`)", b"if(false)")
                # Exit belongs to the standalone launcher. Workspace tabs switch editors in Paint.
                data = data.replace(b'<hr><button data-command="quit">Quit</button>', b"")
                name = "assets/editor.js"
            elif path == style:
                data = data.replace(b"/assets/", b"/font-maker/assets/")
                name = "assets/editor.css"
            elif folder == "engine":
                if path.suffix == ".js":
                    data = data.replace(b"'/runtime/", b"'/font-maker/runtime/")
                    data = data.replace(b"'/engine/font_engine.py'", b"'/font-maker/engine/font_engine.txt'")
                else:
                    assert path.name == "font_engine.py"
                    name = "engine/font_engine.txt"
            elif folder == "licenses":
                # Static hosts redirect @-prefixed paths to a different URL encoding.
                name = "licenses/" + path.name.removeprefix("@")
                if not name.endswith(".txt"):
                    name = name.removesuffix(".md") + ".txt"
            files[name] = data
    for name in ("catalog.json", "THIRD_PARTY.txt"):
        files[name] = (static / name).read_bytes()
    files["LICENSE.txt"] = (source / "LICENSE.txt").read_bytes()
    with ZipFile(output, "w") as archive:
        for name, data in sorted(files.items()):
            info = ZipInfo(name)
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            archive.writestr(info, data, compress_type=ZIP_DEFLATED, compresslevel=9)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="Font Maker checkout with app/static built")
    parser.add_argument("output", type=Path, nargs="?", default=Path(__file__).resolve().parents[1] / "vendor/font-maker-0.1.8.zip")
    args = parser.parse_args()
    package(args.source, args.output)
