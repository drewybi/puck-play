"""Rasterise the Puck Play crest into favicon and home-screen icons."""
from PIL import Image, ImageDraw

def shield(size, bleed=False):
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0) if not bleed else (12, 13, 15, 255))
    d = ImageDraw.Draw(img)
    m = size * (0.08 if not bleed else 0.14)
    s = size - m * 2

    def P(x, y):
        return (m + x * s, m + y * s)

    outline = [P(0.50, 0.02), P(0.90, 0.18), P(0.90, 0.48), P(0.50, 0.98), P(0.10, 0.48), P(0.10, 0.18)]
    d.polygon(outline, fill=(12, 13, 15, 255))
    # silver edge
    d.line(outline + [outline[0]], fill=(197, 204, 211, 255), width=max(2, size // 48))
    inner = [P(0.50, 0.12), P(0.80, 0.25), P(0.80, 0.48), P(0.50, 0.86), P(0.20, 0.48), P(0.20, 0.25)]
    d.polygon(inner, fill=(22, 24, 28, 255))
    d.polygon([P(0.20, 0.25), P(0.50, 0.12), P(0.80, 0.25), P(0.80, 0.36), P(0.20, 0.36)], fill=(200, 16, 46, 255))
    # puck
    cx, cy = P(0.50, 0.50)
    rx, ry = s * 0.20, s * 0.12
    d.ellipse((cx - rx, cy - ry + s * 0.03, cx + rx, cy + ry + s * 0.03), fill=(7, 8, 10, 255))
    d.ellipse((cx - rx, cy - ry, cx + rx, cy + ry), fill=(44, 50, 58, 255), outline=(238, 242, 246, 255), width=max(2, size // 80))
    # blade
    d.line([P(0.30, 0.78), P(0.44, 0.78)], fill=(200, 16, 46, 255), width=max(3, size // 28))
    d.line([P(0.42, 0.78), P(0.66, 0.34)], fill=(214, 220, 226, 255), width=max(3, size // 32))
    return img

for name, size, bleed in [
    ("favicon.png", 32, True),
    ("apple-touch-icon.png", 180, True),
    ("icon-192.png", 192, True),
    ("icon-512.png", 512, True),
]:
    shield(size, bleed).save(name, "PNG")
    print("wrote", name)
