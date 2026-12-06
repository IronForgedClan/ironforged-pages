/**
 * Delve Reforged pet wildcards (one pet per row per team), from the 2026 Winter Delve sheet, Pets tab (2026-11-28).
 * An allowed pet can complete a tile in any row.
 * Regenerate from the sheet rather than editing by hand.
 */
interface DelvePet {
  name: string;
  source: string;
  note?: string;
  /** Wiki file name when it differs from the pet name (the wiki is case-sensitive). */
  wiki?: string;
}
interface DelveDeniedPet {
  name: string;
  wiki?: string;
  source: string;
}

export const DELVE_ALLOWED_PETS: DelvePet[] = [
  {
    name: "Scorpia's offspring",
    source: 'Scorpia',
    note: 'Wilderness',
  },
  {
    name: 'Pet smoke devil',
    source: 'Thermonuclear Smoke Devil',
    note: 'Smoke devil task needed',
  },
  {
    name: 'Gull',
    source: 'Shellbane Gryphon',
    note: 'Gryphon task needed',
  },
  {
    name: 'Pet kraken',
    source: 'Kraken',
    note: 'Cave kraken task needed',
  },
  {
    name: 'Aggy',
    source: 'Mad Angel',
  },
  {
    name: 'Nid',
    source: 'Araxxor',
    note: 'Counts on the destroy route',
  },
  {
    name: 'Quetzin',
    source: "Expert/Master Hunters' Rumours",
  },
  {
    name: "Vet'ion jr.",
    source: "Vet'ion",
  },
  {
    name: 'Sraracha',
    source: 'Sarachnis',
  },
  {
    name: 'Pet dagannoth prime',
    source: 'Dagannoth Prime',
  },
  {
    name: 'Pet dagannoth rex',
    source: 'Dagannoth Rex',
  },
  {
    name: 'Pet dagannoth supreme',
    source: 'Dagannoth Supreme',
  },
  {
    name: 'Maggot marquess',
    source: 'Maggot King',
  },
  {
    name: 'Prince black dragon',
    source: 'King Black Dragon',
  },
  {
    name: 'Moxi',
    source: 'Amoxliatl',
  },
  {
    name: 'Bran',
    source: 'Royal Titans',
    note: 'Counts on the sacrifice route',
  },
  {
    name: 'Hellpuppy',
    source: 'Cerberus',
    note: 'Hellhound task needed',
  },
  {
    name: 'Venenatis spiderling',
    source: 'Venenatis',
  },
  {
    name: 'Abyssal orphan',
    source: 'Abyssal Sire',
    note: 'Abyssal demon task needed',
  },
  {
    name: 'Callisto cub',
    source: 'Callisto',
  },
  {
    name: 'Huberte',
    source: 'The Hueycoatl',
  },
  {
    name: 'Baron',
    source: 'Duke Sucellus',
  },
  {
    name: 'Scurry',
    source: 'Scurrius',
    note: 'MVP only',
  },
  {
    name: 'Baby mole',
    wiki: 'Baby Mole',
    source: 'Giant Mole',
  },
  {
    name: 'Smol heredit',
    source: 'Sol Heredit',
    note: 'Kills only. Glory gambles do not count',
  },
  {
    name: 'Butch',
    source: 'Vardorvis',
  },
  {
    name: 'Kalphite princess',
    source: 'Kalphite Queen',
  },
  {
    name: 'Vorki',
    source: 'Vorkath',
  },
  {
    name: 'Noon',
    source: 'Grotesque Guardians',
    note: 'Gargoyle task needed',
  },
  {
    name: "Lil'viathan",
    source: 'The Leviathan',
  },
  {
    name: 'Muphin',
    source: 'Phantom Muspah',
  },
  {
    name: 'Pet snakeling',
    source: 'Zulrah',
  },
  {
    name: 'Wisp',
    source: 'The Whisperer',
  },
  {
    name: 'Ikkle hydra',
    source: 'Alchemical Hydra',
    note: 'Hydra task needed',
  },
  {
    name: 'Phoenix',
    source: 'Wintertodt reward cart',
  },
  {
    name: 'Herbi',
    source: 'Herbiboar',
  },
  {
    name: 'Youngllef',
    source: 'Corrupted Gauntlet',
  },
  {
    name: 'Smolcano',
    source: 'Zalcano',
  },
  {
    name: 'Abyssal protector',
    source: 'Guardians of the Rift',
  },
  {
    name: 'Little nightmare',
    source: "Phosani's Nightmare",
  },
  {
    name: 'Nexling',
    source: 'Nex',
  },
  {
    name: "Pet kree'arra",
    source: "Kree'arra",
  },
  {
    name: 'Pet zilyana',
    source: 'Commander Zilyana',
  },
  {
    name: 'Pet general graardor',
    source: 'General Graardor',
  },
  {
    name: "Pet k'ril tsutsaroth",
    source: "K'ril Tsutsaroth",
  },
  {
    name: 'Tiny tempor',
    source: 'Tempoross reward pool',
  },
  {
    name: 'Jal-nib-rek',
    wiki: 'Jal-Nib-Rek',
    source: 'Inferno',
    note: 'Kills only. Cape gambles do not count',
  },
  {
    name: 'Tzrek-jad',
    wiki: 'TzRek-Jad',
    source: 'Fight Caves',
    note: 'Kills only. Cape gambles do not count',
  },
  {
    name: 'Pet penance queen',
    wiki: 'Pet Penance Queen',
    source: 'Barbarian Assault',
  },
  {
    name: 'Pet dark core',
    source: 'Corporeal Beast',
  },
  {
    name: 'Olmlet',
    source: 'Chambers of Xeric',
  },
  {
    name: "Lil' zik",
    source: 'Theatre of Blood',
  },
  {
    name: "Tumeken's guardian",
    source: 'Tombs of Amascut',
  },
  {
    name: 'Orion',
    source: 'The Fractured Archive',
  },
  {
    name: 'Bloodhound',
    source: 'Master clue scrolls',
  },
  {
    name: 'Mr McGroot',
    source: 'Wyrmscraig goats',
  },
];

export const DELVE_DENIED_PETS: DelveDeniedPet[] = [
  {
    name: 'Beef',
    source: 'Brutus',
  },
  {
    name: 'Pet chaos elemental',
    source: 'Chaos Elemental',
  },
  {
    name: 'Dom',
    source: 'Doom of Mokhaiotl',
  },
  {
    name: 'Yami',
    source: 'Yama',
  },
  {
    name: 'Skotos',
    source: 'Skotizo',
  },
  {
    name: 'Chompy chick',
    source: 'Chompy bird hunting',
  },
  {
    name: "Lil' creator",
    wiki: "Lil' Creator",
    source: 'Soul Wars',
  },
];
