// Keeper of the Last Light — pure game engine. No DOM, no timers:
// every rule (deck cycling, energy, block, intents, statuses, the branching
// stair-map) lives here so it can be unit-tested headlessly in Node.
import { CARD_BY_ID, REWARD_POOL, ENEMY_BY_ID, RELICS, EVENTS } from './data.js';

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const randInt = (rng, lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));
export function shuffle(rng, arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];

let uid = 1;
export const makeCard = (id, upgraded = false) => ({ uid: uid++, id, upgraded });
export const cardDef = (card) => CARD_BY_ID[card.id];
export const cardFx = (card) => {
  const d = cardDef(card);
  return card.upgraded && d.up ? { ...d.fx, ...d.up } : d.fx;
};
export const cardText = (card) => {
  const d = cardDef(card);
  return card.upgraded && d.upText ? d.upText : d.text;
};
export const cardName = (card) => cardDef(card).name + (card.upgraded ? '+' : '');
export const needsTarget = (card) => {
  const fx = cardFx(card);
  return !fx.aoe && (fx.dmg || fx.poison || fx.burn || fx.weak || fx.vuln);
};

// ---------------------------------------------------------------- run / map
export const MAP_ROWS = 9; // row 8 is the boss, alone at the top of the stairs
export function generateMap(rng) {
  const plan = [
    ['combat'],
    ['combat', 'event', 'combat'],
    ['shop', 'combat', 'rest'],
    ['elite', 'combat', 'event'],
    ['rest', 'combat', 'elite'],
    ['combat', 'event', 'shop'],
    ['elite', 'rest', 'combat'],
    ['rest', 'shop', 'rest'],
    ['boss'],
  ];
  const rows = plan.map((kinds, r) => {
    const shuffled = shuffle(rng, kinds);
    return shuffled.map((kind, i) => ({
      id: `${r}-${i}`, row: r, col: i, kind,
      x: kinds.length === 1 ? 0.5 : 0.2 + (0.6 * i) / (kinds.length - 1) + (rng() - 0.5) * 0.05,
      next: [], done: false,
    }));
  });
  for (let r = 0; r < rows.length - 1; r++) {
    for (const node of rows[r]) {
      const above = rows[r + 1];
      const sorted = [...above].sort((a, b) => Math.abs(a.x - node.x) - Math.abs(b.x - node.x));
      node.next = [...new Set([sorted[0].id, ...(rng() < 0.75 && sorted[1] ? [sorted[1].id] : [])])];
    }
    // guarantee every node above is reachable from somewhere below
    for (const up of rows[r + 1]) {
      if (!rows[r].some((n) => n.next.includes(up.id))) {
        const nearest = [...rows[r]].sort((a, b) => Math.abs(a.x - up.x) - Math.abs(b.x - up.x))[0];
        nearest.next.push(up.id);
      }
    }
  }
  return rows;
}

export function newRun(seed, ascension = 0) {
  const rng = mulberry32(seed);
  const deck = [
    ...Array.from({ length: 5 }, () => makeCard('jab')),
    ...Array.from({ length: 4 }, () => makeCard('guard')),
    makeCard('wick'),
  ];
  if (ascension >= 2) deck.push(makeCard('sodden'));
  return {
    seed, ascension, rng,
    hp: 78, maxHp: 78, gold: 60,
    deck, relics: [], potions: 1,
    map: generateMap(rng), at: null, floor: 0,
    kills: 0, elites: 0, cardsPlayed: 0, turns: 0, over: false, won: false,
  };
}

export function openNodes(run) {
  if (!run.at) return run.map[0];
  const here = run.map.flat().find((n) => n.id === run.at);
  return run.map.flat().filter((n) => here.next.includes(n.id));
}
export const nodeById = (run, id) => run.map.flat().find((n) => n.id === id);

// ---------------------------------------------------------------- combat
function spawnEnemy(run, id) {
  const def = ENEMY_BY_ID[id];
  const scale = 1 + run.ascension * 0.08 + run.floor * 0.02;
  const hp = Math.round(randInt(run.rng, def.hp[0], def.hp[1]) * scale);
  return {
    def, hp, maxHp: hp, block: 0, poison: 0, burn: 0, str: 0, weak: 0, vuln: 0,
    intent: null, charged: false, lastMove: null,
  };
}

export function encounterFor(run, kind) {
  const rng = run.rng;
  if (kind === 'boss') return ['hurricane'];
  if (kind === 'elite') return [pick(rng, ['herald', 'leviathan'])];
  const tier = run.floor <= 1 ? 1 : run.floor <= 4 ? pick(rng, [1, 2, 2]) : 2;
  const pool = { 1: ['wraith', 'crab', 'gull'], 2: ['bell', 'serpent', 'keeperghost', 'wraith', 'crab'] }[tier];
  const count = run.floor >= 3 && rng() < 0.38 ? 2 : 1;
  return Array.from({ length: count }, () => pick(rng, pool));
}

