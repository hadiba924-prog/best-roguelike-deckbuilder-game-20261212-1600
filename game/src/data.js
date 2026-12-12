// Keeper of the Last Light — all content data: cards, storm-spirits, relics, events.
// Original names and numbers, tuned so a run is winnable but never safe:
// starter damage 6 / block 5 against 3 energy, enemy intents telegraphed.

export const CARD_TYPES = { attack: 'Attack', skill: 'Skill', power: 'Power', curse: 'Curse' };

// fx keys understood by the engine:
// dmg, hits, aoe, block, draw, energy, poison (Salt Rot), burn (Lampfire),
// str, weak, vuln, heal, gold, selfDmg, exhaust, retainBlock, thorns, maxHp
export const CARDS = [
  // ---- starter ----
  { id: 'jab', name: 'Lantern Jab', cost: 1, type: 'attack', rarity: 'starter', glyph: '✦', hue: 42,
    text: 'Deal 6 damage.', fx: { dmg: 6 }, upText: 'Deal 9 damage.', up: { dmg: 9 } },
  { id: 'guard', name: 'Oilskin Guard', cost: 1, type: 'skill', rarity: 'starter', glyph: '⛨', hue: 205,
    text: 'Gain 5 Block.', fx: { block: 5 }, upText: 'Gain 8 Block.', up: { block: 8 } },
  { id: 'wick', name: 'Trim the Wick', cost: 0, type: 'skill', rarity: 'starter', glyph: '♨', hue: 32,
    text: 'Gain 1 Energy. Draw 1 card. Exhaust.', fx: { energy: 1, draw: 1, exhaust: true },
    upText: 'Gain 1 Energy. Draw 2 cards. Exhaust.', up: { energy: 1, draw: 2, exhaust: true } },
  { id: 'sodden', name: 'Sodden Regret', cost: 1, type: 'curse', rarity: 'curse', glyph: '☂', hue: 265,
    text: 'Unplayable. The rain remembers you.', fx: { unplayable: true } },

  // ---- common ----
  { id: 'harpoon', name: 'Brass Harpoon', cost: 1, type: 'attack', rarity: 'common', glyph: '⚓', hue: 190,
    text: 'Deal 8 damage.', fx: { dmg: 8 }, upText: 'Deal 11 damage.', up: { dmg: 11 } },
  { id: 'flare', name: 'Signal Flare', cost: 1, type: 'attack', rarity: 'common', glyph: '☀', hue: 18,
    text: 'Deal 5 damage. Apply 2 Burn.', fx: { dmg: 5, burn: 2 },
    upText: 'Deal 7 damage. Apply 3 Burn.', up: { dmg: 7, burn: 3 } },
  { id: 'salt', name: 'Handful of Salt', cost: 1, type: 'skill', rarity: 'common', glyph: '❄', hue: 150,
    text: 'Apply 4 Salt Rot (poison).', fx: { poison: 4 }, upText: 'Apply 6 Salt Rot.', up: { poison: 6 } },
  { id: 'brace', name: 'Brace the Door', cost: 1, type: 'skill', rarity: 'common', glyph: '▦', hue: 215,
    text: 'Gain 8 Block.', fx: { block: 8 }, upText: 'Gain 11 Block.', up: { block: 11 } },
  { id: 'rope', name: 'Rope Trick', cost: 1, type: 'attack', rarity: 'common', glyph: '∞', hue: 95,
    text: 'Deal 4 damage twice.', fx: { dmg: 4, hits: 2 }, upText: 'Deal 6 damage twice.', up: { dmg: 6, hits: 2 } },
  { id: 'gust', name: 'Borrowed Gust', cost: 0, type: 'skill', rarity: 'common', glyph: '≋', hue: 175,
    text: 'Draw 2 cards. Exhaust.', fx: { draw: 2, exhaust: true },
    upText: 'Draw 3 cards. Exhaust.', up: { draw: 3, exhaust: true } },
  { id: 'foghorn', name: 'Foghorn Blast', cost: 1, type: 'skill', rarity: 'common', glyph: '♪', hue: 255,
    text: 'Apply 2 Weak to ALL enemies.', fx: { weak: 2, aoe: true },
    upText: 'Apply 3 Weak to ALL enemies.', up: { weak: 3, aoe: true } },
  { id: 'tidepool', name: 'Tidepool Draught', cost: 1, type: 'skill', rarity: 'common', glyph: '⚗', hue: 160,
    text: 'Heal 5 HP. Exhaust.', fx: { heal: 5, exhaust: true },
    upText: 'Heal 8 HP. Exhaust.', up: { heal: 8, exhaust: true } },
  { id: 'gullcry', name: 'Gull-Cry Taunt', cost: 0, type: 'skill', rarity: 'common', glyph: '⌒', hue: 55,
    text: 'Apply 1 Vulnerable.', fx: { vuln: 1 }, upText: 'Apply 2 Vulnerable.', up: { vuln: 2 } },
  { id: 'oil', name: 'Spare Lamp Oil', cost: 1, type: 'skill', rarity: 'common', glyph: '🫙', hue: 38,
    text: 'Gain 2 Energy. Exhaust.', fx: { energy: 2, exhaust: true },
    upText: 'Gain 2 Energy. Draw 1. Exhaust.', up: { energy: 2, draw: 1, exhaust: true } },

  // ---- uncommon ----
  { id: 'lens', name: 'Fresnel Focus', cost: 2, type: 'attack', rarity: 'uncommon', glyph: '◎', hue: 45,
    text: 'Deal 14 damage. Apply 2 Vulnerable.', fx: { dmg: 14, vuln: 2 },
    upText: 'Deal 18 damage. Apply 3 Vulnerable.', up: { dmg: 18, vuln: 3 } },
  { id: 'sweep', name: 'Beam Sweep', cost: 2, type: 'attack', rarity: 'uncommon', glyph: '➤', hue: 48,
    text: 'Deal 9 damage to ALL enemies.', fx: { dmg: 9, aoe: true },
    upText: 'Deal 12 damage to ALL enemies.', up: { dmg: 12, aoe: true } },
  { id: 'shutters', name: 'Iron Shutters', cost: 2, type: 'skill', rarity: 'uncommon', glyph: '▤', hue: 220,
    text: 'Gain 14 Block.', fx: { block: 14 }, upText: 'Gain 18 Block.', up: { block: 18 } },
  { id: 'wickup', name: 'Wick Turned High', cost: 1, type: 'power', rarity: 'uncommon', glyph: '♜', hue: 28,
    text: 'Gain 2 Strength.', fx: { str: 2 }, upText: 'Gain 3 Strength.', up: { str: 3 } },
  { id: 'barnacles', name: 'Barnacle Coat', cost: 1, type: 'power', rarity: 'uncommon', glyph: '✿', hue: 130,
    text: 'Gain 3 Thorns: attackers take 3.', fx: { thorns: 3 }, upText: 'Gain 5 Thorns.', up: { thorns: 5 } },
  { id: 'undertow', name: 'Undertow', cost: 1, type: 'attack', rarity: 'uncommon', glyph: '↺', hue: 195,
    text: 'Deal 7 damage. Apply 3 Salt Rot.', fx: { dmg: 7, poison: 3 },
    upText: 'Deal 9 damage. Apply 5 Salt Rot.', up: { dmg: 9, poison: 5 } },
  { id: 'secondwind', name: 'Second Wind', cost: 1, type: 'skill', rarity: 'uncommon', glyph: '❧', hue: 120,
    text: 'Gain 6 Block. Draw 2 cards.', fx: { block: 6, draw: 2 },
    upText: 'Gain 9 Block. Draw 2 cards.', up: { block: 9, draw: 2 } },
  { id: 'bellrope', name: 'Bell-Rope Yank', cost: 2, type: 'attack', rarity: 'uncommon', glyph: '🔔', hue: 50,
    text: 'Deal 11 damage. Gain 6 Block.', fx: { dmg: 11, block: 6 },
    upText: 'Deal 15 damage. Gain 8 Block.', up: { dmg: 15, block: 8 } },
  { id: 'stormglass', name: 'Read the Storm Glass', cost: 1, type: 'skill', rarity: 'uncommon', glyph: '⌛', hue: 240,
    text: 'Draw 3 cards. Lose 2 HP.', fx: { draw: 3, selfDmg: 2 },
    upText: 'Draw 3 cards.', up: { draw: 3 } },
  { id: 'keepflame', name: 'Keep the Flame', cost: 1, type: 'power', rarity: 'uncommon', glyph: '♨', hue: 22,
    text: 'Your Block no longer expires.', fx: { retainBlock: true },
    upText: 'Your Block no longer expires. Gain 6 Block.', up: { retainBlock: true, block: 6 } },

  // ---- rare ----
  { id: 'dawn', name: 'First Light', cost: 3, type: 'attack', rarity: 'rare', glyph: '☀', hue: 52,
    text: 'Deal 26 damage to ALL enemies.', fx: { dmg: 26, aoe: true },
    upText: 'Deal 34 damage to ALL enemies.', up: { dmg: 34, aoe: true } },
  { id: 'heart', name: 'Heart of the Lamp', cost: 2, type: 'power', rarity: 'rare', glyph: '♥', hue: 8,
    text: 'Gain 3 Strength. Heal 6 HP.', fx: { str: 3, heal: 6 },
    upText: 'Gain 4 Strength. Heal 10 HP.', up: { str: 4, heal: 10 } },
  { id: 'maelstrom', name: 'Pocket Maelstrom', cost: 2, type: 'attack', rarity: 'rare', glyph: '✺', hue: 200,
    text: 'Deal 5 damage 4 times.', fx: { dmg: 5, hits: 4 }, upText: 'Deal 7 damage 4 times.', up: { dmg: 7, hits: 4 } },
  { id: 'aegis', name: 'Aegis of the Reef', cost: 2, type: 'skill', rarity: 'rare', glyph: '⛨', hue: 210,
    text: 'Gain 20 Block. Draw 1 card.', fx: { block: 20, draw: 1 },
    upText: 'Gain 26 Block. Draw 2 cards.', up: { block: 26, draw: 2 } },
  { id: 'phoenixoil', name: 'Phoenix Oil', cost: 1, type: 'skill', rarity: 'rare', glyph: '♛', hue: 15,
    text: 'Heal 12 HP. Gain 1 Energy. Exhaust.', fx: { heal: 12, energy: 1, exhaust: true },
    upText: 'Heal 16 HP. Gain 1 Energy. Exhaust.', up: { heal: 16, energy: 1, exhaust: true } },
  { id: 'names', name: 'Speak Their Names', cost: 1, type: 'skill', rarity: 'rare', glyph: '✎', hue: 275,
    text: 'Apply 3 Weak and 3 Vulnerable to ALL.', fx: { weak: 3, vuln: 3, aoe: true },
    upText: 'Apply 4 Weak and 4 Vulnerable to ALL.', up: { weak: 4, vuln: 4, aoe: true } },
];

