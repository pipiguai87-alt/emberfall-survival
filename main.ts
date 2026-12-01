import { cpSync, existsSync, mkdirSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const root = realpathSync(import.meta.dirname);
const grading = root === '/bot';
const destination = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? (grading ? '/output' : join(root, 'out')));
const inputs = ['game', 'screenshots'];
const artifact = 'dossier.json';
const caps: DossierCaps = {
  text_max_bytes: 160 * 1024,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

const within = (path: string, parent: string) =>
  path === parent || path.startsWith(parent.endsWith(sep) ? parent : parent + sep);

// Rebuild only the hand-in paths so removed game assets cannot leak into a rerun.
function requireSeparateOutput(path: string) {
  if (within(root, path) || inputs.some((name) => within(path, join(root, name)))) {
    throw new Error('Choose an output directory separate from the project inputs.');
  }
}
requireSeparateOutput(destination);
mkdirSync(destination, { recursive: true });
const output = realpathSync(destination);
requireSeparateOutput(output);
for (const name of [...inputs, artifact]) {
  rmSync(join(output, name), { recursive: true, force: true });
}
for (const name of inputs) {
  const source = join(root, name);
  if (name === 'screenshots' && !existsSync(source)) {
    mkdirSync(join(output, name));
  } else {
    cpSync(source, join(output, name), { recursive: true, verbatimSymlinks: true });
  }
}

const screenshotCount = readdirSync(join(output, 'screenshots'), { withFileTypes: true })
  .filter((entry) => entry.isFile() && !entry.name.startsWith('.')).length;

if (screenshotCount === 0 && !grading) {
  console.log('Packaged game/ and screenshots/. Dossier pending: no screenshots yet.');
} else {
  if (screenshotCount < 3 || screenshotCount > 4) {
    throw new Error('The grader requires 3 or 4 screenshots.');
  }
  writeFileSync(join(output, artifact), buildDossier(output, caps));
  console.log('Packaged game/, screenshots/, and dossier.json.');
}
