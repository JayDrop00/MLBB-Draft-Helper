import type { CompTrait, CounterEdge, HeroRecord, HeroRole, Lane } from '../../shared/types';

type RawSeed = [
  slug: string,
  name: string,
  roles: HeroRole[],
  lanes: Lane[],
  traits: CompTrait[],
  winRate?: number,
  banRate?: number,
  note?: string
];

const RAW_HERO_SEEDS: RawSeed[] = [
  // Tanks & Roam Initiators
  ['khufra', 'Khufra', ['Tank'], ['Roam'], ['front', 'pickOff', 'zone'], 51.8, 18, 'Bouncing Ball shuts down dash heroes'],
  ['tigreal', 'Tigreal', ['Tank'], ['Roam'], ['front', 'zone'], 51.2, 14, 'AoE Implosion teamfight wombo'],
  ['atlas', 'Atlas', ['Tank'], ['Roam'], ['front', 'pickOff', 'zone'], 50.9, 10, 'Fatal Links multi-target engage; ban/watch Diggie'],
  ['minotaur', 'Minotaur', ['Tank', 'Support'], ['Roam'], ['front', 'sustain', 'zone'], 52.1, 22, 'Sustain + knockup teamfight frontline'],
  ['grock', 'Grock', ['Tank', 'Fighter'], ['Roam', 'EXP'], ['front', 'zone', 'burst'], 50.4, 8, 'Wall zone control & CC immunity near terrain'],
  ['lolita', 'Lolita', ['Tank', 'Support'], ['Roam'], ['front', 'zone', 'sustain'], 54.6, 16, 'Guardian Bulwark reflects projectile DPS/mages'],
  ['hylos', 'Hylos', ['Tank'], ['Roam', 'EXP', 'Jungle'], ['front', 'sustain', 'zone'], 53.4, 48, 'Glorious Pathway engage & massive HP frontline'],
  ['gatotkaca', 'Gatotkaca', ['Tank', 'Fighter'], ['Roam', 'EXP'], ['front', 'zone', 'sustain'], 52.7, 26, 'Global Avatar of Guardian counter-engage'],
  ['belerick', 'Belerick', ['Tank'], ['Roam', 'EXP'], ['front', 'zone', 'sustain'], 52.3, 12, 'Punishes rapid multi-hit attack speed marksmen'],
  ['baxia', 'Baxia', ['Tank'], ['Jungle', 'Roam'], ['front', 'sustain', 'zone'], 50.5, 9, 'Built-in anti-heal frontline utility'],
  ['franco', 'Franco', ['Tank'], ['Roam'], ['pickOff', 'front'], 49.8, 15, 'Bloody Hunt suppression counters elusive assassins'],
  ['akash', 'Akai', ['Tank'], ['Jungle', 'Roam'], ['front', 'zone', 'pickOff'], 50.8, 11, 'Heavy Spin objective pin & zone'],
  ['johnson', 'Johnson', ['Tank', 'Support'], ['Roam'], ['front', 'pickOff'], 50.2, 6, 'Global map crash pick-off combo'],
  ['uranus', 'Uranus', ['Tank'], ['EXP'], ['front', 'sustain', 'zone'], 50.7, 5, 'Side-lane regen pressure sponge'],
  ['edith', 'Edith', ['Tank', 'Marksman'], ['EXP', 'Roam'], ['front', 'dps', 'pickOff'], 52.4, 19, 'Flex frontline that converts into high magic DPS'],
  ['fredrinn', 'Fredrinn', ['Fighter', 'Tank'], ['Jungle', 'EXP'], ['front', 'sustain', 'zone'], 51.3, 21, 'Utility tank jungler with Appraiser Wrath burst'],
  ['barats', 'Barats', ['Tank', 'Fighter'], ['Jungle', 'EXP'], ['front', 'zone', 'sustain'], 51.0, 14, 'Detona Welcome suppression & objective control'],
  ['gloo', 'Gloo', ['Tank'], ['EXP', 'Roam'], ['front', 'sustain', 'pickOff'], 51.1, 9, 'Split-split backline attachment pressure'],
  ['chip', 'Chip', ['Support', 'Tank'], ['Roam'], ['pickOff', 'zone', 'front'], 53.8, 68, 'Shortcut portal creates instant 5-man cross-map ganks'],

  // Supports & Enchanters
  ['mathilda', 'Mathilda', ['Support', 'Assassin'], ['Roam', 'Mid'], ['pickOff', 'sustain'], 53.2, 58, 'Guiding Wind disengage/reposition enables immobile carries'],
  ['diggie', 'Diggie', ['Support'], ['Roam'], ['zone', 'sustain'], 53.5, 46, 'Time Journey cleanses AoE CC engage tanks'],
  ['angela', 'Angela', ['Support'], ['Roam', 'Mid'], ['sustain', 'pickOff'], 51.9, 32, 'Heartguard global shield pairs with dive junglers'],
  ['floryn', 'Floryn', ['Support'], ['Roam'], ['sustain'], 52.0, 18, 'Global anti-heal-immune burst heal'],
  ['estes', 'Estes', ['Support'], ['Roam'], ['sustain'], 51.7, 25, 'Deathball 5-man sustain; vulnerable to Luo Yi/Baxia'],
  ['rafaela', 'Rafaela', ['Support'], ['Roam'], ['sustain'], 50.8, 5, 'Continuous kiting movement speed & slow cleanse'],
  ['faramis', 'Faramis', ['Support', 'Mage'], ['Mid', 'Roam'], ['sustain', 'zone'], 52.2, 34, 'Cult Altar second-life teamfight reset; watch Valentina'],
  ['carmilla', 'Carmilla', ['Support', 'Tank'], ['Roam', 'Jungle'], ['front', 'zone', 'sustain'], 52.6, 15, 'Curse of Blood links enemy damage & CC'],
  ['kaja', 'Kaja', ['Support', 'Fighter'], ['Roam', 'EXP'], ['pickOff', 'zone'], 50.6, 17, 'Divine Judgment suppression single-target lock'],
  ['kalea', 'Kalea', ['Support', 'Fighter'], ['Roam', 'EXP'], ['front', 'sustain', 'pickOff'], 52.5, 36, 'Brawl-sustain initiator flex'],

  // Fighters & EXP / Flex Bruisers
  ['ruby', 'Ruby', ['Fighter', 'Tank'], ['EXP', 'Roam', 'Gold'], ['front', 'sustain', 'pickOff'], 53.1, 29, 'Triple-lane flex with spellvamp & multi-pull hook'],
  ['yu-zhong', 'Yu Zhong', ['Fighter'], ['EXP'], ['front', 'sustain', 'zone'], 51.9, 24, 'Black Dragon Form backline dive against immobile mages'],
  ['terizla', 'Terizla', ['Fighter', 'Tank'], ['EXP'], ['front', 'zone', 'sustain'], 52.4, 38, 'Penalty Zone frontline anchor'],
  ['arlott', 'Arlott', ['Fighter', 'Assassin'], ['EXP', 'Roam'], ['pickOff', 'front', 'burst'], 52.0, 31, 'Final Slash displacement & sustain skirmisher'],
  ['chou', 'Chou', ['Fighter'], ['Roam', 'EXP'], ['pickOff', 'front'], 50.9, 19, 'The Way of Dragon high-priority pick-off flex'],
  ['minsitthar', 'Minsitthar', ['Fighter'], ['Roam', 'EXP'], ['zone', 'pickOff', 'front'], 51.8, 20, 'King Calling grounds all blink/dash skills'],
  ['phoveus', 'Phoveus', ['Fighter'], ['EXP', 'Jungle'], ['front', 'sustain', 'zone'], 53.0, 44, 'Punishes dash-heavy enemy compositions relentlessly'],
  ['cici', 'Cici', ['Fighter'], ['EXP', 'Gold'], ['dps', 'sustain', 'pickOff'], 51.6, 22, 'Kites tanky frontliners with %HP Yo-Yo DPS'],
  ['lukas', 'Lukas', ['Fighter'], ['EXP', 'Jungle'], ['front', 'burst', 'sustain'], 53.3, 54, 'Beast transformation brawl & teamfight disruption'],
  ['paquito', 'Paquito', ['Fighter', 'Assassin'], ['EXP', 'Jungle'], ['burst', 'pickOff'], 50.7, 11, 'High-tempo sidelane burst & split push'],
  ['benedetta', 'Benedetta', ['Assassin', 'Fighter'], ['EXP', 'Jungle'], ['pickOff', 'burst', 'zone'], 52.1, 28, 'Wave-cut rotation tempo & backline flank'],
  ['lapu-lapu', 'Lapu-Lapu', ['Fighter'], ['EXP'], ['front', 'zone', 'sustain'], 50.8, 9, 'CC-immune Bravest Fighter dive'],
  ['esmeralda', 'Esmeralda', ['Tank', 'Mage'], ['EXP', 'Jungle'], ['front', 'sustain'], 51.2, 13, 'Absorbs shield-heavy compositions (Harith, Angela, Lolita)'],
  ['khaleed', 'Khaleed', ['Fighter'], ['EXP', 'Roam'], ['front', 'sustain', 'pickOff'], 52.2, 23, 'Early-game rotation & Raging Sandstorm engage'],
  ['jawhead', 'Jawhead', ['Fighter'], ['Roam', 'Jungle', 'EXP'], ['pickOff', 'front', 'burst'], 51.4, 15, 'Ejector single-target throw & early invade flex'],
  ['thamuz', 'Thamuz', ['Fighter'], ['EXP', 'Jungle'], ['front', 'dps', 'sustain'], 51.0, 7, 'True-damage anti-tank duelist'],
  ['dyrroth', 'Dyrroth', ['Fighter'], ['EXP', 'Jungle'], ['burst', 'pickOff'], 50.5, 8, '75% physical defense shred shreds early tanks'],
  ['freya', 'Freya', ['Fighter'], ['Jungle', 'EXP', 'Gold'], ['dps', 'sustain', 'burst'], 52.9, 24, 'Snowball shield-brawl hypercarry'],
  ['alpha', 'Alpha', ['Fighter'], ['Jungle', 'EXP'], ['dps', 'sustain', 'front'], 52.3, 27, 'Fast objective true-damage jungler'],
  ['bane', 'Bane', ['Fighter', 'Mage'], ['Jungle', 'EXP', 'Mid'], ['zone', 'burst', 'dps'], 51.4, 6, 'Deadly Catch objective & siege zoning'],
  ['hilda', 'Hilda', ['Fighter', 'Tank'], ['Roam', 'EXP'], ['front', 'sustain', 'pickOff'], 51.5, 16, 'Jungle invade harassment against assassin junglers'],
  ['masha', 'Masha', ['Fighter', 'Tank'], ['EXP', 'Roam'], ['burst', 'pickOff'], 51.3, 14, 'Three-HP-bar late-game backline deleter'],
  ['guinevere', 'Guinevere', ['Fighter'], ['EXP', 'Jungle', 'Roam'], ['pickOff', 'burst'], 51.1, 12, 'Spatial Migration knockup chain'],
  ['martis', 'Martis', ['Fighter'], ['Jungle', 'EXP'], ['front', 'sustain', 'pickOff'], 50.6, 10, 'Mortal Coil CC immunity & reset chain'],
  ['leomord', 'Leomord', ['Fighter'], ['Jungle', 'EXP'], ['dps', 'burst', 'front'], 50.7, 6, 'Mounted crit clean-up fighter'],
  ['aldous', 'Aldous', ['Fighter'], ['EXP', 'Mid'], ['burst', 'pickOff'], 49.5, 4, 'Late-game global Chase Fate vision & lock'],
  ['badang', 'Badang', ['Fighter'], ['EXP', 'Roam'], ['zone', 'burst', 'pickOff'], 50.2, 5, 'Fist Break terrain trap'],
  ['silvanna', 'Silvanna', ['Fighter'], ['EXP', 'Roam'], ['pickOff', 'sustain'], 50.3, 4, 'Imperial Justice single-target cage'],
  ['sun', 'Sun', ['Fighter'], ['EXP', 'Jungle'], ['dps', 'sustain'], 51.4, 7, 'Clone split-push & objective shred'],
  ['argus', 'Argus', ['Fighter'], ['EXP'], ['dps', 'sustain'], 51.8, 9, 'Eternal Evil immortality split-pusher'],
  ['zilong', 'Zilong', ['Fighter', 'Assassin'], ['EXP'], ['pickOff', 'dps'], 49.9, 3, 'Flank pick-off & fast tower push'],
  ['alucard', 'Alucard', ['Fighter', 'Assassin'], ['Jungle'], ['burst', 'sustain'], 50.8, 5, 'Lifesteal snowball skirmisher'],
  ['balmond', 'Balmond', ['Fighter'], ['Jungle', 'EXP'], ['front', 'sustain'], 49.7, 4, 'Lethal Counter objective secure'],
  ['roger', 'Roger', ['Fighter', 'Marksman'], ['Jungle', 'Gold'], ['dps', 'pickOff', 'burst'], 52.2, 31, 'Hybrid Gold/Jungle flex tempo carry'],
  ['aulus', 'Aulus', ['Fighter'], ['Jungle'], ['dps', 'sustain'], 51.0, 5, 'Late-game lvl 12 melee DPS scaler'],
  ['yin', 'Yin', ['Fighter', 'Assassin'], ['Jungle', 'EXP'], ['pickOff', 'burst'], 49.8, 12, 'My Turn 1v1 domain isolation'],
  ['julian', 'Julian', ['Fighter', 'Mage'], ['Jungle', 'Mid', 'EXP'], ['burst', 'sustain', 'pickOff'], 52.8, 42, 'Lvl-3 power spike triple-lane magic flex'],
  ['suyou', 'Suyou', ['Assassin', 'Fighter'], ['Jungle', 'EXP'], ['burst', 'pickOff', 'sustain'], 53.7, 66, 'Tap/hold dual-form assassin-bruiser flex'],

  // Assassins
  ['fanny', 'Fanny', ['Assassin'], ['Jungle'], ['burst', 'pickOff'], 52.4, 74, 'Cable mobility map control; requires hard CC/Khufra answer'],
  ['ling', 'Ling', ['Assassin'], ['Jungle'], ['burst', 'pickOff'], 52.3, 56, 'Wall macro split & backline Tempest of Blades'],
  ['hayabusa', 'Hayabusa', ['Assassin'], ['Jungle'], ['burst', 'pickOff'], 52.0, 62, 'Safe Shadow Kill single-target execution'],
  ['nolan', 'Nolan', ['Assassin'], ['Jungle'], ['burst', 'pickOff'], 51.9, 45, 'Built-in Purify Fracture burst & fast clear'],
  ['joy', 'Joy', ['Assassin'], ['Jungle', 'EXP', 'Mid'], ['burst', 'dps'], 52.6, 39, 'Rhythmic backline dive flex'],
  ['lancelot', 'Lancelot', ['Assassin'], ['Jungle'], ['burst', 'pickOff'], 50.4, 14, 'Iframe mobility & Thorned Rose objective steal'],
  ['gusion', 'Gusion', ['Assassin'], ['Jungle', 'Mid'], ['burst', 'pickOff'], 50.6, 12, 'Single-target magic combo assassin'],
  ['aamon', 'Aamon', ['Assassin'], ['Jungle'], ['burst', 'pickOff'], 51.3, 13, 'Camouflage shard execution'],
  ['helcurt', 'Helcurt', ['Assassin'], ['Roam', 'Jungle'], ['pickOff', 'burst'], 51.7, 29, 'Dark Night Falls global map blackout roam/jungle flex'],
  ['saber', 'Saber', ['Assassin'], ['Jungle', 'Roam'], ['pickOff', 'burst'], 50.9, 21, 'Triple Sweep point-and-click assassin counter'],
  ['natalia', 'Natalia', ['Assassin'], ['Roam', 'Jungle'], ['pickOff', 'burst'], 50.5, 14, 'Conceal vision scout & backline silence'],
  ['karina', 'Karina', ['Assassin'], ['Jungle'], ['burst', 'dps'], 50.4, 6, 'Basic-attack immunity & true-damage reset'],
  ['hanzo', 'Hanzo', ['Assassin'], ['Jungle'], ['pickOff', 'dps'], 50.8, 11, 'Long-range demon tether backline pressure'],
  ['selena', 'Selena', ['Assassin', 'Mage'], ['Roam', 'Mid'], ['pickOff', 'burst'], 50.1, 9, 'Abyssal Arrow long-range stun & trap vision'],
  ['harley', 'Harley', ['Assassin', 'Mage'], ['Jungle', 'Mid'], ['burst', 'pickOff'], 50.7, 10, 'Deadly Magic ring single-target pop'],
  ['yi-sun-shin', 'Yi Sun-shin', ['Assassin', 'Marksman'], ['Jungle'], ['dps', 'zone'], 51.2, 13, 'Mountain Shocker global map reveal & hypercarry scaling'],

  // Mages & Mid Laners
  ['zhuxin', 'Zhuxin', ['Mage'], ['Mid', 'Roam'], ['zone', 'sustain', 'pickOff'], 54.2, 78, 'Lantern Flare airborne zone control dominates choke points'],
  ['valentina', 'Valentina', ['Mage'], ['Mid', 'EXP'], ['zone', 'burst', 'sustain'], 51.6, 37, 'I Am You steals high-impact enemy teamfight ultimates'],
  ['yve', 'Yve', ['Mage'], ['Mid'], ['zone', 'dps'], 51.5, 19, 'Real World Manipulation massive slow zone'],
  ['pharsa', 'Pharsa', ['Mage'], ['Mid'], ['zone', 'burst'], 51.4, 18, 'Feathered Air Strike high-ground zone & fast bird rotation'],
  ['novaria', 'Novaria', ['Mage'], ['Mid', 'Roam'], ['zone', 'pickOff'], 51.1, 25, 'Astral Recall vision & long-range snipe'],
  ['xavier', 'Xavier', ['Mage'], ['Mid'], ['zone', 'burst', 'dps'], 51.7, 20, 'Immobilize root field & global Dawning Light'],
  ['luo-yi', 'Luo Yi', ['Mage'], ['Mid'], ['zone', 'burst', 'pickOff'], 52.3, 34, 'Yin-Yang reaction punishes clumped sustain comps + Diversion macro'],
  ['vexana', 'Vexana', ['Mage'], ['Mid', 'Roam'], ['zone', 'burst', 'front'], 52.5, 28, 'Eternal Guard summon acts as extra frontline + AoE knockup'],
  ['aurora', 'Aurora', ['Mage'], ['Mid', 'Roam'], ['zone', 'burst', 'pickOff'], 52.9, 41, 'Revamped AoE freeze zone & passive self-freeze survival'],
  ['lunox', 'Lunox', ['Mage'], ['Mid', 'Gold', 'Jungle'], ['dps', 'burst'], 51.8, 22, 'Chaos %HP magic penetration shreds multi-tank drafts'],
  ['harith', 'Harith', ['Mage'], ['Gold', 'Mid', 'Jungle'], ['dps', 'sustain', 'zone'], 53.4, 52, 'Zaman Force shield-dash DPS triple-lane flex'],
  ['lilya', 'Lylia', ['Mage'], ['Mid'], ['zone', 'dps', 'sustain'], 51.9, 17, 'Anti-dive Black Shoes reset & early lane priority'],
  ['cecilion', 'Cecilion', ['Mage'], ['Mid'], ['dps', 'burst', 'zone'], 52.4, 21, 'Infinite mana stack late-game high-ground defense'],
  ['valir', 'Valir', ['Mage'], ['Mid', 'Roam'], ['zone', 'sustain'], 50.8, 12, 'Vengeance Flame knockback counters slow melee frontliners'],
  ['kadita', 'Kadita', ['Mage', 'Assassin'], ['Mid', 'Roam'], ['burst', 'pickOff'], 51.5, 14, 'Rough Waves untargetable bush burst'],
  ['kagura', 'Kagura', ['Mage'], ['Mid'], ['burst', 'pickOff', 'zone'], 51.2, 15, 'Built-in umbrella purify & backline burst'],
  ['odette', 'Odette', ['Mage'], ['Mid'], ['zone', 'burst'], 51.6, 10, 'Swan Song huge AoE magic zone'],
  ['change', "Chang'e", ['Mage'], ['Mid'], ['zone', 'dps'], 51.3, 9, 'Meteor Shower buff-steal & wave clear; countered by Lolita'],
  ['gord', 'Gord', ['Mage'], ['Mid'], ['zone', 'dps'], 51.0, 6, 'True-damage stun + laser waveclear'],
  ['vale', 'Vale', ['Mage'], ['Mid'], ['zone', 'burst'], 50.7, 7, 'Windstorm AoE pull & burst'],
  ['eudora', 'Eudora', ['Mage'], ['Mid'], ['burst', 'pickOff'], 50.3, 8, 'Instant single-target lightning lock'],
  ['nana', 'Nana', ['Mage'], ['Mid'], ['zone', 'burst'], 51.8, 16, 'Molina polymorph zone denial'],
  ['cyclops', 'Cyclops', ['Mage'], ['Mid', 'Jungle'], ['dps', 'pickOff'], 50.9, 5, 'Low-cooldown Star Power Lockdown'],
  ['zhask', 'Zhask', ['Mage'], ['Mid', 'Gold'], ['zone', 'dps'], 52.0, 23, 'Nightmaric Spawn turret/objective zone'],
  ['alice', 'Alice', ['Mage', 'Tank'], ['Jungle', 'EXP', 'Mid'], ['front', 'sustain', 'dps'], 51.7, 18, 'Drain-tank scaling raid boss'],

  // Marksmen & Gold Laners
  ['claude', 'Claude', ['Marksman'], ['Gold'], ['dps', 'zone'], 51.5, 24, 'Blazing Duet AoE backline dive + Battle Mirror mobility'],
  ['karrie', 'Karrie', ['Marksman'], ['Gold'], ['dps'], 51.6, 20, 'Lightwheel Mark %max-HP true damage melts tanks'],
  ['moskov', 'Moskov', ['Marksman'], ['Gold'], ['dps', 'pickOff'], 52.1, 33, 'Spear of Destruction global teleport & wall stun'],
  ['beatrix', 'Beatrix', ['Marksman'], ['Gold', 'Mid'], ['dps', 'burst', 'zone'], 51.2, 16, '4-weapon versatility covers waveclear, snipe & DPS'],
  ['brody', 'Brody', ['Marksman'], ['Gold'], ['burst', 'pickOff'], 51.4, 15, 'Lane bully burst marksman that builds defensive items'],
  ['clint', 'Clint', ['Marksman'], ['Gold'], ['burst', 'dps'], 51.3, 10, 'Strong lane poke & mid-game crit spike'],
  ['bruno', 'Bruno', ['Marksman'], ['Gold'], ['dps', 'burst'], 51.7, 19, 'High early-to-late crit ball DPS'],
  ['melissa', 'Melissa', ['Marksman'], ['Gold'], ['dps', 'zone'], 51.8, 17, 'Go Away anti-melee barrier denies dive fighters/assassins'],
  ['ixia', 'Ixia', ['Marksman'], ['Gold'], ['dps', 'zone'], 51.9, 15, 'Full Barrage wide cone teamfight zone DPS'],
  ['wanwan', 'Wanwan', ['Marksman'], ['Gold'], ['dps', 'pickOff'], 51.1, 26, 'Needles in Flowers built-in cleanse + untargetable Crossbow'],
  ['natan', 'Natan', ['Marksman'], ['Gold', 'Jungle'], ['dps', 'burst'], 52.3, 21, 'Magic-damage marksman balances full-physical drafts'],
  ['granger', 'Granger', ['Marksman'], ['Jungle', 'Gold'], ['burst', 'dps', 'zone'], 52.6, 35, 'Long-range Rhapsody/Death Sonata poke & execute'],
  ['irithel', 'Irithel', ['Marksman'], ['Gold'], ['dps'], 51.2, 7, 'Kiting while moving + AoE Heavy Crossbow'],
  ['lesley', 'Lesley', ['Marksman', 'Assassin'], ['Gold'], ['burst', 'dps'], 50.9, 9, 'True-damage crit poke outranges short-range marksmen'],
  ['miya', 'Miya', ['Marksman'], ['Gold'], ['dps', 'pickOff'], 51.4, 11, 'Hidden Moonlight cleanse & flank late-game wipe'],
  ['layla', 'Layla', ['Marksman'], ['Gold'], ['dps'], 51.0, 6, 'Maximum late-game range turret/teamfight DPS; zero mobility'],
  ['hanabi', 'Hanabi', ['Marksman'], ['Gold'], ['dps', 'zone'], 51.1, 8, 'CC-immune while shielded; bounces punish clumped frontlines'],
  ['popol-and-kupa', 'Popol and Kupa', ['Marksman'], ['Gold', 'Jungle', 'Roam'], ['zone', 'pickOff', 'dps'], 51.6, 13, 'Trap vision control & fast turret push'],
  ['kimmy', 'Kimmy', ['Marksman', 'Mage'], ['Gold', 'Mid', 'Jungle'], ['dps', 'zone'], 50.3, 4, 'Continuous hybrid magic tether DPS'],
];

