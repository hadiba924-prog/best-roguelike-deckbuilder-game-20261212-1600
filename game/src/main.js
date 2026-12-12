// Keeper of the Last Light — renderer, input and screen flow.
// All rules live in engine.js; this file only draws them and listens.
import {
  newRun, startCombat, playCard, enemyAct, usePotion, drawCards, checkCombatEnd,
  openNodes, nodeById, combatRewards, gainRelic, shopStock, rollEvent, applyEventFx,
  cardDef, cardFx, cardText, cardName, needsTarget, intentLabel, makeCard, runScore,
} from './engine.js';
import { NODE_KINDS, RELIC_BY_ID } from './data.js';
import { sfx, setMuted, isMuted } from './audio.js';

const ui = document.getElementById('ui');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const SEED = Number(params.get('seed')) || (Date.now() % 2147483647);

let meta = { wins: 0, runs: 0, bestFloor: 0, ascUnlocked: 0 };
try { meta = { ...meta, ...JSON.parse(localStorage.getItem('keeperLastLightMeta') || '{}') }; } catch { /* fresh meta */ }
const saveMeta = () => { try { localStorage.setItem('keeperLastLightMeta', JSON.stringify(meta)); } catch { /* private mode */ } };

let screen = 'start';
let run = null;
let combat = null;
let reward = null;
let shop = null;
let currentEvent = null;
let eventNote = '';
let ascension = Math.min(meta.ascUnlocked, 3);
let selected = -1;      // hand index awaiting a target
let targetIdx = 0;      // index into living enemies
let busy = false;
let logLines = [];
let mapFocus = 0;
let deckView = null;    // 'deck' | 'draw' | 'discard' | null
let restMode = null;    // 'upgrade' | null
let shopRemoveMode = false;

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const living = () => (combat ? combat.enemies.filter((e) => e.hp > 0) : []);
function log(msg) { logLines = [msg, ...logLines].slice(0, 4); }

