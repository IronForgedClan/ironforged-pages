/**
 * Fills public/osrs-assets/items using OSRS wiki prices mapping + Weirdgloop cache icons.
 * Merges into existing manifest.json from fetch-osrs-assets.mjs.
 *
 *   node scripts/fetch-osrs-item-icons.mjs
 */

import { createWriteStream } from 'node:fs';
import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'public', 'osrs-assets');
const ITEMS_DIR = path.join(OUT_DIR, 'items');
const MANIFEST_PATH = path.join(OUT_DIR, 'manifest.json');
const USER_AGENT = 'IronForgedInfographicAssets/1.0 (clan tooling; item icon mirror)';
const MAPPING_URL = 'https://prices.runescape.wiki/api/v1/osrs/mapping';
const ICON_URL = (id) => `https://static.runelite.net/cache/item/icon/${id}.png`;

/** Extra keyword buckets so we pull useful gear beyond an exact curated list. */
const KEYWORD_GROUPS = [
  'whip',
  'scythe',
  'tbow',
  'twisted',
  'sang',
  'fang',
  'masori',
  'torva',
  'virtus',
  'ancestral',
  'void',
  'inquisitor',
  'justiciar',
  'bandos',
  'armadyl',
  'primordial',
  'pegasian',
  'eternal',
  'torture',
  'anguish',
  'occult',
  'suffering',
  'assembler',
  'infernal',
  'fire cape',
  'max cape',
  'brew',
  'restore',
  'combat potion',
  'ranging potion',
  'stamina',
  'antivenom',
  'karambwan',
  'shark',
  'manta',
  'anglerfish',
  'dark crab',
  'rune pouch',
  'looting bag',
  'graceful',
  'dragon claws',
  'voidwaker',
  'blowpipe',
  'ballista',
  'zaryte',
  'bowfa',
  'faerdhinen',
  'kodai',
  'nightmare staff',
  'harmonis',
  'volatile',
  'eldritch',
  'scythe of vitur',
  'abyssal',
  'dwh',
  'bgs',
  'ags',
  'sgs',
  'zgs',
  'elder maul',
  'rapier',
  'saeldor',
  'crystal',
  'blade of',
  'osmumten',
  'tumeken',
  'shadow',
  'venator',
  'webweaver',
  'clue scroll',
  'casket',
  'bond',
  'coins',
  'dragon bones',
  'hydra',
  'cerberus',
  'zulrah',
  'serpentine',
  'tanzanite',
  'magic fang',
  'jar of',
  'pet ',
  'olmlet',
  'prayer potion',
  'super combat',
  'divine',
  'sanfew',
  'antifire',
  'bastion',
];

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function downloadFile(url, dest) {
  try {
    await access(dest);
    return 'skip';
  } catch {
    /* continue */
  }
  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
  if (!res.ok || !res.body) return 'fail';
  await mkdir(path.dirname(dest), { recursive: true });
  await pipeline(res.body, createWriteStream(dest));
  return 'ok';
}

function slug(name) {
  return String(name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 80);
}

async function main() {
  console.log('Fetching OSRS item mapping…');
  const res = await fetch(MAPPING_URL, { headers: { 'User-Agent': USER_AGENT } });
  if (!res.ok) throw new Error(`mapping ${res.status}`);
  /** @type {Array<{ id: number, name: string, examine?: string }>} */
  const mapping = await res.json();

  const wanted = mapping.filter((item) => {
    const n = String(item.name || '').toLowerCase();
    if (!n || n.includes(' null') || n.startsWith('null')) return false;
    // Skip noted / broken duplicates somewhat
    if (n.includes('(noted)')) return false;
    return KEYWORD_GROUPS.some((kw) => n.includes(kw));
  });

  // Cap to a few hundred useful icons
  const selected = wanted.sort((a, b) => a.name.localeCompare(b.name)).slice(0, 450);

  console.log(`Selected ${selected.length} items from ${mapping.length} mapping entries`);
  await mkdir(ITEMS_DIR, { recursive: true });

  /** @type {Array<any>} */
  const newAssets = [];
  let ok = 0;
  for (const item of selected) {
    const file = `items/${item.id}_${slug(item.name)}.png`;
    const dest = path.join(OUT_DIR, file);
    const status = await downloadFile(ICON_URL(item.id), dest);
    if (status === 'fail') continue;
    ok += 1;
    newAssets.push({
      id: `items:${item.id}`,
      name: item.name,
      category: 'items',
      categoryLabel: 'Items',
      file,
      tags: ['item', 'inventory', ...String(item.name).toLowerCase().split(/\s+/)],
    });
    if (status === 'ok') await sleep(25);
    if (ok % 40 === 0) console.log(`  ${ok}…`);
  }
  console.log(`Downloaded/kept ${ok} item icons`);

  let manifest;
  try {
    manifest = JSON.parse(await readFile(MANIFEST_PATH, 'utf8'));
  } catch {
    manifest = {
      generatedAt: new Date().toISOString(),
      source: 'https://oldschool.runescape.wiki/',
      count: 0,
      categories: [],
      assets: [],
    };
  }

  const byId = new Map(manifest.assets.map((a) => [a.id, a]));
  for (const asset of newAssets) byId.set(asset.id, asset);
  // Drop weak wiki File: guesses that aren't real item sprites if they collide by name-only ids
  const assets = [...byId.values()].sort(
    (a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name),
  );

  const categories = manifest.categories || [];
  if (!categories.some((c) => c.id === 'items')) {
    categories.push({ id: 'items', label: 'Items' });
  }

  const next = {
    ...manifest,
    generatedAt: new Date().toISOString(),
    count: assets.length,
    categories,
    assets,
  };
  await writeFile(MANIFEST_PATH, JSON.stringify(next, null, 2));
  console.log(`Manifest now ${next.count} assets → ${MANIFEST_PATH}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
