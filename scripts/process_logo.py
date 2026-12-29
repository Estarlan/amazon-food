# Created: 16:05 09-Dec-2026
# Updated: 16:08 09-Dec-2026
from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage

SRC = Path(
    "/Users/juan/.gemini/antigravity/brain/45baa2e5-ea83-4e46-9d1e-a243c6c20646/.user_uploaded/media_1796850085108_c727285b.jpg"
)
OUT_DIR = Path("/Users/juan/Developer/amazon-food/public/images")
OUT_DIR.mkdir(parents=True, exist_ok=True)


def main() -> None:
    im = Image.open(SRC).convert("RGBA")
    im.save(OUT_DIR / "amazon-food-logo-dark.png")

    arr = np.array(im)
    h, w, _ = arr.shape
    rgb = arr[:, :, :3].astype(np.int16)

    is_dark_bg = (rgb[:, :, 0] < 60) & (rgb[:, :, 1] < 60) & (rgb[:, :, 2] < 60)

    visited = np.zeros((h, w), dtype=bool)
    q: deque[tuple[int, int]] = deque()

    for x in range(w):
        if is_dark_bg[0, x]:
            visited[0, x] = True
            q.append((0, x))
        if is_dark_bg[h - 1, x]:
            visited[h - 1, x] = True
            q.append((h - 1, x))
    for y in range(h):
        if is_dark_bg[y, 0] and not visited[y, 0]:
            visited[y, 0] = True
            q.append((y, 0))
        if is_dark_bg[y, w - 1] and not visited[y, w - 1]:
            visited[y, w - 1] = True
            q.append((y, w - 1))

    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and is_dark_bg[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))

    alpha = np.where(visited, 0, 255).astype(np.uint8)
    for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
        shifted = np.roll(np.roll(visited, dy, axis=0), dx, axis=1)
        fringe = (~visited) & shifted & (rgb.mean(axis=2) < 140)
        alpha = np.where(fringe, np.minimum(alpha, 160), alpha)

    arr[:, :, 3] = alpha
    out = Image.fromarray(arr, "RGBA")

    bbox = out.getbbox()
    if bbox:
        pad = 16
        x0 = max(0, bbox[0] - pad)
        y0 = max(0, bbox[1] - pad)
        x1 = min(w, bbox[2] + pad)
        y1 = min(h, bbox[3] + pad)
        out = out.crop((x0, y0, x1, y1))

    # Remove the 2 enclosed dark background pockets trapped between m-a-F-o
    out_arr = np.array(out)
    out_rgb = out_arr[:, :, :3]
    out_alpha = out_arr[:, :, 3]
    dark = (out_alpha > 128) & (out_rgb[:, :, 0] < 55) & (out_rgb[:, :, 1] < 55) & (out_rgb[:, :, 2] < 55)
    lbl, n = ndimage.label(dark)
    pocket_mask = np.zeros_like(dark)
    for i in range(1, n + 1):
        ys, xs = np.where(lbl == i)
        if len(xs) == 0:
            continue
        x0, y0, x1, y1 = int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())
        # Pocket 1: triangle between m-a-F (~333..470, 228..346)
        # Pocket 2: small dark gap under 'a' (~372..394, 183..204)
        if (325 <= x0 <= 480 and 220 <= y0 <= 355 and x1 <= 480 and y1 <= 355) or (
            365 <= x0 <= 400 and 175 <= y0 <= 210 and x1 <= 405 and y1 <= 215
        ):
            pocket_mask |= (lbl == i)

    out_arr[:, :, 3] = np.where(pocket_mask, 0, out_alpha)
    Image.fromarray(out_arr, "RGBA").save(OUT_DIR / "amazon-food-logo.png")
    print(f"Saved clean amazon-food-logo.png size={out.size}, removed_pocket_pixels={int(pocket_mask.sum())}")


if __name__ == "__main__":
    main()
