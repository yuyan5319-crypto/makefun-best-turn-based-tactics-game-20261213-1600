// Emberline — turn-based tactics on the beacon road.
// Flow: select a warden (blue move range) -> move -> choose action ->
// damage forecast -> strike resolves -> wraiths answer in the enemy phase.
// This file owns game state and input; rendering, combat maths, pathfinding
// and the enemy brain live in their own modules.
import { BOARD_X, BOARD_Y, CLASSES, COLS, MAPS, ROWS, TILE, terrainAt } from './data.js';
import { dangerTiles, key, manhattan, rangeRing, reachableTiles, unitAt } from './pathfind.js';
import { forecastExchange, resolveStrike } from './combat.js';
import { planEnemyTurn } from './ai.js';
import { render } from './render.js';
import { sfx } from './audio.js';

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);

// Small seeded RNG so a battle can be replayed with ?seed=N.
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = mulberry32(Number(params.get('seed')) || (Date.now() % 100000));

let nextId = 1;
function makeUnit(spec) {
  const cls = CLASSES[spec.cls];
  return {
    id: nextId++, side: spec.side, cls: spec.cls, name: spec.name,
    x: spec.x, y: spec.y, px: spec.x, py: spec.y,
    hp: cls.hp, maxHp: cls.hp, atk: cls.atk, def: cls.def,
    move: cls.move, range: cls.range, hit: cls.hit,
    alive: true, acted: false, flash: 0,
  };
}

const state = {
  screen: 'title', mapIndex: 0, map: MAPS[0], units: [],
  phase: 'player', turn: 1, mode: 'idle',
  selected: null, inspected: null, actingUnit: null,
  reachable: null, attackTiles: null, targets: [], hoverPath: null,
  forecast: null, cursor: null, hoverButton: null, buttons: [],
  showDanger: false, danger: null, busy: false,
  log: [], floaters: [], particles: [], banner: null,
  kills: 0, losses: 0, origin: null, movedTiles: 0,
  terrainNameAt(x, y) { const t = terrainAt(this.map, x, y); return t ? t.name : '—'; },
};

function log(line) {
  state.log.push(line);
  if (state.log.length > 30) state.log.shift();
}
function banner(text, sub = '', color = null) {
  state.banner = { text, sub, color, born: performance.now() };
}
function floater(x, y, text, color) {
  state.floaters.push({ x, y, text, color, born: performance.now() });
}
function burst(x, y, color, n = 16) {
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2, sp = 0.6 + rng() * 1.8;
    state.particles.push({
      x: BOARD_X + x * TILE + TILE / 2, y: BOARD_Y + y * TILE + TILE / 2,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 0.8,
      r: 2 + rng() * 3.5, color, born: performance.now(), life: 650 + rng() * 450,
    });
  }
}

function loadMap(index) {
  state.mapIndex = index;
  state.map = MAPS[index];
  state.units = state.map.units.map(makeUnit);
  state.phase = 'player'; state.turn = 1; state.mode = 'idle';
  state.selected = null; state.inspected = null; state.forecast = null;
  state.reachable = null; state.attackTiles = null; state.targets = [];
  state.kills = 0; state.losses = 0; state.busy = false;
  state.log = [];
  log(state.map.title + ' — ' + state.map.objective);
  log('Select a warden. Blue tiles are its move range.');
  refreshDanger();
}
function refreshDanger() {
  state.danger = state.showDanger ? dangerTiles(state) : null;
}

const frame = () => new Promise((r) => requestAnimationFrame(r));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function animatePath(unit, path) {
  for (const step of path.slice(1)) {
    const sx = unit.px, sy = unit.py, t0 = performance.now(), dur = 130;
    sfx.step();
    while (performance.now() - t0 < dur) {
      const k = (performance.now() - t0) / dur;
      unit.px = sx + (step.x - sx) * k;
      unit.py = sy + (step.y - sy) * k;
      await frame();
    }
    unit.px = step.x; unit.py = step.y;
    unit.x = step.x; unit.y = step.y;
  }
}

function clearSelection() {
  state.selected = null; state.mode = 'idle';
  state.reachable = null; state.attackTiles = null;
  state.targets = []; state.hoverPath = null; state.forecast = null;
}

function select(unit) {
  state.selected = unit;
  state.inspected = unit;
  state.mode = 'move';
  state.reachable = reachableTiles(state, unit);
  state.attackTiles = null;
  state.forecast = null;
  sfx.select();
}

