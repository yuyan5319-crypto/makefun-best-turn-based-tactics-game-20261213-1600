// Headless battle simulation: the wraith AI fights a greedy warden policy
// on all three maps. Proves pathfinding, combat and the enemy brain run a
// whole battle to a finish without errors. Run: node selftest.mjs
import { CLASSES, MAPS } from './game/src/data.js';
import { manhattan, reachableTiles } from './game/src/pathfind.js';
import { resolveStrike } from './game/src/combat.js';
import { planEnemyTurn } from './game/src/ai.js';

let seed = 42;
const rng = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };

for (const [index, map] of MAPS.entries()) {
  const units = map.units.map((s, id) => ({
    id, ...s, alive: true,
    hp: CLASSES[s.cls].hp, maxHp: CLASSES[s.cls].hp,
    atk: CLASSES[s.cls].atk, def: CLASSES[s.cls].def,
    move: CLASSES[s.cls].move, range: CLASSES[s.cls].range, hit: CLASSES[s.cls].hit,
  }));
  const state = { map, units };
  let turn = 0;
  const alive = (side) => units.some((u) => u.alive && u.side === side);
  while (alive('player') && alive('enemy') && turn < 80) {
    turn++;
    // Greedy wardens: step toward the nearest wraith, strike if in range.
    for (const w of units.filter((u) => u.alive && u.side === 'player')) {
      const foes = units.filter((u) => u.alive && u.side === 'enemy');
      if (!foes.length) break;
      let bestNode = null, bestScore = Infinity;
      for (const node of reachableTiles(state, w).values()) {
        const d = Math.min(...foes.map((f) => manhattan(node, f)));
        const inRange = foes.some((f) => {
          const dist = manhattan(node, f);
          return dist >= w.range[0] && dist <= w.range[1];
        });
        const score = d - (inRange ? 100 : 0);
        if (score < bestScore) { bestScore = score; bestNode = node; }
      }
      const moved = bestNode.path.length - 1;
      w.x = bestNode.x; w.y = bestNode.y;
      const target = foes.find((f) => {
        const d = manhattan(w, f);
        return d >= w.range[0] && d <= w.range[1];
      });
      if (target && !CLASSES[w.cls].heal) resolveStrike(state, w, target, moved, rng);
      if (target && CLASSES[w.cls].heal) {
        const hurt = units.find((u) => u.alive && u.side === 'player' && u.hp < u.maxHp);
        if (hurt) hurt.hp = Math.min(hurt.maxHp, hurt.hp + CLASSES[w.cls].heal);
      }
    }
    // Wraiths answer with the real enemy brain.
    for (const foe of units.filter((u) => u.alive && u.side === 'enemy')) {
      const plan = planEnemyTurn(state, foe);
      const end = plan.path[plan.path.length - 1];
      foe.x = end.x; foe.y = end.y;
      if (plan.target && plan.target.alive) {
        resolveStrike(state, foe, plan.target, plan.path.length - 1, rng);
      }
    }
  }
  const wardens = units.filter((u) => u.alive && u.side === 'player').length;
  const wraiths = units.filter((u) => u.alive && u.side === 'enemy').length;
  console.log('map ' + (index + 1) + ' ' + map.title + ': ended turn ' + turn +
    ', wardens standing ' + wardens + ', wraiths left ' + wraiths);
  if (turn >= 80) throw new Error('battle did not finish on map ' + (index + 1));
}
console.log('SELFTEST OK: all three battles ran to a finish');
