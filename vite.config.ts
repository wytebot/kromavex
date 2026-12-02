import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });

// Writes dist/sw.js listing every built file, so the whole app is cached on first visit and works offline.
const offlineSW = (): Plugin => {
  let outDir = 'dist';
  let root = process.cwd();
  return {
    name: 'kromavex-offline',
    apply: 'build',
    configResolved(c) {
      root = c.root;
      outDir = join(c.root, c.build.outDir);
    },
    closeBundle() {
      const files = walk(outDir)
        .map((p) => '/' + relative(outDir, p).split(sep).join('/'))
        .filter((f) => f !== '/sw.js' && !f.endsWith('.map'));
      const tpl = readFileSync(join(root, 'scripts', 'sw-template.js'), 'utf8');
      writeFileSync(
        join(outDir, 'sw.js'),
        tpl.replace('__VERSION__', Date.now().toString(36)).replace('__FILES__', JSON.stringify(['/', ...files])),
      );
    },
  };
};

export default defineConfig({ plugins: [react(), offlineSW()] });