// ------------------------------------------------------------------ art (SVG)
function art(kind, size) {
  const g = (id, stops) => `<linearGradient id="${id}${kind}" x1="0" y1="0" x2="0" y2="1">${stops}</linearGradient>`;
  const defs = `<defs>${g('b', '<stop offset="0" stop-color="#3d6b8f"/><stop offset="1" stop-color="#122c44"/>')}
    ${g('w', '<stop offset="0" stop-color="#8fd0e8"/><stop offset="1" stop-color="#2a5a7d"/>')}
    ${g('a', '<stop offset="0" stop-color="#ffe9b0"/><stop offset="1" stop-color="#e8a93c"/>')}
    ${g('d', '<stop offset="0" stop-color="#4a3a5e"/><stop offset="1" stop-color="#1c1428"/>')}
    ${g('r', '<stop offset="0" stop-color="#c0392b"/><stop offset="1" stop-color="#5e1414"/>')}</defs>`;
  const eye = (x, y, r = 5, c = '#ffd98a') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"><animate attributeName="opacity" values="1;.55;1" dur="2.6s" repeatCount="indefinite"/></circle>`;
  const bodies = {
    keeper: `<path d="M70 190 L82 92 Q100 78 118 92 L130 190 Z" fill="url(#bkeeper)"/>
      <path d="M82 92 Q100 78 118 92 L122 190 L78 190 Z" fill="#0e2438" opacity=".45"/>
      <circle cx="100" cy="66" r="21" fill="#e8c39a"/>
      <path d="M74 58 Q100 34 126 58 L132 64 L68 64 Z" fill="#7a4d03"/>
      <rect x="86" y="34" width="28" height="26" rx="4" fill="#9a6206"/>
      <path d="M84 88 Q100 98 116 88 L118 104 Q100 114 82 104 Z" fill="#c0392b"/>
      ${eye(93, 66, 3, '#2a1a02')}${eye(107, 66, 3, '#2a1a02')}
      <path d="M118 104 Q146 118 150 142" stroke="#e8c39a" stroke-width="9" fill="none" stroke-linecap="round"/>
      <circle cx="152" cy="152" r="26" fill="#ffd98a" opacity=".28"/>
      <rect x="140" y="136" width="24" height="30" rx="5" fill="#3a2703" stroke="#ffd98a" stroke-width="3"/>
      <circle cx="152" cy="151" r="8" fill="#ffe9b0"/>
      <path d="M84 108 L78 186 M116 108 L122 186" stroke="#ffd98a" stroke-width="3" opacity=".5"/>`,
    wraith: `<path d="M100 22 Q146 40 142 104 L150 178 L126 156 L112 186 L98 158 L82 188 L70 156 L50 180 L58 102 Q54 40 100 22Z" fill="url(#dwraith)"/>
      <ellipse cx="100" cy="72" rx="30" ry="36" fill="#0a0f1e"/>
      ${eye(88, 70, 6)}${eye(112, 70, 6)}
      <path d="M86 96 Q100 88 114 96" stroke="#8fd0e8" stroke-width="4" fill="none" stroke-linecap="round"/>
      <path d="M58 108 Q30 126 22 152 M142 108 Q170 126 178 152" stroke="#4a3a5e" stroke-width="11" fill="none" stroke-linecap="round"/>
      <path d="M22 152 l-8 16 M30 156 l-2 18 M178 152 l8 16 M170 156 l2 18" stroke="#d7ecfa" stroke-width="4" stroke-linecap="round"/>
      <path d="M70 40 Q100 26 130 40" stroke="#8a5fc0" stroke-width="5" fill="none" opacity=".7"/>`,
    crab: `<path d="M40 150 Q34 96 100 88 Q166 96 160 150 Q100 172 40 150Z" fill="url(#rcrab)"/>
      <path d="M56 118 Q100 100 144 118 M62 138 Q100 124 138 138" stroke="#5e1414" stroke-width="5" fill="none"/>
      <circle cx="34" cy="86" r="27" fill="#a93226"/><path d="M34 62 L52 40 L58 70 Z" fill="#c0392b"/>
      <circle cx="166" cy="86" r="27" fill="#a93226"/><path d="M166 62 L148 40 L142 70 Z" fill="#c0392b"/>
      <path d="M86 92 L82 62 M114 92 L118 62" stroke="#7a1f1f" stroke-width="7"/>
      ${eye(82, 56, 8, '#fff')}${eye(118, 56, 8, '#fff')}
      <circle cx="82" cy="56" r="3.5" fill="#1a0505"/><circle cx="118" cy="56" r="3.5" fill="#1a0505"/>
      <path d="M44 156 L16 182 M66 164 L48 192 M156 156 L184 182 M134 164 L152 192" stroke="#7a1f1f" stroke-width="8" stroke-linecap="round"/>
      <path d="M100 88 L100 34 M100 44 L128 58 L100 66" stroke="#6b4d10" stroke-width="6" fill="none"/>
      <path d="M100 44 L128 58 L100 66Z" fill="#e8d5a8" opacity=".85"/>`,
    gull: `<path d="M100 118 Q60 128 52 162 Q84 186 116 172 Q146 158 140 128 Q126 108 100 118Z" fill="#dfe9f2"/>
      <path d="M84 122 Q34 96 14 40 Q64 52 96 96Z" fill="url(#wgull)"/>
      <path d="M122 118 Q168 88 186 34 Q140 50 112 94Z" fill="url(#wgull)"/>
      <circle cx="128" cy="104" r="20" fill="#f4f8fc"/>
      <path d="M146 100 L182 110 L146 120Z" fill="#e8a93c"/>
      <circle cx="132" cy="100" r="7" fill="#0a0f1e"/>${eye(132, 100, 2.5, '#e74c3c')}
      <path d="M92 176 L88 194 M112 174 L114 194" stroke="#e8a93c" stroke-width="5"/>
      <path d="M64 146 Q92 134 122 146" stroke="#8fb6cc" stroke-width="5" fill="none"/>`,
    bell: `<path d="M100 18 L100 44" stroke="#6b4d10" stroke-width="8"/>
      <path d="M64 52 Q100 30 136 52 L146 138 Q100 158 54 138Z" fill="url(#abell)"/>
      <path d="M54 138 Q100 158 146 138 L152 156 Q100 178 48 156Z" fill="#9a6206"/>
      <ellipse cx="100" cy="152" rx="34" ry="13" fill="#2a1a02"/>
      ${eye(88, 150, 5, '#ff7b5e')}${eye(112, 150, 5, '#ff7b5e')}
      <path d="M78 58 L92 92 L82 118" stroke="#5a3a05" stroke-width="4" fill="none"/>
      <path d="M62 96 Q100 84 138 96" stroke="#b8860b" stroke-width="6" fill="none"/>
      <circle cx="100" cy="176" r="11" fill="#7a4d03"/>
      <path d="M30 70 Q18 104 30 138 M170 70 Q182 104 170 138" stroke="#8fd0e8" stroke-width="4" fill="none" opacity=".65"/>`,
    serpent: `<path d="M40 186 Q30 120 78 112 Q128 104 118 66 Q112 38 142 30" stroke="url(#wserpent)" stroke-width="34" fill="none" stroke-linecap="round"/>
      <path d="M40 186 Q30 120 78 112 Q128 104 118 66" stroke="#bfe6f5" stroke-width="7" fill="none" opacity=".55" stroke-linecap="round"/>
      <ellipse cx="150" cy="34" rx="30" ry="21" fill="#2a5a7d" transform="rotate(-18 150 34)"/>
      <path d="M172 26 L196 34 L170 46Z" fill="#1d4a6b"/>
      ${eye(146, 28, 6)}
      <path d="M128 14 L116 -2 M142 10 L138 -8" stroke="#8fd0e8" stroke-width="5" stroke-linecap="round"/>
      <path d="M58 128 L30 112 M84 106 L64 84 M116 84 L100 60" stroke="#5da24a" stroke-width="7" stroke-linecap="round"/>
      <path d="M168 44 l4 10 M158 48 l2 10" stroke="#fff" stroke-width="3"/>`,
    ghost: `<g opacity=".88"><path d="M70 192 L82 92 Q100 78 118 92 L130 192 L116 176 L102 194 L88 176Z" fill="#9fc3dd"/>
      <circle cx="100" cy="66" r="21" fill="#d7ecfa"/>
      <path d="M74 58 Q100 34 126 58 L132 64 L68 64Z" fill="#5b87a8"/>
      ${eye(93, 66, 3.5, '#123c5e')}${eye(107, 66, 3.5, '#123c5e')}
      <circle cx="152" cy="152" r="26" fill="#8fd0e8" opacity=".3"/>
      <rect x="140" y="136" width="24" height="30" rx="5" fill="#123c5e" stroke="#8fd0e8" stroke-width="3"/>
      <circle cx="152" cy="151" r="8" fill="#d7ecfa"/></g>`,
    herald: `<path d="M100 44 Q140 60 136 120 L156 194 L118 168 L100 194 L82 168 L44 194 L64 120 Q60 60 100 44Z" fill="url(#dherald)"/>
      <ellipse cx="100" cy="76" rx="27" ry="32" fill="#0d1526"/>
      ${eye(89, 74, 5.5, '#ffe9b0')}${eye(111, 74, 5.5, '#ffe9b0')}
      <path d="M100 8 L84 38 L98 34 L88 56 L116 26 L102 30 L114 8Z" fill="#ffd98a"/>
      <path d="M62 96 Q28 82 16 48 M138 96 Q172 82 184 48" stroke="#4a3a5e" stroke-width="12" fill="none" stroke-linecap="round"/>
      <path d="M16 48 l-6 -18 M184 48 l6 -18" stroke="#ffd98a" stroke-width="5" stroke-linecap="round"/>
      <path d="M78 128 Q100 116 122 128" stroke="#8a5fc0" stroke-width="6" fill="none"/>`,
    leviathan: `<path d="M18 150 Q10 76 84 52 Q168 30 188 92 Q196 140 150 164 Q80 192 18 150Z" fill="url(#bleviathan)"/>
      <path d="M30 138 Q100 168 178 118 Q150 172 84 172 Q44 166 30 138Z" fill="#0e2438"/>
      ${eye(132, 82, 11, '#ffe9b0')}<circle cx="132" cy="82" r="4.5" fill="#1a0505"/>
      <path d="M52 132 l8 20 l8 -18 M84 142 l8 20 l8 -18 M118 142 l8 18 l8 -16 M150 130 l8 16 l8 -14" fill="#f4f8fc"/>
      <path d="M40 66 Q66 30 104 34 M96 40 Q126 14 156 30" stroke="#5da24a" stroke-width="9" fill="none" stroke-linecap="round"/>
      <path d="M24 108 Q6 128 14 156 M182 84 Q198 104 190 132" stroke="#2a5a7d" stroke-width="10" fill="none" stroke-linecap="round"/>`,
    hurricane: `<g fill="none" stroke-linecap="round">
      <path d="M100 100 m-78 0 a78 78 0 1 1 78 78" stroke="#5b87a8" stroke-width="17" opacity=".8"/>
      <path d="M100 100 m-56 0 a56 56 0 1 0 56 -56" stroke="#8fd0e8" stroke-width="14" opacity=".85"/>
      <path d="M100 100 m-36 0 a36 36 0 1 1 36 36" stroke="#d7ecfa" stroke-width="11" opacity=".9"/></g>
      <ellipse cx="100" cy="100" rx="27" ry="34" fill="#0a0f1e" stroke="#e74c3c" stroke-width="4"/>
      ${eye(100, 100, 10, '#ff7b5e')}<circle cx="100" cy="100" r="4" fill="#2a0505"/>
      <path d="M22 44 l16 8 M168 30 l-14 12 M182 150 l-18 -4 M26 166 l16 -8" stroke="#e8d5a8" stroke-width="6" stroke-linecap="round"/>
      <path d="M44 22 l6 14 M156 178 l-6 -14" stroke="#ffd98a" stroke-width="5" stroke-linecap="round"/>`,
  };
  return `<svg width="${size}" height="${size}" viewBox="0 0 200 200" aria-hidden="true">${defs}${bodies[kind] || bodies.wraith}</svg>`;
}