export function inferDefaultTraits(roles: HeroRole[], lanes: Lane[]): CompTrait[] {
  const set = new Set<CompTrait>();
  if (roles.includes('Tank')) {
    set.add('front');
    set.add('zone');
  }
  if (roles.includes('Support')) {
    set.add('sustain');
  }
  if (roles.includes('Marksman')) {
    set.add('dps');
  }
  if (roles.includes('Assassin')) {
    set.add('burst');
    set.add('pickOff');
  }
  if (roles.includes('Mage')) {
    set.add('zone');
    set.add('burst');
  }
  if (roles.includes('Fighter')) {
    set.add('front');
    set.add('sustain');
  }
  if (lanes.includes('Roam') && !set.has('sustain')) {
    set.add('pickOff');
  }
  return Array.from(set);
}

export const SEED_HEROES: HeroRecord[] = RAW_HERO_SEEDS.map(
  ([slug, name, roles, lanes, traits, winRate = 51.0, banRate = 10, globalNote = ''], index) => {
    const normalizedSlug = slug === 'akash' ? 'akai' : slug === 'lilya' ? 'lylia' : slug;
    return {
      id: index + 1,
      slug: normalizedSlug,
      name,
      roles,
      lanes,
      portraitUrl: `/assets/heroes/${normalizedSlug}.png`,
      traits,
      globalNote,
      winRate,
      banRate,
    };
  }
);

