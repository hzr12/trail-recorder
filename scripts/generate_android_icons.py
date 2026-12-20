"""
Generate all Android launcher icon resources for the 途刻 app.
Run this after `cap add android` to replace default icons with custom ones.

Usage: python scripts/generate_android_icons.py [android_res_dir]

图形几何来自 scripts/icon_art.py（与 favicon.svg、PWA 图标同源）：
松石绿底 + 米白 S 形轨迹 + 琥珀终点环，纯平色、无渐变。
"""
import os
import sys

from PIL import Image, ImageDraw

# If no path given, detect it
if len(sys.argv) > 1:
    RES_DIR = sys.argv[1]
else:
    script_dir = os.path.dirname(os.path.abspath(__file__))
    project_root = os.path.dirname(script_dir)
    RES_DIR = os.path.join(project_root, 'native', 'android', 'app', 'src', 'main', 'res')

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import icon_art  # noqa: E402

# ---------- 尺寸表 ----------
LAUNCHER_SIZES = {
    'mipmap-mdpi': 48,
    'mipmap-hdpi': 72,
    'mipmap-xhdpi': 96,
    'mipmap-xxhdpi': 144,
    'mipmap-xxxhdpi': 192,
}

FOREGROUND_SIZES = {
    'mipmap-mdpi': 108,
    'mipmap-hdpi': 162,
    'mipmap-xhdpi': 216,
    'mipmap-xxhdpi': 324,
    'mipmap-xxxhdpi': 432,
}


def _draw_trail_icon(img_size, transparent_bg=False):
    """托盘用 PNG 图标（圆角方形底）。透明背景时返回安全区前景。"""
    if transparent_bg:
        return icon_art.draw_icon(img_size, background=False, safe=True, mask='square')
    return icon_art.draw_icon(img_size, mask='rounded')


def _remove_conflicts(res_dir, name, extensions=None):
    """删除与指定资源同名但后缀不同的文件，避免 Duplicate Resources。"""
    if extensions is None:
        extensions = ['.png', '.webp', '.jpg', '.xml']
    for root, dirs, files in os.walk(res_dir):
        for f in files:
            base, ext = os.path.splitext(f)
            if base == name and ext in extensions:
                path = os.path.join(root, f)
                os.remove(path)
                print(f"  清理冲突: {os.path.relpath(path, res_dir)}")


def _adaptive_foreground_vector():
    """108dp adaptive 前景矢量。坐标由 icon_art 的安全区变换直接算出，避免手抄漂移。"""
    k, tx, ty = icon_art._transform(108.0, safe=True)

    def p(x, y):
        return '{:.3f}, {:.3f}'.format(x * k + tx, y * k + ty)

    c = icon_art._TRAIL_CUBICS
    (sx, sy) = c[0][0]
    path = (
        'M{} C {} {} {} C {} {} {}'.format(
            p(sx, sy),
            p(*c[0][1]), p(*c[0][2]), p(*c[0][3]),
            p(*c[1][1]), p(*c[1][2]), p(*c[1][3]),
        )
    )
    cx = round(icon_art.END_CENTER[0] * k + tx, 3)
    cy = round(icon_art.END_CENTER[1] * k + ty, 3)
    ro = icon_art.END_RADIUS * k
    ri = icon_art.END_CORE_RADIUS * k
    sw = icon_art.TRAIL_WIDTH * k
    bg = '#{:02X}{:02X}{:02X}'.format(*icon_art.BG[:3])
    trail = '#{:02X}{:02X}{:02X}'.format(*icon_art.TRAIL[:3])
    end = '#{:02X}{:02X}{:02X}'.format(*icon_art.END[:3])

    def circle(cx, cy, r):
        return ('M{0},{1}m-{2},0a{2},{2} 0,1 1,{3} 0a{2},{2} 0,1 1,-{3} 0'
                .format(cx, cy, round(r, 3), round(r * 2, 3)))

    return '''<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">

    <!-- 米白 S 形轨迹（安全区内，最大外径 ≤ 64dp） -->
    <path
        android:fillColor="#00000000"
        android:strokeColor="{trail}"
        android:strokeWidth="{sw}"
        android:strokeLineCap="round"
        android:strokeLineJoin="round"
        android:pathData="{path}" />

    <!-- 琥珀终点环：外圆 + 松石内芯 -->
    <path
        android:fillColor="{end}"
        android:pathData="{outer}" />
    <path
        android:fillColor="{bg}"
        android:pathData="{inner}" />
</vector>'''.format(trail=trail, sw=round(sw, 3), path=path, end=end,
                    outer=circle(cx, cy, ro), inner=circle(cx, cy, ri), bg=bg)