// ------------------------------------------------------------------ background
const bg = document.getElementById('bg').getContext('2d');
const fx = document.getElementById('fx').getContext('2d');
const stars = Array.from({ length: 130 }, (_, i) => ({
  x: (i * 173) % 1280, y: (i * 97) % 330, r: (i % 3) * 0.7 + 0.6, tw: i * 0.7,
}));
let particles = [];
function burst(x, y, color, n = 26, speed = 3.4) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = (0.4 + Math.random()) * speed;
    particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1.2, life: 1, color, r: 2 + Math.random() * 3.5 });
  }
}
function drawBackground(t) {
  const boss = combat?.kind === 'boss' && screen === 'combat';
  bg.clearRect(0, 0, 1280, 720);
  for (const s of stars) {
    bg.globalAlpha = 0.35 + 0.4 * Math.abs(Math.sin(t / 900 + s.tw));
    bg.fillStyle = '#d7ecfa'; bg.beginPath(); bg.arc(s.x, s.y, s.r, 0, 7); bg.fill();
  }
  bg.globalAlpha = 1;
  // moon + halo
  const moon = bg.createRadialGradient(1085, 108, 8, 1085, 108, 120);
  moon.addColorStop(0, 'rgba(240,248,255,.95)'); moon.addColorStop(0.25, 'rgba(190,220,245,.5)');
  moon.addColorStop(1, 'rgba(190,220,245,0)');
  bg.fillStyle = moon; bg.fillRect(950, 0, 280, 240);
  bg.fillStyle = boss ? '#f0c8b8' : '#eef6fd';
  bg.beginPath(); bg.arc(1085, 108, 34, 0, 7); bg.fill();
  bg.fillStyle = 'rgba(160,190,215,.5)';
  bg.beginPath(); bg.arc(1072, 96, 7, 0, 7); bg.arc(1098, 122, 5, 0, 7); bg.fill();
  // storm clouds
  bg.fillStyle = boss ? 'rgba(38,18,30,.88)' : 'rgba(10,30,52,.85)';
  for (let i = 0; i < 7; i++) {
    const cx = ((i * 230 + t * 0.012 * (1 + i % 3)) % 1500) - 110;
    const cy = 38 + (i % 3) * 34;
    bg.beginPath();
    bg.ellipse(cx, cy, 150, 34, 0, 0, 7); bg.ellipse(cx + 80, cy + 12, 110, 27, 0, 0, 7);
    bg.ellipse(cx - 85, cy + 14, 100, 24, 0, 0, 7); bg.fill();
  }
  // lighthouse rock + tower (left)
  bg.fillStyle = '#08182a';
  bg.beginPath(); bg.moveTo(0, 720); bg.lineTo(0, 560); bg.lineTo(70, 512); bg.lineTo(168, 540);
  bg.lineTo(230, 640); bg.lineTo(260, 720); bg.closePath(); bg.fill();
  const towerX = 118;
  for (let i = 0; i < 6; i++) {
    bg.fillStyle = i % 2 ? '#8c2f26' : '#e8ddc4';
    const wTop = 34 - i * 2.2, y = 512 - (i + 1) * 52;
    bg.beginPath();
    bg.moveTo(towerX - wTop - 2, y + 52); bg.lineTo(towerX - wTop, y);
    bg.lineTo(towerX + wTop, y); bg.lineTo(towerX + wTop + 2, y + 52); bg.closePath(); bg.fill();
  }
  bg.fillStyle = '#122c44'; bg.fillRect(towerX - 26, 168, 52, 34);
  bg.fillStyle = '#ffd98a'; bg.fillRect(towerX - 17, 174, 34, 22);
  bg.fillStyle = '#08182a';
  bg.beginPath(); bg.moveTo(towerX - 32, 168); bg.lineTo(towerX, 138); bg.lineTo(towerX + 32, 168); bg.closePath(); bg.fill();
  // rotating beam
  const ang = SHOT ? -0.32 : Math.sin(t / 4200) * 0.55 - 0.18;
  const beam = bg.createLinearGradient(towerX, 185, towerX + Math.cos(ang) * 980, 185 + Math.sin(ang) * 980);
  beam.addColorStop(0, 'rgba(255,220,140,.5)'); beam.addColorStop(1, 'rgba(255,220,140,0)');
  bg.fillStyle = beam;
  bg.beginPath(); bg.moveTo(towerX, 185);
  bg.lineTo(towerX + Math.cos(ang - 0.085) * 980, 185 + Math.sin(ang - 0.085) * 980);
  bg.lineTo(towerX + Math.cos(ang + 0.085) * 980, 185 + Math.sin(ang + 0.085) * 980);
  bg.closePath(); bg.fill();
  const lampGlow = bg.createRadialGradient(towerX, 185, 2, towerX, 185, 74);
  lampGlow.addColorStop(0, 'rgba(255,233,176,.95)'); lampGlow.addColorStop(1, 'rgba(255,233,176,0)');
  bg.fillStyle = lampGlow; bg.fillRect(towerX - 80, 105, 160, 160);
  // sea: layered sine swells with foam crests
  const seaTop = 556;
  for (let layer = 0; layer < 4; layer++) {
    const baseY = seaTop + layer * 42;
    bg.fillStyle = ['#0d3a5c', '#0a2f4c', '#08263e', '#061c30'][layer];
    bg.beginPath(); bg.moveTo(0, 720);
    for (let x = 0; x <= 1280; x += 16) {
      const y = baseY + Math.sin(x / (90 - layer * 12) + t / (640 + layer * 160)) * (9 + layer * 3)
        + Math.sin(x / 37 - t / 380) * 3;
      bg.lineTo(x, y);
    }
    bg.lineTo(1280, 720); bg.closePath(); bg.fill();
    bg.strokeStyle = `rgba(190,228,250,${0.34 - layer * 0.06})`; bg.lineWidth = 2.4;
    bg.beginPath();
    for (let x = 0; x <= 1280; x += 16) {
      const y = baseY + Math.sin(x / (90 - layer * 12) + t / (640 + layer * 160)) * (9 + layer * 3)
        + Math.sin(x / 37 - t / 380) * 3;
      x === 0 ? bg.moveTo(x, y) : bg.lineTo(x, y);
    }
    bg.stroke();
  }
  // rain
  bg.strokeStyle = 'rgba(174,216,245,.34)'; bg.lineWidth = 1.4; bg.beginPath();
  const rainN = boss ? 150 : 90;
  for (let i = 0; i < rainN; i++) {
    const x = ((i * 149 + t * 0.55) % 1400) - 60;
    const y = (i * 211 + t * 0.85) % 740;
    bg.moveTo(x, y); bg.lineTo(x - 7, y + 19);
  }
  bg.stroke();
  // particles
  fx.clearRect(0, 0, 1280, 720);
  particles = particles.filter((p) => p.life > 0);
  for (const p of particles) {
    p.x += p.vx; p.y += p.vy; p.vy += 0.07; p.life -= 0.022;
    fx.globalAlpha = Math.max(0, p.life); fx.fillStyle = p.color;
    fx.beginPath(); fx.arc(p.x, p.y, p.r, 0, 7); fx.fill();
  }
  fx.globalAlpha = 1;
}
function loop(t) { drawBackground(SHOT ? 2600 : t); if (!SHOT) requestAnimationFrame(loop); }
requestAnimationFrame(loop);

