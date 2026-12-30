import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

/** Rellena sw.js con la lista de archivos y una versión derivada de su contenido. */
function precache(): Plugin {
  return {
    name: 'precache', apply: 'build',
    closeBundle() {
      const files = readdirSync('dist', { recursive: true, withFileTypes: true })
        .filter((f) => f.isFile() && f.name !== 'sw.js')
        .map((f) => join(f.parentPath, f.name).replace(/^dist\//, '')).sort();
      const hash = createHash('sha256');
      for (const f of files) hash.update(f).update(readFileSync(join('dist', f)));
      const sw = readFileSync('dist/sw.js', 'utf8')
        .replace('__VERSION__', hash.digest('hex').slice(0, 12))
        .replace("['__FILES__']", JSON.stringify(['./', ...files.filter((f) => f !== 'index.html')]));
      writeFileSync('dist/sw.js', sw);
    },
  };
}

export default defineConfig({
  base: './', // Rutas relativas: sirve igual en la raíz que en /carasol/.
  plugins: [precache()],
  build: { target: 'safari16.4', assetsInlineLimit: 0 },
});