export const CARD_BY_ID = Object.fromEntries(CARDS.map((c) => [c.id, c]));
export const REWARD_POOL = CARDS.filter((c) => ['common', 'uncommon', 'rare'].includes(c.rarity));

// Intent kinds: attack (amt), attackMulti (amt x hits), block, buff (str), hex (weak/vuln on you), charge (next attack huge)
export const ENEMIES = [
  { id: 'wraith', name: 'Gale Wraith', art: 'wraith', hp: [29, 36], tier: 1,
    moves: [{ k: 'attack', amt: 7, w: 5 }, { k: 'hex', weak: 1, w: 2 }, { k: 'attack', amt: 11, w: 2 }] },
  { id: 'crab', name: 'Wreck Crab', art: 'crab', hp: [35, 43], tier: 1,
    moves: [{ k: 'attack', amt: 6, w: 4 }, { k: 'block', amt: 9, w: 3 }, { k: 'attack', amt: 10, w: 2 }] },
  { id: 'gull', name: 'Hollow Gull', art: 'gull', hp: [23, 28], tier: 1,
    moves: [{ k: 'attackMulti', amt: 3, hits: 3, w: 4 }, { k: 'attack', amt: 8, w: 3 }] },
  { id: 'bell', name: 'Drowned Bell', art: 'bell', hp: [43, 52], tier: 2,
    moves: [{ k: 'attack', amt: 12, w: 4 }, { k: 'buff', str: 2, w: 2 }, { k: 'hex', vuln: 1, w: 2 }] },
  { id: 'serpent', name: 'Fog Serpent', art: 'serpent', hp: [46, 55], tier: 2,
    moves: [{ k: 'attack', amt: 10, w: 4 }, { k: 'hex', weak: 2, w: 2 }, { k: 'attackMulti', amt: 5, hits: 2, w: 3 }] },
  { id: 'keeperghost', name: 'The Keeper Before', art: 'ghost', hp: [50, 60], tier: 2,
    moves: [{ k: 'attack', amt: 13, w: 4 }, { k: 'block', amt: 12, w: 2 }, { k: 'buff', str: 2, w: 2 }] },
  { id: 'herald', name: 'Herald of the Squall', art: 'herald', hp: [82, 94], tier: 3, elite: true,
    moves: [{ k: 'attack', amt: 15, w: 4 }, { k: 'attackMulti', amt: 6, hits: 3, w: 3 },
            { k: 'buff', str: 3, w: 2 }, { k: 'hex', weak: 2, vuln: 1, w: 2 }] },
  { id: 'leviathan', name: 'Reef Leviathan', art: 'leviathan', hp: [96, 108], tier: 3, elite: true,
    moves: [{ k: 'attack', amt: 17, w: 4 }, { k: 'block', amt: 16, w: 2 }, { k: 'attackMulti', amt: 8, hits: 2, w: 3 }] },
  { id: 'hurricane', name: 'THE HOLLOW HURRICANE', art: 'hurricane', hp: [148, 162], tier: 4, boss: true,
    moves: [{ k: 'attack', amt: 14, w: 4 }, { k: 'attackMulti', amt: 6, hits: 3, w: 3 },
            { k: 'charge', w: 2 }, { k: 'hex', weak: 2, vuln: 2, w: 2 }, { k: 'buff', str: 3, w: 2 }] },
];
export const ENEMY_BY_ID = Object.fromEntries(ENEMIES.map((e) => [e.id, e]));