// ------------------------------------------------------------------ shared UI
function topbar() {
  if (!run) return '';
  const relics = run.relics.map((id) => {
    const r = RELIC_BY_ID[id];
    return `<div class="relic" title="${esc(r.name)} — ${esc(r.text)}">${r.glyph}</div>`;
  }).join('');
  return `<div id="topbar">
    <span class="brand">Keeper of the Last Light</span>
    <span class="pill">♥ <span class="hpbar"><i style="width:${Math.max(0, run.hp / run.maxHp * 100)}%"></i></span> <b>${run.hp}/${run.maxHp}</b></span>
    <span class="pill">◉ <b>${run.gold}</b> gold</span>
    <span class="pill">Floor <b>${run.floor + 1}/9</b>${run.ascension ? ` · Ascension ${run.ascension}` : ''}</span>
    <span class="pill">⚗ <b>${run.potions}</b> storm vial${run.potions === 1 ? '' : 's'}</span>
    <div id="relics">${relics}</div>
    <button class="iconbtn" data-action="view-deck" title="View deck">Deck ${run.deck.length}</button>
    <button class="iconbtn" data-action="mute" title="Mute (M)">${isMuted() ? '🔇' : '🔊'}</button>
  </div>`;
}

function cardHtml(card, opts = {}) {
  const def = cardDef(card);
  const rot = opts.rot ?? 0;
  const cls = ['card', def.rarity, opts.static ? 'static' : '', opts.unplayable ? 'unplayable' : '',
    opts.selected ? 'selected' : ''].join(' ');
  return `<div class="${cls}" style="transform:rotate(${rot}deg) translateY(${Math.abs(rot) * 1.7}px)"
    ${opts.action ? `data-action="${opts.action}" data-index="${opts.index}"` : ''}
    title="${esc(cardName(card))} — ${esc(cardText(card))}">
    <div class="cost">${def.cost}</div>
    <div class="cname">${esc(cardName(card))}</div>
    <div class="cart" style="background:radial-gradient(circle at 50% 32%, hsl(${def.hue} 85% 72%), hsl(${def.hue} 70% 34%) 78%)">
      <span class="glyph" style="color:hsl(${def.hue} 90% 92%)">${def.glyph}</span></div>
    <div class="ctype">${def.type} · ${def.rarity}</div>
    <div class="ctext">${esc(cardText(card))}</div>
    ${opts.price != null ? `<div class="price">◉ ${opts.price}</div>` : ''}
    ${opts.key ? `<div class="key">[${opts.key}]</div>` : ''}
  </div>`;
}

function statusPills(e) {
  const s = [];
  if (e.block > 0) s.push(`<span class="status st-block">⛨ ${e.block} Block</span>`);
  if (e.poison > 0) s.push(`<span class="status st-poison">❄ ${e.poison} Salt Rot</span>`);
  if (e.burn > 0) s.push(`<span class="status st-burn">♨ ${e.burn} Burn</span>`);
  if (e.str) s.push(`<span class="status st-str">▲ ${e.str} Str</span>`);
  if (e.weak > 0) s.push(`<span class="status st-weak">☠ ${e.weak} Weak</span>`);
  if (e.vuln > 0) s.push(`<span class="status st-vuln">◎ ${e.vuln} Vulnerable</span>`);
  return s.join('');
}

function deckOverlay() {
  if (!deckView || !run) return '';
  const piles = {
    deck: ['Your deck', run.deck],
    draw: ['Draw pile', combat ? combat.drawPile : []],
    discard: ['Discard pile', combat ? combat.discard : []],
    exhaust: ['Exhausted', combat ? combat.exhaust : []],
  };
  const [title, cards] = piles[deckView];
  const chips = [...cards].sort((a, b) => cardName(a).localeCompare(cardName(b)))
    .map((c) => `<span class="deckchip" title="${esc(cardText(c))}">${cardDef(c).cost} · ${esc(cardName(c))}</span>`).join('');
  return `<div class="screen" style="background:rgba(2,10,20,.82);z-index:50">
    <div class="panel" style="max-width:1020px"><h2>${title} (${cards.length})</h2>
    <div class="decklist">${chips || '<p>Empty.</p>'}</div>
    <button class="bigbtn" data-action="close-deck">Back</button></div></div>`;
}

// ------------------------------------------------------------------ screens
function renderStart() {
  screen = 'start';
  ui.innerHTML = `<div class="screen" style="justify-content:flex-start;padding-top:86px">
    <h1 class="title">Keeper of<br>the Last Light</h1>
    <p class="subtitle">The storm has learned your name. Climb nine floors of the lighthouse,
      build a deck of lamp-light and salt, and face the Hollow Hurricane at the top —
      before the last light goes out.</p>
    <div class="ascrow"><span>Ascension</span>
      <button data-action="asc-down" ${ascension <= 0 ? 'disabled' : ''}>−</button>
      <b style="font-size:26px;color:#ffd98a;width:34px">${ascension}</b>
      <button data-action="asc-up" ${ascension >= Math.min(3, meta.ascUnlocked) ? 'disabled' : ''}>+</button>
      <span style="font-size:15px;color:#9fc3dd">${meta.ascUnlocked ? `unlocked to ${meta.ascUnlocked}` : 'win a run to unlock'}</span>
    </div>
    <button class="bigbtn" data-action="start-run">▶ &nbsp;Light the Lamp</button>
    <button class="ghostbtn" data-action="how">How to play</button>
    <p class="metaline">Runs ${meta.runs} · Victories ${meta.wins} · Best floor ${meta.bestFloor}/9
      &nbsp;·&nbsp; Mouse or keys 1–9 · E end turn · M mute</p>
  </div>`;
}

function renderHow() {
  ui.innerHTML = `<div class="screen"><div class="panel" style="text-align:left">
    <h2 style="text-align:center">How to keep the light</h2>
    <p><b style="color:#ffd98a">Climb.</b> Pick a glowing node on the stair-map. ⚔ storms, ♛ elites,
      ♨ lamp rooms (rest or upgrade), ◉ the chandler's shop, ✦ omens — and ◉ the Eye at the top.</p>
    <p><b style="color:#ffd98a">Fight.</b> Each turn you draw 5 cards and gain 3 Energy (the amber orb).
      Click a card — or press 1–9 — to play it. Attacks hit the ringed enemy; click another enemy to retarget.
      The pill above each spirit shows its <b>intent</b>: ⚔ damage coming, ⛨ block, ▲ buff, ☠ hex. Block absorbs damage, then expires.</p>
    <p><b style="color:#ffd98a">Salt Rot</b> (poison) and <b>Burn</b> tick through block. <b>Weak</b> cuts attack
      damage by a quarter; <b>Vulnerable</b> makes hits land half again as hard. Strength adds to every hit.</p>
    <p><b style="color:#ffd98a">Build.</b> Win fights to draft new cards, elites drop relics, and a lean deck
      beats a fat one — remove weak cards at the shop. Your ⚗ storm vial (click it, or press P) blasts all enemies for 12.</p>
    <p style="text-align:center"><button class="bigbtn" data-action="back-start">Back</button></p>
  </div></div>`;
}

