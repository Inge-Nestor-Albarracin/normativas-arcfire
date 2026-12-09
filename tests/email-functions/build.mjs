// Empaqueta las funciones de base44/functions reemplazando el SDK por mock-sdk.mjs.
import esbuild from 'esbuild';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');

export async function build() {
  for (const fn of ['trainingReminder', 'requestNotify', 'evaluationNotify', 'evaluationReminders', 'trainingProgress', 'companyContent', 'submitRequest']) {
    await esbuild.build({
      entryPoints: [path.join(root, 'base44/functions', fn, 'entry.ts')],
      bundle: true, format: 'esm', platform: 'node',
      outfile: path.join(here, '.out', `${fn}.mjs`),
      plugins: [{ name: 'mock-sdk', setup(b) { b.onResolve({ filter: /^npm:@base44\/sdk/ }, () => ({ path: '../mock-sdk.mjs', external: true })); } }],
      logLevel: 'warning',
    });
  }
}
