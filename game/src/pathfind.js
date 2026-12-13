// Movement: Dijkstra over terrain costs. Enemies block passage entirely;
// allies may be passed through but not stopped on. Returns every tile the
// unit can end its move on, with the cheapest path to each.
import { COLS, ROWS, terrainAt } from './data.js';

export const key = (x, y) => x + ',' + y;
export const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function unitAt(units, x, y) {
  return units.find((u) => u.alive && u.x === x && u.y === y) || null;
}

// reachableTiles(state, unit) -> Map "x,y" -> { x, y, cost, path:[{x,y}...] }
export function reachableTiles(state, unit) {
  const start = key(unit.x, unit.y);
  const best = new Map([[start, { x: unit.x, y: unit.y, cost: 0, path: [{ x: unit.x, y: unit.y }] }]]);
  const frontier = [best.get(start)];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (x < 0 || y < 0 || x >= COLS || y >= ROWS) continue;
      const terr = terrainAt(state.map, x, y);
      if (!terr || !isFinite(terr.moveCost)) continue;
      const occupant = unitAt(state.units, x, y);
      if (occupant && occupant.side !== unit.side) continue; // cannot pass through foes
      const cost = cur.cost + terr.moveCost;
      if (cost > unit.move) continue;
      const k = key(x, y);
      if (best.has(k) && best.get(k).cost <= cost) continue;
      const node = { x, y, cost, path: [...cur.path, { x, y }] };
      best.set(k, node);
      frontier.push(node);
    }
  }
  // Tiles held by allies are pass-through only; the unit's own tile stays.
  for (const [k, node] of [...best]) {
    const occupant = unitAt(state.units, node.x, node.y);
    if (occupant && occupant !== unit) best.delete(k);
  }
  return best;
}

// Tiles a unit could attack/heal from a given square (its range ring).
export function rangeRing(unit, fromX, fromY) {
  const tiles = [];
  const [lo, hi] = unit.range;
  for (let x = fromX - hi; x <= fromX + hi; x++) {
    for (let y = fromY - hi; y <= fromY + hi; y++) {
      const d = Math.abs(x - fromX) + Math.abs(y - fromY);
      if (d >= lo && d <= hi && x >= 0 && y >= 0 && x < COLS && y < ROWS) tiles.push({ x, y });
    }
  }
  return tiles;
}

// Danger zone: every tile any living enemy could strike next enemy phase.
// Shown with the D key / danger toggle so positioning is a real decision.
export function dangerTiles(state) {
  const danger = new Set();
  for (const foe of state.units) {
    if (!foe.alive || foe.side !== 'enemy') continue;
    for (const node of reachableTiles(state, foe).values()) {
      for (const t of rangeRing(foe, node.x, node.y)) danger.add(key(t.x, t.y));
    }
  }
  return danger;
}