function renderMap() {
  screen = 'map';
  const open = openNodes(run);
  const pos = (n) => ({ x: n.x * 1280, y: 594 - n.row * 61 });
  let lines = '';
  for (const row of run.map) for (const n of row) for (const nextId of n.next) {
    const a = pos(n), b = pos(nodeById(run, nextId));
    const lit = open.some((o) => o.id === nextId) && (run.at === n.id || !run.at);
    lines += `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"
      stroke="${lit ? '#ffd98a' : 'rgba(120,170,205,.4)'}" stroke-width="${lit ? 3.5 : 2}"
      stroke-dasharray="${lit ? '0' : '5 6'}"/>`;
  }
  const nodes = run.map.flat().map((n) => {
    const p = pos(n);
    const isOpen = open.some((o) => o.id === n.id);
    const cls = ['mapnode', n.kind === 'boss' ? 'boss' : '', n.done ? 'done' : '',
      run.at === n.id ? 'here' : '', isOpen ? 'open' : ''].join(' ');
    return `<div class="${cls}" style="left:${p.x}px;top:${p.y}px"
      ${isOpen ? `data-action="map-node" data-id="${n.id}"` : ''} title="${NODE_KINDS[n.kind].label}">
      ${NODE_KINDS[n.kind].glyph}<small>${NODE_KINDS[n.kind].label}</small></div>`;
  }).join('');
  ui.innerHTML = `${topbar()}
    <div class="maphead">The Stair of Storms
      <span>${run.at ? 'Choose your next step up — the light is counting on you.' : 'The first stair is yours. Choose a door.'}</span></div>
    <div id="mapwrap"><svg id="mapsvg">${lines}</svg>${nodes}</div>
    <div class="hint">Click a glowing node · ←/→ + Enter also works</div>${deckOverlay()}`;
}

function fighterHtml(e, i, total) {
  const size = e.def.boss ? 320 : total > 1 ? 205 : 262;
  const right = total > 1 ? 90 + i * 265 : 190;
  const top = e.def.boss ? 92 : total > 1 ? 140 : 108;
  const intent = intentLabel(e);
  const isTarget = living().indexOf(e) === targetIdx;
  return `<div class="fighter ${selected >= 0 ? 'targetable' : ''}" id="enemy-${i}"
    data-action="target" data-index="${living().indexOf(e)}"
    style="right:${right}px;top:${top}px;width:${size + 60}px;${e.hp <= 0 ? 'opacity:.18;filter:grayscale(1)' : ''}">
    ${e.hp > 0 ? `<div class="intent ${intent.cls}" title="This spirit's intent">${intent.text}</div>` : ''}
    <div class="art" style="${isTarget && e.hp > 0 ? 'outline:3px solid rgba(255,217,138,.85);outline-offset:5px;border-radius:26px' : ''}">${art(e.def.art, size)}</div>
    <div class="name">${esc(e.def.name)}</div>
    <div class="hpwrap"><span class="hpbar"><i style="width:${Math.max(0, e.hp / e.maxHp * 100)}%"></i></span>
    <div class="hpnum">♥ ${Math.max(0, e.hp)}/${e.maxHp}</div></div>
    <div class="statusrow">${statusPills(e)}</div>
  </div>`;
}

function renderCombat() {
  screen = 'combat';
  const c = combat;
  const heroStatuses = statusPills({ block: c.block, str: c.str, weak: c.weak, vuln: c.vuln, poison: 0, burn: 0 })
    + (c.thorns ? `<span class="status st-burn">✿ ${c.thorns} Thorns</span>` : '')
    + (c.retainBlock ? `<span class="status st-block">♨ Block kept</span>` : '');
  const n = c.hand.length;
  const hand = c.hand.map((card, i) => {
    const rot = n > 1 ? (i - (n - 1) / 2) * Math.min(7, 42 / n) : 0;
    return cardHtml(card, {
      rot, action: 'play-card', index: i, key: i + 1,
      unplayable: cardDef(card).cost > c.energy || cardFx(card).unplayable,
      selected: selected === i,
    });
  }).join('');
  ui.innerHTML = `${topbar()}
  <div id="arena">
    <div class="fighter" id="hero" style="left:150px;top:138px;width:280px">
      <div class="art">${art('keeper', 238)}</div>
      <div class="name">The Keeper</div>
      <div class="hpwrap"><span class="hpbar"><i style="width:${Math.max(0, run.hp / run.maxHp * 100)}%"></i></span>
      <div class="hpnum">♥ ${run.hp}/${run.maxHp}</div></div>
      <div class="statusrow">${heroStatuses}</div>
    </div>
    ${c.enemies.map((e, i) => fighterHtml(e, i, c.enemies.length)).join('')}
    <div id="turnbanner"></div>
    <div id="energyorb" title="Energy"><div><b>${c.energy}</b><span>energy</span></div></div>
    <div id="piles">
      <div class="pile" data-action="view-draw" title="Draw pile"><div><b>${c.drawPile.length}</b>draw</div></div>
      <div class="pile" data-action="view-discard" title="Discard pile"><div><b>${c.discard.length}</b>discard</div></div>
      <div class="pile" data-action="potion" title="Storm vial: 12 damage to ALL enemies (P)"><div><b>⚗ ${run.potions}</b>vial</div></div>
    </div>
    <button id="endturn" data-action="end-turn" ${busy ? 'disabled' : ''}>End Turn ▸</button>
    <div id="combatlog">${logLines.map(esc).join('<br>') || `Turn ${c.turn} — read their intents, keeper.`}</div>
    <div id="hand">${hand}</div>
  </div>${deckOverlay()}`;
}

function banner(text) {
  const el = document.getElementById('turnbanner');
  if (!el) return;
  el.textContent = text; el.style.opacity = 1;
  setTimeout(() => { el.style.opacity = 0; }, 950);
}

function floatAt(el, text, color) {
  if (!el) return;
  const stage = document.getElementById('stage').getBoundingClientRect();
  const r = el.getBoundingClientRect();
  const div = document.createElement('div');
  div.className = 'floatnum'; div.textContent = text; div.style.color = color;
  div.style.left = `${r.left - stage.left + r.width / 2 - 24 + (Math.random() * 36 - 18)}px`;
  div.style.top = `${r.top - stage.top + 46}px`;
  document.getElementById('ui').appendChild(div);
  setTimeout(() => div.remove(), 1100);
}
const enemyEl = (e) => document.getElementById(`enemy-${combat.enemies.indexOf(e)}`);
const heroEl = () => document.getElementById('hero');
const centerOf = (el) => {
  if (!el) return { x: 640, y: 320 };
  const stage = document.getElementById('stage').getBoundingClientRect();
  const r = el.getBoundingClientRect();
  return { x: r.left - stage.left + r.width / 2, y: r.top - stage.top + r.height / 2.6 };
};

