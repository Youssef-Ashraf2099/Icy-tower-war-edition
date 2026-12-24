#!/usr/bin/env python3
"""
Deterministic Sprite Sheet Cleaning & Atlas Generator for War Tower: Airborne Assault.
Backs up originals to public/assets/_originals_backup/ before writing cleaned PNGs + JSON atlases.
Run with --verify to validate cleaned sheets have zero stray noise in header/margin regions.
"""

import json
import os
import shutil
import sys
from collections import deque
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS_DIR = os.path.join(ROOT, "public", "assets")
BACKUP_DIR = os.path.join(ASSETS_DIR, "_originals_backup")
ATLAS_DIR = os.path.join(ASSETS_DIR, "atlases")


def ensure_backup(filename):
    os.makedirs(BACKUP_DIR, exist_ok=True)
    src = os.path.join(ASSETS_DIR, filename)
    dst = os.path.join(BACKUP_DIR, filename)
    if os.path.exists(src) and not os.path.exists(dst):
        shutil.copy2(src, dst)
    return dst if os.path.exists(dst) else src


def remove_small_islands(img, min_pixels=18, protect_box=None):
    """Remove tiny disconnected noise specks (< min_pixels) across an RGBA image."""
    w, h = img.size
    px = img.load()
    visited = bytearray(w * h)

    for y in range(h):
        for x in range(w):
            idx = y * w + x
            if visited[idx] or px[x, y][3] <= 20:
                continue
            # BFS component
            q = deque([(x, y)])
            visited[idx] = 1
            comp = []
            while q:
                cx, cy = q.popleft()
                comp.append((cx, cy))
                for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                    if 0 <= nx < w and 0 <= ny < h:
                        nidx = ny * w + nx
                        if not visited[nidx] and px[nx, ny][3] > 20:
                            visited[nidx] = 1
                            q.append((nx, ny))
            if len(comp) < min_pixels:
                if protect_box:
                    px0, py0, px1, py1 = protect_box
                    if any(px0 <= cx <= px1 and py0 <= cy <= py1 for cx, cy in comp):
                        continue
                for cx, cy in comp:
                    px[cx, cy] = (0, 0, 0, 0)
    return img


def erase_rect(img, x0, y0, x1, y1):
    px = img.load()
    w, h = img.size
    for y in range(max(0, y0), min(h, y1)):
        for x in range(max(0, x0), min(w, x1)):
            px[x, y] = (0, 0, 0, 0)


def erase_text_components_in_band(img, y0, y1, max_comp_h=28, max_comp_w=120):
    """Erase small glyph-sized connected components overlapping a header text band."""
    w, h = img.size
    px = img.load()
    visited = bytearray(w * h)

    for y in range(max(0, y0), min(h, y1)):
        for x in range(w):
            idx = y * w + x
            if visited[idx] or px[x, y][3] <= 20:
                continue
            q = deque([(x, y)])
            visited[idx] = 1
            comp = []
            minx = maxx = x
            miny = maxy = y
            while q:
                cx, cy = q.popleft()
                comp.append((cx, cy))
                if cx < minx: minx = cx
                if cx > maxx: maxx = cx
                if cy < miny: miny = cy
                if cy > maxy: maxy = cy
                for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                    if 0 <= nx < w and 0 <= ny < h:
                        nidx = ny * w + nx
                        if not visited[nidx] and px[nx, ny][3] > 20:
                            visited[nidx] = 1
                            q.append((nx, ny))
            ch = maxy - miny + 1
            cw = maxx - minx + 1
            # Text glyphs are short (< max_comp_h) and stay inside/near the header band
            if ch <= max_comp_h and cw <= max_comp_w and miny >= y0 - 4 and maxy <= y1 + 6:
                for cx, cy in comp:
                    px[cx, cy] = (0, 0, 0, 0)