function targetsFrom(unit) {
  const isHealer = !!CLASSES[unit.cls].heal;
  const found = [];
  for (const tile of rangeRing(unit, unit.x, unit.y)) {
    const other = unitAt(state.units, tile.x, tile.y);
    if (!other) continue;
    if (isHealer ? (other.side === 'player' && other.hp < other.maxHp) : other.side === 'enemy') {
      found.push(other);
    }
  }
  if (isHealer && unit.hp < unit.maxHp) found.push(unit);
  return found;
}

async function moveSelectedTo(node) {
  const unit = state.selected;
  state.busy = true;
  state.origin = { x: unit.x, y: unit.y };
  state.movedTiles = node.path.length - 1;
  state.reachable = null; state.hoverPath = null;
  await animatePath(unit, node.path);
  state.mode = 'action';
  state.targets = targetsFrom(unit);
  state.attackTiles = rangeRing(unit, unit.x, unit.y);
  state.busy = false;
  if (!state.targets.length) log(unit.name + ' moved. No target in range — wait or undo.');
}

function openForecast(target) {
  const unit = state.selected;
  const isHealer = !!CLASSES[unit.cls].heal;
  state.forecast = {
    attacker: unit, defender: target,
    heal: isHealer ? Math.min(CLASSES[unit.cls].heal, target.maxHp - target.hp) : 0,
    exchange: isHealer
      ? { strike: { damage: 0, hit: 100, notes: ['beacon light mends'], lethal: false }, counter: null }
      : forecastExchange(state, unit, target, state.movedTiles),
  };
  sfx.select();
}

async function strikeVisual(attacker, defender, result) {
  sfx.swing();
  const ox = attacker.px, oy = attacker.py;
  const dx = Math.sign(defender.x - attacker.x) * 0.32;
  const dy = Math.sign(defender.y - attacker.y) * 0.32;
  attacker.px += dx; attacker.py += dy;
  await wait(150);
  attacker.px = ox; attacker.py = oy;
  if (result.hit) {
    sfx.hit();
    defender.flash = 1;
    floater(defender.x, defender.y, '-' + result.damage, '#ffd98a');
    burst(defender.x, defender.y, defender.side === 'enemy' ? '#ff8c3a' : '#ff5040');
    log(attacker.name + ' hits ' + defender.name + ' for ' + result.damage +
      ' (rolled ' + result.roll + ' vs ' + result.forecast.hit + '%)' +
      (result.killed ? ' — ' + defender.name + ' falls!' : '. ' + defender.name + ' at ' + defender.hp + ' HP.'));
    if (result.killed) {
      sfx.death();
      burst(defender.x, defender.y, '#b8a58c', 26);
      if (defender.side === 'enemy') state.kills++; else state.losses++;
    }
  } else {
    sfx.miss();
    floater(defender.x, defender.y, 'MISS', '#b8d8f0');
    const why = result.forecast.notes.length ? ' — ' + result.forecast.notes.join(', ') : '';
    log(attacker.name + ' misses ' + defender.name + ' (rolled ' + result.roll + ' vs ' + result.forecast.hit + '%)' + why + '.');
  }
  await wait(420);
  defender.flash = 0;
}

function checkBattleEnd() {
  const foes = state.units.some((u) => u.alive && u.side === 'enemy');
  const ours = state.units.some((u) => u.alive && u.side === 'player');
  if (!foes) {
    state.phase = 'over'; state.screen = 'victory';
    sfx.win();
    return true;
  }
  if (!ours) {
    state.phase = 'over'; state.screen = 'defeat';
    sfx.lose();
    return true;
  }
  return false;
}

async function confirmForecast() {
  const { attacker, defender, heal } = state.forecast;
  state.forecast = null;
  state.busy = true;
  if (heal) {
    defender.hp += heal;
    sfx.heal();
    floater(defender.x, defender.y, '+' + heal, '#7dc95e');
    burst(defender.x, defender.y, '#ffd98a', 14);
    log(attacker.name + ' mends ' + defender.name + ' for ' + heal + ' HP.');
    await wait(450);
  } else {
    const result = resolveStrike(state, attacker, defender, state.movedTiles, rng);
    await strikeVisual(attacker, defender, result);
    if (!checkBattleEnd() && defender.alive) {
      const d = manhattan(defender, attacker);
      if (!CLASSES[defender.cls].heal && d >= defender.range[0] && d <= defender.range[1]) {
        const counter = resolveStrike(state, defender, attacker, 0, rng);
        await strikeVisual(defender, attacker, counter);
      }
    }
  }
  attacker.acted = true;
  state.busy = false;
  clearSelection();
  refreshDanger();
  checkBattleEnd();
  const left = state.units.filter((u) => u.alive && u.side === 'player' && !u.acted).length;
  if (state.phase === 'player' && left === 0) log('All wardens have acted — end the turn (E).');
}

