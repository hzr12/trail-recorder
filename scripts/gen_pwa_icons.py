"""按新 favicon.svg（松石底+米白轨迹+琥珀终点）重新生成 PWA 图标"""
from PIL import Image, ImageDraw
import math

BG = (12, 107, 99)       # #0C6B63 松石绿
TRAIL = (244, 241, 232)  # #F4F1E8 米白
END = (239, 183, 95)     # #EFB75F 琥珀

# favicon 路径（已应用 translate(256 256) scale(.92) translate(-256 -256) 变换后的坐标）
P0 = (151.12, 366.4)
C1 = (241.28, 366.4)
C2 = (198.96, 279.92)
C3 = (272.56, 248.64)
S2 = (346.16, 217.36)   # 反射控制点 = 2*C3 - C2
END_P = (342.48, 167.68)

def cubic(p0, p1, p2, p3, n=60):
    pts = []
    for i in range(n + 1):
        t = i / n
        mt = 1 - t
        x = mt**3*p0[0] + 3*mt*mt*t*p1[0] + 3*mt*t*t*p2[0] + t**3*p3[0]
        y = mt**3*p0[1] + 3*mt*mt*t*p1[1] + 3*mt*t*t*p2[1] + t**3*p3[1]
        pts.append((x, y))
    return pts

def draw_icon(size, maskable=False):
    img = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    s = size / 512.0
    def px(v): return v * s
    # 背景：圆角矩形（rx = 116/512 比例）；maskable 用纯色满铺
    if maskable:
        d.rectangle([0, 0, size, size], fill=BG)
    else:
        r = px(116)
        d.rounded_rectangle([0, 0, size, size], radius=r, fill=BG)
    # 米白轨迹（贝塞尔采样 + 粗线）
    pts = cubic(P0, C1, C2, C3) + cubic(C3, S2, C3, END_P)[1:]
    w = px(58)
    for a, b in zip(pts[:-1], pts[1:]):
        d.line([a, b], fill=TRAIL, width=max(2, int(w)))
    # 终点（琥珀大圆 + 松石小圆）
    ex, ey = px(END_P[0]), px(END_P[1])
    d.ellipse([ex-px(51.5), ey-px(51.5), ex+px(51.5), ey+px(51.5)], fill=END)
    d.ellipse([ex-px(21.2), ey-px(21.2), ex+px(21.2), ey+px(21.2)], fill=BG)
    return img

for size in (192, 512):
    draw_icon(size).save(f'icons/icon-{size}.png')
    draw_icon(size, maskable=True).save(f'icons/icon-{size}-maskable.png')
print('icons regenerated from new favicon style')
