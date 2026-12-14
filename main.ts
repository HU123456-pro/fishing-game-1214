// Emberlake Angler — entry hand-in program (Node 22, standard library only).
//
// The game itself is plain static files under game/ (game/index.html plus ES
// modules, no build step, no network request in a desktop browser). This
// program hands it in: it copies game/ and screenshots/ from beside this
// file into /output — or MAKEFUN_OUTPUT_DIR outside the grader — and writes
// /output/dossier.json with buildDossier from the vendored make.fun library,
// under the same caps the scorer enforces.
//
// Local check:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function fail(message: string): never {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

function countFiles(dir: string): { files: number; bytes: number } {
  let files = 0;
  let bytes = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      const nested = countFiles(path);
      files += nested.files;
      bytes += nested.bytes;
    } else if (entry.isFile()) {
      files += 1;
      bytes += statSync(path).size;
    }
  }
  return { files, bytes };
}

function handInGame(): void {
  const gameDir = join(here, 'game');
  const shotsDir = join(here, 'screenshots');
  if (!existsSync(join(gameDir, 'index.html'))) fail('game/index.html is missing');
  const indexBytes = statSync(join(gameDir, 'index.html')).size;
  if (indexBytes > 1024 * 1024) fail(`game/index.html is ${indexBytes} bytes, over the 1 MiB cap`);
  if (!existsSync(shotsDir)) fail('screenshots/ is missing');
  const shots = readdirSync(shotsDir).filter((name) => /\.(png|jpe?g)$/i.test(name)).sort();
  if (shots.length < 3 || shots.length > 4) fail(`screenshots/ holds ${shots.length} images, want 3 or 4`);
  for (const shot of shots) {
    const size = statSync(join(shotsDir, shot)).size;
    if (size > caps.screenshots.max_bytes) fail(`screenshots/${shot} is ${size} bytes, over the 256 KiB cap`);
  }

  mkdirSync(out, { recursive: true });
  cpSync(gameDir, join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  cpSync(shotsDir, join(out, 'screenshots'), { recursive: true });

  let dossier: string;
  try {
    dossier = buildDossier(out, caps);
  } catch (err) {
    if (err instanceof DossierError) fail(`buildDossier refuses this entry: ${err.message}`);
    throw err;
  }
  writeFileSync(join(out, 'dossier.json'), dossier);

  const game = countFiles(gameDir);
  console.log(`Emberlake Angler handed in: ${game.files} game files (${game.bytes} bytes), ` +
    `${shots.length} screenshots (${shots.join(', ')}), dossier.json ${dossier.length} bytes -> ${out}`);
}

handInGame();
