/**
 * Download ProfilePage OSRS Wiki icons into public/osrs-icons/.
 * Run: node scripts/download-profile-icons.mjs
 */
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const OUT = join(ROOT, 'public', 'osrs-icons');
const WIKI = 'https://oldschool.runescape.wiki/images';

const UA = 'IronForgedPages/1.0 (https://ironforged.gg; local asset mirror; contact clan admin)';

/** @type {{ local: string, remote: string }[]} */
const ASSETS = [
  // Skills
  ...[
    'Attack',
    'Strength',
    'Defence',
    'Ranged',
    'Prayer',
    'Magic',
    'Runecraft',
    'Hitpoints',
    'Crafting',
    'Mining',
    'Smithing',
    'Fishing',
    'Cooking',
    'Firemaking',
    'Woodcutting',
    'Agility',
    'Herblore',
    'Thieving',
    'Fletching',
    'Slayer',
    'Farming',
    'Construction',
    'Hunter',
    'Sailing',
  ].map((name) => ({
    local: `skills/${name.toLowerCase() === 'runecraft' ? 'runecrafting' : name.toLowerCase()}.png`,
    remote: `${WIKI}/${name}_icon.png`,
  })),

  // Clues
  ...['beginner', 'easy', 'medium', 'hard', 'elite', 'master'].map((tier) => ({
    local: `clues/${tier}.png`,
    remote: `${WIKI}/Clue_scroll_%28${tier}%29.png`,
  })),

  // Rank wiki fallbacks
  { local: 'rank-fallback/god.png', remote: `${WIKI}/Max_cape.png` },
  { local: 'rank-fallback/myth.png', remote: `${WIKI}/Mythical_cape.png` },
  { local: 'rank-fallback/legend.png', remote: `${WIKI}/Quest_point_cape.png` },
  { local: 'rank-fallback/dragon.png', remote: `${WIKI}/Dragon_bar.png` },
  { local: 'rank-fallback/rune.png', remote: `${WIKI}/Runite_bar.png` },
  { local: 'rank-fallback/adamant.png', remote: `${WIKI}/Adamantite_bar.png` },
  { local: 'rank-fallback/mithril.png', remote: `${WIKI}/Mithril_bar.png` },
  { local: 'rank-fallback/iron.png', remote: `${WIKI}/Iron_bar.png` },

  // Clan ingots
  {
    local: 'misc/silver-bar-detail.png',
    remote: `${WIKI}/thumb/Silver_bar_detail.png/1280px-Silver_bar_detail.png?d5a90`,
  },

  // Bosses / activities (curated ProfilePage set)
  { local: 'bosses/chambers_of_xeric.png', remote: `${WIKI}/Olmlet.png` },
  { local: 'bosses/chambers_of_xeric_challenge_mode.png', remote: `${WIKI}/Metamorphic_dust.png` },
  { local: 'bosses/theatre_of_blood.png', remote: `${WIKI}/Lil%27_zik.png` },
  { local: 'bosses/theatre_of_blood_hard_mode.png', remote: `${WIKI}/Sanguine_dust.png` },
  { local: 'bosses/tombs_of_amascut.png', remote: `${WIKI}/Tumeken%27s_guardian.png` },
  { local: 'bosses/tombs_of_amascut_expert.png', remote: `${WIKI}/Ancient_remnant.png` },
  { local: 'bosses/the_fractured_archive.png', remote: `${WIKI}/Orion.png` },
  { local: 'bosses/tztok_jad.png', remote: `${WIKI}/Tzrek-jad.png` },
  { local: 'bosses/tzkal_zuk.png', remote: `${WIKI}/Tzrek-zuk.png` },
  { local: 'bosses/sol_heredit.png', remote: `${WIKI}/Smol_heredit.png` },
  { local: 'bosses/fortis_colosseum.png', remote: `${WIKI}/Smol_heredit.png` },
  { local: 'bosses/commander_zilyana.png', remote: `${WIKI}/Pet_zilyana.png` },
  { local: 'bosses/general_graardor.png', remote: `${WIKI}/Pet_general_graardor.png` },
  { local: 'bosses/kril_tsutsaroth.png', remote: `${WIKI}/Pet_k%27ril_tsutsaroth.png` },
  { local: 'bosses/kreearra.png', remote: `${WIKI}/Pet_kree%27arra.png` },
  { local: 'bosses/nex.png', remote: `${WIKI}/Nexling.png` },
  { local: 'bosses/cerberus.png', remote: `${WIKI}/Hellpuppy.png` },
  { local: 'bosses/abyssal_sire.png', remote: `${WIKI}/Abyssal_orphan.png` },
  { local: 'bosses/kraken.png', remote: `${WIKI}/Pet_kraken.png` },
  { local: 'bosses/thermonuclear_smoke_devil.png', remote: `${WIKI}/Pet_smoke_devil.png` },
  { local: 'bosses/grotesque_guardians.png', remote: `${WIKI}/Noon.png` },
  { local: 'bosses/alchemical_hydra.png', remote: `${WIKI}/Alchemical_hydra_heads.png` },
  { local: 'bosses/callisto.png', remote: `${WIKI}/Callisto_cub.png` },
  { local: 'bosses/artio.png', remote: `${WIKI}/Claws_of_callisto.png` },
  { local: 'bosses/vetion.png', remote: `${WIKI}/Vet%27ion_jr..png` },
  { local: 'bosses/calvarion.png', remote: `${WIKI}/Skull_of_vet%27ion.png` },
  { local: 'bosses/venenatis.png', remote: `${WIKI}/Venenatis_spiderling.png` },
  { local: 'bosses/spindel.png', remote: `${WIKI}/Fangs_of_venenatis.png` },
  { local: 'bosses/chaos_elemental.png', remote: `${WIKI}/Pet_chaos_elemental.png` },
  { local: 'bosses/chaos_fanatic.png', remote: `${WIKI}/Ancient_staff.png` },
  { local: 'bosses/crazy_archaeologist.png', remote: `${WIKI}/Fedora.png` },
  { local: 'bosses/scorpia.png', remote: `${WIKI}/Scorpia%27s_offspring.png` },
  { local: 'bosses/king_black_dragon.png', remote: `${WIKI}/Kbd_heads.png` },
  { local: 'bosses/duke_sucellus.png', remote: `${WIKI}/Baron.png` },
  { local: 'bosses/vardorvis.png', remote: `${WIKI}/Butch.png` },
  { local: 'bosses/the_leviathan.png', remote: `${WIKI}/Lil%27viathan.png` },
  { local: 'bosses/the_whisperer.png', remote: `${WIKI}/Wisp.png` },
  { local: 'bosses/zulrah.png', remote: `${WIKI}/Pet_snakeling.png` },
  { local: 'bosses/vorkath.png', remote: `${WIKI}/Vorkath%27s_head.png` },
  { local: 'bosses/corporeal_beast.png', remote: `${WIKI}/Pet_corporeal_critter.png` },
  { local: 'bosses/giant_mole.png', remote: `${WIKI}/Baby_mole.png` },
  { local: 'bosses/kalphite_queen.png', remote: `${WIKI}/Kq_head.png` },
  { local: 'bosses/dagannoth_rex.png', remote: `${WIKI}/Pet_dagannoth_rex.png` },
  { local: 'bosses/dagannoth_prime.png', remote: `${WIKI}/Pet_dagannoth_prime.png` },
  { local: 'bosses/dagannoth_supreme.png', remote: `${WIKI}/Pet_dagannoth_supreme.png` },
  { local: 'bosses/sarachnis.png', remote: `${WIKI}/Sraracha.png` },
  { local: 'bosses/phantom_muspah.png', remote: `${WIKI}/Muphin_%28ranged%29.png` },
  { local: 'bosses/the_nightmare.png', remote: `${WIKI}/Little_nightmare.png` },
  { local: 'bosses/phosanis_nightmare.png', remote: `${WIKI}/Little_parasite.png` },
  { local: 'bosses/the_gauntlet.png', remote: `${WIKI}/Youngllef.png` },
  { local: 'bosses/the_corrupted_gauntlet.png', remote: `${WIKI}/Corrupted_youngllef.png` },
  { local: 'bosses/skotizo.png', remote: `${WIKI}/Skotos.png` },
  { local: 'bosses/hespori.png', remote: `${WIKI}/Bottomless_compost_bucket.png` },
  { local: 'bosses/mimic.png', remote: `${WIKI}/Mimic.png` },
  { local: 'bosses/obor.png', remote: `${WIKI}/Hill_giant_club.png` },
  { local: 'bosses/bryophyta.png', remote: `${WIKI}/Bryophyta%27s_essence.png` },
  { local: 'bosses/the_hueycoatl.png', remote: `${WIKI}/Huberte.png` },
  { local: 'bosses/the_royal_titans.png', remote: `${WIKI}/Bran.png` },
  { local: 'bosses/araxxor.png', remote: `${WIKI}/Nid.png` },
  { local: 'bosses/scurrius.png', remote: `${WIKI}/Scurry.png` },
  { local: 'bosses/amoxliatl.png', remote: `${WIKI}/Moxi.png` },
  { local: 'bosses/yama.png', remote: `${WIKI}/Yami.png` },
  { local: 'bosses/brutus.png', remote: `${WIKI}/Beef.png` },
  { local: 'bosses/deranged_archaeologist.png', remote: `${WIKI}/Wintertodt_parable.png` },
  { local: 'bosses/doom_of_mokhaiotl.png', remote: `${WIKI}/Dom.png` },
  { local: 'bosses/shellbane_gryphon.png', remote: `${WIKI}/Gull_%28pet%29.png` },
  { local: 'bosses/glory.png', remote: `${WIKI}/Sunfire_splinters_4.png` },
  { local: 'bosses/moons_of_peril.png', remote: `${WIKI}/Blood_moon_helm.png` },
  { local: 'bosses/wintertodt.png', remote: `${WIKI}/Phoenix.png` },
  { local: 'bosses/tempoross.png', remote: `${WIKI}/Tiny_tempor.png` },
  { local: 'bosses/zalcano.png', remote: `${WIKI}/Smolcano.png` },
  { local: 'bosses/guardians_of_the_rift.png', remote: `${WIKI}/Abyssal_protector.png` },
  { local: 'bosses/barrows_chests.png', remote: `${WIKI}/Dharok%27s_helm.png` },
  {
    local: 'bosses/lunar_chests.png',
    remote: `${WIKI}/thumb/Lunar_Chest_%28closed%29.png/280px-Lunar_Chest_%28closed%29.png`,
  },
];

