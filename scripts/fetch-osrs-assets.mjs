/**
 * Downloads useful OSRS Wiki icons into public/osrs-assets and writes manifest.json.
 *
 * Categories: skills, prayers, spells, equipment slots, clan ranks, minigames, map icons.
 * Items: curated high-value inventory sprites for clan infographics.
 *
 * Usage (from ironforged-pages):
 *   node scripts/fetch-osrs-assets.mjs
 */

import { createWriteStream } from 'node:fs';
import { mkdir, writeFile, access } from 'node:fs/promises';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'public', 'osrs-assets');
const WIKI_API = 'https://oldschool.runescape.wiki/api.php';
const USER_AGENT = 'IronForgedInfographicAssets/1.0 (clan tooling; local asset mirror)';

/** @type {{ id: string, category: string, title: string }[]} */
const CATEGORIES = [
  { id: 'skills', category: 'Category:Skill_icons', title: 'Skills' },
  { id: 'prayers', category: 'Category:Prayer_icons', title: 'Prayers' },
  { id: 'spells', category: 'Category:Spell_icons', title: 'Spells' },
  { id: 'equipment-slots', category: 'Category:Equipment_slot_icons', title: 'Equipment slots' },
  { id: 'clan-ranks', category: 'Category:Clan_rank_icons', title: 'Clan ranks' },
  { id: 'minigames', category: 'Category:Minigame_icons', title: 'Minigames' },
  { id: 'map', category: 'Category:Map_icons', title: 'Map' },
  { id: 'emotes', category: 'Category:Emote_icon_images', title: 'Emotes' },
];

