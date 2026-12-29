# Created: 16:08 09-Dec-2026
# Updated: 16:40 09-Dec-2026
from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

ASSETS_PRO_DIR = Path("/Users/juan/Developer/amazon-food/assets-pro")


def resolve_sheet(stem: str, fallback: str) -> Path:
    for ext in (".png", ".jpg", ".jpeg", ".webp"):
        candidate = ASSETS_PRO_DIR / f"{stem}{ext}"
        if candidate.exists():
            return candidate
    return Path(fallback)


SHEETS = [
    (
        resolve_sheet(
            "sheet1-brand-trivia",
            "/Users/juan/.gemini/antigravity/brain/45baa2e5-ea83-4e46-9d1e-a243c6c20646/amazon_food_sticker_sheet_4x4_1796850352166.jpg",
        ),
        [
            ["trophy-lunch", "qr-scan", "nfc-chip", "timer-clock"],
            ["caqueta-macaw", "caqueta-leaf", "caqueta-tepuy", "futbol-ball"],
            ["futbol-whistle", "medal-star", "voucher-ticket", "chef-hat"],
            ["loading-bowl", "spark-fire", "shield-check", "table-bell"],
        ],
    ),
    (
        resolve_sheet(
            "sheet2-menu-food",
            "/Users/juan/.gemini/antigravity/brain/45baa2e5-ea83-4e46-9d1e-a243c6c20646/amazon_food_sticker_sheet_4x4_1796850349146.jpg",
        ),
        [
            ["dish-lunch", "dish-fish", "dish-ribs", "dish-burger"],
            ["dish-patacon", "dish-yuca", "drink-acai", "drink-araza"],
            ["drink-copoazu", "chili-spice", "cheese-caqueta", "plantain-maduro"],
            ["menu-book", "order-bag", "heart-fav", "crown-vip"],
        ],
    ),
    (
        resolve_sheet(
            "sheet3-ui-decor",
            "/Users/juan/.gemini/antigravity/brain/45baa2e5-ea83-4e46-9d1e-a243c6c20646/amazon_food_sticker_sheet_4x4_1796850351828.jpg",
        ),
        [
            ["fork-spoon-stamp", "confetti", "thumbs-up", "happy-plate"],
            ["map-pin", "whatsapp-bubble", "admin-gear", "speaker-music"],
            ["table-tent", "ribbon-deal", "rocket-fast", "vine-flourish"],
            ["loading-ring", "gift-box", "fork-spoon-circle", "laurel-crest"],
        ],
    ),
]

OUT_DIR = Path("/Users/juan/Developer/amazon-food/public/images/stickers")
PREVIEW_PATH = ASSETS_PRO_DIR / "stickers-preview.png"


def find_split_cuts(proj: np.ndarray, n_cells: int = 4) -> list[int]:
    length = len(proj)
    cuts = [0]
    for i in range(1, n_cells):
        center = int(length * i / n_cells)
        win = int(length * 0.08)
        lo = max(0, center - win)
        hi = min(length, center + win)
        local = proj[lo:hi]
        best = lo + int(np.argmin(local))
        cuts.append(best)
    cuts.append(length)
    return cuts


def cutout_cell(cell_rgba: np.ndarray) -> Image.Image:
    h, w, _ = cell_rgba.shape
    rgb = cell_rgba[:, :, :3].astype(np.int16)
    is_white = (rgb[:, :, 0] > 238) & (rgb[:, :, 1] > 238) & (rgb[:, :, 2] > 238)

    visited = np.zeros((h, w), dtype=bool)
    q: deque[tuple[int, int]] = deque()
    for x in range(w):
        if is_white[0, x]:
            visited[0, x] = True
            q.append((0, x))
        if is_white[h - 1, x]:
            visited[h - 1, x] = True
            q.append((h - 1, x))
    for y in range(h):
        if is_white[y, 0] and not visited[y, 0]:
            visited[y, 0] = True
            q.append((y, 0))
        if is_white[y, w - 1] and not visited[y, w - 1]:
            visited[y, w - 1] = True
            q.append((y, w - 1))

    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and is_white[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))

    alpha = np.where(visited, 0, 255).astype(np.uint8)
    # Soften 1px anti-aliased edge
    for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
        shifted = np.roll(np.roll(visited, dy, axis=0), dx, axis=1)
        fringe = (~visited) & shifted & (rgb.mean(axis=2) > 200)
        alpha = np.where(fringe, np.minimum(alpha, 150), alpha)

    out_arr = cell_rgba.copy()
    out_arr[:, :, 3] = alpha
    im = Image.fromarray(out_arr, "RGBA")
    bbox = im.getbbox()
    if bbox:
        im = im.crop(bbox)

    # Fit cleanly inside 256x256 with symmetrical padding
    target = 256
    inner = 228
    cw, ch = im.size
    scale = min(inner / max(1, cw), inner / max(1, ch))
    nw, nh = max(1, int(round(cw * scale))), max(1, int(round(ch * scale)))
    resized = im.resize((nw, nh), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (target, target), (0, 0, 0, 0))
    canvas.paste(resized, ((target - nw) // 2, (target - nh) // 2), resized)
    return canvas


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    saved: list[tuple[str, Image.Image]] = []

    for sheet_path, grid_names in SHEETS:
        im = Image.open(sheet_path).convert("RGBA")
        arr = np.array(im)
        rgb = arr[:, :, :3]
        non_white = (rgb.min(axis=2) < 235).astype(np.int32)
        row_proj = non_white.sum(axis=1)
        col_proj = non_white.sum(axis=0)

        y_cuts = find_split_cuts(row_proj, 4)
        x_cuts = find_split_cuts(col_proj, 4)

        for r in range(4):
            for c in range(4):
                name = grid_names[r][c]
                cell = arr[y_cuts[r] : y_cuts[r + 1], x_cuts[c] : x_cuts[c + 1]]
                sticker_im = cutout_cell(cell)
                sticker_im.save(OUT_DIR / f"{name}.png")
                saved.append((name, sticker_im))

    # Build verification contact sheet over warm light orange to verify crisp transparency
    cols, rows = 8, 6
    tile = 128
    contact = Image.new("RGBA", (cols * tile, rows * tile), (255, 240, 224, 255))
    draw = ImageDraw.Draw(contact)
    for idx, (name, st) in enumerate(saved):
        r, c = divmod(idx, cols)
        x0, y0 = c * tile, r * tile
        thumb = st.resize((96, 96), Image.Resampling.LANCZOS)
        contact.paste(thumb, (x0 + 16, y0 + 8), thumb)
        draw.text((x0 + 8, y0 + 108), name[:16], fill=(25, 25, 25, 255))

    PREVIEW_PATH.parent.mkdir(parents=True, exist_ok=True)
    contact.save(PREVIEW_PATH)
    print(f"Sliced {len(saved)} stickers successfully.")


if __name__ == "__main__":
    main()