async function downloadOne(remote, dest) {
  if (existsSync(dest) && (await import('node:fs')).statSync(dest).size > 0) {
    return 'skip';
  }
  mkdirSync(dirname(dest), { recursive: true });
  const res = await fetch(remote, {
    headers: {
      'User-Agent': UA,
      Accept: 'image/*,*/*',
      Referer: 'https://oldschool.runescape.wiki/',
    },
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} for ${remote}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 32) throw new Error(`Tiny response (${buf.length}b) for ${remote}`);
  writeFileSync(dest, buf);
  return `ok ${buf.length}b`;
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  let ok = 0;
  let skip = 0;
  let fail = 0;
  for (const asset of ASSETS) {
    const dest = join(OUT, asset.local);
    try {
      const result = await downloadOne(asset.remote, dest);
      if (result === 'skip') {
        skip += 1;
        console.log(`skip  ${asset.local}`);
      } else {
        ok += 1;
        console.log(`ok    ${asset.local} (${result})`);
      }
    } catch (err) {
      fail += 1;
      console.error(`FAIL  ${asset.local}: ${err.message}`);
    }
    // Be polite to the wiki
    await new Promise((r) => setTimeout(r, 80));
  }
  console.log(JSON.stringify({ total: ASSETS.length, ok, skip, fail, out: OUT }, null, 2));
  if (fail > 0) process.exit(1);
}

main();