/** Popular / useful inventory items for event & clan graphics. */
const CURATED_ITEMS = [
  // Melee
  'Abyssal whip',
  'Abyssal tentacle',
  'Dragon scimitar',
  'Dragon dagger',
  'Dragon claws',
  'Ghrazi rapier',
  'Blade of saeldor',
  "Osmumten's fang",
  'Scythe of vitur',
  "Tumeken's shadow",
  "Inquisitor's mace",
  'Elder maul',
  'Dragon warhammer',
  'Bandos godsword',
  'Armadyl godsword',
  'Saradomin godsword',
  'Zamorak godsword',
  'Ancient godsword',
  'Voidwaker',
  'Soulreaper axe',
  // Ranged
  'Twisted bow',
  'Bow of faerdhinen',
  'Toxic blowpipe',
  'Dragon crossbow',
  'Armadyl crossbow',
  'Zaryte crossbow',
  'Heavy ballista',
  'Light ballista',
  'Webweaver bow',
  'Venator bow',
  'Dragon arrow',
  'Dragon dart',
  'Rune arrow',
  'Amethyst arrow',
  'Anglerfish',
  // Mage
  'Sanguinesti staff',
  'Trident of the swamp',
  'Trident of the seas',
  'Kodai wand',
  'Nightmare staff',
  'Volatile nightmare staff',
  'Eldritch nightmare staff',
  'Harmonised nightmare staff',
  'Accursed sceptre',
  'Ancient sceptre',
  'Staff of the dead',
  'Toxic staff of the dead',
  "Slayer's staff",
  // Armor sets / pieces
  'Torva full helm',
  'Torva platebody',
  'Torva platelegs',
  'Masori body',
  'Masori chaps',
  'Masori mask',
  'Virtus mask',
  'Virtus robe top',
  'Virtus robe bottom',
  'Ancestral hat',
  'Ancestral robe top',
  'Ancestral robe bottom',
  'Bandos chestplate',
  'Bandos tassets',
  'Armadyl chestplate',
  'Armadyl chainskirt',
  'Justiciar faceguard',
  'Justiciar chestguard',
  'Justiciar legguards',
  "Inquisitor's great helm",
  "Inquisitor's hauberk",
  "Inquisitor's plateskirt",
  'Void melee helm',
  'Void ranger helm',
  'Void mage helm',
  'Elite void top',
  'Elite void robe',
  'Dragon defender',
  'Avernic defender',
  'Dragonfire shield',
  'Spectral spirit shield',
  'Arcane spirit shield',
  'Elysian spirit shield',
  'Twisted buckler',
  'Dragonfire ward',
  // Capes / jewelry
  'Infernal cape',
  'Fire cape',
  'Mythical cape',
  'Imbued saradomin cape',
  'Imbued zamorak cape',
  'Imbued guthix cape',
  "Ava's assembler",
  "Ava's accumulator",
  'Ranging cape',
  'Max cape',
  'Assembler max cape',
  'Infernal max cape',
  'Amulet of torture',
  'Necklace of anguish',
  'Occult necklace',
  'Amulet of fury',
  'Amulet of glory',
  'Berserker ring',
  'Archers ring',
  'Seers ring',
  'Warrior ring',
  'Ring of suffering',
  'Ultracompost',
  'Tormented bracelet',
  'Zenyte shard',
  'Dragon boots',
  'Primordial boots',
  'Pegasian boots',
  'Eternal boots',
  'Ferocious gloves',
  'Barrows gloves',
  'Regen bracelet',
  // Supplies
  'Shark',
  'Manta ray',
  'Cooked karambwan',
  'Dark crab',
  'Saradomin brew(4)',
  'Super restore(4)',
  'Sanfew serum(4)',
  'Prayer potion(4)',
  'Super combat potion(4)',
  'Ranging potion(4)',
  'Bastion potion(4)',
  'Battlemage potion(4)',
  'Stamina potion(4)',
  'Super antifire potion(4)',
  'Extended antifire(4)',
  'Antivenom+(4)',
  'Divine super combat potion(4)',
  'Divine ranging potion(4)',
  'Divine bastion potion(4)',
  'Blighted ancient ice sack',
  'Blightered vengeance sack',
  'Death rune',
  'Blood rune',
  'Soul rune',
  'Wrath rune',
  'Chaos rune',
  'Nature rune',
  'Law rune',
  'Cosmic rune',
  'Astral rune',
  'Fire rune',
  'Water rune',
  'Air rune',
  'Earth rune',
  'Mind rune',
  'Body rune',
  // Skilling / utility
  'Dragon pickaxe',
  'Crystal pickaxe',
  'Dragon axe',
  'Crystal axe',
  'Dragon harpoon',
  'Crystal harpoon',
  'Herb sack',
  'Seed box',
  'Rune pouch',
  'Divine rune pouch',
  'Looting bag',
  'Plank sack',
  'Coal bag',
  'Gem bag',
  'Fish barrel',
  'Graceful hood',
  'Graceful top',
  'Graceful legs',
  'Graceful gloves',
  'Graceful boots',
  'Graceful cape',
  'Prospector jacket',
  "Angler's top",
  'Rogue mask',
  "Farmer's strawhat",
  // Boss / unique drops often used in graphics
  'Olmlet',
  'Jal-nib-rek',
  'Pet snakeling',
  'Baby mole',
  'Noon',
  "Lil' zik",
  'Little nightmare',
  'Sraracha',
  'Vorki',
  'Smolcano',
  'Youngllef',
  'Abyssal orphan',
  'Hellpuppy',
  'Twisted bow ornament kit',
  'Scythe of vitur ornament kit',
  'Sanguinesti staff ornament kit',
  'Dragon hunter lance',
  'Dragon hunter crossbow',
  'Bone dagger',
  "Dinh's bulwark",
  'Toxic blowpipe (empty)',
  "Zulrah's scales",
  'Serpentine visage',
  'Magic fang',
  'Tanzanite fang',
  'Jar of swamp',
  'Jar of chemicals',
  'Jar of darkness',
  // Clues / cosmetics
  'Clue scroll (easy)',
  'Clue scroll (medium)',
  'Clue scroll (hard)',
  'Clue scroll (elite)',
  'Clue scroll (master)',
  'Reward casket (easy)',
  'Reward casket (master)',
  'Old demon mask',
  '3rd age pickaxe',
  '3rd age axe',
  'Gilded full helm',
  'Gilded platebody',
  // Misc useful
  'Coins',
  'Platinum token',
  'Bond',
  'Old school bond',
  'Mystery box',
  'Casket',
  'Dragon bones',
  'Superior dragon bones',
  'Ensouled dragon head',
  'Dark totem',
  'Basilisk jaw',
  'Hydra leather',
  'Alchemical hydra heads',
  "Drake's claw",
  'Cerberus head',
  'Abyssal bludgeon',
  'Abyssal dagger',
  'Leaf-bladed battleaxe',
  'Trident of the swamp (e)',
  'Sanguinesti staff (uncharged)',
  'Scythe of vitur (uncharged)',
  'Twisted bow (bh)',
  'Voidwaker blade',
  'Voidwaker hilt',
  'Voidwaker gem',
  'Chromium ingot',
  'Nihil horn',
  'Nihil shard',
  'Zaryte vambraces',
  'Tormented synapse',
  'Emberlight',
  'Scorching claw',
  'Purging staff',
  'Burning claws',
  'Arclight',
  'Darklight',
  'Silverlight',
  'Excalibur',
  'Dragon spear',
  'Zamorakian hasta',
  'Zamorakian spear',
  "Guthan's warspear",
  "Verac's flail",
  "Dharok's greataxe",
  "Torag's hammers",
  "Karil's crossbow",
  "Ahrim's staff",
  'Crystal armour seed',
  'Enhanced crystal weapon seed',
  'Crystal tool seed',
  'Ancient emblem',
  'Ancient totem',
  'Ancient statuette',
];