export const RELICS = [
  { id: 'brasskey', glyph: '⚷', name: 'Brass Stair Key', text: 'Start each combat with 6 Block.' },
  { id: 'stormglass', glyph: '⌛', name: 'Storm Glass', text: 'Draw 1 extra card on turn 1.' },
  { id: 'oilcan', glyph: '🫙', name: 'Bottomless Oil Can', text: '+1 Energy on turn 1 of each combat.' },
  { id: 'saltpouch', glyph: '❄', name: 'Salt Pouch', text: 'Enemies start combat with 3 Salt Rot.' },
  { id: 'gullfeather', glyph: '⌒', name: 'White Gull Feather', text: 'Heal 4 HP after each combat.' },
  { id: 'lensshard', glyph: '◎', name: 'Lens Shard', text: 'Your first Attack each combat deals +6.' },
  { id: 'tidecoin', glyph: '◉', name: 'Tide Coin', text: 'Gain 40% more gold.' },
  { id: 'anchor', glyph: '⚓', name: 'Pocket Anchor', text: '+12 Max HP. Heal 12 now.' },
  { id: 'ember', glyph: '♨', name: 'Everlasting Ember', text: 'Start each combat with 1 Strength.' },
  { id: 'logbook', glyph: '✎', name: "Keeper's Logbook", text: 'Card rewards offer 4 choices.' },
];
export const RELIC_BY_ID = Object.fromEntries(RELICS.map((r) => [r.id, r]));