export const SEED_COUNTERS: CounterEdge[] = [
  // Anti-Dash / Anti-Assassin Counters
  { heroSlug: 'fanny', counterHeroSlug: 'khufra', score: 5.4, source: 'mlbbdex', note: 'Bouncing Ball interrupts cables' },
  { heroSlug: 'fanny', counterHeroSlug: 'franco', score: 4.9, source: 'mlbbdex', note: 'Suppression bypasses purify/cables' },
  { heroSlug: 'fanny', counterHeroSlug: 'minsitthar', score: 4.5, source: 'mlbbdex', note: 'King Calling disables cable flight' },
  { heroSlug: 'fanny', counterHeroSlug: 'saber', score: 4.3, source: 'mlbbdex', note: 'Point-and-click Triple Sweep' },
  { heroSlug: 'fanny', counterHeroSlug: 'kaja', score: 4.4, source: 'mlbbdex', note: 'Divine Judgment suppression' },

  { heroSlug: 'ling', counterHeroSlug: 'khufra', score: 4.7, source: 'mlbbdex', note: 'Blocks wall jump landings' },
  { heroSlug: 'ling', counterHeroSlug: 'minsitthar', score: 4.8, source: 'mlbbdex', note: 'Grounds Finch Poise & Tempest' },
  { heroSlug: 'ling', counterHeroSlug: 'kaja', score: 4.6, source: 'mlbbdex', note: 'Suppression punishes dive' },
  { heroSlug: 'ling', counterHeroSlug: 'saber', score: 4.2, source: 'mlbbdex', note: 'Instant air lockdown' },
  { heroSlug: 'ling', counterHeroSlug: 'hilda', score: 3.9, source: 'mlbbdex', note: 'Invades purple buff lvl 1' },

  { heroSlug: 'joy', counterHeroSlug: 'minsitthar', score: 5.2, source: 'mlbbdex', note: 'Stops all beat dashes inside field' },
  { heroSlug: 'joy', counterHeroSlug: 'phoveus', score: 4.8, source: 'mlbbdex', note: 'Every Joy dash fuels Phoveus slam' },
  { heroSlug: 'joy', counterHeroSlug: 'franco', score: 4.4, source: 'mlbbdex', note: 'Suppression stops Electrifying Beats' },

  { heroSlug: 'hayabusa', counterHeroSlug: 'khufra', score: 3.8, source: 'mlbbdex', note: 'Tracks Quad Shadow return' },
  { heroSlug: 'hayabusa', counterHeroSlug: 'franco', score: 4.3, source: 'mlbbdex', note: 'Locks before Shadow Kill' },
  { heroSlug: 'hayabusa', counterHeroSlug: 'melissa', score: 3.7, source: 'mlbbdex', note: 'Go Away barrier + Wind of Nature timing' },

  { heroSlug: 'suyou', counterHeroSlug: 'phoveus', score: 4.3, source: 'mlbbdex', note: 'Punishes frequent mobility casts' },
  { heroSlug: 'suyou', counterHeroSlug: 'minsitthar', score: 4.4, source: 'mlbbdex', note: 'Disables dash escape' },

  { heroSlug: 'harith', counterHeroSlug: 'minsitthar', score: 5.3, source: 'mlbbdex', note: 'Completely shuts down Chrono Dash' },
  { heroSlug: 'harith', counterHeroSlug: 'esmeralda', score: 5.0, source: 'mlbbdex', note: 'Steals Chrono Dash shields' },
  { heroSlug: 'harith', counterHeroSlug: 'phoveus', score: 4.9, source: 'mlbbdex', note: 'Endless slams off Zaman Force dashes' },

  { heroSlug: 'wanwan', counterHeroSlug: 'phoveus', score: 5.6, source: 'mlbbdex', note: 'Passive hops trigger nonstop Phoveus jumps' },
  { heroSlug: 'wanwan', counterHeroSlug: 'khufra', score: 4.7, source: 'mlbbdex', note: 'Bouncing Ball cancels passive hops' },
  { heroSlug: 'wanwan', counterHeroSlug: 'minsitthar', score: 4.9, source: 'mlbbdex', note: 'Grounds passive dashes' },

  { heroSlug: 'benedetta', counterHeroSlug: 'phoveus', score: 5.1, source: 'mlbbdex', note: 'Passive sword dashes feed Phoveus' },
  { heroSlug: 'benedetta', counterHeroSlug: 'minsitthar', score: 4.6, source: 'mlbbdex', note: 'Locks passive dash inside ultimate' },

  // Anti-Tank / Anti-Engage Counters
  { heroSlug: 'tigreal', counterHeroSlug: 'diggie', score: 5.8, source: 'mlbbdex', note: 'Time Journey nullifies Implosion' },
  { heroSlug: 'tigreal', counterHeroSlug: 'valentina', score: 4.3, source: 'mlbbdex', note: 'Copies Implosion counter-engage' },
  { heroSlug: 'tigreal', counterHeroSlug: 'valir', score: 4.2, source: 'mlbbdex', note: 'Built-in purify & pushback' },

  { heroSlug: 'atlas', counterHeroSlug: 'diggie', score: 6.1, source: 'mlbbdex', note: 'Hardest counter in MLBB: cleanses Fatal Links' },
  { heroSlug: 'atlas', counterHeroSlug: 'valentina', score: 4.4, source: 'mlbbdex', note: 'Copies Fatal Links' },

  { heroSlug: 'minotaur', counterHeroSlug: 'diggie', score: 4.8, source: 'mlbbdex', note: 'Cleanses Minoan Fury knockup chain' },
  { heroSlug: 'khufra', counterHeroSlug: 'diggie', score: 4.5, source: 'mlbbdex', note: 'Cleanses Tyrant Rage wall slam' },

  { heroSlug: 'hylos', counterHeroSlug: 'karrie', score: 5.2, source: 'mlbbdex', note: '%HP true damage melts Hylos HP pool' },
  { heroSlug: 'hylos', counterHeroSlug: 'cici', score: 4.6, source: 'mlbbdex', note: 'Kites and shreds %HP safely' },
  { heroSlug: 'hylos', counterHeroSlug: 'valir', score: 4.4, source: 'mlbbdex', note: 'Keeps Glorious Pathway pushed back' },
  { heroSlug: 'hylos', counterHeroSlug: 'lunox', score: 4.7, source: 'mlbbdex', note: 'Chaos penetration shreds tank frontline' },

  { heroSlug: 'fredrinn', counterHeroSlug: 'karrie', score: 4.9, source: 'mlbbdex', note: 'True damage shreds gray HP tanking' },
  { heroSlug: 'fredrinn', counterHeroSlug: 'lunox', score: 4.6, source: 'mlbbdex', note: 'Bursts before Appraiser Wrath swing' },
  { heroSlug: 'fredrinn', counterHeroSlug: 'valir', score: 4.3, source: 'mlbbdex', note: 'Kites immobile tank jungler' },
  { heroSlug: 'fredrinn', counterHeroSlug: 'baxia', score: 3.9, source: 'mlbbdex', note: 'Reduces crystal HP healing' },

  { heroSlug: 'barats', counterHeroSlug: 'karrie', score: 5.0, source: 'mlbbdex', note: 'Melts Big Guy stacks rapidly' },
  { heroSlug: 'barats', counterHeroSlug: 'cici', score: 4.5, source: 'mlbbdex', note: 'Out-maneuvers & shreds %HP' },

  // Anti-Sustain / Anti-Shield / Anti-Projectile
  { heroSlug: 'estes', counterHeroSlug: 'luo-yi', score: 5.5, source: 'mlbbdex', note: 'Yin-Yang reaction obliterates 5-man Estes clumps' },
  { heroSlug: 'estes', counterHeroSlug: 'baxia', score: 4.8, source: 'mlbbdex', note: 'Stacks passive + Dominance anti-heal' },
  { heroSlug: 'estes', counterHeroSlug: 'atlas', score: 4.4, source: 'mlbbdex', note: 'Punishes tight grouping around Moonlight Immersion' },

  { heroSlug: 'faramis', counterHeroSlug: 'valentina', score: 5.4, source: 'mlbbdex', note: 'Steals Cult Altar to match teamfight extra lives' },

  { heroSlug: 'mathilda', counterHeroSlug: 'esmeralda', score: 4.3, source: 'mlbbdex', note: 'Feeds off Guiding Wind team shields' },
  { heroSlug: 'mathilda', counterHeroSlug: 'minsitthar', score: 4.2, source: 'mlbbdex', note: 'Blocks Guiding Wind free-dash rescue' },

  { heroSlug: 'angela', counterHeroSlug: 'esmeralda', score: 4.7, source: 'mlbbdex', note: 'Converts Heartguard huge shield into Esmeralda HP' },

  { heroSlug: 'change', counterHeroSlug: 'lolita', score: 6.0, source: 'mlbbdex', note: 'Reflects entire Meteor Shower back at enemy team' },
  { heroSlug: 'moskov', counterHeroSlug: 'lolita', score: 4.5, source: 'mlbbdex', note: 'Blocks piercing spears & ultimate' },
  { heroSlug: 'claude', counterHeroSlug: 'lolita', score: 4.3, source: 'mlbbdex', note: 'Blocks Blazing Duet projectiles' },
  { heroSlug: 'claude', counterHeroSlug: 'belerick', score: 4.8, source: 'mlbbdex', note: 'Blazing Duet triggers nonstop Belerick thorns' },
  { heroSlug: 'granger', counterHeroSlug: 'lolita', score: 4.7, source: 'mlbbdex', note: 'Reflects Rhapsody & Death Sonata bullets' },
  { heroSlug: 'kimmy', counterHeroSlug: 'lolita', score: 5.1, source: 'mlbbdex', note: 'Reflects rapid spray stream' },

  // Anti-Artillery Mage Dive Counters
  { heroSlug: 'pharsa', counterHeroSlug: 'yu-zhong', score: 4.8, source: 'mlbbdex', note: 'Black Dragon Form flies straight onto Feathered Air Strike' },
  { heroSlug: 'pharsa', counterHeroSlug: 'kadita', score: 4.4, source: 'mlbbdex', note: 'Dives immobile channeling mage' },
  { heroSlug: 'pharsa', counterHeroSlug: 'chou', score: 4.2, source: 'mlbbdex', note: 'Interrupts ultimate channel from flank' },

  { heroSlug: 'yve', counterHeroSlug: 'yu-zhong', score: 4.9, source: 'mlbbdex', note: 'CC-immune dragon dive breaks Real World Manipulation' },
  { heroSlug: 'yve', counterHeroSlug: 'ling', score: 4.5, source: 'mlbbdex', note: 'Flanks over walls directly onto stationary Yve' },

  { heroSlug: 'zhuxin', counterHeroSlug: 'ling', score: 4.4, source: 'mlbbdex', note: 'Bypasses front-to-back lantern zone via walls' },
  { heroSlug: 'zhuxin', counterHeroSlug: 'hayabusa', score: 4.3, source: 'mlbbdex', note: 'Untargetable Shadow Kill bypasses lantern pull' },
  { heroSlug: 'zhuxin', counterHeroSlug: 'yu-zhong', score: 4.2, source: 'mlbbdex', note: 'CC-immune Dragon dive ignores airborne lantern' },

  { heroSlug: 'chip', counterHeroSlug: 'luo-yi', score: 4.7, source: 'mlbbdex', note: 'Punishes enemies exiting Chip portal together' },
  { heroSlug: 'chip', counterHeroSlug: 'tigreal', score: 4.3, source: 'mlbbdex', note: 'Counter-engages portal exit clump' },
];
