import subprocess
import sys
from pathlib import Path
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
MAX_DIM = 2000
MIN_BYTES = 350 * 1024  # 350 KB


def optimize_image(path: Path) -> Path:
    if not path.is_file() or path.stat().st_size < MIN_BYTES:
        return path

    ext = path.suffix.lower()
    if ext not in {".jpg", ".jpeg", ".png", ".webp"}:
        return path

    orig_size = path.stat().st_size
    try:
        with Image.open(path) as img:
            img = ImageOps.exif_transpose(img)
            if max(img.size) > MAX_DIM:
                img.thumbnail((MAX_DIM, MAX_DIM), Image.Resampling.LANCZOS)

            if ext in {".jpg", ".jpeg"}:
                if img.mode in ("RGBA", "P"):
                    img = img.convert("RGB")
                tmp = path.with_suffix(".tmp.jpg")
                img.save(tmp, format="JPEG", quality=82, optimize=True, progressive=True)
                if tmp.stat().st_size < orig_size * 0.9:
                    tmp.replace(path)
                    return path
                tmp.unlink(missing_ok=True)
                return path

            if ext == ".webp":
                tmp = path.with_suffix(".tmp.webp")
                img.save(tmp, format="WEBP", quality=84, method=6)
                if tmp.stat().st_size < orig_size * 0.9:
                    tmp.replace(path)
                    return path
                tmp.unlink(missing_ok=True)
                return path

            if ext == ".png":
                # Convert large PNGs to WebP if significantly smaller
                webp_path = path.with_suffix(".webp")
                img.save(webp_path, format="WEBP", quality=85, method=6)
                if webp_path.stat().st_size < orig_size * 0.7:
                    path.unlink()
                    return webp_path
                webp_path.unlink(missing_ok=True)
                return path
    except Exception as exc:
        print(f"  [UYARI] Gorsel sikistirilamadi ({path.name}): {exc}")

    return path


def get_new_images() -> list[Path]:
    res = subprocess.run(
        ["git", "-c", "core.quotePath=false", "status", "--porcelain", "dosyalar"],
        cwd=ROOT,
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
    )
    paths = []
    for line in res.stdout.splitlines():
        if len(line) < 4:
            continue
        status = line[:2]
        if status.strip() in {"??", "A", "M", "AM"}:
            rel = line[3:].strip().strip('"')
            p = ROOT / rel
            if p.is_file() and p.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp"}:
                paths.append(p)
    return paths


if __name__ == "__main__":
    targets = get_new_images() if "--new" in sys.argv else [Path(a) for a in sys.argv[1:]]
    for p in targets:
        if p.exists():
            before = p.stat().st_size
            out = optimize_image(p)
            after = out.stat().st_size
            if out != p or after < before:
                print(f"  [SIKISTIRILDI] {p.name} -> {out.name} ({before // 1024} KB -> {after // 1024} KB)")