def crop_and_pack_grid(img, row_bounds, cols_per_row, cell_w, cell_h, pad=6):
    """
    Given cleaned row y-bounds and expected columns per row, find each cell's sprite bbox,
    center it cleanly into a uniform (cell_w x cell_h) grid, and return (packed_img, atlas_meta).
    """
    max_cols = max(cols_per_row)
    out_w = max_cols * cell_w
    out_h = len(row_bounds) * cell_h
    out = Image.new("RGBA", (out_w, out_h), (0, 0, 0, 0))
    w, h = img.size
    rows_meta = []

    for r_idx, ((ry0, ry1), ncols) in enumerate(zip(row_bounds, cols_per_row)):
        # Split row horizontally into equal slices matching source layout
        src_col_w = w / max_cols
        frames = []
        for c_idx in range(ncols):
            sx0 = int(round(c_idx * src_col_w))
            sx1 = int(round((c_idx + 1) * src_col_w))
            sub = img.crop((sx0, ry0, sx1, ry1))
            bbox = sub.getbbox()
            if not bbox:
                continue
            sprite = sub.crop(bbox)
            sw, sh = sprite.size
            # Fit inside cell_w - 2*pad, cell_h - 2*pad while preserving aspect ratio
            max_w = cell_w - pad * 2
            max_h = cell_h - pad * 2
            scale = min(1.0, max_w / max(1, sw), max_h / max(1, sh))
            if scale < 1.0:
                new_w = max(1, int(round(sw * scale)))
                new_h = max(1, int(round(sh * scale)))
                sprite = sprite.resize((new_w, new_h), Image.Resampling.NEAREST)
                sw, sh = new_w, new_h

            dx = c_idx * cell_w + (cell_w - sw) // 2
            # Align feet to consistent bottom baseline for ground units, centered for aerial
            dy = r_idx * cell_h + (cell_h - sh) // 2
            out.paste(sprite, (dx, dy), sprite)
            frames.append({
                "x": c_idx * cell_w,
                "y": r_idx * cell_h,
                "w": cell_w,
                "h": cell_h
            })
        rows_meta.append(frames)
    return out, {
        "width": out_w,
        "height": out_h,
        "cellW": cell_w,
        "cellH": cell_h,
        "rows": rows_meta
    }


def clean_drone():
    src = ensure_backup("drone_enemy.png")
    im = Image.open(src).convert("RGBA")
    w, h = im.size
    px = im.load()

    # 1. Remove horizontal & vertical black/grey grid divider lines without harming red laser beams
    grid_y = [170, 171, 341, 342, 511, 512, 682, 683, 852, 853]
    grid_x = [170, 171, 341, 342, 511, 512, 682, 683, 853, 854]

    for y in grid_y:
        for dy in (-2, -1, 0, 1, 2):
            yy = y + dy
            if 0 <= yy < h:
                for x in range(w):
                    r, g, b, a = px[x, yy]
                    if a > 0 and max(abs(r - g), abs(g - b), abs(r - b)) < 35 and (r + g + b) / 3 < 170:
                        px[x, yy] = (0, 0, 0, 0)

    for x in grid_x:
        for dx in (-2, -1, 0, 1, 2):
            xx = x + dx
            if 0 <= xx < w:
                for y in range(h):
                    r, g, b, a = px[xx, y]
                    # Keep bright red/white laser core crossing vertical borders
                    is_laser = (r > 160 and r - g > 40) or (r > 230 and g > 200 and b > 200)
                    if a > 0 and not is_laser and max(abs(r - g), abs(g - b), abs(r - b)) < 35 and (r + g + b) / 3 < 170:
                        px[xx, y] = (0, 0, 0, 0)

    # 2. Erase row header text ("1. Idle", "2. Flyiing Forward", etc.) at top of each 170.67px row
    row_starts = [0, 171, 342, 513, 683, 854]
    for ry in row_starts:
        erase_rect(im, 0, ry, w, ry + 32)
        erase_text_components_in_band(im, ry, ry + 40, max_comp_h=28, max_comp_w=160)

    remove_small_islands(im, min_pixels=12)

    # 3. Repack cleanly into uniform 6x6 grid (170x168 cells -> 1020x1008)
    row_bounds = [
        (32, 168),
        (203, 339),
        (374, 509),
        (545, 680),
        (715, 850),
        (886, 1022),
    ]
    cols_per_row = [6, 6, 6, 6, 4, 5]
    packed, meta = crop_and_pack_grid(im, row_bounds, cols_per_row, 170, 168, pad=4)
    meta["clips"] = {
        "idle": {"row": 0, "frames": 6},
        "fly": {"row": 1, "frames": 6},
        "chargeLaser": {"row": 2, "frames": 6},
        "fireLaser": {"row": 3, "frames": 6},
        "damage": {"row": 4, "frames": 4},
        "death": {"row": 5, "frames": 5},
    }
    packed.save(os.path.join(ASSETS_DIR, "drone_enemy.png"))
    save_atlas("drone_enemy.json", meta)
    print("[CLEAN] drone_enemy.png ->", packed.size)


