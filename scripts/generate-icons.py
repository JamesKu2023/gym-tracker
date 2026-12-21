#!/usr/bin/env python3
"""Generate crisp PNG app icons without third-party image libraries."""

from __future__ import annotations

import struct
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "public"


def chunk(tag: bytes, data: bytes) -> bytes:
    return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)


def write_png(path: Path, width: int, height: int, rgba: bytes) -> None:
    raw = b"".join(b"\x00" + rgba[y * width * 4 : (y + 1) * width * 4] for y in range(height))
    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b"")
    path.write_bytes(png)


def lerp(a: float, b: float, t: float) -> float:
    return a + (b - a) * t


def mix(c1: tuple[int, int, int], c2: tuple[int, int, int], t: float) -> tuple[int, int, int]:
    return (
        int(lerp(c1[0], c2[0], t)),
        int(lerp(c1[1], c2[1], t)),
        int(lerp(c1[2], c2[2], t)),
    )


def clamp(v: float, lo: float = 0.0, hi: float = 1.0) -> float:
    return lo if v < lo else hi if v > hi else v


def rounded_rect_alpha(x: float, y: float, size: int, radius: float) -> float:
    # Signed-distance style coverage for a rounded square.
    px = abs(x - size / 2) - (size / 2 - radius)
    py = abs(y - size / 2) - (size / 2 - radius)
    ox = max(px, 0.0)
    oy = max(py, 0.0)
    outside = (ox * ox + oy * oy) ** 0.5 + min(max(px, py), 0.0) - radius
    return clamp(0.5 - outside)


def in_round_rect(x: float, y: float, x0: float, y0: float, x1: float, y1: float, r: float) -> float:
    cx = min(max(x, x0 + r), x1 - r)
    cy = min(max(y, y0 + r), y1 - r)
    dx = x - cx
    dy = y - cy
    # If inside the inner rect, distance is negative via axis clamps.
    if x0 + r <= x <= x1 - r and y0 <= y <= y1:
        dist = min(x - x0, x1 - x, y - y0, y1 - y)
        return clamp(dist + 0.5)
    if y0 + r <= y <= y1 - r and x0 <= x <= x1:
        dist = min(x - x0, x1 - x, y - y0, y1 - y)
        return clamp(dist + 0.5)
    dist = r - (dx * dx + dy * dy) ** 0.5
    # Only count corner regions
    in_corner = (x < x0 + r or x > x1 - r) and (y < y0 + r or y > y1 - r)
    if not in_corner:
        if x0 <= x <= x1 and y0 <= y <= y1:
            return 1.0
        return 0.0
    return clamp(dist + 0.5)


def draw_icon(size: int) -> bytes:
    bg_top = (15, 23, 42)
    bg_bot = (6, 78, 59)
    plate = (236, 253, 245)
    bar = (167, 243, 208)
    accent = (52, 211, 153)
    radius = size * 0.22
    pixels = bytearray(size * size * 4)

    # Dumbbell geometry in normalized coords
    cy = size * 0.50
    bar_h = size * 0.07
    bar_x0, bar_x1 = size * 0.22, size * 0.78
    plates = [
        (size * 0.16, size * 0.26, size * 0.28, size * 0.72),
        (size * 0.26, size * 0.32, size * 0.34, size * 0.68),
        (size * 0.66, size * 0.32, size * 0.74, size * 0.68),
        (size * 0.74, size * 0.28, size * 0.84, size * 0.72),
    ]

    for y in range(size):
        for x in range(size):
            fx = x + 0.5
            fy = y + 0.5
            cover = rounded_rect_alpha(fx, fy, size, radius)
            t = fy / size
            r, g, b = mix(bg_top, bg_bot, t)
            # subtle vignette
            dx = (fx / size - 0.5) * 1.15
            dy = (fy / size - 0.5) * 1.15
            vig = clamp(1.0 - (dx * dx + dy * dy) * 0.35)
            r, g, b = int(r * vig), int(g * vig), int(b * vig)

            # bar
            bar_a = in_round_rect(fx, fy, bar_x0, cy - bar_h / 2, bar_x1, cy + bar_h / 2, bar_h / 2)
            if bar_a:
                r = int(lerp(r, bar[0], bar_a))
                g = int(lerp(g, bar[1], bar_a))
                b = int(lerp(b, bar[2], bar_a))

            for i, (x0, y0, x1, y1) in enumerate(plates):
                a = in_round_rect(fx, fy, x0, y0, x1, y1, size * 0.03)
                color = plate if i in (0, 3) else accent
                if a:
                    r = int(lerp(r, color[0], a))
                    g = int(lerp(g, color[1], a))
                    b = int(lerp(b, color[2], a))

            a = int(cover * 255)
            i = (y * size + x) * 4
            pixels[i : i + 4] = bytes((r, g, b, a))

    return bytes(pixels)


def main() -> None:
    ROOT.mkdir(parents=True, exist_ok=True)
    for name, size in (
        ("apple-touch-icon.png", 180),
        ("icon-192.png", 192),
        ("icon-512.png", 512),
    ):
        write_png(ROOT / name, size, size, draw_icon(size))
        print(f"wrote {name} ({size}x{size})")


if __name__ == "__main__":
    main()