/**
 * @param {Record<string, string>} params
 */
function wikiUrl(params) {
  const url = new URL(WIKI_API);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  url.searchParams.set('origin', '*');
  return url;
}

/**
 * @param {string} url
 */
async function wikiJson(url) {
  const res = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
  });
  if (!res.ok) throw new Error(`Wiki API ${res.status}: ${url}`);
  return res.json();
}

/**
 * Lists all file members in a category (paginated).
 * @param {string} categoryTitle
 */
async function listCategoryFiles(categoryTitle) {
  /** @type {string[]} */
  const titles = [];
  let cont = '';
  for (;;) {
    const params = {
      action: 'query',
      list: 'categorymembers',
      cmtitle: categoryTitle,
      cmtype: 'file',
      cmlimit: '500',
      format: 'json',
    };
    if (cont) params.cmcontinue = cont;
    const data = await wikiJson(wikiUrl(params));
    for (const m of data?.query?.categorymembers || []) {
      if (m.title) titles.push(m.title);
    }
    cont = data?.continue?.cmcontinue || '';
    if (!cont) break;
    await sleep(120);
  }
  return titles;
}

/**
 * Resolves imageinfo URLs for File: titles in batches.
 * @param {string[]} fileTitles
 */
async function resolveImageUrls(fileTitles) {
  /** @type {Map<string, { url: string, mime?: string }>} */
  const out = new Map();
  for (let i = 0; i < fileTitles.length; i += 40) {
    const chunk = fileTitles.slice(i, i + 40);
    const data = await wikiJson(
      wikiUrl({
        action: 'query',
        titles: chunk.join('|'),
        prop: 'imageinfo',
        iiprop: 'url|mime|size',
        format: 'json',
      }),
    );
    const pages = data?.query?.pages || {};
    for (const page of Object.values(pages)) {
      const title = page.title;
      const info = page.imageinfo?.[0];
      if (title && info?.url) out.set(title, { url: info.url, mime: info.mime });
    }
    await sleep(100);
  }
  return out;
}

/**
 * @param {string} itemName
 */
function inventoryFileTitle(itemName) {
  // Wiki inventory sprites are usually File:Item_name.png
  const safe = itemName.replace(/ /g, '_');
  return `File:${safe}.png`;
}

/**
 * @param {string} ms
 */
function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

/**
 * @param {string} fileTitle e.g. File:Attack_icon.png
 */
function displayNameFromFile(fileTitle) {
  return fileTitle
    .replace(/^File:/, '')
    .replace(/\.(png|gif|svg|jpg|jpeg|webp)$/i, '')
    .replace(/_/g, ' ')
    .trim();
}

/**
 * @param {string} fileTitle
 * @param {string} categoryId
 */