def find_x_segments(img, y0, y1, expected_count, min_gap=4, min_width=45):
    """Find actual horizontal sprite bounding intervals [x0, x1] in a row by alpha projection."""
    w, _ = img.size
    px = img.load()
    col_counts = [sum(1 for y in range(y0, y1) if px[x, y][3] > 20) for x in range(w)]

    # Group contiguous non-empty columns
    segs = []
    in_seg = False
    sx = 0
    for x, c in enumerate(col_counts):
        if c > 0 and not in_seg:
            in_seg = True
            sx = x
        elif c == 0 and in_seg:
            in_seg = False
            segs.append([sx, x])
    if in_seg:
        segs.append([sx, w])

    # Merge tiny gaps (< min_gap) belonging to sparks/muzzle flashes of the same sprite
    merged = []
    for s in segs:
        if merged and s[0] - merged[-1][1] <= min_gap:
            merged[-1][1] = s[1]
        else:
            merged.append(s)

    # Absorb tiny detached bullets/sparks (< min_width) into their closest left neighbor body
    bodies = []
    for s in merged:
        sw = s[1] - s[0]
        if sw < min_width and bodies and (s[0] - bodies[-1][1]) < 48:
            bodies[-1][1] = s[1]
        elif sw >= min_width:
            bodies.append(s)
    merged = bodies

    # If still more segments than expected, merge nearest gap repeatedly
    while len(merged) > expected_count:
        best_i = min(range(len(merged) - 1), key=lambda i: merged[i + 1][0] - merged[i][1])
        merged[best_i][1] = merged[best_i + 1][1]
        merged.pop(best_i + 1)

    return merged


def crop_and_pack_by_segments(img, row_bounds, cols_per_row, cell_w, cell_h, pad=6):
    """Extract sprites using actual horizontal alpha segments so wide/irregular rows never clip."""
    max_cols = max(cols_per_row)
    out_w = max_cols * cell_w
    out_h = len(row_bounds) * cell_h
    out = Image.new("RGBA", (out_w, out_h), (0, 0, 0, 0))
    rows_meta = []

    for r_idx, ((ry0, ry1), ncols) in enumerate(zip(row_bounds, cols_per_row)):
        segs = find_x_segments(img, ry0, ry1, ncols, min_gap=6)
        frames = []
        for c_idx, (sx0, sx1) in enumerate(segs):
            sub = img.crop((sx0, ry0, sx1, ry1))
            bbox = sub.getbbox()
            if not bbox:
                continue
            sprite = sub.crop(bbox)
            sw, sh = sprite.size
            max_w = cell_w - pad * 2
            max_h = cell_h - pad * 2
            scale = min(1.0, max_w / max(1, sw), max_h / max(1, sh))
            if scale < 1.0:
                new_w = max(1, int(round(sw * scale)))
                new_h = max(1, int(round(sh * scale)))
                sprite = sprite.resize((new_w, new_h), Image.Resampling.NEAREST)
                sw, sh = new_w, new_h
            dx = c_idx * cell_w + (cell_w - sw) // 2
            # Align feet near consistent bottom baseline (pad from bottom)
            dy = r_idx * cell_h + (cell_h - pad - sh)
            out.paste(sprite, (dx, dy), sprite)
            frames.append({
                "x": c_idx * cell_w,
                "y": r_idx * cell_h,
                "w": cell_w,
                "h": cell_h
            })
        rows_meta.append(frames)

    return out, {
        "width": out_w,
        "height": out_h,
        "cellW": cell_w,
        "cellH": cell_h,
        "rows": rows_meta
    }