def _write_adaptive_xmls(res_dir):
    """写入 adaptive icon 的 XML 配置。"""
    v26_dir = os.path.join(res_dir, 'mipmap-anydpi-v26')
    os.makedirs(v26_dir, exist_ok=True)

    # drawable 目录中可能有 Capacitor 默认 PNG 与我们的 XML 冲突
    drawable_dir = os.path.join(res_dir, 'drawable')
    _remove_conflicts(drawable_dir, 'splash', ['.png', '.webp', '.jpg'])
    _remove_conflicts(drawable_dir, 'ic_tracking', ['.png', '.webp', '.jpg'])
    _remove_conflicts(drawable_dir, 'ic_launcher_background', ['.png', '.webp', '.jpg'])

    drawable24_dir = os.path.join(res_dir, 'drawable-v24')
    _remove_conflicts(drawable24_dir, 'ic_launcher_foreground', ['.png', '.webp', '.jpg'])

    # ic_launcher.xml
    xml_content = '''<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background"/>
    <foreground android:drawable="@drawable/ic_launcher_foreground"/>
</adaptive-icon>'''
    with open(os.path.join(v26_dir, 'ic_launcher.xml'), 'w', encoding='utf-8') as f:
        f.write(xml_content)

    # ic_launcher_round.xml
    with open(os.path.join(v26_dir, 'ic_launcher_round.xml'), 'w', encoding='utf-8') as f:
        f.write(xml_content)

    # values/ic_launcher_background.xml (颜色资源)
    values_dir = os.path.join(res_dir, 'values')
    os.makedirs(values_dir, exist_ok=True)
    color_xml = '''<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">#0C6B63</color>
</resources>'''
    with open(os.path.join(values_dir, 'ic_launcher_background.xml'), 'w', encoding='utf-8') as f:
        f.write(color_xml)

    # drawable/ic_launcher_background.xml (背景 drawable)
    drawable_dir = os.path.join(res_dir, 'drawable')
    os.makedirs(drawable_dir, exist_ok=True)
    bg_xml = '''<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportHeight="108"
    android:viewportWidth="108">
    <path
        android:fillColor="#0C6B63"
        android:pathData="M0,0h108v108h-108z" />
</vector>'''
    with open(os.path.join(drawable_dir, 'ic_launcher_background.xml'), 'w', encoding='utf-8') as f:
        f.write(bg_xml)

    # drawable-v24/ic_launcher_foreground.xml (前景矢量)
    drawable24_dir = os.path.join(res_dir, 'drawable-v24')
    os.makedirs(drawable24_dir, exist_ok=True)
    with open(os.path.join(drawable24_dir, 'ic_launcher_foreground.xml'), 'w', encoding='utf-8') as f:
        f.write(_adaptive_foreground_vector())

    # splash.xml (启动页)
    with open(os.path.join(drawable_dir, 'splash.xml'), 'w', encoding='utf-8') as f:
        f.write('''<?xml version="1.0" encoding="utf-8"?>
<layer-list xmlns:android="http://schemas.android.com/apk/res/android">
    <item>
        <shape android:shape="rectangle">
            <solid android:color="#0C6B63" />
        </shape>
    </item>
    <item
        android:drawable="@drawable/ic_launcher_foreground"
        android:gravity="center" />
</layer-list>''')

    # 通知图标 ic_tracking.xml
    with open(os.path.join(drawable_dir, 'ic_tracking.xml'), 'w', encoding='utf-8') as f:
        f.write('''<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp"
    android:height="24dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:fillColor="#FFFFFF"
        android:pathData="M4,18m-1.5,0a1.5,1.5 0,1 1,3 0a1.5,1.5 0,1 1,-3 0" />
    <path
        android:fillColor="#FFFFFF"
        android:pathData="M4,6m-1.5,0a1.5,1.5 0,1 1,3 0a1.5,1.5 0,1 1,-3 0" />
    <path
        android:fillColor="#FFFFFF"
        android:pathData="M17,12m-1.5,0a1.5,1.5 0,1 1,3 0a1.5,1.5 0,1 1,-3 0" />
    <path
        android:fillColor="#00000000"
        android:strokeColor="#FFFFFF"
        android:strokeWidth="1.5"
        android:strokeLineCap="round"
        android:pathData="M4,18 C4,12 8,12 8,8" />
    <path
        android:fillColor="#00000000"
        android:strokeColor="#FFFFFF"
        android:strokeWidth="1.5"
        android:strokeLineCap="round"
        android:pathData="M8,8 C8,4 15,6 17,12" />
</vector>''')