function localFileName(fileTitle, categoryId) {
  const base = fileTitle
    .replace(/^File:/, '')
    .replace(/[<>:"/\\|?*]/g, '_')
    .replace(/\s+/g, '_');
  const ext = path.extname(base) || '.png';
  const stem = path.basename(base, ext).slice(0, 80);
  return `${categoryId}/${stem}${ext.toLowerCase()}`;
}

/**
 * @param {string} url
 * @param {string} dest
 */
async function downloadFile(url, dest) {
  try {
    await access(dest);
    return 'skip';
  } catch {
    /* download */
  }
  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
  if (!res.ok || !res.body) throw new Error(`Download failed ${res.status}: ${url}`);
  await mkdir(path.dirname(dest), { recursive: true });
  await pipeline(res.body, createWriteStream(dest));
  return 'ok';
}

async function main() {
  console.log('Fetching OSRS asset pack into', OUT_DIR);
  await mkdir(OUT_DIR, { recursive: true });

  /** @type {Array<{ id: string, name: string, category: string, categoryLabel: string, file: string, tags: string[] }>} */
  const manifest = [];
  /** @type {Set<string>} */
  const seenFiles = new Set();

  for (const cat of CATEGORIES) {
    console.log(`\n== ${cat.title} (${cat.category}) ==`);
    let titles = [];
    try {
      titles = await listCategoryFiles(cat.category);
    } catch (err) {
      console.warn('  category list failed:', err.message);
      continue;
    }
    // Prefer compact icons; drop huge detail art when both exist.
    titles = titles.filter((t) => {
      const lower = t.toLowerCase();
      if (lower.includes('_detail')) return false;
      if (lower.includes('chathead')) return false;
      if (lower.endsWith('.svg')) return true;
      return /\.(png|gif|webp)$/i.test(t);
    });
    console.log(`  ${titles.length} files`);
    const urls = await resolveImageUrls(titles);
    let n = 0;
    for (const title of titles) {
      const info = urls.get(title);
      if (!info?.url) continue;
      const rel = localFileName(title, cat.id);
      if (seenFiles.has(rel)) continue;
      seenFiles.add(rel);
      const dest = path.join(OUT_DIR, rel);
      try {
        const status = await downloadFile(info.url, dest);
        const name = displayNameFromFile(title);
        manifest.push({
          id: `${cat.id}:${path.basename(rel)}`,
          name,
          category: cat.id,
          categoryLabel: cat.title,
          file: rel.replace(/\\/g, '/'),
          tags: [cat.title.toLowerCase(), ...name.toLowerCase().split(/\s+/)],
        });
        n += 1;
        if (status === 'ok' && n % 25 === 0) process.stdout.write(`  downloaded ${n}...\n`);
        if (status === 'ok') await sleep(40);
      } catch (err) {
        console.warn('  fail', title, err.message);
      }
    }
    console.log(`  kept ${n}`);
  }

  console.log('\n== Curated inventory items ==');
  const itemTitles = CURATED_ITEMS.map(inventoryFileTitle);
  const itemUrls = await resolveImageUrls(itemTitles);
  let itemOk = 0;
  for (let i = 0; i < CURATED_ITEMS.length; i++) {
    const name = CURATED_ITEMS[i];
    const title = itemTitles[i];
    const info = itemUrls.get(title);
    if (!info?.url) {
      // Try alternate: some items use different casing via search
      continue;
    }
    const rel = localFileName(title, 'items');
    if (seenFiles.has(rel)) continue;
    seenFiles.add(rel);
    const dest = path.join(OUT_DIR, rel);
    try {
      await downloadFile(info.url, dest);
      manifest.push({
        id: `items:${path.basename(rel)}`,
        name,
        category: 'items',
        categoryLabel: 'Items',
        file: rel.replace(/\\/g, '/'),
        tags: ['item', 'inventory', ...name.toLowerCase().split(/\s+/)],
      });
      itemOk += 1;
      await sleep(40);
    } catch (err) {
      console.warn('  item fail', name, err.message);
    }
  }
  console.log(`  kept ${itemOk}/${CURATED_ITEMS.length}`);

  manifest.sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));

  const manifestPath = path.join(OUT_DIR, 'manifest.json');
  await writeFile(
    manifestPath,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        source: 'https://oldschool.runescape.wiki/',
        count: manifest.length,
        categories: [
          ...CATEGORIES.map((c) => ({ id: c.id, label: c.title })),
          { id: 'items', label: 'Items' },
        ],
        assets: manifest,
      },
      null,
      2,
    ),
  );

  console.log(`\nDone. ${manifest.length} assets → ${manifestPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
