// Ember Loop — main.ts
// The entry program: copies game/ and screenshots/ from this repository
// into MAKEFUN_OUTPUT_DIR (or /output) and writes /output/dossier.json
// with buildDossier from vendor/makefun-game.ts. Node 22, stdlib only.
// Deterministic: entries are copied in sorted order, and the output
// subdirectories are rebuilt from scratch on every run, so two runs
// write byte-identical files. The output directory itself is never
// removed — only its game/ and screenshots/ children are rebuilt.
import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { buildDossier } from './vendor/makefun-game.ts';

const REPO_ROOT = resolve(import.meta.dirname);
const OUTPUT_DIR = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');

const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000
};

// Copy one directory tree into another, entries in sorted (code-unit)
// order, plain files and directories only — no symlinks, no extras.
function copyTree(srcDir: string, dstDir: string): void {
  mkdirSync(dstDir, { recursive: true });
  const names = readdirSync(srcDir).sort();
  for (const name of names) {
    const src = join(srcDir, name);
    const dst = join(dstDir, name);
    const st = statSync(src);
    if (st.isDirectory()) {
      copyTree(src, dst);
    } else if (st.isFile()) {
      copyFileSync(src, dst);
    } else {
      throw new Error(`main.ts: refusing non-regular entry: ${src}`);
    }
  }
}

function main(): void {
  const gameSrc = join(REPO_ROOT, 'game');
  const shotsSrc = join(REPO_ROOT, 'screenshots');
  if (!existsSync(gameSrc) || !statSync(gameSrc).isDirectory()) {
    throw new Error('main.ts: game/ is missing from the repository');
  }
  if (!existsSync(shotsSrc) || !statSync(shotsSrc).isDirectory()) {
    throw new Error('main.ts: screenshots/ is missing from the repository');
  }

  mkdirSync(OUTPUT_DIR, { recursive: true });

  // Rebuild the two handed-in trees from scratch so a stale file from an
  // earlier run can never leak into the dossier. The output directory
  // itself stays put.
  const gameOut = join(OUTPUT_DIR, 'game');
  const shotsOut = join(OUTPUT_DIR, 'screenshots');
  rmSync(gameOut, { recursive: true, force: true });
  rmSync(shotsOut, { recursive: true, force: true });
  copyTree(gameSrc, gameOut);
  copyTree(shotsSrc, shotsOut);

  const dossier = buildDossier(OUTPUT_DIR, CAPS);
  writeFileSync(join(OUTPUT_DIR, 'dossier.json'), dossier);
}

main();
