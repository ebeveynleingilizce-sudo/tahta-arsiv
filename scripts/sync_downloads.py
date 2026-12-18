import json
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

try:
    from optimize_images import optimize_image
except ImportError:
    optimize_image = None

ROOT = Path(__file__).resolve().parent.parent
DOSYALAR_DIR = ROOT / "dosyalar"
DOWNLOADS_DIR = Path(os.path.expanduser("~")) / "Downloads"
IGNORED_FILE = ROOT / "scripts" / ".ignored_downloads.json"

ALLOWED_EXTS = {
    ".pdf", ".html", ".htm", ".pptx", ".ppt", ".docx", ".doc",
    ".xlsx", ".xls", ".png", ".jpg", ".jpeg", ".webp", ".gif",
    ".svg", ".mp3", ".wav", ".m4a", ".mp4", ".webm", ".zip"
}

SKIP_KEYWORDS = ("setup", "installer", "kerem", "7_yas", "6_yas", "5_yas", "4_yas", "3_yas")

GRADE_PATTERN = re.compile(
    r"(?:^|[\W_])(6|7|8|9|10|11|12)[\s._-]*(?:s[ıi]n[ıi]f|sinif|th|grade)(?:[\W_]|$)",
    re.IGNORECASE,
)
HTML_GRADE_PATTERN = re.compile(
    r"(6|7|8|9|10|11|12)\s*\.?\s*(?:s[ıi]n[ıi]f|sinif)",
    re.IGNORECASE,
)


def load_ignored() -> set[str]:
    if IGNORED_FILE.exists():
        try:
            return set(json.loads(IGNORED_FILE.read_text(encoding="utf-8")))
        except Exception:
            return set()
    return set()


def save_ignored(items: set[str]) -> None:
    IGNORED_FILE.write_text(
        json.dumps(sorted(items), ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )


def get_existing_filenames() -> set[str]:
    existing = set()
    if DOSYALAR_DIR.exists():
        for p in DOSYALAR_DIR.rglob("*"):
            if p.is_file() and not p.name.startswith("."):
                existing.add(p.name.lower())
                if p.suffix.lower() == ".webp":
                    existing.add(p.with_suffix(".png").name.lower())
    return existing


def detect_grade(file_path: Path) -> str | None:
    m = GRADE_PATTERN.search(file_path.stem)
    if m:
        return f"{m.group(1)}-sinif"

    if file_path.suffix.lower() in {".html", ".htm"}:
        try:
            head = file_path.read_text(encoding="utf-8", errors="ignore")[:4000]
            m2 = HTML_GRADE_PATTERN.search(head)
            if m2:
                return f"{m2.group(1)}-sinif"
        except Exception:
            pass
    return None


def main() -> None:
    if not DOWNLOADS_DIR.exists():
        print(f"İndirilenler klasörü bulunamadı: {DOWNLOADS_DIR}")
        sys.exit(1)

    ignored = load_ignored()
    existing = get_existing_filenames()

    candidates = []
    for f in sorted(DOWNLOADS_DIR.iterdir(), key=lambda p: p.stat().st_mtime, reverse=True):
        if not f.is_file():
            continue
        if f.suffix.lower() not in ALLOWED_EXTS:
            continue
        low = f.name.lower()
        if low in existing or f.name in ignored:
            continue
        if any(k in low for k in SKIP_KEYWORDS):
            continue
        candidates.append((f, detect_grade(f)))

    if not candidates:
        print("İndirilenler klasöründe aktarılacak yeni materyal bulunamadı.")
        return

    auto_items = [(f, g) for f, g in candidates if g is not None]
    unknown_items = [(f, g) for f, g in candidates if g is None]

    to_copy: list[tuple[Path, str]] = []

    if auto_items:
        print("\n--- Sınıfı Otomatik Tespit Edilenler ---")
        for i, (f, g) in enumerate(auto_items, 1):
            print(f"  [{i}] {f.name}  -->  {g.replace('-sinif', '. Sınıf')}")
        ans = input("\nBunların tamamı ilgili sınıflara aktarılsın mı? [E/h] (Varsayılan E): ").strip().lower()
        if ans in ("", "e", "evet"):
            to_copy.extend(auto_items)
        else:
            for f, g in auto_items:
                c = input(f"  {f.name} ({g.replace('-sinif', '. Sınıf')}) aktarılsın mı? [E=Evet / h=Atla / y=Bir daha sorma]: ").strip().lower()
                if c in ("", "e", "evet"):
                    to_copy.append((f, g))
                elif c == "y":
                    ignored.add(f.name)

    if unknown_items:
        print("\n--- Sınıfı Adından Anlaşılamayanlar ---")
        print("(Sınıf numarası 6-12 yazın, atlamak için Enter'a basın, bir daha sormaması için 'y' yazın)")
        for f, _ in unknown_items:
            while True:
                c = input(f"  {f.name} -> Sınıf (6-12 / Enter=Atla / y=Yoksay): ").strip().lower()
                if c == "":
                    break
                if c == "y":
                    ignored.add(f.name)
                    break
                if c in {"6", "7", "8", "9", "10", "11", "12"}:
                    to_copy.append((f, f"{c}-sinif"))
                    break
                print("    Geçersiz giriş. 6-12 arası sayı, Enter veya 'y' girin.")

    save_ignored(ignored)

    if not to_copy:
        print("\nAktarılacak dosya seçilmedi.")
        return

    print("\nDosyalar kopyalanıyor...")
    for f, grade in to_copy:
        dest_dir = DOSYALAR_DIR / grade
        dest_dir.mkdir(parents=True, exist_ok=True)
        dest = dest_dir / f.name
        shutil.copy2(f, dest)
        before = dest.stat().st_size
        if optimize_image is not None:
            dest = optimize_image(dest)
        after = dest.stat().st_size
        if after < before:
            print(f"  + {grade}/{dest.name} (sıkıştırıldı: {before // 1024} KB -> {after // 1024} KB)")
        else:
            print(f"  + {grade}/{dest.name}")

    # Pull latest before generating index to avoid files.json conflicts
    subprocess.run(["git", "pull", "--rebase", "--autostash"], cwd=ROOT, check=True)

    # Generate index & push
    subprocess.run([sys.executable, str(ROOT / "scripts" / "generate_index.py")], cwd=ROOT, check=True)
    subprocess.run(["git", "add", "."], cwd=ROOT, check=True)
    diff = subprocess.run(["git", "diff", "--cached", "--quiet"], cwd=ROOT)
    if diff.returncode != 0:
        subprocess.run(["git", "commit", "-m", f"Indirilenlerden {len(to_copy)} materyal eklendi"], cwd=ROOT, check=True)
        push = subprocess.run(["git", "push"], cwd=ROOT)
        if push.returncode != 0:
            pull = subprocess.run(["git", "pull", "--rebase", "-X", "theirs"], cwd=ROOT)
            if pull.returncode != 0:
                subprocess.run([sys.executable, str(ROOT / "scripts" / "generate_index.py")], cwd=ROOT, check=True)
                subprocess.run(["git", "add", "files.json"], cwd=ROOT, check=True)
                env = {**os.environ, "GIT_EDITOR": "true"}
                subprocess.run(["git", "rebase", "--continue"], cwd=ROOT, env=env, check=True)
            subprocess.run(["git", "push"], cwd=ROOT, check=True)
        print(f"\n[BASARILI] {len(to_copy)} dosya GitHub'a yüklendi!")
        print("15-30 saniye içinde akıllı tahtada 'Yenile' butonuna basabilirsiniz.")
    else:
        print("\nDeğişiklik bulunamadı.")


if __name__ == "__main__":
    main()