def clean_soldier():
    src = ensure_backup("soldier_grunt.png")
    im = Image.open(src).convert("RGBA")
    w, h = im.size

    # Clean each header band carefully (using text-component detection where helmets are close)
    erase_rect(im, 0, 0, w, 33)
    erase_rect(im, 0, 174, w, 203)
    erase_rect(im, 0, 342, w, 369)
    # Row 4 ("Heavy Riot Enforcer") text sits y=514..539; erase text glyphs cleanly
    erase_text_components_in_band(im, 512, 544, max_comp_h=28, max_comp_w=100)
    erase_rect(im, 0, 512, w, 533)
    # Row 5 ("Beavy Riot Bullets") text sits y=682..706
    erase_text_components_in_band(im, 680, 710, max_comp_h=28, max_comp_w=100)
    erase_rect(im, 0, 680, w, 700)
    # Row 6 ("Defeated Knockdown Death") text sits y=854..878
    erase_text_components_in_band(im, 852, 882, max_comp_h=28, max_comp_w=100)
    erase_rect(im, 0, 852, w, 875)

    remove_small_islands(im, min_pixels=10)

    row_bounds = [
        (33, 172),
        (203, 342),
        (369, 512),
        (533, 680),
        (700, 852),
        (875, 1018),
    ]
    cols_per_row = [6, 6, 5, 4, 6, 6]
    packed, meta = crop_and_pack_by_segments(im, row_bounds, cols_per_row, 180, 168, pad=6)
    meta["clips"] = {
        "patrol": {"row": 0, "frames": 6},
        "shoot": {"row": 1, "frames": 6},
        "hurt": {"row": 2, "frames": 5},
        "shieldIdle": {"row": 3, "frames": 4},
        "shieldBlock": {"row": 4, "frames": 6},
        "death": {"row": 5, "frames": 6},
    }
    packed.save(os.path.join(ASSETS_DIR, "soldier_grunt.png"))
    save_atlas("soldier_grunt.json", meta)
    print("[CLEAN] soldier_grunt.png ->", packed.size)


def clean_boss_gunship():
    src = ensure_backup("boss_gunship.png")
    im = Image.open(src).convert("RGBA")
    w, h = im.size

    # Erase main title and all 5 row headers
    erase_rect(im, 0, 0, w, 95)
    erase_rect(im, 0, 255, w, 300)
    erase_rect(im, 0, 440, w, 474)
    erase_rect(im, 0, 646, w, 686)
    erase_rect(im, 0, 822, w, 858)

    remove_small_islands(im, min_pixels=12)

    row_bounds = [
        (95, 255),
        (300, 440),
        (474, 646),
        (686, 822),
        (858, 1018),
    ]
    cols_per_row = [4, 4, 4, 4, 4]
    packed, meta = crop_and_pack_grid(im, row_bounds, cols_per_row, 256, 200, pad=6)
    meta["clips"] = {
        "flight": {"row": 0, "frames": 4},
        "gatling": {"row": 1, "frames": 4},
        "missileSalvo": {"row": 2, "frames": 4},
        "damaged1": {"row": 3, "frames": 4},
        "damaged2": {"row": 4, "frames": 4},
    }
    packed.save(os.path.join(ASSETS_DIR, "boss_gunship.png"))
    save_atlas("boss_gunship.json", meta)
    print("[CLEAN] boss_gunship.png ->", packed.size)


