// Tailwind Regatta hand-in: copy the static game and its screenshots to
// the output directory and write the dossier the judge reads, using the
// kit's vendored builder unchanged. MAKEFUN_OUTPUT_DIR stands in for
// /output when running locally.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The regatta sails under its own flag: name the entry in the hand-in log
// so a refused dossier is never mistaken for another game's. Before the
// dossier is built, check the parts the judge is promised actually exist:
// the playable page, the Harbourmaster's Log module the HUD reads its
// rival telegraphs from, and a full set of screenshots.
const required = [
  join(here, 'game', 'index.html'),
  join(here, 'game', 'src', 'harbourlog.js'),
  join(here, 'game', 'src', 'hud.js'),
  join(here, 'screenshots', '1-cover.jpg'),
];
for (const path of required) {
  if (!existsSync(path)) {
    console.error(`hand-in refused: missing ${path}`);
    process.exit(1);
  }
}
console.log('Tailwind Regatta — handing in game/ + screenshots/');
try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`dossier.json written (${dossier.length} bytes)`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`dossier refused: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
