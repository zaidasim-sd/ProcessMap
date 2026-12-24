import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

function netlifyFunctionsDev() {
  return {
    name: 'netlify-functions-dev',
    configureServer(server: { middlewares: { use: (path: string, fn: (req: any, res: any) => void) => void } }) {
      server.middlewares.use('/.netlify/functions/generate-process', (req, res) => {
        const chunks: Buffer[] = [];
        req.on('data', (c: Buffer) => chunks.push(c));
        req.on('end', async () => {
          try {
            const { handler } = require('./netlify/functions/generate-process.js');
            const result = await handler({
              httpMethod: req.method,
              headers: req.headers,
              body: Buffer.concat(chunks).toString('utf8'),
            });
            res.statusCode = result.statusCode || 200;
            for (const [k, v] of Object.entries(result.headers || {})) {
              res.setHeader(k, String(v));
            }
            res.end(result.body || '');
          } catch (err) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: err instanceof Error ? err.message : 'Local function error' }));
          }
        });
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  if (env.GEMINI_API_KEY && !process.env.GEMINI_API_KEY) process.env.GEMINI_API_KEY = env.GEMINI_API_KEY;
  if (env.GEMINI_MODEL && !process.env.GEMINI_MODEL) process.env.GEMINI_MODEL = env.GEMINI_MODEL;
  return {
    plugins: [react(), viteSingleFile(), netlifyFunctionsDev()],
    build: { target: 'es2020', cssCodeSplit: false, assetsInlineLimit: 100000000, chunkSizeWarningLimit: 2000 },
    test: { include: ['src/**/*.test.ts'] },
  } as never;
});