async function enemyPhase() {
  state.phase = 'enemy';
  clearSelection();
  banner('ENEMY PHASE', 'The wraiths move…', '#ff9a7a');
  sfx.enemy();
  await wait(900);
  for (const foe of state.units.filter((u) => u.alive && u.side === 'enemy')) {
    if (state.phase !== 'enemy' || !foe.alive) continue;
    state.actingUnit = foe;
    const plan = planEnemyTurn(state, foe);
    state.busy = true;
    await animatePath(foe, plan.path);
    if (plan.target && plan.target.alive) {
      const result = resolveStrike(state, foe, plan.target, plan.path.length - 1, rng);
      await strikeVisual(foe, plan.target, result);
      if (checkBattleEnd()) return;
      const target = plan.target;
      const d = manhattan(target, foe);
      if (target.alive && !CLASSES[target.cls].heal && d >= target.range[0] && d <= target.range[1]) {
        const counter = resolveStrike(state, target, foe, 0, rng);
        await strikeVisual(target, foe, counter);
        if (checkBattleEnd()) return;
      }
    } else {
      log(foe.name + ' advances through the ash.');
      await wait(220);
    }
    state.busy = false;
  }
  state.actingUnit = null;
  state.turn++;
  state.phase = 'player';
  for (const u of state.units) {
    u.acted = false;
    if (u.alive && u.side === 'player') {
      const terr = terrainAt(state.map, u.x, u.y);
      if (terr && terr.heals && u.hp < u.maxHp) {
        const healed = Math.min(terr.heals, u.maxHp - u.hp);
        u.hp += healed;
        floater(u.x, u.y, '+' + healed, '#7dc95e');
        log(u.name + ' rests at the beacon shrine (+' + healed + ' HP).');
      }
    }
  }
  banner('PLAYER PHASE', 'Turn ' + state.turn + ' — hold the Emberline', '#7dc95e');
  sfx.turn();
  refreshDanger();
}

function endTurn() {
  if (state.phase !== 'player' || state.busy || state.screen !== 'battle') return;
  enemyPhase();
}

function handleButton(id) {
  if (id === 'start') { state.screen = 'battle'; loadMap(0); banner('PLAYER PHASE', MAPS[0].objective, '#7dc95e'); sfx.turn(); }
  else if (id === 'nextmap') { state.screen = 'battle'; loadMap(state.mapIndex + 1); banner('PLAYER PHASE', state.map.objective, '#7dc95e'); }
  else if (id === 'retry') { state.screen = 'battle'; loadMap(state.mapIndex); }
  else if (id === 'again') { state.screen = 'battle'; loadMap(0); }
  else if (id === 'endturn') endTurn();
  else if (id === 'confirm' && state.forecast && !state.busy) confirmForecast();
  else if (id === 'cancel') { state.forecast = null; }
  else if (id === 'wait' && state.selected) {
    log(state.selected.name + ' waits, lantern raised.');
    state.selected.acted = true;
    clearSelection();
    refreshDanger();
  } else if (id === 'undo' && state.selected && state.origin) {
    const unit = state.selected;
    unit.x = state.origin.x; unit.y = state.origin.y;
    unit.px = unit.x; unit.py = unit.y;
    select(unit);
  } else if (id === 'danger') {
    state.showDanger = !state.showDanger;
    refreshDanger();
    log(state.showDanger ? 'Danger zone shown: pink tiles are wraith reach.' : 'Danger zone hidden.');
  } else if (id === 'restart' && state.phase === 'player') {
    loadMap(state.mapIndex);
    log('Map restarted. Fresh lanterns, fresh ash.');
  }
}

