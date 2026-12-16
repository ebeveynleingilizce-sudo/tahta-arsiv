import json
import os
import subprocess
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DOSYALAR_DIR = ROOT / "dosyalar"
OUTPUT_FILE = ROOT / "files.json"

GRADES = [
    ("6-sinif", "6. Sınıf"),
    ("7-sinif", "7. Sınıf"),
    ("8-sinif", "8. Sınıf"),
    ("9-sinif", "9. Sınıf"),
    ("10-sinif", "10. Sınıf"),
    ("11-sinif", "11. Sınıf"),
    ("12-sinif", "12. Sınıf"),
]


def get_all_git_mtimes() -> dict[str, str]:
    mtimes: dict[str, str] = {}
    try:
        res = subprocess.run(
            [
                "git",
                "-c",
                "core.quotePath=false",
                "log",
                "--name-only",
                "--format=COMMIT:%cI",
                "--",
                "dosyalar",
            ],
            cwd=ROOT,
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=15,
        )
        if res.returncode != 0:
            return mtimes

        current_date: str | None = None
        for line in res.stdout.splitlines():
            line = line.strip()
            if not line:
                continue
            if line.startswith("COMMIT:"):
                current_date = line[len("COMMIT:") :]
            elif current_date and line not in mtimes:
                mtimes[line] = current_date
    except Exception:
        pass
    return mtimes


def scan_grade(grade_id: str, git_mtimes: dict[str, str]) -> list[dict]:
    grade_dir = DOSYALAR_DIR / grade_id
    if not grade_dir.exists():
        return []

    files = []
    for root, dirs, filenames in os.walk(grade_dir):
        dirs[:] = sorted(d for d in dirs if not d.startswith("."))
        for fname in sorted(filenames):
            if fname.startswith("."):
                continue
            full_path = Path(root) / fname
            rel_from_root = full_path.relative_to(ROOT).as_posix()
            rel_from_grade = full_path.relative_to(grade_dir).parent.as_posix()
            folder = "" if rel_from_grade == "." else rel_from_grade

            stat = full_path.stat()
            mtime = git_mtimes.get(rel_from_root)
            if not mtime:
                mtime = datetime.fromtimestamp(stat.st_mtime, tz=timezone.utc).isoformat()

            files.append(
                {
                    "name": fname,
                    "path": rel_from_root,
                    "folder": folder,
                    "ext": full_path.suffix.lower(),
                    "size": stat.st_size,
                    "modifiedAt": mtime,
                }
            )
    return files


def main() -> None:
    git_mtimes = get_all_git_mtimes()
    grades_data = []
    for grade_id, label in GRADES:
        grades_data.append(
            {
                "id": grade_id,
                "label": label,
                "files": scan_grade(grade_id, git_mtimes),
            }
        )

    total = sum(len(g["files"]) for g in grades_data)

    if OUTPUT_FILE.exists():
        try:
            existing = json.loads(OUTPUT_FILE.read_text(encoding="utf-8"))
            if existing.get("grades") == grades_data:
                print(f"files.json zaten guncel ({total} dosya).")
                return
        except Exception:
            pass

    payload = {
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "grades": grades_data,
    }

    OUTPUT_FILE.write_text(
        json.dumps(payload, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(f"files.json guncellendi ({total} dosya).")


if __name__ == "__main__":
    main()
