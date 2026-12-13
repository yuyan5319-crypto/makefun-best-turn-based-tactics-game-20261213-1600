// Enemy phase brain. Each wraith scores every tile it can reach against
// every warden it could strike from there, then takes the best plan:
// expected damage first, kills above all, counters and exposure priced in,
// cover and high ground as tie-breakers. No plan beats waiting in cover.
import { terrainAt } from './data.js';
import { manhattan, rangeRing, reachableTiles, unitAt } from './pathfind.js';
import { canCounter, forecastStrike } from './combat.js';

function scorePlan(state, foe, node, target) {
  const ghost = { ...foe, x: node.x, y: node.y };
  const strike = forecastStrike(state, ghost, target, node.path.length - 1);
  let score = (strike.damage * strike.hit) / 100;         // expected damage
  if (strike.lethal) score += 14 + target.atk;            // finishing a warden
  if (target.hp <= 8) score += 3;                          // press the wounded
  if (target.cls === 'cleric' || target.cls === 'mage') score += 2.5; // hunt soft targets
  if (!strike.lethal && canCounter(state, target, ghost)) {
    const counter = forecastStrike(state, target, ghost, 0);
    score -= (counter.damage * counter.hit) / 160;         // fear the reply, a little
    if (counter.lethal) score -= 6;
  }
  const terr = terrainAt(state.map, node.x, node.y);
  score += terr.cover / 25 + terr.guard * 0.4 + (terr.high ? 0.8 : 0);
  return score;
}

// planEnemyTurn(state, foe) -> { path, target|null, score }
export function planEnemyTurn(state, foe) {
  const wardens = state.units.filter((u) => u.alive && u.side === 'player');
  let best = null;
  for (const node of reachableTiles(state, foe).values()) {
    for (const tile of rangeRing(foe, node.x, node.y)) {
      const target = unitAt(state.units, tile.x, tile.y);
      if (!target || target.side !== 'player') continue;
      const score = scorePlan(state, foe, node, target);
      if (!best || score > best.score) best = { path: node.path, target, score };
    }
  }
  if (best) return best;
  // Nobody in reach: advance toward the nearest warden, preferring cover.
  let advance = null;
  for (const node of reachableTiles(state, foe).values()) {
    const nearest = Math.min(...wardens.map((w) => manhattan(node, w)));
    const terr = terrainAt(state.map, node.x, node.y);
    const score = -nearest * 2 + terr.cover / 20 + (terr.high ? 0.5 : 0);
    if (!advance || score > advance.score) advance = { path: node.path, target: null, score };
  }
  return advance || { path: [{ x: foe.x, y: foe.y }], target: null, score: 0 };
}
