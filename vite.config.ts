import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
          // Copy unbundled static StudioHub assets (styles/ and scripts/) verbatim into dist/
          for (const dir of ['styles', 'scripts']) {
            const from = path.resolve(__dirname, dir);
            const to = path.resolve(distDir, dir);
            if (fs.existsSync(distDir) && fs.existsSync(from)) {
              fs.cpSync(from, to, {recursive: true, force: true});
            }
          }
        },
      },
      {
        name: 'serve-static-studiohub',
        configureServer(server) {
          server.middlewares.use((req, res, next) => {
            const urlPath = (req.url || '').split('?')[0];
            if (!urlPath.startsWith('/styles/') && !urlPath.startsWith('/scripts/')) {
              return next();
            }
            const safeRel = path.normalize(urlPath).replace(/^(\.\.(\/|\\|$))+/, '');
            const filePath = path.resolve(__dirname, '.' + safeRel);
            if (!filePath.startsWith(path.resolve(__dirname, 'styles')) &&
                !filePath.startsWith(path.resolve(__dirname, 'scripts'))) {
              return next();
            }
            if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
              const ext = path.extname(filePath).toLowerCase();
              const mime = ext === '.css' ? 'text/css; charset=utf-8'
                : ext === '.js' ? 'application/javascript; charset=utf-8'
                : 'application/octet-stream';
              res.setHeader('Content-Type', mime);
              fs.createReadStream(filePath).pipe(res);
              return;
            }
            next();
          });
        },
      },
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