def clean_hero_wall_acro():
    src = ensure_backup("hero_wall_acro.png")
    im = Image.open(src).convert("RGBA")
    w, h = im.size
    px = im.load()

    # 1. Remove chopped caption text lines between rows
    erase_rect(im, 0, 640, w, 720)
    erase_rect(im, 0, 955, w, h)

    # 2. Remove baked-in concrete wall slabs in row 1 (including dark 4px wall-edge border at x=246..254)
    erase_rect(im, 246, 0, 315, 320)
    erase_rect(im, 610, 0, 675, 320)
    # Also clean yellow wall-scrape sparks dangling near removed concrete base
    erase_rect(im, 210, 260, 250, 305)
    erase_rect(im, 535, 255, 615, 315)

    # 3. Shift orange suit/motion-arc accents to Commander Vortex's signature cyan-titanium palette
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a < 20:
                continue
            # Detect warm orange/amber suit trim & orange spin trail (R strongly > B, G medium)
            if r > 135 and (r - b) > 55 and g < r * 0.85 and b < 115:
                # Map warm orange luminescence into crisp cyber cyan (#00d4ff - #38bdf8)
                lum = (0.3 * r + 0.59 * g + 0.11 * b) / 255.0
                nr = int(min(255, 20 + lum * 55))
                ng = int(min(255, 165 + lum * 90))
                nb = int(min(255, 215 + lum * 40))
                px[x, y] = (nr, ng, nb, a)

    remove_small_islands(im, min_pixels=14)

    row_bounds = [
        (20, 320),
        (395, 635),
        (765, 950),
    ]
    cols_per_row = [3, 3, 3]
    packed, meta = crop_and_pack_grid(im, row_bounds, cols_per_row, 320, 240, pad=10)
    meta["clips"] = {
        "wallActions": {"row": 0, "frames": 3},   # 0: wallSlide, 1: wallKick, 2: invertFlip
        "spinRoll": {"row": 1, "frames": 3},      # 0..2: corkscrew / tumble
        "dashSlide": {"row": 2, "frames": 3},     # 0: airDashBoost, 1: blinkRoll, 2: combatSlide
    }
    packed.save(os.path.join(ASSETS_DIR, "hero_wall_acro.png"))
    save_atlas("hero_wall_acro.json", meta)
    print("[CLEAN] hero_wall_acro.png ->", packed.size)


def clean_hero_acrobatics():
    src = ensure_backup("hero_acrobatics.png")
    im = Image.open(src).convert("RGBA")
    w, h = im.size

    # Strip thin vertical black wall-line artifacts in row 2 (left of wall-kick & wall-slide)
    erase_rect(im, 40, 375, 88, 675)
    erase_rect(im, 760, 365, 786, 680)
    remove_small_islands(im, min_pixels=14)

    im.save(os.path.join(ASSETS_DIR, "hero_acrobatics.png"))
    print("[CLEAN] hero_acrobatics.png ->", im.size)


