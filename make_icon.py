"""Draw apple-touch-icon.png, the home screen icon.

The icon is a plain dark green square with a white ring. It uses only the Python
standard library, so it needs nothing installed. Run it again to redraw the icon:

    python3 make_icon.py

iPhone rounds the corners itself, so the square has square corners.
"""

import struct
import zlib
from pathlib import Path

SIZE = 180
BACKGROUND = (31, 61, 52)
FOREGROUND = (255, 255, 255)
RING_OUTER = 0.30  # outer radius of the ring, as a share of the icon width
RING_INNER = 0.20  # inner radius of the ring
SAMPLES = 4        # samples per pixel along each axis, for smooth edges

TARGET = Path(__file__).resolve().parent / "apple-touch-icon.png"


def coverage(x, y):
    """Share of the pixel at (x, y) that the ring covers, from 0 to 1."""
    centre = SIZE / 2
    outer = (RING_OUTER * SIZE) ** 2
    inner = (RING_INNER * SIZE) ** 2
    hits = 0
    for i in range(SAMPLES):
        for j in range(SAMPLES):
            dx = x + (i + 0.5) / SAMPLES - centre
            dy = y + (j + 0.5) / SAMPLES - centre
            if inner <= dx * dx + dy * dy <= outer:
                hits += 1
    return hits / (SAMPLES * SAMPLES)


def pixel_rows():
    rows = bytearray()
    for y in range(SIZE):
        rows.append(0)  # PNG filter type 0 for this row
        for x in range(SIZE):
            share = coverage(x, y)
            for back, fore in zip(BACKGROUND, FOREGROUND):
                rows.append(round(back + (fore - back) * share))
    return bytes(rows)


def chunk(kind, data):
    return (struct.pack(">I", len(data)) + kind + data
            + struct.pack(">I", zlib.crc32(kind + data) & 0xFFFFFFFF))


def main():
    header = struct.pack(">IIBBBBB", SIZE, SIZE, 8, 2, 0, 0, 0)  # 8-bit RGB
    png = (b"\x89PNG\r\n\x1a\n"
           + chunk(b"IHDR", header)
           + chunk(b"IDAT", zlib.compress(pixel_rows(), 9))
           + chunk(b"IEND", b""))
    TARGET.write_bytes(png)
    print(f"Wrote {TARGET.name} ({SIZE}x{SIZE}).")


if __name__ == "__main__":
    main()
