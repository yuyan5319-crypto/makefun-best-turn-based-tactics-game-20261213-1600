// Combat maths and the damage forecast. Every modifier is named, so the
// forecast panel can explain a miss before it happens: flanking, high
// ground, charwood cover, the lancer's charge, magic vs armour.
import { CLASSES, terrainAt } from './data.js';
import { manhattan, unitAt } from './pathfind.js';

// Is `defender` flanked by `attacker`'s side? An ally of the attacker
// standing on the opposite side of the defender grants the bonus.
export function isFlanked(state, attacker, defender) {
  const dx = Math.sign(defender.x - attacker.x);
  const dy = Math.sign(defender.y - attacker.y);
  if (dx === 0 && dy === 0) return false;
  const behind = unitAt(state.units, defender.x + dx, defender.y + dy);
  return !!(behind && behind.side === attacker.side && behind !== attacker);
}

// forecastStrike(state, attacker, defender, movedTiles)
// -> { damage, hit, notes:[string], lethal }
export function forecastStrike(state, attacker, defender, movedTiles = 0) {
  const atkCls = CLASSES[attacker.cls];
  const atkTerr = terrainAt(state.map, attacker.x, attacker.y);
  const defTerr = terrainAt(state.map, defender.x, defender.y);
  const notes = [];

  let power = attacker.atk;
  if (atkTerr.high && !defTerr.high) { power += 2; notes.push('high ground +2 dmg'); }
  if (attacker.cls === 'lancer' && movedTiles >= 4) { power += 3; notes.push('charge +3 dmg'); }

  let guard = defender.def + defTerr.guard;
  if (atkCls.magic) { guard = Math.floor(guard / 2); notes.push('magic halves defence'); }
  if (defTerr.guard) notes.push(defTerr.name + ' +' + defTerr.guard + ' def');

  const damage = Math.max(1, power - guard);

  let hit = attacker.hit;
  if (atkTerr.high && !defTerr.high) { hit += 10; notes.push('high ground +10 hit'); }
  if (defTerr.cover) { hit -= defTerr.cover; notes.push(defTerr.name + ' cover −' + defTerr.cover + ' hit'); }
  if (isFlanked(state, attacker, defender)) { hit += 15; notes.push('flanked +15 hit'); }
  hit = Math.max(5, Math.min(100, hit));

  return { damage, hit, notes, lethal: damage >= defender.hp };
}

export function canCounter(state, defender, attacker) {
  if (!defender.alive || CLASSES[defender.cls].heal) return false;
  const d = manhattan(defender, attacker);
  return d >= defender.range[0] && d <= defender.range[1];
}

// Full exchange preview: the strike, plus the counter if one is coming.
export function forecastExchange(state, attacker, defender, movedTiles = 0) {
  const strike = forecastStrike(state, attacker, defender, movedTiles);
  let counter = null;
  if (!strike.lethal && canCounter(state, defender, attacker)) {
    counter = forecastStrike(state, defender, attacker, 0);
  }
  return { strike, counter };
}

// Resolve one strike with the seeded RNG; returns a log-ready result.
export function resolveStrike(state, attacker, defender, movedTiles, rng) {
  const f = forecastStrike(state, attacker, defender, movedTiles);
  const roll = Math.floor(rng() * 100) + 1;
  const hit = roll <= f.hit;
  if (hit) defender.hp = Math.max(0, defender.hp - f.damage);
  if (defender.hp <= 0) defender.alive = false;
  return { hit, roll, damage: hit ? f.damage : 0, forecast: f, killed: !defender.alive };
}
