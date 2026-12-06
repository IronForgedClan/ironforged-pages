/**
 * Rebuilds the OSRS asset manifest with clean categories:
 * - skills / prayers / spells (no mobile) / equipment-slots / minigames / emotes
 * - titans-bingo: every icon from public/seasonal-icons (War of the Titans drop catalog)
 * - minigame-rewards: curated unique minigame rewards (RuneLite item icons)
 *
 * Drops noisy packs (map icons, clan motif spam, keyword-scraped items).
 *
 *   node scripts/rebuild-osrs-asset-manifest.mjs
 */

import { createWriteStream } from 'node:fs';
import { access, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const ASSETS_DIR = path.join(ROOT, 'public', 'osrs-assets');
const SEASONAL_DIR = path.join(ROOT, 'public', 'seasonal-icons');
const ITEMS_DIR = path.join(ASSETS_DIR, 'items');
const MANIFEST_PATH = path.join(ASSETS_DIR, 'manifest.json');
const USER_AGENT = 'IronForgedInfographicAssets/1.0 (clan tooling)';
const MAPPING_URL = 'https://prices.runescape.wiki/api/v1/osrs/mapping';
const ICON_URL = (id) => `https://static.runelite.net/cache/item/icon/${id}.png`;

/** Wiki category folders already mirrored under public/osrs-assets/. */
const KEEP_DIRS = [
  { id: 'skills', label: 'Skills' },
  { id: 'prayers', label: 'Prayers' },
  { id: 'spells', label: 'Spells' },
  { id: 'equipment-slots', label: 'Equipment slots' },
  { id: 'minigames', label: 'Minigame icons' },
  { id: 'emotes', label: 'Emotes' },
];

/** Unique / signature rewards from popular OSRS minigames. */
const MINIGAME_UNIQUES = [
  // Barbarian Assault
  'Fighter torso',
  'Fighter hat',
  'Runner hat',
  'Healer hat',
  'Penance gloves',
  'Penance skirt',
  'Granite body',
  'Runner boots',
  'Penance boots',
  // Pest Control / Void
  'Void knight top',
  'Void knight robe',
  'Void knight gloves',
  'Void melee helm',
  'Void ranger helm',
  'Void mage helm',
  'Elite void top',
  'Elite void robe',
  'Void seal(8)',
  'Void knight mace',
  // Fight Caves / Inferno
  'Fire cape',
  'Infernal cape',
  'Toktz-xil-ul',
  'Toktz-xil-ak',
  'Toktz-mej-tal',
  'Tzhaar-ket-om',
  'Obsidian cape',
  // Wintertodt
  'Tome of fire',
  'Tome of fire (empty)',
  'Pyromancer hood',
  'Pyromancer garb',
  'Pyromancer robe',
  'Pyromancer boots',
  'Warm gloves',
  'Bruma torch',
  'Burnt page',
  // Tempoross
  'Fish barrel',
  'Tackle box',
  'Spirit angler headband',
  'Spirit angler top',
  'Spirit angler waders',
  'Spirit angler boots',
  'Tome of water',
  'Tome of water (empty)',
  // Guardians of the Rift
  'Abyssal lantern',
  'Abyssal needle',
  'Abyssal protector',
  'Catalytic talisman',
  'Abyssal pearls',
  'Intricate pouch',
  'Tarnished locket',
  // Giants' Foundry
  'Smiths tunic',
  'Smiths trousers',
  'Smiths boots',
  'Smiths gloves',
  'Colossal blade',
  'Double ammo mould',
  "Kovac's grog",
  // Mahogany Homes
  "Carpenter's helmet",
  "Carpenter's shirt",
  "Carpenter's trousers",
  "Carpenter's boots",
  "Amy's saw",
  'Plank sack',
  // Hallowed Sepulchre
  'Ring of endurance',
  'Ring of endurance (uncharged)',
  'Hallowed grapple',
  'Hallowed symbol',
  'Hallowed hammer',
  'Hallowed focus',
  'Hallowed mark',
  'Dark dye',
  'Mysterious emblem',
  // Tithe Farm
  "Farmer's strawhat",
  "Farmer's jacket",
  "Farmer's boro trousers",
  "Farmer's boots",
  'Seed box',
  'Grape seed',
  "Bologa's blessing",
  // Volcanic Mine
  'Ash covered tome',
  'Large water container',
  'Heat-proof vessel',
  // Motherlode / Prospector
  'Prospector helmet',
  'Prospector jacket',
  'Prospector legs',
  'Prospector boots',
  'Coal bag',
  'Soft clay pack',
  // Rogues' Den
  'Rogue mask',
  'Rogue top',
  'Rogue trousers',
  'Rogue boots',
  'Rogue gloves',
  // Pyramid Plunder
  "Pharaoh's sceptre",
  "Pharaoh's sceptre (uncharged)",
  'Jewelled sceptre handle',
  // Mage Training Arena
  'Bones to peaches',
  'Infinity hat',
  'Infinity top',
  'Infinity bottoms',
  'Infinity boots',
  'Infinity gloves',
  'Master wand',
  "Mage's book",
  // Nightmare Zone
  'Imbued heart',
  'Herb box',
  'Scroll of imbuing',
  'Nexus mod',
  // Last Man Standing / Soul Wars-ish
  'Rune pouch',
  'Divine rune pouch',
  'Blighted ancient ice sack',
  'Blighted vengeance sack',
  'Blighted entangle sack',
  'Blighted manta ray',
  'Blighted anglerfish',
  'Blighted karambwan',
  'Blighted super restore(4)',
  // Castle Wars / Trouble Brewing / misc
  'Castle wars ticket',
  'Decorative armour',
  'The stuff',
  'Barrelchest anchor',
  // Shades / Mort'ton / Temple Trekking
  'Flamtaer hammer',
  'Shade key',
  'Swamp bark',
  // Fishing Trawler / Aerial fishing
  'Angler hat',
  'Angler top',
  'Angler waders',
  'Angler boots',
  'Fish sack',
  // Forestry / Woodcutting guild adjacent
  'Forestry kit',
  'Forestry hat',
  'Forestry top',
  'Forestry legs',
  'Forestry boots',
  'Log basket',
  'Clue nest (elite)',
  // Shooting Stars / Mining
  'Celestial ring',
  'Star fragment',
  'Stardust',
  // Tithe / Farming contracts adjacent
  'Bottomless compost bucket',
  'Seed box',
  // Soul Wars
  'Soul cape',
  'Ectoplasmator',
  'Spoils of war',
  // Trouble Brewing / Trouble
  'San few serum',
  // Clan Wars / PVP minigame cosmetics often used
  'Bracelet of ethereum',
  'Revenant ether',
];

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function titleFromFilename(filename) {
  return filename
    .replace(/\.(png|webp|gif|svg|jpg|jpeg)$/i, '')
    .replace(/_/g, ' ')
    .replace(/-/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function slug(name) {
  return String(name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 80);
}

/**
 * @param {string} dirId
 * @param {string} label
 * @param {(name: string) => boolean} [accept]
 */
async function assetsFromDir(dirId, label, accept) {
  const dir = path.join(ASSETS_DIR, dirId);
  /** @type {any[]} */
  const out = [];
  let files = [];
  try {
    files = await readdir(dir);
  } catch {
    return out;
  }
  for (const file of files) {
    if (!/\.(png|webp|gif|svg)$/i.test(file)) continue;
    if (accept && !accept(file)) continue;
    const name = titleFromFilename(file);
    out.push({
      id: `${dirId}:${file}`,
      name,
      category: dirId,
      categoryLabel: label,
      file: `${dirId}/${file}`.replace(/\\/g, '/'),
      tags: [label.toLowerCase(), ...name.toLowerCase().split(/\s+/)],
    });
  }
  return out;
}

async function titansBingoAssets() {
  /** @type {any[]} */
  const out = [];
  let files = [];
  try {
    files = await readdir(SEASONAL_DIR);
  } catch {
    console.warn('seasonal-icons missing — Titans Bingo items skipped');
    return out;
  }
  for (const file of files) {
    if (!/\.webp$/i.test(file)) continue;
    // Skip non-item UI ornaments if present
    if (/^generic-submission/i.test(file)) continue;
    if (/^titan-trial$/i.test(file.replace(/\.webp$/i, ''))) continue;
    const name = titleFromFilename(file);
    out.push({
      id: `titans-bingo:${file}`,
      name,
      category: 'titans-bingo',
      categoryLabel: 'PVM Drops',
      file: `/seasonal-icons/${file}`,
      tags: ['pvm', 'drops', 'bingo', ...name.toLowerCase().split(/\s+/)],
    });
  }
  return out;
}

async function downloadFile(url, dest) {
  try {
    await access(dest);
    return 'skip';
  } catch {
    /* download */
  }
  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
  if (!res.ok || !res.body) return 'fail';
  await mkdir(path.dirname(dest), { recursive: true });
  await pipeline(res.body, createWriteStream(dest));
  return 'ok';
}

async function minigameRewardAssets() {
  console.log('Fetching item mapping for minigame uniques…');
  const res = await fetch(MAPPING_URL, { headers: { 'User-Agent': USER_AGENT } });
  if (!res.ok) throw new Error(`mapping ${res.status}`);
  /** @type {Array<{ id: number, name: string }>} */
  const mapping = await res.json();

  const norm = (s) =>
    String(s || '')
      .toLowerCase()
      .replace(/['’]/g, '')
      .replace(/\s+/g, ' ')
      .trim();

  /** @type {Map<string, { id: number, name: string }>} */
  const byName = new Map();
  for (const item of mapping) {
    byName.set(norm(item.name), item);
  }

  /**
   * @param {string} name
   */
  function resolveItem(name) {
    const key = norm(name);
    if (byName.has(key)) return byName.get(key);
    // Prefer exact-ish starts (e.g. Void seal(8) → Void seal)
    const bare = key
      .replace(/\s*\([^)]*\)\s*/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (bare && byName.has(bare)) return byName.get(bare);
    // Soft contains for outfit pieces with slight naming drift
    let best = null;
    for (const [n, item] of byName) {
      if (n === bare || n.startsWith(`${bare} `) || n.startsWith(`${bare}(`)) {
        best = item;
        break;
      }
    }
    return best;
  }

  await rm(ITEMS_DIR, { recursive: true, force: true });
  await mkdir(ITEMS_DIR, { recursive: true });

  /** @type {any[]} */
  const out = [];
  /** @type {Set<number>} */
  const seenIds = new Set();
  let ok = 0;
  for (const name of MINIGAME_UNIQUES) {
    const item = resolveItem(name);
    if (!item) {
      console.warn('  missing mapping:', name);
      continue;
    }
    if (seenIds.has(item.id)) continue;
    seenIds.add(item.id);
    const file = `items/${item.id}_${slug(item.name)}.png`;
    const dest = path.join(ASSETS_DIR, file);
    const status = await downloadFile(ICON_URL(item.id), dest);
    if (status === 'fail') {
      console.warn('  icon fail:', name);
      continue;
    }
    ok += 1;
    out.push({
      id: `minigame-rewards:${item.id}`,
      name: item.name,
      category: 'minigame-rewards',
      categoryLabel: 'Minigame rewards',
      file,
      tags: ['minigame', 'unique', 'reward', ...item.name.toLowerCase().split(/\s+/)],
    });
    if (status === 'ok') await sleep(20);
  }
  console.log(`Minigame rewards kept ${ok}/${MINIGAME_UNIQUES.length}`);
  return out;
}

async function main() {
  /** @type {any[]} */
  const assets = [];

  for (const dir of KEEP_DIRS) {
    const rows = await assetsFromDir(dir.id, dir.label, (file) => {
      if (dir.id === 'spells' && /\(mobile\)/i.test(file)) return false;
      return true;
    });
    console.log(`${dir.id}: ${rows.length}`);
    assets.push(...rows);
  }

  const bingo = await titansBingoAssets();
  console.log(`titans-bingo: ${bingo.length}`);
  assets.push(...bingo);

  const minigame = await minigameRewardAssets();
  assets.push(...minigame);

  assets.sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));

  const categories = [
    ...KEEP_DIRS.map((d) => ({ id: d.id, label: d.label })),
    { id: 'titans-bingo', label: 'PVM Drops' },
    { id: 'minigame-rewards', label: 'Minigame rewards' },
  ];

  const manifest = {
    generatedAt: new Date().toISOString(),
    source: 'OSRS Wiki categories + Titans Bingo seasonal-icons + RuneLite minigame uniques',
    count: assets.length,
    categories,
    assets,
  };
  await writeFile(MANIFEST_PATH, JSON.stringify(manifest, null, 2));
  console.log(`\nManifest ${manifest.count} assets → ${MANIFEST_PATH}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
