import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { defineConfig } from 'vite';

const root = resolve(__dirname);

// 脚本顺序单一来源：从 index.html 的 <script src="./js/*.js"> 解析（全局类按依赖顺序定义）
function scriptOrder() {
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  const re = /<script[^>]*src="\.?\/?js\/([^"]+)"[^>]*><\/script>/g;
  const files = [];
  let m;
  while ((m = re.exec(html))) files.push(m[1]);
  return files;
}

// 腾讯地图 Key：构建时从环境变量注入（CI 用 secrets.TENCENT_MAP_KEY，本地开发回退官方示例 key）
const MAP_KEY = process.env.TENCENT_MAP_KEY || 'OB4BZ-D4W3U-B7VVO-4PJWW-6TKDJ-WPB77';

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
          // 注入地图 Key（index.html 占位符 %TENCENT_MAP_KEY%）
          let out = html.replace(/%TENCENT_MAP_KEY%/g, MAP_KEY);
          // 移除全部本地 <script src="./js/*.js">，改为单个合并脚本。
          // 腾讯地图 SDK 保持外部 CDN；Chart.js 已本地 vendor（连同 app.js 一起进 APK）。
          out = out.replace(/<script[^>]*src="\.?\/?js\/[^"]*"[^>]*>\s*<\/script>/g, '');
          // Chart.js 已被 generateBundle 内联进 assets/app.js（产物不再有 vendor/ 目录）。
          // 不移除这条 <script> 会在生产构建里 404；开发模式不走本插件，仍直接加载 vendor 文件。
          out = out.replace(/<script[^>]*src="\.?\/?vendor\/[^"]*"[^>]*>\s*<\/script>\s*/g, '');
          out = out.replace(
            '</body>',
            `  <script src="./assets/app.js"></script>\n</body>`
          );
          return out;
        }
      },
      generateBundle() {
        // Chart.js UMD（本地 vendor）先于应用脚本加载
        const chart = (() => {
          try {
            return readFileSync(join(root, 'vendor', 'chart.umd.min.js'), 'utf8');
          } catch (e) {
            return '';
          }
        })();
        const app = scriptOrder()
          .map((f) => {
            try {
              return readFileSync(join(root, 'js', f), 'utf8');
            } catch (e) {
              return '';
            }
          })
          .join('\n;\n');
        // 合并为一个文件：Chart.js UMD 与全局脚本共享同一作用域（UMD 工厂自执行，互不干扰）
        this.emitFile({ type: 'asset', fileName: 'assets/app.js', source: chart + '\n;\n' + app });
        // PWA 资源：manifest / Service Worker / 图标复制到产物根
        for (const f of ['manifest.webmanifest', 'sw.js', 'favicon.svg']) {
          try {
            this.emitFile({ type: 'asset', fileName: f, source: readFileSync(join(root, f), 'utf8') });
          } catch (e) {}
        }
        for (const f of ['icon-192.png', 'icon-192-maskable.png', 'icon-512.png', 'icon-512-maskable.png', 'apple-touch-icon.png']) {
          try {
            this.emitFile({ type: 'asset', fileName: `icons/${f}`, source: readFileSync(join(root, 'icons', f)) });
          } catch (e) {}
        }
      },
      writeBundle() {
        // Vite 会把 <link rel="manifest"> 改写为带 hash 的 assets/ 副本；而 manifest 里的
        // start_url / scope / icons 全是相对路径，必须留在产物根目录才解析正确。
        try {
          const htmlPath = join(root, 'dist', 'index.html');
          let html = readFileSync(htmlPath, 'utf8');
          const fixed = html.replace(
            /href="\.\/assets\/manifest-[^"]+\.webmanifest"/g,
            'href="./manifest.webmanifest"'
          );
          if (fixed !== html) writeFileSync(htmlPath, fixed, 'utf8');
        } catch (e) {}
      }
    }
  ]
});