export function startCombat(run, kind) {
  const enemies = encounterFor(run, kind).map((id) => spawnEnemy(run, id));
  const c = {
    kind, enemies, turn: 1, energy: 3, maxEnergy: 3,
    drawPile: shuffle(run.rng, run.deck), hand: [], discard: [], exhaust: [],
    block: 0, str: 0, weak: 0, vuln: 0, thorns: 0, retainBlock: false,
    firstAttackBonus: run.relics.includes('lensshard') ? 6 : 0,
    log: [], finished: false,
  };
  if (run.relics.includes('brasskey')) c.block += 6;
  if (run.relics.includes('ember')) c.str += 1;
  if (run.relics.includes('oilcan')) c.energy += 1;
  if (run.relics.includes('saltpouch')) for (const e of enemies) e.poison += 3;
  for (const e of enemies) rollIntent(run, e);
  drawCards(run, c, 5 + (run.relics.includes('stormglass') ? 1 : 0));
  return c;
}

export function rollIntent(run, e) {
  // The charged slam is the boss's exam question: huge, but telegraphed a
  // full turn ahead so a prepared keeper can block it and feel clever.
  if (e.charged) { e.intent = { k: 'attack', amt: 26, charged: true }; return e.intent; }
  const moves = e.def.moves.filter((m) => m.k !== 'charge' || e.lastMove !== 'charge');
  const total = moves.reduce((s, m) => s + m.w, 0);
  let roll = run.rng() * total;
  for (const m of moves) { roll -= m.w; if (roll <= 0) { e.intent = { ...m }; return e.intent; } }
  e.intent = { ...moves[0] };
  return e.intent;
}

export function intentLabel(e) {
  const i = e.intent;
  if (!i) return '';
  const bonus = e.str;
  if (i.k === 'attack') return { text: `⚔ ${Math.max(0, i.amt + bonus)}`, cls: i.charged ? 'hex' : '' };
  if (i.k === 'attackMulti') return { text: `⚔ ${Math.max(0, i.amt + bonus)}×${i.hits}`, cls: '' };
  if (i.k === 'block') return { text: `⛨ ${i.amt}`, cls: 'calm' };
  if (i.k === 'buff') return { text: `▲ +${i.str} Str`, cls: 'calm' };
  if (i.k === 'charge') return { text: '◉ CHARGING…', cls: 'hex' };
  if (i.k === 'hex') return { text: '☠ Hex', cls: 'hex' };
  return { text: '?', cls: '' };
}

export function drawCards(run, c, n) {
  for (let i = 0; i < n; i++) {
    if (c.hand.length >= 10) return;
    if (!c.drawPile.length) {
      if (!c.discard.length) return;
      c.drawPile = shuffle(run.rng, c.discard);
      c.discard = [];
    }
    c.hand.push(c.drawPile.pop());
  }
}

// Damage pipeline: strength -> weak (attacker) -> vulnerable (defender) -> block.
export function dealDamage(target, raw, attacker) {
  let amt = raw + (attacker?.str || 0);
  if (attacker?.weak > 0) amt = Math.floor(amt * 0.75);
  if (target.vuln > 0) amt = Math.floor(amt * 1.5);
  amt = Math.max(0, amt);
  const blocked = Math.min(target.block || 0, amt);
  target.block = (target.block || 0) - blocked;
  const dealt = amt - blocked;
  target.hp -= dealt;
  return { dealt, blocked, total: amt };
}

const alive = (c) => c.enemies.filter((e) => e.hp > 0);