def main():
    if not os.path.isdir(RES_DIR):
        print(f"错误: res 目录不存在: {RES_DIR}")
        sys.exit(1)

    print(f"目标目录: {RES_DIR}")
    print()

    # 0. 预清理：删除 Capacitor 默认资源中与我们生成的文件同名但后缀不同的文件
    print("--- 预清理冲突资源 ---")
    for density_dir in ['mipmap-mdpi', 'mipmap-hdpi', 'mipmap-xhdpi',
                        'mipmap-xxhdpi', 'mipmap-xxxhdpi']:
        d = os.path.join(RES_DIR, density_dir)
        for name in ['ic_launcher', 'ic_launcher_round', 'ic_launcher_foreground']:
            _remove_conflicts(d, name, ['.png', '.webp', '.jpg', '.xml'])

    for name in ['splash', 'ic_tracking', 'ic_launcher_background']:
        _remove_conflicts(os.path.join(RES_DIR, 'drawable'), name,
                          ['.png', '.webp', '.jpg', '.xml'])

    for name in ['ic_launcher_foreground']:
        _remove_conflicts(os.path.join(RES_DIR, 'drawable-v24'), name,
                          ['.png', '.webp', '.jpg', '.xml'])

    for name in ['ic_launcher', 'ic_launcher_round']:
        _remove_conflicts(os.path.join(RES_DIR, 'mipmap-anydpi-v26'), name,
                          ['.png', '.webp', '.jpg'])

    # 同时删除 Capacitor 默认的 web 相关 drawable 资源
    for d in ['drawable-land-mdpi', 'drawable-land-hdpi', 'drawable-land-xhdpi',
              'drawable-land-xxhdpi', 'drawable-land-xxxhdpi',
              'drawable-port-mdpi', 'drawable-port-hdpi', 'drawable-port-xhdpi',
              'drawable-port-xxhdpi', 'drawable-port-xxxhdpi']:
        _remove_conflicts(os.path.join(RES_DIR, d), 'splash',
                          ['.png', '.webp', '.jpg'])

    print()

    # 1. 生成 PNG 图标
    for dirname in LAUNCHER_SIZES:
        out_dir = os.path.join(RES_DIR, dirname)
        os.makedirs(out_dir, exist_ok=True)

        launcher_size = LAUNCHER_SIZES[dirname]
        fg_size = FOREGROUND_SIZES[dirname]

        # 启动图标 (圆角方形底)
        icon = _draw_trail_icon(launcher_size, transparent_bg=False)
        icon.save(os.path.join(out_dir, 'ic_launcher.png'), 'PNG')
        print(f"  OK  {dirname}/ic_launcher.png ({launcher_size}x{launcher_size})")

        # 圆形图标
        round_icon = icon_art.draw_icon(launcher_size, mask='circle')
        round_icon.save(os.path.join(out_dir, 'ic_launcher_round.png'), 'PNG')
        print(f"  OK  {dirname}/ic_launcher_round.png ({launcher_size}x{launcher_size})")

        # Adaptive 前景 (透明背景, 安全区小图形)
        fg = _draw_trail_icon(fg_size, transparent_bg=True)
        fg.save(os.path.join(out_dir, 'ic_launcher_foreground.png'), 'PNG')
        print(f"  OK  {dirname}/ic_launcher_foreground.png ({fg_size}x{fg_size})")

    # 2. 写入 XML 配置
    _write_adaptive_xmls(RES_DIR)
    print()
    print("  OK  mipmap-anydpi-v26/ic_launcher.xml")
    print("  OK  mipmap-anydpi-v26/ic_launcher_round.xml")
    print("  OK  values/ic_launcher_background.xml")
    print("  OK  drawable/ic_launcher_background.xml")
    print("  OK  drawable-v24/ic_launcher_foreground.xml")
    print("  OK  drawable/splash.xml")
    print("  OK  drawable/ic_tracking.xml")

    # 3. 更新 strings.xml 中的应用名
    values_dir = os.path.join(RES_DIR, 'values')
    strings_path = os.path.join(values_dir, 'strings.xml')
    if os.path.exists(strings_path):
        with open(strings_path, 'r', encoding='utf-8') as f:
            content = f.read()
        content = content.replace(
            '<string name="app_name">App</string>',
            '<string name="app_name">途刻</string>'
        )
        content = content.replace(
            '<string name="title_activity_main">MainActivity</string>',
            '<string name="title_activity_main">途刻</string>'
        )
        with open(strings_path, 'w', encoding='utf-8') as f:
            f.write(content)
        print("  OK  values/strings.xml (应用名已更新)")

    print()
    print("=== 所有 Android 图标资源已生成 ===")


if __name__ == '__main__':
    main()
