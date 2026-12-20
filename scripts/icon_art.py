"""途刻 TraceCraft 图标几何的唯一绘图实现（纯 Pillow）。

设计空间 512×512：松石绿圆角底 + 米白 S 形轨迹 + 琥珀终点环。
Web 图标（generate_web_icons.py）与 Android 图标（generate_android_icons.py）
都调用这里，保证两端的形状、配色、留白一致。

几何约定：
- 普通图标：整体绕 (256,256) 缩放 0.92，四周留白约 21%-24%；
- 安全区版（Android adaptive foreground / maskable）：图形最大外径
  不超过画布的 32/108，适配圆形 / 挖孔 mask，中心仍为 54dp（108 画布）。
"""
from PIL import Image, ImageDraw

DESIGN = 512
BG = (12, 107, 99, 255)        # #0C6B63 松石绿（默认强调色）
TRAIL = (244, 241, 232, 255)   # #F4F1E8 纸面米白
END = (239, 183, 95, 255)      # #EFB75F 琥珀

TILE_RADIUS = 116             # 底形圆角（相对 512）
TRAIL_WIDTH = 58
END_CENTER = (350.0, 152.0)
END_RADIUS = 56.0
END_CORE_RADIUS = 23.0

# 轨迹：M142 376 C240 376 194 282 274 248 S342 196 350 160
# S 的第二段控制点需要关于 274,248 反射 → (354,214)
_TRAIL_CUBICS = (
    ((142.0, 376.0), (240.0, 376.0), (194.0, 282.0), (274.0, 248.0)),
    ((274.0, 248.0), (354.0, 214.0), (342.0, 196.0), (350.0, 160.0)),
)

# 图形（含描边半宽）绕 (256,256) 的最大外径，实测值。
ART_RADIUS = 196.19
# Android adaptive icon 的 108dp 画布安全外径（直径 66dp 的安全区）。
SAFE_RADIUS_108DP = 32.0


def _bezier_points(p0, p1, p2, p3, count=120):
    """把三次贝塞尔采样成折线点（足够密，缩小时再 LANCZOS 抗锯齿）。"""
    pts = []
    for i in range(count + 1):
        t = i / count
        u = 1.0 - t
        x = u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0]
        y = u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]
        pts.append((x, y))
    return pts


TRAIL_POINTS = (
    _bezier_points(*_TRAIL_CUBICS[0]) + _bezier_points(*_TRAIL_CUBICS[1])[1:]
)


def _transform(size, safe=False):
    """设计坐标 → 目标画布像素坐标：返回 (scale, tx, ty)。"""
    if safe:
        # 以 108dp 画布为基准算最大外径 ≤ 32dp，再等比例映射到 size。
        scale = (SAFE_RADIUS_108DP / 108.0) * size / ART_RADIUS
    else:
        scale = 0.92 * size / DESIGN
    tx = size / 2.0 - 256.0 * scale
    ty = size / 2.0 - 256.0 * scale
    return scale, tx, ty


def _stroke_polyline(draw, points, width, fill):
    """用等宽线段（矩形）+ 圆头关节画平滑粗轨迹。

    不用 ImageDraw.line(joint="curve")：折线点很密时它会留下锯齿毛边。
    """
    r = width / 2.0
    for (x0, y0), (x1, y1) in zip(points, points[1:]):
        dx, dy = x1 - x0, y1 - y0
        length = (dx * dx + dy * dy) ** 0.5
        if length < 1e-9:
            continue
        nx, ny = -dy / length * r, dx / length * r
        draw.polygon(
            [
                (x0 + nx, y0 + ny),
                (x1 + nx, y1 + ny),
                (x1 - nx, y1 - ny),
                (x0 - nx, y0 - ny),
            ],
            fill=fill,
        )
    for cx, cy in points:
        draw.ellipse((cx - r, cy - r, cx + r, cy + r), fill=fill)


def draw_icon(size, *, mask="rounded", background=True, safe=False, supersample=4):
    """返回 RGBA 图标。

    mask: 'rounded'（圆角方形）| 'circle'（圆形）| 'square'（满幅方底，供系统裁切）
    background: 是否画底；Android adaptive foreground 传 False。
    safe: 是否使用安全区小图形（maskable / adaptive）。
    """
    px = max(1, int(round(size * supersample)))
    image = Image.new("RGBA", (px, px), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    scale, tx, ty = _transform(px, safe)

    def xy(p):
        return (p[0] * scale + tx, p[1] * scale + ty)

    def radius(v):
        return v * scale

    # ---- 背景形 ----
    if background:
        if mask == "rounded":
            corner = TILE_RADIUS * px / DESIGN
            draw.rounded_rectangle((0, 0, px - 1, px - 1), radius=corner, fill=BG)
        elif mask == "circle":
            draw.ellipse((0, 0, px - 1, px - 1), fill=BG)
        elif mask == "square":
            draw.rectangle((0, 0, px, px), fill=BG)
        else:
            raise ValueError("unknown mask: %r" % (mask,))

    # ---- 轨迹：密折线等宽描边 + 圆头关节 ----
    points = [xy(p) for p in TRAIL_POINTS]
    _stroke_polyline(draw, points, TRAIL_WIDTH * scale, TRAIL)

    # ---- 终点：琥珀圆 + 松石色内芯（覆盖轨迹末端，形成落点）----
    cx, cy = xy(END_CENTER)
    outer = radius(END_RADIUS)
    inner = radius(END_CORE_RADIUS)
    draw.ellipse((cx - outer, cy - outer, cx + outer, cy + outer), fill=END)
    draw.ellipse((cx - inner, cy - inner, cx + inner, cy + inner), fill=BG)

    if px == size:
        return image
    return image.resize((size, size), Image.LANCZOS)


def adaptive_scale_108():
    """108dp 矢量前景用：返回 (scale, tx, ty)。"""
    return _transform(108.0, safe=True)