function clickTile(x, y) {
  if (state.screen !== 'battle' || state.phase !== 'player' || state.busy) return;
  const clicked = unitAt(state.units, x, y);
  if (state.forecast) return;
  if (state.mode === 'action' && state.selected) {
    if (clicked && state.targets.includes(clicked)) { openForecast(clicked); return; }
    return;
  }
  if (state.mode === 'move' && state.selected) {
    const node = state.reachable.get(key(x, y));
    if (node && !(x === state.selected.x && y === state.selected.y)) { moveSelectedTo(node); return; }
    if (x === state.selected.x && y === state.selected.y) {
      // Stay put and act from here.
      state.origin = { x, y }; state.movedTiles = 0;
      state.mode = 'action'; state.reachable = null;
      state.targets = targetsFrom(state.selected);
      state.attackTiles = rangeRing(state.selected, x, y);
      return;
    }
  }
  if (clicked) {
    state.inspected = clicked;
    if (clicked.side === 'player' && !clicked.acted) select(clicked);
    else if (clicked.side === 'player') log(clicked.name + ' has already acted this turn.');
    else log(clicked.name + ' — ' + CLASSES[clicked.cls].label + ', ' + clicked.hp + ' HP. Press D to see its reach.');
  } else {
    clearSelection();
  }
}

function canvasPos(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (canvas.width / rect.width),
    y: (event.clientY - rect.top) * (canvas.height / rect.height),
  };
}
function tileAtPos(pos) {
  const x = Math.floor((pos.x - BOARD_X) / TILE);
  const y = Math.floor((pos.y - BOARD_Y) / TILE);
  return x >= 0 && y >= 0 && x < COLS && y < ROWS ? { x, y } : null;
}

canvas.addEventListener('mousemove', (event) => {
  const pos = canvasPos(event);
  const btn = state.buttons.find((b) => pos.x >= b.x && pos.x <= b.x + b.w && pos.y >= b.y && pos.y <= b.y + b.h);
  state.hoverButton = btn ? btn.id : null;
  const tile = tileAtPos(pos);
  state.cursor = tile;
  state.hoverPath = null;
  if (tile) {
    const u = unitAt(state.units, tile.x, tile.y);
    if (u && state.screen === 'battle') state.inspected = state.selected || u;
    if (state.mode === 'move' && state.reachable) {
      const node = state.reachable.get(key(tile.x, tile.y));
      if (node) state.hoverPath = node.path;
    }
  }
});
canvas.addEventListener('click', (event) => {
  const pos = canvasPos(event);
  const btn = state.buttons.find((b) => !b.disabled && pos.x >= b.x && pos.x <= b.x + b.w && pos.y >= b.y && pos.y <= b.y + b.h);
  if (btn) { handleButton(btn.id); return; }
  const tile = tileAtPos(pos);
  if (tile) clickTile(tile.x, tile.y);
});

window.addEventListener('keydown', (event) => {
  const k = event.key.toLowerCase();
  if (state.screen === 'title' && (k === 'enter' || k === ' ')) { handleButton('start'); return; }
  if (k === 'm') { log(sfx.toggleMute() ? 'Sound muted.' : 'Sound on.'); return; }
  if (state.screen !== 'battle') return;
  if (!state.cursor) state.cursor = { x: 2, y: 4 };
  const moves = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: null };
  if (k === 'd' && !event.repeat) { handleButton('danger'); return; }
  if (moves[k]) {
    state.cursor.x = Math.max(0, Math.min(COLS - 1, state.cursor.x + moves[k][0]));
    state.cursor.y = Math.max(0, Math.min(ROWS - 1, state.cursor.y + moves[k][1]));
    const u = unitAt(state.units, state.cursor.x, state.cursor.y);
    if (u) state.inspected = state.selected || u;
    if (state.mode === 'move' && state.reachable) {
      const node = state.reachable.get(key(state.cursor.x, state.cursor.y));
      state.hoverPath = node ? node.path : null;
    }
    event.preventDefault();
  } else if (k === 'enter' || k === ' ') {
    if (state.forecast) confirmForecast();
    else clickTile(state.cursor.x, state.cursor.y);
    event.preventDefault();
  } else if (k === 'escape') {
    if (state.forecast) state.forecast = null;
    else if (state.mode === 'action') handleButton('undo');
    else clearSelection();
  } else if (k === 'tab') {
    event.preventDefault();
    const ready = state.units.filter((u) => u.alive && u.side === 'player' && !u.acted);
    if (ready.length && state.phase === 'player' && !state.busy) {
      const idx = ready.indexOf(state.selected);
      const next = ready[(idx + 1) % ready.length];
      state.cursor = { x: next.x, y: next.y };
      select(next);
    }
  } else if (k === 'e') {
    endTurn();
  }
});

