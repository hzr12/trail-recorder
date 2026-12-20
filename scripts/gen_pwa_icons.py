"""按 favicon.svg（松石底 + 米白轨迹 + 琥珀终点）生成 PWA 图标。

绘图几何来自 scripts/icon_art.py，与 favicon.svg、Android 图标同源。
- icon-{192,512}.png         圆角方形（any）
- icon-{192,512}-maskable.png 满幅方底 + 安全区小图形（maskable）
- apple-touch-icon.png       180×180 满幅方底（iOS 会自行裁圆，不能带透明角）
"""
from pathlib import Path

import icon_art

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "icons"


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for size in (192, 512):
        icon_art.draw_icon(size, mask="rounded").save(OUT / f"icon-{size}.png", optimize=True)
        icon_art.draw_icon(size, mask="square", safe=True).save(
            OUT / f"icon-{size}-maskable.png", optimize=True
        )
        print(f"OK icons/icon-{size}.png + icon-{size}-maskable.png")
    icon_art.draw_icon(180, mask="square").save(OUT / "apple-touch-icon.png", optimize=True)
    print("OK icons/apple-touch-icon.png")
    print("PWA icons generated")


if __name__ == "__main__":
    main()