export function playCard(run, c, handIndex, targetIdx = 0) {
  const card = c.hand[handIndex];
  if (!card) return { ok: false, why: 'no card' };
  const def = cardDef(card);
  const fx = cardFx(card);
  if (fx.unplayable) return { ok: false, why: 'unplayable' };
  if (def.cost > c.energy) return { ok: false, why: 'energy' };
  const foes = alive(c);
  if (!foes.length) return { ok: false, why: 'combat over' };
  const target = foes[Math.min(targetIdx, foes.length - 1)];

  c.energy -= def.cost;
  c.hand.splice(handIndex, 1);
  run.cardsPlayed++;
  const events = [{ type: 'play', card }];
  const targets = fx.aoe ? foes : [target];

  if (fx.dmg) {
    let bonus = 0;
    if (def.type === 'attack' && c.firstAttackBonus) { bonus = c.firstAttackBonus; c.firstAttackBonus = 0; }
    for (const t of targets) {
      for (let h = 0; h < (fx.hits || 1); h++) {
        if (t.hp <= 0) break;
        const r = dealDamage(t, fx.dmg + bonus, c);
        events.push({ type: 'damage', enemy: t, ...r });
      }
    }
  }
  for (const t of targets) {
    if (fx.poison) { t.poison += fx.poison; events.push({ type: 'status', enemy: t, kind: 'poison', amt: fx.poison }); }
    if (fx.burn) { t.burn += fx.burn; events.push({ type: 'status', enemy: t, kind: 'burn', amt: fx.burn }); }
    if (fx.weak) { t.weak += fx.weak; events.push({ type: 'status', enemy: t, kind: 'weak', amt: fx.weak }); }
    if (fx.vuln) { t.vuln += fx.vuln; events.push({ type: 'status', enemy: t, kind: 'vuln', amt: fx.vuln }); }
  }
  if (fx.block) { c.block += fx.block; events.push({ type: 'block', amt: fx.block }); }
  if (fx.str) c.str += fx.str;
  if (fx.thorns) c.thorns += fx.thorns;
  if (fx.retainBlock) c.retainBlock = true;
  if (fx.energy) c.energy += fx.energy;
  if (fx.heal) { const h = Math.min(run.maxHp - run.hp, fx.heal); run.hp += h; events.push({ type: 'heal', amt: h }); }
  if (fx.gold) run.gold += fx.gold;
  if (fx.selfDmg) { run.hp -= fx.selfDmg; events.push({ type: 'selfDamage', amt: fx.selfDmg }); }
  if (fx.draw) drawCards(run, c, fx.draw);

  if (def.type === 'power' || fx.exhaust) c.exhaust.push(card);
  else c.discard.push(card);

  checkCombatEnd(run, c, events);
  return { ok: true, events };
}

export function checkCombatEnd(run, c, events = []) {
  if (c.finished) return events;
  if (alive(c).length === 0) {
    c.finished = true; c.victory = true;
    run.kills += c.enemies.length;
    // The lamp's warmth: a small heal after every victory keeps a run
    // recoverable without making rest nodes pointless.
    run.hp = Math.min(run.maxHp, run.hp + 3);
    if (c.kind === 'elite') run.elites++;
    events.push({ type: 'victory' });
  } else if (run.hp <= 0) {
    run.hp = 0; c.finished = true; c.victory = false; run.over = true;
    events.push({ type: 'defeat' });
  }
  return events;
}

// One enemy's action; returns events for the renderer to animate.
export function enemyAct(run, c, e) {
  const events = [];
  if (e.hp <= 0) return events;
  // Salt Rot and Lampfire tick at the start of the enemy's turn, ignoring block.
  if (e.poison > 0) { e.hp -= e.poison; events.push({ type: 'dot', enemy: e, kind: 'poison', amt: e.poison }); e.poison--; }
  if (e.burn > 0 && e.hp > 0) { e.hp -= e.burn; events.push({ type: 'dot', enemy: e, kind: 'burn', amt: e.burn }); e.burn--; }
  if (e.hp <= 0) { events.push({ type: 'slain', enemy: e }); return events; }

  e.block = 0;
  const i = e.intent;
  e.lastMove = i.k;
  const hero = { get hp() { return run.hp; }, set hp(v) { run.hp = v; }, block: c.block, vuln: c.vuln, str: 0, weak: 0 };
  if (i.k === 'attack' || i.k === 'attackMulti') {
    const hits = i.k === 'attackMulti' ? i.hits : 1;
    for (let h = 0; h < hits; h++) {
      hero.block = c.block;
      const r = dealDamage(hero, i.amt, e);
      c.block = hero.block;
      events.push({ type: 'heroDamage', enemy: e, ...r });
      if (c.thorns > 0 && e.hp > 0) { e.hp -= c.thorns; events.push({ type: 'thorns', enemy: e, amt: c.thorns }); }
      if (run.hp <= 0) break;
    }
    if (i.charged) e.charged = false;
  } else if (i.k === 'block') { e.block += i.amt; events.push({ type: 'enemyBlock', enemy: e, amt: i.amt }); }
  else if (i.k === 'buff') { e.str += i.str; events.push({ type: 'enemyBuff', enemy: e, amt: i.str }); }
  else if (i.k === 'charge') { e.charged = true; events.push({ type: 'charge', enemy: e }); }
  else if (i.k === 'hex') {
    if (i.weak) c.weak += i.weak;
    if (i.vuln) c.vuln += i.vuln;
    events.push({ type: 'hex', enemy: e, weak: i.weak || 0, vuln: i.vuln || 0 });
  }
  if (e.weak > 0) e.weak--;
  if (e.vuln > 0) e.vuln--;
  rollIntent(run, e);
  return events;
}