function animateEvents(events) {
  for (const ev of events) {
    if (ev.type === 'damage' || ev.type === 'dot' || ev.type === 'thorns') {
      const el = enemyEl(ev.enemy);
      floatAt(el, ev.dealt === 0 && ev.blocked ? `⛨ ${ev.blocked}` : `−${ev.dealt ?? ev.amt}`,
        ev.kind === 'poison' ? '#b6f09a' : ev.kind === 'burn' ? '#ffb27d' : '#ffd9d2');
      el?.classList.add('hit');
      const p = centerOf(el);
      burst(p.x, p.y, ev.kind === 'poison' ? '#8fe06a' : '#ffb27d', 18);
    } else if (ev.type === 'heroDamage') {
      floatAt(heroEl(), ev.dealt === 0 ? `⛨ ${ev.blocked}` : `−${ev.dealt}`, ev.dealt ? '#ff9d9d' : '#aee1ff');
      heroEl()?.classList.add('hit');
      enemyEl(ev.enemy)?.classList.add('lunge');
    } else if (ev.type === 'block') floatAt(heroEl(), `⛨ +${ev.amt}`, '#aee1ff');
    else if (ev.type === 'heal' && ev.amt) floatAt(heroEl(), `♥ +${ev.amt}`, '#b6f09a');
    else if (ev.type === 'status') floatAt(enemyEl(ev.enemy),
      { poison: `❄ +${ev.amt}`, burn: `♨ +${ev.amt}`, weak: '☠ Weak', vuln: '◎ Vulnerable' }[ev.kind], '#e8d9ff');
    else if (ev.type === 'enemyBlock') floatAt(enemyEl(ev.enemy), `⛨ +${ev.amt}`, '#aee1ff');
    else if (ev.type === 'enemyBuff') floatAt(enemyEl(ev.enemy), `▲ +${ev.amt} Str`, '#ffd98a');
    else if (ev.type === 'charge') { floatAt(enemyEl(ev.enemy), '◉ CHARGING', '#ff9d9d'); sfx.thunder(); }
    else if (ev.type === 'hex') floatAt(heroEl(), '☠ Hexed', '#d9b8ff');
  }
}

function renderReward() {
  screen = 'reward';
  const r = reward;
  const relic = r.relic ? RELIC_BY_ID[r.relic] : null;
  ui.innerHTML = `${topbar()}<div class="screen">
    <div class="panel"><h2>${combat?.kind === 'elite' ? 'Elite Broken!' : 'The Storm Breaks'}</h2>
    <p>You gain <b style="color:#ffd98a">◉ ${r.gold} gold</b>${r.potion ? ' and a ⚗ storm vial' : ''}.
    ${relic ? `The elite drops the <b style="color:#ffd98a">${relic.glyph} ${esc(relic.name)}</b> — ${esc(relic.text)}` : ''}
    Choose a card for your deck, or travel light.</p></div>
    <div class="cardrow">${r.cards.map((c, i) => cardHtml(c, { static: true, action: 'take-card', index: i, key: i + 1 })).join('')}</div>
    <button class="ghostbtn" data-action="skip-card">Skip — keep the deck lean</button>
  </div>${deckOverlay()}`;
}

function renderRest() {
  screen = 'rest';
  const healAmt = Math.floor(run.maxHp * 0.3);
  const upgradable = run.deck.filter((c) => !c.upgraded && cardDef(c).up);
  ui.innerHTML = `${topbar()}<div class="screen">
    <div class="panel"><h2>♨ The Lamp Room</h2>
    <p>Warm oil, dry wool, and a kettle that has survived a hundred storms.
    The light hums above you, patient as ever.</p></div>
    ${restMode === 'upgrade' ? `
      <p style="margin-top:20px;font-size:19px">Choose a card to upgrade:</p>
      <div class="decklist">${upgradable.map((c) =>
        `<button class="deckchip" data-action="upgrade-card" data-uid="${c.uid}" title="${esc(cardText({ ...c, upgraded: true }))}">${esc(cardName(c))} → ${esc(cardName({ ...c, upgraded: true }))}</button>`).join('') || '<p>Nothing left to upgrade.</p>'}</div>
      <button class="ghostbtn" data-action="rest-back">Back</button>`
    : `<div class="choicegrid">
      <button class="choice" data-action="rest-heal"><b>Rest by the lamp</b>Heal ${healAmt} HP (30% of max).</button>
      <button class="choice" data-action="rest-upgrade" ${upgradable.length ? '' : 'disabled'}><b>Tend the wick</b>Upgrade a card in your deck, permanently.</button>
    </div>`}
  </div>${deckOverlay()}`;
}

function renderShop() {
  screen = 'shop';
  const s = shop;
  ui.innerHTML = `${topbar()}<div class="screen" style="justify-content:flex-start;padding-top:74px">
    <div class="panel" style="padding:16px 34px"><h2>◉ The Chandler's Nook</h2>
    <p>"Oil, rope, and second chances, keeper. Mind the cat — she bites storm-spirits."</p></div>
    <div class="cardrow">${s.cards.map((item, i) => item.sold
      ? `<div class="card static" style="opacity:.35;display:grid;place-items:center;font-size:22px">SOLD</div>`
      : cardHtml(item.card, { static: true, action: 'buy-card', index: i, price: item.price,
          unplayable: run.gold < item.price })).join('')}</div>
    <div class="choicegrid" style="margin-top:18px">
      ${s.relic && !s.relic.sold ? `<button class="choice" data-action="buy-relic" ${run.gold < s.relic.price ? 'disabled' : ''}>
        <b>${RELIC_BY_ID[s.relic.id].glyph} ${esc(RELIC_BY_ID[s.relic.id].name)} — ◉ ${s.relic.price}</b>${esc(RELIC_BY_ID[s.relic.id].text)}</button>` : ''}
      <button class="choice" data-action="shop-remove" ${run.gold < s.removePrice || s.removed ? 'disabled' : ''}>
        <b>Burn a card — ◉ ${s.removePrice}</b>${s.removed ? 'The stove is full for now.' : 'Remove one card from your deck for good.'}</button>
      <button class="choice" data-action="leave-shop"><b>Climb on ▸</b>Leave the chandler to her cat.</button>
    </div>
    ${shopRemoveMode ? `<div class="decklist">${run.deck.map((c) =>
      `<button class="deckchip" data-action="remove-card" data-uid="${c.uid}">${esc(cardName(c))}</button>`).join('')}</div>` : ''}
  </div>${deckOverlay()}`;
}

function renderEvent() {
  screen = 'event';
  const ev = currentEvent;
  ui.innerHTML = `${topbar()}<div class="screen">
    <div style="font-size:84px;color:#ffd98a;text-shadow:0 0 34px rgba(255,190,70,.8)">${ev.glyph}</div>
    <div class="panel"><h2>${esc(ev.title)}</h2><p>${esc(ev.text)}</p>
    ${eventNote ? `<p style="color:#ffd98a;font-size:19px">${esc(eventNote)}</p>` : ''}</div>
    ${eventNote
      ? `<button class="bigbtn" data-action="event-done">Climb on ▸</button>`
      : `<div class="choicegrid">${ev.choices.map((ch, i) =>
          `<button class="choice" data-action="event-choice" data-index="${i}"><b>${esc(ch.label)}</b>${esc(ch.desc)}</button>`).join('')}</div>`}
  </div>${deckOverlay()}`;
}