// Screenshot scenes (?shot=1|2|3): real mid-battle states staged through the
// same selection/forecast code paths a player uses, so the cover shots show
// the move range, strike range, forecast and turn order exactly as played.
function place(unit, x, y, hp, acted = false) {
  unit.x = x; unit.y = y; unit.px = x; unit.py = y;
  if (hp !== undefined) unit.hp = hp;
  unit.acted = acted;
  return unit;
}
function setupShot(n) {
  state.screen = 'battle';
  if (n === 1) {
    loadMap(0);
    state.turn = 3;
    const [bram, sella, wren, odo, miri] = state.units.filter((u) => u.side === 'player');
    const foes = state.units.filter((u) => u.side === 'enemy');
    place(bram, 6, 3, 24); place(sella, 5, 5, 20, true); place(wren, 5, 2, 20);
    place(odo, 4, 4, 14); place(miri, 4, 6, 20, true);
    place(foes[0], 8, 2, 15); place(foes[1], 8, 4, 20); place(foes[2], 9, 1, 16);
    place(foes[3], 10, 6, 12); place(foes[4], 8, 7, 9); place(foes[5], 10, 4, 36);
    state.kills = 0; state.losses = 0;
    state.log = [
      'Turn 3 — Bram holds the bridge approach, shield up.',
      'Sella charged the Husk for 9. Miri mended Odo for 14.',
      'Wren takes the cinder hill: +2 damage, +10 hit.',
    ];
    state.selected = wren; state.inspected = wren;
    state.mode = 'action'; state.movedTiles = 2; state.origin = { x: 4, y: 2 };
    state.targets = targetsFrom(wren);
    state.attackTiles = rangeRing(wren, wren.x, wren.y);
    state.cursor = { x: 8, y: 2 };
    state.targetHover = foes[0];
    openForecast(foes[0]);
  } else if (n === 2) {
    loadMap(1);
    state.turn = 4;
    const [bram, sella, wren, odo, miri] = state.units.filter((u) => u.side === 'player');
    const foes = state.units.filter((u) => u.side === 'enemy');
    place(bram, 6, 5, 19); place(sella, 4, 6, 24); place(wren, 7, 7, 13);
    place(odo, 5, 7, 18); place(miri, 6, 8, 16, true);
    place(foes[0], 3, 3, 11); place(foes[1], 9, 3, 16); place(foes[2], 5, 4, 8);
    place(foes[3], 8, 4, 20); place(foes[4], 6, 2, 17); place(foes[5], 2, 6, 12);
    place(foes[6], 7, 4, 26); place(foes[7], 10, 6, 20);
    state.kills = 0; state.losses = 0;
    state.log = [
      'Turn 4 — the charwood hides both sides (−20 hit in cover).',
      'Odo\'s pyre halved the Brute\'s defence: 11 damage!',
      'Danger zone on: pink tiles are wraith reach. Sella to move.',
    ];
    state.showDanger = true;
    refreshDanger();
    select(sella);
    state.cursor = { x: 5, y: 5 };
    const node = state.reachable.get(key(5, 5));
    if (node) state.hoverPath = node.path;
    floater(7, 4, '-11', '#ffd98a');
    burst(7, 4, '#ff8c3a', 18);
  } else if (n === 3) {
    loadMap(2);
    state.turn = 8;
    const [bram, sella, wren, odo, miri] = state.units.filter((u) => u.side === 'player');
    place(bram, 6, 6, 17); place(sella, 5, 6, 12); place(wren, 8, 6, 20);
    place(odo, 6, 7, 9); place(miri, 7, 7, 20);
    for (const foe of state.units.filter((u) => u.side === 'enemy')) foe.alive = false;
    state.kills = 9; state.losses = 0;
    state.log = ['The last wraith unravels into ash.', 'The beacon takes the flame.'];
    state.phase = 'over';
    state.screen = 'victory';
  }
}

loadMap(0);
state.screen = 'title';
if (params.get('shot')) setupShot(Number(params.get('shot')));
window.__emberline = state;

function loop(t) {
  state.floaters = state.floaters.filter((f) => t - f.born < 1500);
  state.particles = state.particles.filter((p) => t - p.born < p.life + 50);
  render(ctx, state, t);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