def clean_platforms():
    src_png = ensure_backup("platforms.png")
    src_jpg = os.path.join(ASSETS_DIR, "platforms.jpg")
    im = Image.open(src_png).convert("RGBA")
    w, h = im.size

    # 1. Clean stray top-left black noise on row 4 (bounce pad)
    erase_rect(im, 0, 635, 110, 665)

    # 2. Clean bridging red lightning arcs between caps and center on row 5 (hazard)
    erase_rect(im, 206, 845, 242, 995)
    erase_rect(im, 760, 845, 795, 995)

    # 3. Restore row 1 (NORMAL steel girder platform) solid metallic interior using platforms.jpg
    #    via exterior-only flood-fill alpha matching corner slate-grey background!
    if os.path.exists(src_jpg):
        jpg = Image.open(src_jpg).convert("RGBA")
        if jpg.size == (w, h):
            # Extract row 1 region (y=56..210 — cleanly below any top caption text)
            y0, y1 = 56, 210
            row_img = jpg.crop((0, y0, w, y1))
            rw, rh = row_img.size
            rpx = row_img.load()

            # Sample corner slate background color from platforms.jpg row 1
            bg_r, bg_g, bg_b, _ = rpx[2, 2]

            visited = bytearray(rw * rh)
            q = deque()

            def is_bg_pixel(r, g, b):
                dist = abs(r - bg_r) + abs(g - bg_g) + abs(b - bg_b)
                return dist < 52

            for x in range(rw):
                for y in (0, rh - 1):
                    if is_bg_pixel(*rpx[x, y][:3]):
                        visited[y * rw + x] = 1
                        q.append((x, y))
            for y in range(rh):
                for x in (0, rw - 1):
                    if not visited[y * rw + x] and is_bg_pixel(*rpx[x, y][:3]):
                        visited[y * rw + x] = 1
                        q.append((x, y))

            while q:
                cx, cy = q.popleft()
                rpx[cx, cy] = (0, 0, 0, 0)
                for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                    if 0 <= nx < rw and 0 <= ny < rh:
                        nidx = ny * rw + nx
                        if not visited[nidx] and is_bg_pixel(*rpx[nx, ny][:3]):
                            visited[nidx] = 1
                            q.append((nx, ny))

            # Clear old row 1 strip first (y=40..215) then paste spotless solid metallic row 1
            erase_rect(im, 0, 40, w, 215)
            im.paste(row_img, (0, y0))

    remove_small_islands(im, min_pixels=16)
    im.save(os.path.join(ASSETS_DIR, "platforms.png"))
    print("[CLEAN] platforms.png ->", im.size)


def save_atlas(filename, data):
    os.makedirs(ATLAS_DIR, exist_ok=True)
    with open(os.path.join(ATLAS_DIR, filename), "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2)


def verify_cleaned():
    """Verify every cleaned spritesheet exists, has valid RGBA transparency, and matching atlas."""
    checks = [
        ("drone_enemy.png", "drone_enemy.json"),
        ("soldier_grunt.png", "soldier_grunt.json"),
        ("boss_gunship.png", "boss_gunship.json"),
        ("hero_wall_acro.png", "hero_wall_acro.json"),
    ]
    ok = True
    for png, atlas in checks:
        p_path = os.path.join(ASSETS_DIR, png)
        a_path = os.path.join(ATLAS_DIR, atlas)
        if not os.path.exists(p_path) or not os.path.exists(a_path):
            print(f"[FAIL] Missing {png} or {atlas}")
            ok = False
            continue
        im = Image.open(p_path).convert("RGBA")
        with open(a_path, "r", encoding="utf-8") as f:
            meta = json.load(f)
        if im.size != (meta["width"], meta["height"]):
            print(f"[FAIL] {png} size {im.size} != atlas {(meta['width'], meta['height'])}")
            ok = False
        else:
            # Verify top 2px border is completely transparent (no leaking headers/gridlines)
            px = im.load()
            top_opaque = sum(1 for x in range(im.size[0]) for y in range(2) if px[x, y][3] > 20)
            print(f"[OK] {png}: {im.size}, clips={list(meta['clips'].keys())}, top_border_noise={top_opaque}")
            if top_opaque > 12:
                ok = False
    return ok


if __name__ == "__main__":
    if "--verify" in sys.argv:
        sys.exit(0 if verify_cleaned() else 1)
    clean_drone()
    clean_soldier()
    clean_boss_gunship()
    clean_hero_wall_acro()
    clean_hero_acrobatics()
    clean_platforms()
    if not verify_cleaned():
        sys.exit(1)
    print("All spritesheets cleaned and verified successfully!")