export function endPlayerTurn(run, c) {
  c.discard.push(...c.hand);
  c.hand = [];
  run.turns++;
  const events = [];
  for (const e of c.enemies) {
    events.push(...enemyAct(run, c, e));
    if (run.hp <= 0) break;
  }
  checkCombatEnd(run, c, events);
  if (!c.finished) {
    if (!c.retainBlock) c.block = 0;
    if (c.weak > 0) c.weak--;
    if (c.vuln > 0) c.vuln--;
    c.turn++;
    c.energy = c.maxEnergy;
    drawCards(run, c, 5);
    events.push({ type: 'newTurn', turn: c.turn });
  }
  return events;
}

export function usePotion(run, c) {
  if (run.potions <= 0 || c.finished) return { ok: false };
  run.potions--;
  const events = [];
  for (const e of alive(c)) {
    const r = dealDamage(e, 12, null);
    events.push({ type: 'damage', enemy: e, ...r });
  }
  checkCombatEnd(run, c, events);
  return { ok: true, events };
}

// ---------------------------------------------------------------- rewards / nodes
export function rollCardRewards(run, count) {
  const out = [];
  const seen = new Set();
  let guard = 0;
  while (out.length < count && guard++ < 200) {
    const roll = run.rng();
    const rarity = roll < 0.55 ? 'common' : roll < 0.88 ? 'uncommon' : 'rare';
    const pool = REWARD_POOL.filter((card) => card.rarity === rarity && !seen.has(card.id));
    if (!pool.length) continue;
    const chosen = pick(run.rng, pool);
    seen.add(chosen.id);
    out.push(makeCard(chosen.id));
  }
  return out;
}

export function combatRewards(run, kind) {
  let gold = kind === 'boss' ? 0 : randInt(run.rng, 18, 32) + (kind === 'elite' ? 35 : 0);
  if (run.relics.includes('tidecoin')) gold = Math.round(gold * 1.4);
  const count = run.relics.includes('logbook') ? 4 : 3;
  return {
    gold,
    cards: kind === 'boss' ? [] : rollCardRewards(run, count),
    relic: kind === 'elite' ? rollRelic(run) : null,
    potion: run.rng() < 0.35 && run.potions < 3,
  };
}

export function rollRelic(run) {
  const pool = RELICS.filter((r) => !run.relics.includes(r.id));
  return pool.length ? pick(run.rng, pool).id : null;
}
export function gainRelic(run, id) {
  if (!id || run.relics.includes(id)) return;
  run.relics.push(id);
  if (id === 'anchor') { run.maxHp += 12; run.hp = Math.min(run.maxHp, run.hp + 12); }
}

export function shopStock(run) {
  return {
    cards: rollCardRewards(run, 4).map((card) => ({
      card, price: { common: 50, uncommon: 80, rare: 150 }[cardDef(card).rarity] + randInt(run.rng, -8, 12),
    })),
    relic: (() => { const id = rollRelic(run); return id ? { id, price: 160 } : null; })(),
    removePrice: 75,
  };
}

export const rollEvent = (run) => pick(run.rng, EVENTS);

export function applyEventFx(run, fx) {
  const notes = [];
  if (fx.gold) { run.gold += fx.gold; notes.push(`+${fx.gold} gold`); }
  if (fx.heal) { const h = Math.min(run.maxHp - run.hp, fx.heal); run.hp += h; notes.push(`Healed ${h} HP`); }
  if (fx.selfDmg) { run.hp -= fx.selfDmg; notes.push(`Lost ${fx.selfDmg} HP`); }
  if (fx.maxHp) { run.maxHp += fx.maxHp; notes.push(`+${fx.maxHp} Max HP`); }
  if (fx.relic) { const id = rollRelic(run); gainRelic(run, id); notes.push(id ? 'Gained a relic' : 'No relic remained'); }
  if (fx.rareCard) {
    const rares = REWARD_POOL.filter((c) => c.rarity === 'rare');
    const card = makeCard(pick(run.rng, rares).id);
    run.deck.push(card); notes.push(`Added ${cardName(card)} to your deck`);
  }
  if (fx.upgradeRandom) {
    const pool = run.deck.filter((c) => !c.upgraded && cardDef(c).up);
    if (pool.length) { const c = pick(run.rng, pool); c.upgraded = true; notes.push(`Upgraded ${cardName(c)}`); }
  }
  if (fx.removeStarter) {
    const idx = run.deck.findIndex((c) => cardDef(c).rarity === 'starter');
    if (idx >= 0) { notes.push(`Removed ${cardName(run.deck[idx])}`); run.deck.splice(idx, 1); }
  }
  if (run.hp <= 0) { run.hp = 0; run.over = true; }
  return notes;
}

export function runScore(run) {
  return run.floor * 120 + run.kills * 45 + run.elites * 150 + run.gold
    + (run.won ? 1000 + run.hp * 8 : 0) + run.ascension * 250;
}