function renderEnd() {
  screen = 'end';
  const won = run.won;
  ui.innerHTML = `${topbar()}<div class="screen">
    <div style="font-size:96px;color:${won ? '#ffd98a' : '#8fb6cc'};text-shadow:0 0 40px rgba(255,190,70,.8)">${won ? '☀' : '☂'}</div>
    <h1 class="title" style="font-size:60px">${won ? 'Dawn Breaks' : 'The Light Goes Out'}</h1>
    <p class="subtitle">${won
      ? 'The Hollow Hurricane unravels into ordinary rain. Ships you will never see turn safely for home, and the lamp — your lamp — burns on.'
      : `On floor ${run.floor + 1} the storm finally learned the last of your name. Somewhere below, a new keeper is already climbing.`}</p>
    <p class="scoreline">Score ${runScore(run)} · Floors ${run.floor + 1}/9 · Spirits banished ${run.kills}
      · Elites ${run.elites} · Cards played ${run.cardsPlayed} · Turns ${run.turns}</p>
    <p class="metaline">Victories ${meta.wins} · Best floor ${meta.bestFloor}/9 · Ascension unlocked ${meta.ascUnlocked}</p>
    <button class="bigbtn" data-action="back-start">▶ &nbsp;Keep the Light Again</button>
  </div>`;
}

const RENDER = { start: renderStart, map: renderMap, combat: renderCombat, reward: renderReward,
  rest: renderRest, shop: renderShop, event: renderEvent, end: renderEnd };
const render = () => RENDER[screen]();

// ------------------------------------------------------------------ flow
function beginRun(seed = SEED, asc = ascension) {
  run = newRun(seed, asc);
  combat = null; reward = null; logLines = []; selected = -1; busy = false;
  meta.runs++; saveMeta();
  renderMap();
}

function enterNode(id) {
  const node = nodeById(run, id);
  if (!node || busy) return;
  run.at = id;
  run.floor = node.row;
  meta.bestFloor = Math.max(meta.bestFloor, node.row + 1); saveMeta();
  sfx.unlock();
  if (node.kind === 'combat' || node.kind === 'elite' || node.kind === 'boss') {
    combat = startCombat(run, node.kind);
    selected = -1; targetIdx = 0; logLines = [];
    log(node.kind === 'boss' ? 'The eye of the storm opens above you.'
      : node.kind === 'elite' ? 'Something old and furious bars the stair.'
      : 'Storm-spirits gather on the gallery!');
    renderCombat();
    banner(node.kind === 'boss' ? '◉ THE HOLLOW HURRICANE' : node.kind === 'elite' ? '♛ Elite' : '⚔ Storm!');
    if (node.kind === 'boss') sfx.thunder(); else sfx.bell();
  } else if (node.kind === 'rest') { restMode = null; renderRest(); }
  else if (node.kind === 'shop') { shop = shopStock(run); shopRemoveMode = false; renderShop(); }
  else { currentEvent = rollEvent(run); eventNote = ''; renderEvent(); }
}

function finishNode() {
  const node = nodeById(run, run.at);
  if (node) node.done = true;
  if (run.over) { renderEnd(); return; }
  renderMap();
}

function afterCombat() {
  if (combat.victory) {
    if (run.relics.includes('gullfeather')) run.hp = Math.min(run.maxHp, run.hp + 4);
    if (combat.kind === 'boss') {
      run.won = true; run.over = true;
      meta.wins++;
      meta.ascUnlocked = Math.min(3, Math.max(meta.ascUnlocked, run.ascension + 1));
      saveMeta(); sfx.victory(); renderEnd(); return;
    }
    reward = combatRewards(run, combat.kind);
    run.gold += reward.gold;
    if (reward.potion) run.potions = Math.min(3, run.potions + 1);
    if (reward.relic) { gainRelic(run, reward.relic); sfx.relic(); }
    sfx.victory(); sfx.gold();
    renderReward();
  } else {
    sfx.defeat(); renderEnd();
  }
}

function tryPlay(index) {
  if (busy || screen !== 'combat' || combat.finished) return;
  const card = combat.hand[index];
  if (!card) return;
  const def = cardDef(card);
  if (cardFx(card).unplayable) { log('Sodden Regret cannot be played.'); renderCombat(); return; }
  if (def.cost > combat.energy) { log(`Not enough energy for ${cardName(card)}.`); renderCombat(); return; }
  if (needsTarget(card) && living().length > 1 && selected !== index) {
    selected = index;
    log(`Choose a target for ${cardName(card)} (click a spirit, or press ${index + 1} again).`);
    renderCombat();
    return;
  }
  selected = -1;
  const result = playCard(run, combat, index, targetIdx);
  if (!result.ok) { renderCombat(); return; }
  sfx.card();
  if (def.type === 'attack') (def.cost >= 2 ? sfx.bigAttack : sfx.attack)();
  if (cardFx(card).block) sfx.block();
  if (cardFx(card).poison || cardFx(card).burn) sfx.poison();
  if (cardFx(card).heal) sfx.heal();
  log(`Played ${cardName(card)}.`);
  renderCombat();
  animateEvents(result.events);
  if (combat.finished) setTimeout(afterCombat, 900);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function endTurn() {
  if (busy || screen !== 'combat' || combat.finished) return;
  busy = true; selected = -1;
  combat.discard.push(...combat.hand);
  combat.hand = [];
  run.turns++;
  renderCombat();
  banner('The Storm Strikes');
  await sleep(520);
  for (const e of combat.enemies) {
    if (e.hp <= 0 || run.hp <= 0) continue;
    const events = enemyAct(run, combat, e);
    renderCombat();
    animateEvents(events);
    if (events.some((ev) => ev.type === 'heroDamage' && ev.dealt > 0)) sfx.hurt();
    await sleep(620);
  }
  checkCombatEnd(run, combat);
  busy = false;
  if (combat.finished) { renderCombat(); setTimeout(afterCombat, 800); return; }
  if (!combat.retainBlock) combat.block = 0;
  if (combat.weak > 0) combat.weak--;
  if (combat.vuln > 0) combat.vuln--;
  combat.turn++;
  combat.energy = combat.maxEnergy;
  drawCards(run, combat, 5);
  targetIdx = 0;
  log(`Turn ${combat.turn}. The lamp holds.`);
  sfx.turn();
  renderCombat();
  banner(`Turn ${combat.turn}`);
}

// ------------------------------------------------------------------ input
ui.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-action]');
  if (!el) return;
  const action = el.dataset.action;
  const index = Number(el.dataset.index);
  sfx.unlock();
  switch (action) {
    case 'start-run': sfx.bell(); beginRun(); break;
    case 'how': renderHow(); break;
    case 'back-start': renderStart(); break;
    case 'asc-up': ascension = Math.min(3, meta.ascUnlocked, ascension + 1); renderStart(); break;
    case 'asc-down': ascension = Math.max(0, ascension - 1); renderStart(); break;
    case 'mute': setMuted(!isMuted()); render(); break;
    case 'view-deck': deckView = 'deck'; render(); break;
    case 'view-draw': deckView = 'draw'; render(); break;
    case 'view-discard': deckView = 'discard'; render(); break;
    case 'close-deck': deckView = null; render(); break;
    case 'map-node': sfx.click(); enterNode(el.dataset.id); break;
    case 'play-card': tryPlay(index); break;
    case 'target':
      targetIdx = index;
      if (selected >= 0) tryPlay(selected); else renderCombat();
      break;
    case 'end-turn': endTurn(); break;
    case 'potion': {
      if (busy || screen !== 'combat') break;
      const r = usePotion(run, combat);
      if (r.ok) {
        sfx.bigAttack(); log('The storm vial shatters — 12 damage to all!');
        renderCombat(); animateEvents(r.events);
        if (combat.finished) setTimeout(afterCombat, 900);
      } else log('No storm vials left.');
      break;
    }
    case 'take-card':
      run.deck.push(reward.cards[index]);
      sfx.card(); finishNode(); break;
    case 'skip-card': finishNode(); break;
    case 'rest-heal': {
      const h = Math.min(run.maxHp - run.hp, Math.floor(run.maxHp * 0.3));
      run.hp += h; sfx.heal(); finishNode(); break;
    }
    case 'rest-upgrade': restMode = 'upgrade'; renderRest(); break;
    case 'rest-back': restMode = null; renderRest(); break;
    case 'upgrade-card': {
      const card = run.deck.find((c) => c.uid === Number(el.dataset.uid));
      if (card) { card.upgraded = true; sfx.relic(); }
      restMode = null; finishNode(); break;
    }
    case 'buy-card': {
      const item = shop.cards[index];
      if (item && !item.sold && run.gold >= item.price) {
        run.gold -= item.price; item.sold = true;
        run.deck.push(item.card); sfx.gold();
      }
      renderShop(); break;
    }
    case 'buy-relic':
      if (shop.relic && !shop.relic.sold && run.gold >= shop.relic.price) {
        run.gold -= shop.relic.price; shop.relic.sold = true;
        gainRelic(run, shop.relic.id); sfx.relic();
      }
      renderShop(); break;
    case 'shop-remove': shopRemoveMode = !shopRemoveMode; renderShop(); break;
    case 'remove-card': {
      const i = run.deck.findIndex((c) => c.uid === Number(el.dataset.uid));
      if (i >= 0 && run.gold >= shop.removePrice && !shop.removed) {
        run.gold -= shop.removePrice; shop.removed = true;
        run.deck.splice(i, 1); shopRemoveMode = false; sfx.card();
      }
      renderShop(); break;
    }
    case 'leave-shop': finishNode(); break;
    case 'event-choice': {
      const choice = currentEvent.choices[index];
      const notes = applyEventFx(run, choice.fx);
      eventNote = notes.length ? notes.join(' · ') : 'The storm keeps its counsel.';
      sfx.relic(); renderEvent(); break;
    }
    case 'event-done': finishNode(); break;
  }
});

