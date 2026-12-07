#!/usr/bin/env python3
"""Generate crisp obsidian + indigo radar-pulse PNG icons (16, 48, 128) for CompetePulse."""

import math
import os
import sys
from datetime import datetime
from PIL import Image, ImageDraw


def log(msg: str) -> None:
    ts = datetime.now().strftime("%H:%M:%S")
    print(f"[{ts}] {msg}", flush=True)


def draw_icon(size: int) -> Image.Image:
    # Supersample 4x for crisp anti-aliased edges
    scale = 4
    s = size * scale
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    # Rounded obsidian background (#0b0e17) with subtle indigo border (#6366f1)
    pad = int(s * 0.04)
    radius = int(s * 0.22)
    draw.rounded_rectangle(
        [pad, pad, s - pad, s - pad],
        radius=radius,
        fill=(11, 14, 23, 255),
        outline=(99, 102, 241, 220),
        width=max(2, int(s * 0.035)),
    )

    cx, cy = s / 2, s / 2

    # Concentric radar rings
    for ratio, alpha in [(0.36, 70), (0.24, 130)]:
        r = s * ratio
        draw.ellipse(
            [cx - r, cy - r, cx + r, cy + r],
            outline=(129, 140, 248, alpha),
            width=max(2, int(s * 0.025)),
        )

    # Pulse / heartbeat ECG polyline across center
    pulse_pts = [
        (0.16, 0.54),
        (0.32, 0.54),
        (0.40, 0.30),
        (0.50, 0.72),
        (0.60, 0.38),
        (0.68, 0.54),
        (0.84, 0.54),
    ]
    pts = [(x * s, y * s) for x, y in pulse_pts]

    # Soft glow underlay
    draw.line(pts, fill=(99, 102, 241, 120), width=max(4, int(s * 0.11)), joint="curve")
    # Crisp emerald-cyan + white core pulse
    draw.line(pts, fill=(52, 211, 153, 255), width=max(3, int(s * 0.065)), joint="curve")

    # Top-right radar ping dot
    dot_r = max(3, int(s * 0.065))
    dot_x, dot_y = s * 0.76, s * 0.25
    draw.ellipse(
        [dot_x - dot_r * 1.5, dot_y - dot_r * 1.5, dot_x + dot_r * 1.5, dot_y + dot_r * 1.5],
        fill=(52, 211, 153, 90),
    )
    draw.ellipse(
        [dot_x - dot_r, dot_y - dot_r, dot_x + dot_r, dot_y + dot_r],
        fill=(52, 211, 153, 255),
    )

    return img.resize((size, size), Image.Resampling.LANCZOS)


def main() -> int:
    out_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "icons"))
    os.makedirs(out_dir, exist_ok=True)
    log(f"Generating CompetePulse icons into {out_dir}")

    for size in (16, 48, 128):
        out_path = os.path.join(out_dir, f"icon{size}.png")
        icon = draw_icon(size)
        icon.save(out_path, format="PNG", optimize=True)
        byte_size = os.path.getsize(out_path)
        log(f"Wrote {out_path} ({size}x{size}, {byte_size} bytes)")

    log("Icon generation complete.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
