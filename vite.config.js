import { readFileSync } from 'node:fs';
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
        const source = scriptOrder()
          .map((f) => {
            try {
              return readFileSync(join(root, 'js', f), 'utf8');
            } catch (e) {
              return '';
            }
          })
          .join('\n;\n');
        this.emitFile({ type: 'asset', fileName: 'assets/app.js', source });
      }
    }
  ]
});