document.addEventListener('keydown', (ev) => {
  const key = ev.key.toLowerCase();
  if (key === 'm') { setMuted(!isMuted()); render(); return; }
  if (deckView) { if (key === 'escape' || key === 'enter') { deckView = null; render(); } return; }
  if (screen === 'start' && key === 'enter') { beginRun(); return; }
  if (screen === 'map') {
    const open = openNodes(run);
    if (key === 'arrowright' || key === 'arrowdown') mapFocus = (mapFocus + 1) % open.length;
    else if (key === 'arrowleft' || key === 'arrowup') mapFocus = (mapFocus - 1 + open.length) % open.length;
    else if (key === 'enter' && open[mapFocus]) enterNode(open[mapFocus].id);
    return;
  }
  if (screen === 'combat') {
    if (/^[1-9]$/.test(key)) tryPlay(Number(key) - 1);
    else if (key === 'e' || key === ' ') { ev.preventDefault(); endTurn(); }
    else if (key === 'p') ui.querySelector('[data-action="potion"]')?.click();
    else if (key === 'tab') {
      ev.preventDefault();
      targetIdx = (targetIdx + 1) % Math.max(1, living().length);
      renderCombat();
    }
    return;
  }
  if (screen === 'reward' && /^[1-9]$/.test(key)) {
    const i = Number(key) - 1;
    if (reward.cards[i]) { run.deck.push(reward.cards[i]); finishNode(); }
  }
});

// ------------------------------------------------------------------ screenshot states
// Deterministic staged states (?shot=cover|map|reward|boss&seed=N) so the
// entry screenshots are real renders of this exact build.
function stageShot() {
  run = newRun(20261212, 0);
  run.relics = ['brasskey', 'lensshard', 'gullfeather'];
  run.gold = 143;
  if (SHOT === 'map') {
    run.floor = 1;
    const path = [run.map[0][0], run.map[1][1]];
    for (const n of path) n.done = true;
    // Standing on row 1: the row-2 doors glow, shop included.
    run.at = run.map[1].find((n) => n.next.length > 1)?.id || path[1].id;
    nodeById(run, run.at).done = true;
    run.hp = 58;
    renderMap();
    return;
  }
  if (SHOT === 'reward') {
    run.floor = 3; run.hp = 47;
    combat = startCombat(run, 'elite');
    reward = { gold: 64, potion: true, relic: 'stormglass',
      cards: [makeCard('dawn'), makeCard('lens'), makeCard('salt')] };
    renderReward();
    return;
  }
  if (SHOT === 'boss') {
    run.floor = 8; run.hp = 39; run.maxHp = 84;
    run.deck.push(makeCard('dawn'), makeCard('aegis', true), makeCard('heart'));
    combat = startCombat(run, 'boss');
    const boss = combat.enemies[0];
    boss.maxHp = 168; boss.hp = 121; boss.poison = 6; boss.burn = 4; boss.vuln = 2; boss.str = 2;
    boss.intent = { k: 'attackMulti', amt: 6, hits: 3 };
    combat.hand = [makeCard('dawn'), makeCard('lens', true), makeCard('aegis'),
      makeCard('flare'), makeCard('wickup')];
    combat.block = 11; combat.str = 2; combat.energy = 3;
    logLines = ['The eye opens. Every bell on the coast rings at once.', 'Turn 6 — read its intent, keeper.'];
    renderCombat();
    return;
  }
  // cover: a dramatic elite fight, mid-turn
  run.floor = 4; run.hp = 54;
  combat = startCombat(run, 'elite');
  const elite = combat.enemies[0];
  elite.def = { ...elite.def, name: 'Herald of the Squall', art: 'herald' };
  elite.maxHp = 94; elite.hp = 68;
  elite.poison = 4; elite.burn = 3; elite.vuln = 1;
  elite.intent = { k: 'attack', amt: 15 };
  combat.hand = [makeCard('lens', true), makeCard('sweep'), makeCard('brace'),
    makeCard('flare'), makeCard('wick')];
  combat.block = 8; combat.str = 1; combat.energy = 3;
  logLines = ['The Herald raises both arms to the thunder.', 'Turn 3 — its intent is plain: 15 damage.'];
  renderCombat();
}

if (SHOT) stageShot();
else renderStart();
