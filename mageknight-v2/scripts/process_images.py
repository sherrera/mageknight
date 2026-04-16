"""
Image processing pipeline.

For each confirmed mini:
  1. Load source JPEG from public/images/
  2. Remove background with BiRefNet (full resolution)
  3. Save full-res RGBA PNG  →  output/godot/{id}.png
  4. Resize to 500×500, save as WebP  →  output/web/{id}.webp

Idempotent: skips any mini where both outputs already exist.
Resumable: re-running continues from where you left off.

Usage:
    python3 scripts/process_images.py             # process next 10 unprocessed
    python3 scripts/process_images.py --limit 100 # process next 100 unprocessed
    python3 scripts/process_images.py --all       # process everything
"""

import argparse
import time
import sys
from pathlib import Path

import psycopg2
from PIL import Image
from rembg import remove, new_session

# ---------------------------------------------------------------------------
# Config
# ---------------------------------------------------------------------------

DB_URL      = "postgresql://mageknight_user:test@localhost:5432/mageknight_db"
PUBLIC_DIR  = Path("public")
GODOT_DIR   = Path("output/godot")
WEB_DIR     = Path("output/web")
WEB_SIZE    = (500, 500)
WEBP_QUALITY = 82

# ---------------------------------------------------------------------------
# DB helpers
# ---------------------------------------------------------------------------

def get_all_confirmed(conn) -> list[dict]:
    with conn.cursor() as cur:
        cur.execute("""
            SELECT id, set_name, collector_number, image_url, image_source
            FROM miniatures
            WHERE image_status = 'confirmed' AND image_url IS NOT NULL
            ORDER BY set_name, collector_number
        """)
        return [
            {"id": r[0], "set_name": r[1], "collector_number": r[2],
             "image_url": r[3], "image_source": r[4]}
            for r in cur.fetchall()
        ]


# ---------------------------------------------------------------------------
# Processing
# ---------------------------------------------------------------------------

def source_path(m: dict) -> Path | None:
    """Resolve image_url DB path to filesystem path, trying both extensions."""
    if not m["image_url"]:
        return None
    # DB stores e.g. /static/images/alpha/1.jpeg
    rel = m["image_url"].removeprefix("/static/")   # images/alpha/1.jpeg
    p = PUBLIC_DIR / rel
    if p.exists():
        return p
    # try alternate extension
    for ext in (".jpeg", ".jpg", ".JPG", ".JPEG"):
        alt = p.with_suffix(ext)
        if alt.exists():
            return alt
    return None

def process(mini: dict, session) -> str:
    """
    Process one mini. Returns 'done', 'skipped', or 'error:<msg>'.
    """
    mid = mini["id"]
    godot_path = GODOT_DIR / f"{mid}.png"
    web_path   = WEB_DIR   / f"{mid}.webp"

    if godot_path.exists() and web_path.exists():
        return "skipped"

    src = source_path(mini)
    if src is None:
        return f"error:source not found for {mini['set_name']}/{mini['collector_number']}"

    try:
        with Image.open(src) as img:
            img_rgb = img.convert("RGB")
            rgba: Image.Image = remove(img_rgb, session=session)

        # Godot — full resolution PNG
        if not godot_path.exists():
            GODOT_DIR.mkdir(parents=True, exist_ok=True)
            rgba.save(godot_path, "PNG")

        # Web — 500×500 WebP
        if not web_path.exists():
            WEB_DIR.mkdir(parents=True, exist_ok=True)
            web_img = rgba.resize(WEB_SIZE, Image.LANCZOS)
            web_img.save(web_path, "WEBP", quality=WEBP_QUALITY, method=4)

        return "done"

    except Exception as e:
        return f"error:{e}"

# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------

def main():
    parser = argparse.ArgumentParser()
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--all",   action="store_true", help="Process all confirmed minis")
    group.add_argument("--limit", type=int, metavar="N",
                       help="Stop after N new images are processed (skipped don't count)")
    args = parser.parse_args()

    limit = None if args.all else (args.limit if args.limit is not None else 10)

    conn  = psycopg2.connect(DB_URL)
    minis = get_all_confirmed(conn)
    conn.close()

    if limit is not None:
        print(f"Processing next {limit} unprocessed minis (skipping already-done)\n")
    else:
        print(f"Full run — {len(minis)} confirmed minis\n")

    print("Loading BiRefNet model…")
    session = new_session("birefnet-general")
    print("Model loaded.\n")

    done = skipped = errors = 0
    t_start = time.time()
    recent_times: list[float] = []  # per-image times for rolling average
    WINDOW = 10

    for mini in minis:
        if limit is not None and done >= limit:
            break

        label = f"{mini['set_name']}/{mini['collector_number']} (id={mini['id']}, src={mini['image_source'] or 'unknown'})"
        t0     = time.time()
        result = process(mini, session)

        if result == "done":
            done += 1
            img_time = time.time() - t0
            recent_times.append(img_time)
            if len(recent_times) > WINDOW:
                recent_times.pop(0)
            per_img   = sum(recent_times) / len(recent_times)
            remaining = (limit - done) * per_img if limit else (len(minis) - done - skipped) * per_img
            print(f"  [{done}] ✓ {label}  —  {img_time:.1f}s  (avg {per_img:.1f}s)  ~{remaining/60:.0f}min left")
        elif result == "skipped":
            skipped += 1
        else:
            errors += 1
            print(f"  ✗ {label}  {result}")

    elapsed = time.time() - t_start
    print(f"\nDone in {elapsed/60:.1f}min — {done} processed, {skipped} skipped, {errors} errors")
    print(f"Godot PNGs → {GODOT_DIR}/")
    print(f"Web WebPs  → {WEB_DIR}/")

if __name__ == "__main__":
    main()