export const EVENTS = [
  { id: 'message', title: 'A Bottle on the Stairs', glyph: '✉',
    text: 'A corked bottle sits on the third stair, dry inside despite the storm. The note reads: "For the next keeper — spend it well, or not at all."',
    choices: [
      { label: 'Break the seal', desc: 'Gain 75 gold.', fx: { gold: 75 } },
      { label: 'Leave it for the next keeper', desc: 'Heal 10 HP. The light approves.', fx: { heal: 10 } },
    ] },
  { id: 'shrine', title: 'Shrine of the Drowned', glyph: '♱',
    text: 'Names are carved into the gallery rail, one for every keeper the sea took. The newest carving is still pale. It is not your name. Yet.',
    choices: [
      { label: 'Offer your blood', desc: 'Lose 8 HP. Gain a random relic.', fx: { selfDmg: 8, relic: true } },
      { label: 'Offer your prayers', desc: 'Upgrade a random card.', fx: { upgradeRandom: true } },
      { label: 'Walk on', desc: 'Nothing happens.', fx: {} },
    ] },
  { id: 'wreck', title: 'The Wreck Below', glyph: '⚓',
    text: 'At low tide the ribs of a brig show through the foam. Something glints in the hold — and something else moves between the timbers.',
    choices: [
      { label: 'Climb down and search', desc: 'Gain a rare card. Take 7 damage from the rocks.', fx: { rareCard: true, selfDmg: 7 } },
      { label: 'Salvage from the gallery', desc: 'Gain 45 gold, safely.', fx: { gold: 45 } },
    ] },
  { id: 'mirror', title: 'The Polished Lens', glyph: '◎',
    text: 'In the great lens you see yourself — older, greyer, still trimming the wick. The reflection mouths two words: "Not yet."',
    choices: [
      { label: 'Touch the glass', desc: '+6 Max HP and heal 6.', fx: { maxHp: 6, heal: 6 } },
      { label: 'Turn away', desc: 'Remove a random starter card from your deck.', fx: { removeStarter: true } },
    ] },
];

export const NODE_KINDS = {
  combat: { glyph: '⚔', label: 'Storm' },
  elite: { glyph: '♛', label: 'Elite' },
  rest: { glyph: '♨', label: 'Lamp Room' },
  shop: { glyph: '◉', label: 'Chandler' },
  event: { glyph: '✦', label: 'Omen' },
  boss: { glyph: '◉', label: 'The Eye' },
};
