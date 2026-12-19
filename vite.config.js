import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { defineConfig } from 'vite';

const root = resolve(__dirname);

// 应用脚本加载顺序（与 index.html 一致，全局类按依赖顺序定义）
const JS_ORDER = [
  'config.js', 'toast.js', 'storage.js', 'trail.js', 'trail-analysis.js',
  'map.js', 'gps-kalman.js', 'gps-window.js', 'trail-denoise.js',
  'gps-alt.js', 'gps-imu.js', 'gps-manager.js', 'replay.js', 'app-core.js',
  'app-list.js', 'app-overview.js', 'app-replay.js', 'app-export.js',
  'app-stats.js', 'app-weather.js', 'app-background.js', 'app-battery.js',
  'app-gps-ui.js', 'app-ui.js',
];

function concatJs() {
  return JS_ORDER
    .map((f) => {
      try {
        return readFileSync(join(root, 'js', f), 'utf8');
      } catch (e) {
        return '';
      }
    })
    .join('\n;\n');
}

export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    assetsDir: 'assets',
    target: 'es2020',
    cssCodeSplit: false
  },
  plugins: [
    {
      name: 'flat-js-bundle',
      transformIndexHtml: {
        order: 'post',
        handler(html) {
          // 移除全部本地 <script src="./js/*.js">，改为单个合并脚本。
          // 外部 CDN（腾讯地图 / Chart.js）保持原样。
          let out = html.replace(/<script[^>]*src="\.?\/?js\/[^"]*"[^>]*>\s*<\/script>/g, '');
          out = out.replace(
            '</body>',
            `  <script src="./assets/app.js"></script>\n</body>`
          );
          return out;
        }
      },
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'assets/app.js', source: concatJs() });
      }
    }
  ]
});
