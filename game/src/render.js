// Rendering: one 1280x800 canvas. Left is the board, right is the war
// table (turn order, unit card, damage forecast, orders), bottom is the
// battle log. Units are drawn as distinct silhouettes per class so the
// grid reads at a glance; overlays never hide the terrain beneath.
import { BOARD_X, BOARD_Y, CLASSES, COLS, ROWS, TILE, terrainChar } from './data.js';
import { key } from './pathfind.js';

export const PANEL_X = 768;
const INK = '#f3e7d3';
const DIM = '#b8a58c';
const GOLD = '#ffb84d';

function hash(x, y, salt = 0) {
  let h = (x * 374761393 + y * 668265263 + salt * 2246822519) >>> 0;
  h = (h ^ (h >> 13)) * 1274126177 >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}
const tilePx = (x) => BOARD_X + x * TILE;
const tilePy = (y) => BOARD_Y + y * TILE;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawTerrain(ctx, state, t) {
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const c = terrainChar(state.map, x, y);
      const px = tilePx(x), py = tilePy(y);
      const v = hash(x, y);
      if (c === '~') {
        ctx.fillStyle = '#274b5c'; ctx.fillRect(px, py, TILE, TILE);
        ctx.strokeStyle = 'rgba(150,210,230,0.5)'; ctx.lineWidth = 2;
        for (let i = 0; i < 3; i++) {
          const wy = py + 12 + i * 16 + Math.sin(t / 600 + x + i) * 2;
          ctx.beginPath(); ctx.moveTo(px + 6, wy);
          ctx.quadraticCurveTo(px + TILE / 2, wy - 5, px + TILE - 6, wy); ctx.stroke();
        }
      } else if (c === 'B') {
        ctx.fillStyle = '#274b5c'; ctx.fillRect(px, py, TILE, TILE);
        ctx.fillStyle = '#8a6844';
        for (let i = 0; i < 4; i++) ctx.fillRect(px + 3, py + 4 + i * 13, TILE - 6, 9);
        ctx.fillStyle = '#6e5233'; ctx.fillRect(px + 3, py + 2, 5, TILE - 4); ctx.fillRect(px + TILE - 8, py + 2, 5, TILE - 4);
      } else if (c === '#') {
        ctx.fillStyle = '#4a423c'; ctx.fillRect(px, py, TILE, TILE);
        ctx.fillStyle = '#5d534b';
        ctx.fillRect(px + 4, py + 8, TILE - 8, 16); ctx.fillRect(px + 10, py + 26, TILE - 14, 14);
        ctx.strokeStyle = '#332c27'; ctx.lineWidth = 2;
        ctx.strokeRect(px + 4, py + 8, TILE - 8, 16); ctx.strokeRect(px + 10, py + 26, TILE - 14, 14);
        ctx.beginPath(); ctx.moveTo(px + 18, py + 8); ctx.lineTo(px + 24, py + 24); ctx.stroke();
      } else {
        // Ashfield base with warm variation; forest/hill/shrine dress on top.
        const base = c === 'F' ? ['#3d4a2e', '#43522f'] : c === 'H' ? ['#7a5c3a', '#82643f'] : c === 'S' ? ['#6b5636', '#74603c'] : ['#5c5a3c', '#646244'];
        ctx.fillStyle = base[v > 0.5 ? 1 : 0];
        ctx.fillRect(px, py, TILE, TILE);
        ctx.fillStyle = 'rgba(0,0,0,0.13)';
        for (let i = 0; i < 4; i++) {
          ctx.fillRect(px + 6 + hash(x, y, i) * 42, py + 6 + hash(y, x, i) * 42, 4, 2);
        }
        if (c === 'F') {
          for (let i = 0; i < 3; i++) {
            const tx = px + 14 + i * 14 + hash(x, y, i + 9) * 6;
            const ty = py + 34 + (i % 2) * 10;
            ctx.fillStyle = '#4a3421'; ctx.fillRect(tx - 2, ty - 8, 4, 10);
            ctx.fillStyle = i % 2 ? '#2c3d22' : '#33482a';
            ctx.beginPath(); ctx.moveTo(tx, ty - 34); ctx.lineTo(tx - 11, ty - 6); ctx.lineTo(tx + 11, ty - 6); ctx.closePath(); ctx.fill();
            ctx.fillStyle = 'rgba(255,150,60,0.55)';
            ctx.beginPath(); ctx.arc(tx + 4, ty - 18, 2, 0, 7); ctx.fill();
          }
        } else if (c === 'H') {
          ctx.fillStyle = '#93714a';
          ctx.beginPath(); ctx.moveTo(px + 6, py + TILE - 8); ctx.lineTo(px + TILE / 2, py + 12); ctx.lineTo(px + TILE - 6, py + TILE - 8); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#a8845a';
          ctx.beginPath(); ctx.moveTo(px + TILE / 2, py + 12); ctx.lineTo(px + TILE - 6, py + TILE - 8); ctx.lineTo(px + TILE / 2, py + TILE - 8); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#e8d9b0';
          ctx.beginPath(); ctx.moveTo(px + TILE / 2 - 6, py + 22); ctx.lineTo(px + TILE / 2, py + 12); ctx.lineTo(px + TILE / 2 + 6, py + 22); ctx.closePath(); ctx.fill();
        } else if (c === 'S') {
          const cx = px + TILE / 2, cy = py + TILE / 2;
          const glow = 0.55 + Math.sin(t / 350) * 0.2;
          const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, 30);
          g.addColorStop(0, 'rgba(255,190,80,' + glow + ')');
          g.addColorStop(1, 'rgba(255,140,40,0)');
          ctx.fillStyle = g; ctx.fillRect(px, py, TILE, TILE);
          ctx.strokeStyle = '#c9a45c'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(cx, cy, 17, 0, 7); ctx.stroke();
          ctx.fillStyle = '#5a4632'; ctx.fillRect(cx - 3, cy - 4, 6, 16);
          ctx.fillStyle = '#ffd98a';
          ctx.beginPath(); ctx.moveTo(cx, cy - 20); ctx.quadraticCurveTo(cx + 7, cy - 8, cx, cy - 4);
          ctx.quadraticCurveTo(cx - 7, cy - 8, cx, cy - 20); ctx.fill();
        } else {
          ctx.strokeStyle = 'rgba(210,190,130,0.35)'; ctx.lineWidth = 1.5;
          for (let i = 0; i < 3; i++) {
            const gx = px + 10 + hash(x, y, i + 20) * 36;
            const gy = py + 14 + hash(y, x, i + 20) * 34;
            ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx - 3, gy - 7);
            ctx.moveTo(gx + 3, gy); ctx.lineTo(gx + 5, gy - 8); ctx.stroke();
          }
        }
      }
      ctx.strokeStyle = 'rgba(20,14,8,0.35)'; ctx.lineWidth = 1;
      ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
    }
  }
}

function drawOverlays(ctx, state) {
  const fill = (x, y, style) => { ctx.fillStyle = style; ctx.fillRect(tilePx(x) + 2, tilePy(y) + 2, TILE - 4, TILE - 4); };
  if (state.showDanger && state.danger) {
    // Danger is a corner tick, not a wash: the terrain stays readable.
    for (const k of state.danger) {
      const [x, y] = k.split(',').map(Number);
      fill(x, y, 'rgba(230,60,120,0.10)');
      ctx.fillStyle = 'rgba(255,90,160,0.9)';
      ctx.beginPath();
      ctx.moveTo(tilePx(x) + TILE - 13, tilePy(y) + 3);
      ctx.lineTo(tilePx(x) + TILE - 3, tilePy(y) + 3);
      ctx.lineTo(tilePx(x) + TILE - 3, tilePy(y) + 13);
      ctx.closePath(); ctx.fill();
    }
  }
  if (state.reachable && state.mode === 'move') {
    for (const node of state.reachable.values()) fill(node.x, node.y, 'rgba(70,150,255,0.30)');
  }
  if (state.attackTiles) {
    for (const t of state.attackTiles) fill(t.x, t.y, 'rgba(255,70,50,0.26)');
  }
  if (state.hoverPath && state.hoverPath.length > 1) {
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (const p of state.hoverPath.slice(1)) {
      ctx.beginPath(); ctx.arc(tilePx(p.x) + TILE / 2, tilePy(p.y) + TILE / 2, 4, 0, 7); ctx.fill();
    }
  }
  if (state.cursor) {
    const px = tilePx(state.cursor.x), py = tilePy(state.cursor.y), L = 13;
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    for (const [cx, cy, sx, sy] of [[px + 2, py + 2, 1, 1], [px + TILE - 2, py + 2, -1, 1], [px + 2, py + TILE - 2, 1, -1], [px + TILE - 2, py + TILE - 2, -1, -1]]) {
      ctx.beginPath(); ctx.moveTo(cx + sx * L, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + sy * L); ctx.stroke();
    }
  }
}

// Distinct silhouette per class, drawn facing `dir` (+1 right, -1 left).
function drawFigure(ctx, unit, cx, cy, scale = 1, t = 0) {
  const dir = unit.side === 'player' ? 1 : -1;
  const bob = Math.sin(t / 420 + unit.id * 1.7) * 1.6;
  ctx.save();
  ctx.translate(cx, cy + bob);
  ctx.scale(dir * scale, scale);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(0, 20, 15, 5, 0, 0, 7); ctx.fill();
  const body = (color, w = 13, h = 24, y = -2) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-w, 20); ctx.quadraticCurveTo(-w - 2, y, -6, y - h / 2);
    ctx.lineTo(6, y - h / 2); ctx.quadraticCurveTo(w + 2, y, w, 20); ctx.closePath(); ctx.fill();
  };
  const head = (skin = '#e8b98d', r = 7, y = -19) => {
    ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(0, y, r, 0, 7); ctx.fill();
  };
  switch (unit.cls) {
    case 'knight': {
      body('#7d8aa0', 14, 26);
      ctx.fillStyle = '#aebdd2'; ctx.fillRect(-9, -14, 18, 20);
      head('#d9c9a8', 7.5);
      ctx.fillStyle = '#5a6a82'; ctx.fillRect(-8, -27, 16, 8);
      ctx.fillStyle = '#ff8c3a'; ctx.beginPath(); ctx.moveTo(0, -27); ctx.quadraticCurveTo(-12, -34, -14, -22); ctx.quadraticCurveTo(-6, -25, 0, -22); ctx.fill();
      ctx.fillStyle = '#c96a2e'; roundRect(ctx, 8, -12, 13, 24, 5); ctx.fill();
      ctx.fillStyle = '#ffd98a'; ctx.beginPath(); ctx.arc(14.5, 0, 3.5, 0, 7); ctx.fill();
      ctx.strokeStyle = '#e8eef7'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-11, -4); ctx.lineTo(-19, -18); ctx.stroke();
      break;
    }
    case 'lancer': {
      body('#2e7d74', 12, 26);
      ctx.fillStyle = '#3fa396'; ctx.beginPath(); ctx.moveTo(-4, -14); ctx.lineTo(-20, 16); ctx.lineTo(-6, 18); ctx.closePath(); ctx.fill();
      head(); ctx.fillStyle = '#1f5a53'; ctx.fillRect(-7, -27, 14, 6);
      ctx.strokeStyle = '#d9c9a8'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-8, 12); ctx.lineTo(22, -22); ctx.stroke();
      ctx.fillStyle = '#ffb84d';
      ctx.beginPath(); ctx.moveTo(22, -22); ctx.lineTo(14, -20); ctx.lineTo(19, -13); ctx.closePath(); ctx.fill();
      break;
    }
    case 'archer': {
      body('#5a7d3a', 10, 24);
      ctx.fillStyle = '#6e9448'; ctx.beginPath(); ctx.moveTo(-10, 20); ctx.lineTo(-2, -12); ctx.lineTo(8, 20); ctx.closePath(); ctx.fill();
      head('#e8b98d', 6.5, -18);
      ctx.fillStyle = '#47632d';
      ctx.beginPath(); ctx.moveTo(-8, -15); ctx.quadraticCurveTo(-2, -33, 8, -20); ctx.quadraticCurveTo(2, -24, -3, -20); ctx.quadraticCurveTo(-6, -17, -8, -15); ctx.fill();
      ctx.strokeStyle = '#a87c4a'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(10, -4, 17, -1.25, 1.25); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.2;
      const ax = 10 + Math.cos(1.25) * 17, ay = Math.sin(1.25) * 17;
      ctx.beginPath(); ctx.moveTo(ax, -4 - ay); ctx.lineTo(8, -4); ctx.lineTo(ax, -4 + ay); ctx.stroke();
      ctx.strokeStyle = '#f3e7d3'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(6, -4); ctx.lineTo(27, -4); ctx.stroke();
      ctx.fillStyle = '#f3e7d3';
      ctx.beginPath(); ctx.moveTo(27, -4); ctx.lineTo(21, -7); ctx.lineTo(21, -1); ctx.closePath(); ctx.fill();
      break;
    }
    case 'mage': {
      body('#6a4a9e', 13, 28);
      ctx.fillStyle = '#8666c2'; ctx.beginPath(); ctx.moveTo(-13, 20); ctx.lineTo(0, -14); ctx.lineTo(13, 20); ctx.closePath(); ctx.fill();
      head();
      ctx.fillStyle = '#4a3178';
      ctx.beginPath(); ctx.moveTo(-11, -22); ctx.lineTo(2, -42); ctx.lineTo(10, -22); ctx.closePath(); ctx.fill();
      ctx.fillRect(-13, -24, 26, 4);
      ctx.strokeStyle = '#8a6844'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(13, 16); ctx.lineTo(16, -20); ctx.stroke();
      const g = ctx.createRadialGradient(16, -24, 1, 16, -24, 9);
      g.addColorStop(0, '#ffe9b0'); g.addColorStop(1, 'rgba(255,120,40,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(16, -24, 9, 0, 7); ctx.fill();
      ctx.fillStyle = '#ff9a3d'; ctx.beginPath(); ctx.arc(16, -24, 4, 0, 7); ctx.fill();
      break;
    }
    case 'cleric': {
      body('#e8e0cc', 12, 26);
      ctx.fillStyle = '#c9a45c'; ctx.fillRect(-3, -14, 6, 30);
      head();
      ctx.fillStyle = '#f3e7d3'; ctx.beginPath(); ctx.arc(0, -21, 8, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = '#8a6844'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(13, 18); ctx.lineTo(13, -18); ctx.stroke();
      ctx.fillStyle = '#ffd98a'; roundRect(ctx, 7, -28, 12, 13, 3); ctx.fill();
      ctx.strokeStyle = '#8a6a2e'; ctx.lineWidth = 2; roundRect(ctx, 7, -28, 12, 13, 3); ctx.stroke();
      break;
    }
    case 'husk': {
      body('#3a3532', 13, 22, 2);
      ctx.fillStyle = '#4a423c'; ctx.beginPath(); ctx.ellipse(2, -8, 11, 13, 0.3, 0, 7); ctx.fill();
      head('#8d8578', 6.5, -17);
      ctx.fillStyle = '#ff5a3a';
      ctx.beginPath(); ctx.arc(3, -18, 1.8, 0, 7); ctx.arc(8, -17, 1.8, 0, 7); ctx.fill();
      ctx.strokeStyle = '#2c2724'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(8, -4); ctx.lineTo(19, 4); ctx.moveTo(-6, -2); ctx.lineTo(-15, 8); ctx.stroke();
      ctx.strokeStyle = '#c9c2b4'; ctx.lineWidth = 1.6;
      for (const [cx2, cy2] of [[19, 4], [-15, 8]]) {
        ctx.beginPath(); ctx.moveTo(cx2, cy2); ctx.lineTo(cx2 + 5, cy2 + 3);
        ctx.moveTo(cx2, cy2 + 3); ctx.lineTo(cx2 + 5, cy2 + 6); ctx.stroke();
      }
      break;
    }
    case 'shade': {
      ctx.fillStyle = 'rgba(40,36,64,0.92)';
      ctx.beginPath();
      ctx.moveTo(-11, 20); ctx.quadraticCurveTo(-14, -8, -5, -18);
      ctx.quadraticCurveTo(4, -30, 9, -16); ctx.quadraticCurveTo(14, 2, 10, 20);
      ctx.lineTo(4, 13); ctx.lineTo(-2, 20); ctx.lineTo(-7, 13); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#141126'; ctx.beginPath(); ctx.arc(2, -16, 7, 0, 7); ctx.fill();
      ctx.fillStyle = '#b8a8ff';
      ctx.beginPath(); ctx.arc(0, -17, 1.7, 0, 7); ctx.arc(6, -17, 1.7, 0, 7); ctx.fill();
      ctx.strokeStyle = '#cfd4ff'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(10, -2); ctx.lineTo(20, -10); ctx.stroke();
      break;
    }
    case 'spitter': {
      body('#5c4a3a', 14, 24);
      ctx.fillStyle = '#8a6a4a'; ctx.beginPath(); ctx.ellipse(0, 2, 13, 15, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#ff8c3a';
      for (const [ox, oy, r] of [[-6, -4, 3], [4, 4, 4], [-2, 10, 2.6], [7, -8, 2.4]]) {
        ctx.beginPath(); ctx.arc(ox, oy, r, 0, 7); ctx.fill();
      }
      head('#a8875f', 7, -18);
      ctx.fillStyle = '#2c1c10'; ctx.beginPath(); ctx.ellipse(6, -14, 4.5, 3, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffb84d'; ctx.beginPath(); ctx.arc(6, -14, 2, 0, 7); ctx.fill();
      break;
    }
    case 'brute': {
      body('#453a34', 19, 34, -4);
      ctx.fillStyle = '#5a4a3e'; roundRect(ctx, -17, -22, 34, 36, 8); ctx.fill();
      ctx.fillStyle = '#6e5a4a'; roundRect(ctx, -17, -22, 34, 12, 8); ctx.fill();
      head('#9a8a76', 8, -27);
      ctx.fillStyle = '#ff5a3a';
      ctx.beginPath(); ctx.arc(3, -28, 2, 0, 7); ctx.arc(9, -28, 2, 0, 7); ctx.fill();
      ctx.strokeStyle = '#3a2f28'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(14, -12); ctx.lineTo(24, 8); ctx.moveTo(-14, -12); ctx.lineTo(-22, 6); ctx.stroke();
      ctx.fillStyle = '#ff8c3a';
      ctx.beginPath(); ctx.moveTo(-6, -20); ctx.lineTo(-2, -6); ctx.lineTo(2, -18); ctx.closePath(); ctx.fill();
      break;
    }
    default: body('#888');
  }
  ctx.restore();
}

function drawUnits(ctx, state, t) {
  const sorted = [...state.units].filter((u) => u.alive).sort((a, b) => a.y - b.y);
  for (const unit of sorted) {
    const cx = tilePx(unit.px) + TILE / 2;
    const cy = tilePy(unit.py) + TILE / 2 + 4;
    if (state.selected === unit) {
      ctx.strokeStyle = GOLD; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(cx, cy + 20, 22, 8, 0, 0, 7); ctx.stroke();
      ctx.fillStyle = GOLD;
      ctx.beginPath(); ctx.moveTo(cx - 7, cy - 52); ctx.lineTo(cx + 7, cy - 52); ctx.lineTo(cx, cy - 42); ctx.closePath(); ctx.fill();
    }
    if (state.targetHover === unit) {
      ctx.strokeStyle = '#ff5040'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(cx, cy + 20, 22, 8, 0, 0, 7); ctx.stroke();
    }
    const spent = unit.side === 'player' && unit.acted && state.phase === 'player';
    ctx.save();
    if (spent) ctx.globalAlpha = 0.45;
    if (unit.flash > 0) { ctx.shadowColor = '#ff4030'; ctx.shadowBlur = 18; }
    drawFigure(ctx, unit, cx, cy, unit.cls === 'brute' ? 1.12 : 1, t);
    ctx.restore();
    // Class glyph chip + HP bar: the two things a glance must catch.
    ctx.fillStyle = unit.side === 'player' ? '#2e5a8a' : '#7a2e22';
    roundRect(ctx, cx - 24, cy - 34, 15, 15, 4); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 11px Georgia, serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(CLASSES[unit.cls].glyph.toUpperCase(), cx - 16.5, cy - 26);
    const w = 40, frac = Math.max(0, unit.hp / unit.maxHp);
    ctx.fillStyle = 'rgba(10,8,6,0.75)'; ctx.fillRect(cx - w / 2 - 1, cy + 25, w + 2, 7);
    ctx.fillStyle = frac > 0.5 ? '#7dc95e' : frac > 0.25 ? '#ffb84d' : '#ff5040';
    ctx.fillRect(cx - w / 2, cy + 26, w * frac, 5);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 10px Georgia, serif';
    ctx.fillText(String(unit.hp), cx, cy + 29.5);
  }
}

function panelBox(ctx, x, y, w, h, title) {
  ctx.fillStyle = 'rgba(38,28,20,0.96)';
  roundRect(ctx, x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = '#5a4632'; ctx.lineWidth = 1.5; roundRect(ctx, x, y, w, h, 10); ctx.stroke();
  if (title) {
    ctx.fillStyle = GOLD; ctx.font = 'bold 13px Georgia, serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillText(title, x + 14, y + 22);
    ctx.strokeStyle = 'rgba(255,184,77,0.35)';
    ctx.beginPath(); ctx.moveTo(x + 14, y + 29); ctx.lineTo(x + w - 14, y + 29); ctx.stroke();
  }
}

function drawButton(ctx, state, id, x, y, w, h, label, opts = {}) {
  const hover = state.hoverButton === id;
  ctx.fillStyle = opts.primary ? (hover ? '#c96a2e' : '#a85524') : (hover ? '#4a3826' : '#382a1e');
  roundRect(ctx, x, y, w, h, 8); ctx.fill();
  ctx.strokeStyle = opts.primary ? GOLD : '#6e5638'; ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 8); ctx.stroke();
  ctx.fillStyle = opts.disabled ? '#7a6a55' : INK;
  ctx.font = 'bold 15px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  state.buttons.push({ id, x, y, w, h, disabled: !!opts.disabled });
}

function statLine(ctx, x, y, label, value) {
  ctx.fillStyle = DIM; ctx.font = '13px Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillText(label, x, y);
  ctx.fillStyle = INK; ctx.font = 'bold 13px Georgia, serif'; ctx.textAlign = 'right';
  ctx.fillText(value, x + 150, y);
}

function drawSidebar(ctx, state, t) {
  const x = PANEL_X, w = 488;
  // Turn order: wardens act, then wraiths — every unit, hp and spent state.
  panelBox(ctx, x, BOARD_Y, w, 196, 'TURN ORDER · TURN ' + state.turn + ' · ' + (state.phase === 'enemy' ? 'ENEMY PHASE' : state.phase === 'over' ? 'BATTLE OVER' : 'PLAYER PHASE'));
  const order = [...state.units].filter((u) => u.alive)
    .sort((a, b) => (a.side === b.side ? a.id - b.id : a.side === 'player' ? -1 : 1));
  order.forEach((u, i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const ux = x + 14 + col * 238, uy = BOARD_Y + 40 + row * 21;
    if (state.selected === u || state.actingUnit === u) {
      ctx.fillStyle = 'rgba(255,184,77,0.18)'; roundRect(ctx, ux - 4, uy - 13, 232, 19, 5); ctx.fill();
    }
    ctx.fillStyle = u.side === 'player' ? '#7db8e8' : '#ff9a7a';
    ctx.font = 'bold 12.5px Georgia, serif'; ctx.textAlign = 'left';
    const spent = u.side === 'player' && u.acted;
    ctx.globalAlpha = spent ? 0.45 : 1;
    ctx.fillText((u.side === 'player' ? '◆ ' : '✦ ') + u.name + ' · ' + CLASSES[u.cls].label, ux, uy);
    ctx.fillStyle = DIM; ctx.textAlign = 'right'; ctx.font = '12.5px Georgia, serif';
    ctx.fillText(u.hp + '/' + u.maxHp + (spent ? ' ✓' : ''), ux + 228, uy);
    ctx.globalAlpha = 1;
  });
  ctx.fillStyle = DIM; ctx.font = '12px Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillText('◆ warden   ✦ wraith   ✓ acted   blue = move   red = strike range   pink tick = danger', x + 14, BOARD_Y + 184);

  // Selected / inspected unit card.
  const focus = state.forecast ? state.forecast.defender : (state.selected || state.inspected);
  panelBox(ctx, x, BOARD_Y + 208, w, 168, focus ? 'UNIT' : 'ORDERS');
  if (focus) {
    drawFigure(ctx, focus, x + 52, BOARD_Y + 300, 1.25, t);
    ctx.fillStyle = INK; ctx.font = 'bold 21px Georgia, serif'; ctx.textAlign = 'left';
    ctx.fillText(focus.name, x + 100, BOARD_Y + 262);
    ctx.fillStyle = GOLD; ctx.font = '14px Georgia, serif';
    ctx.fillText(CLASSES[focus.cls].label + ' · ' + CLASSES[focus.cls].weapon, x + 100, BOARD_Y + 283);
    ctx.fillStyle = DIM; ctx.font = 'italic 13px Georgia, serif';
    ctx.fillText(CLASSES[focus.cls].blurb, x + 100, BOARD_Y + 303);
    const sx = x + 100, sy = BOARD_Y + 326;
    statLine(ctx, sx, sy, 'HP', focus.hp + ' / ' + focus.maxHp);
    statLine(ctx, sx, sy + 19, 'Attack / Defence', focus.atk + ' / ' + focus.def);
    statLine(ctx, sx + 190, sy, 'Move', String(focus.move));
    statLine(ctx, sx + 190, sy + 19, 'Range', focus.range[0] === focus.range[1] ? String(focus.range[0]) : focus.range[0] + '–' + focus.range[1]);
    const terr = state.terrainNameAt(focus.x, focus.y);
    ctx.fillStyle = DIM; ctx.font = '13px Georgia, serif'; ctx.textAlign = 'left';
    ctx.fillText('Standing on: ' + terr, sx, sy + 40);
  } else {
    ctx.fillStyle = DIM; ctx.font = '14.5px Georgia, serif'; ctx.textAlign = 'left';
    const lines = [
      'Click a warden to see its blue move range.',
      'Move, then strike a red-ringed wraith — the',
      'forecast shows damage, hit% and the counter',
      'before you commit. Flank (+15 hit), take hills',
      '(+2 dmg), hide in charwood (−20 enemy hit).',
      'Tab: next warden · D: danger zone · E: end turn.',
    ];
    lines.forEach((l, i) => ctx.fillText(l, x + 16, BOARD_Y + 262 + i * 20));
  }

  // Forecast / action area.
  const ay = BOARD_Y + 388;
  if (state.forecast) {
    const f = state.forecast;
    panelBox(ctx, x, ay, w, 168, 'DAMAGE FORECAST — CONFIRM?');
    ctx.textAlign = 'left';
    ctx.fillStyle = '#7db8e8'; ctx.font = 'bold 16px Georgia, serif';
    ctx.fillText(f.attacker.name + ' → ' + f.defender.name, x + 16, ay + 54);
    ctx.fillStyle = INK; ctx.font = 'bold 20px Georgia, serif';
    ctx.fillText(f.exchange.strike.damage + ' dmg · ' + f.exchange.strike.hit + '% hit' + (f.exchange.strike.lethal ? ' · LETHAL' : ''), x + 16, ay + 80);
    ctx.fillStyle = DIM; ctx.font = '13px Georgia, serif';
    ctx.fillText(f.exchange.strike.notes.join(' · ') || 'no modifiers', x + 16, ay + 100);
    if (f.exchange.counter) {
      ctx.fillStyle = '#ff9a7a'; ctx.font = 'bold 15px Georgia, serif';
      ctx.fillText('Counter: ' + f.exchange.counter.damage + ' dmg · ' + f.exchange.counter.hit + '% hit', x + 16, ay + 122);
    } else {
      ctx.fillStyle = '#7dc95e'; ctx.font = 'bold 15px Georgia, serif';
      ctx.fillText(f.heal ? 'Mends ' + f.heal + ' HP — no counter.' : 'No counterattack.', x + 16, ay + 122);
    }
    drawButton(ctx, state, 'confirm', x + 16, ay + 132, 210, 30, f.heal ? '✓ Heal' : '⚔ Strike!', { primary: true });
    drawButton(ctx, state, 'cancel', x + 240, ay + 132, 150, 30, 'Back');
  } else if (state.mode === 'action' && state.selected) {
    panelBox(ctx, x, ay, w, 168, state.selected.name.toUpperCase() + ' — CHOOSE ACTION');
    ctx.fillStyle = DIM; ctx.font = '14px Georgia, serif'; ctx.textAlign = 'left';
    ctx.fillText(state.targets.length
      ? 'Click a red-ringed target, or wait here.'
      : 'No target in range from here. Wait, or undo the move.', x + 16, ay + 56);
    drawButton(ctx, state, 'wait', x + 16, ay + 76, 200, 38, 'Wait here', { primary: true });
    drawButton(ctx, state, 'undo', x + 232, ay + 76, 200, 38, '↩ Undo move');
    ctx.fillStyle = DIM; ctx.font = '13px Georgia, serif';
    ctx.fillText('Shrine tiles mend 6 HP at the start of your turn.', x + 16, ay + 142);
  } else {
    panelBox(ctx, x, ay, w, 168, 'WAR TABLE');
    const left = state.units.filter((u) => u.alive && u.side === 'enemy').length;
    const ours = state.units.filter((u) => u.alive && u.side === 'player').length;
    ctx.fillStyle = INK; ctx.font = '15px Georgia, serif'; ctx.textAlign = 'left';
    ctx.fillText('Wardens standing: ' + ours + ' / 5      Wraiths left: ' + left, x + 16, ay + 56);
    ctx.fillStyle = DIM; ctx.font = '13.5px Georgia, serif';
    ctx.fillText('Objective: ' + state.map.objective, x + 16, ay + 80);
    ctx.fillText('Par: ' + state.map.par + ' turns · Kills: ' + state.kills + ' · Wardens lost: ' + state.losses, x + 16, ay + 102);
    drawButton(ctx, state, 'danger', x + 16, ay + 118, 200, 36, state.showDanger ? 'Danger: ON (D)' : 'Danger zone (D)');
    drawButton(ctx, state, 'restart', x + 232, ay + 118, 200, 36, 'Restart map');
  }

  drawButton(ctx, state, 'endturn', x, BOARD_Y + 568, w, 44,
    state.phase === 'player' ? '▶  END TURN  (E)  —  wraiths move next' : 'Wraiths are moving…',
    { primary: state.phase === 'player', disabled: state.phase !== 'player' });
}

function drawHeader(ctx, state) {
  const g = ctx.createLinearGradient(0, 0, 0, 74);
  g.addColorStop(0, '#2c2016'); g.addColorStop(1, '#1d150f');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 1280, 74);
  ctx.fillStyle = GOLD; ctx.font = 'bold 30px Georgia, serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillText('🔥 EMBERLINE', 24, 42);
  ctx.fillStyle = DIM; ctx.font = '14px Georgia, serif';
  ctx.fillText('turn-based tactics · 5 wardens · 3 maps · 9 unit classes · flank, high ground & cover', 24, 64);
  ctx.textAlign = 'right';
  ctx.fillStyle = INK; ctx.font = 'bold 19px Georgia, serif';
  ctx.fillText(state.map.title, 1256, 38);
  ctx.fillStyle = state.phase === 'enemy' ? '#ff9a7a' : '#7dc95e';
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillText('Turn ' + state.turn + ' — ' + (state.phase === 'enemy' ? 'ENEMY PHASE' : state.phase === 'over' ? 'BATTLE OVER' : 'PLAYER PHASE'), 1256, 62);
}

function drawLog(ctx, state) {
  const x = BOARD_X, y = BOARD_Y + ROWS * TILE + 14, w = COLS * TILE;
  panelBox(ctx, x, y, w, 128, 'BATTLE LOG');
  ctx.font = '14px Georgia, serif'; ctx.textAlign = 'left';
  state.log.slice(-4).forEach((line, i) => {
    ctx.fillStyle = i === Math.min(3, state.log.length - 1) ? INK : DIM;
    ctx.fillText(line, x + 16, y + 52 + i * 20);
  });
}

function drawFloaters(ctx, state, t) {
  for (const f of state.floaters) {
    const age = (t - f.born) / 1400;
    if (age > 1) continue;
    ctx.save();
    ctx.globalAlpha = 1 - age * age;
    ctx.fillStyle = f.color;
    ctx.font = 'bold 24px Georgia, serif'; ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.lineWidth = 4;
    const fx = tilePx(f.x) + TILE / 2, fy = tilePy(f.y) - 14 - age * 44;
    ctx.strokeText(f.text, fx, fy);
    ctx.fillText(f.text, fx, fy);
    ctx.restore();
  }
  for (const p of state.particles) {
    const age = (t - p.born) / p.life;
    if (age > 1) continue;
    ctx.save();
    ctx.globalAlpha = 1 - age;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x + p.vx * age * 60, p.y + p.vy * age * 60 + age * age * 30, p.r * (1 - age * 0.5), 0, 7);
    ctx.fill();
    ctx.restore();
  }
}

function drawBanner(ctx, state, t) {
  if (!state.banner) return;
  const age = t - state.banner.born;
  if (age > 1600) return;
  const a = age < 200 ? age / 200 : age > 1200 ? 1 - (age - 1200) / 400 : 1;
  ctx.save();
  ctx.globalAlpha = Math.max(0, a);
  ctx.fillStyle = 'rgba(16,10,6,0.72)';
  ctx.fillRect(BOARD_X, BOARD_Y + 218, COLS * TILE, 92);
  ctx.fillStyle = state.banner.color || GOLD;
  ctx.font = 'bold 44px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText(state.banner.text, BOARD_X + COLS * TILE / 2, BOARD_Y + 262);
  if (state.banner.sub) {
    ctx.fillStyle = INK; ctx.font = '16px Georgia, serif';
    ctx.fillText(state.banner.sub, BOARD_X + COLS * TILE / 2, BOARD_Y + 290);
  }
  ctx.restore();
}

function drawOverlayScreen(ctx, state, t) {
  if (state.screen === 'title') {
    ctx.fillStyle = 'rgba(12,8,5,0.88)'; ctx.fillRect(0, 0, 1280, 800);
    ctx.textAlign = 'center';
    ctx.fillStyle = GOLD; ctx.font = 'bold 84px Georgia, serif';
    ctx.fillText('🔥 EMBERLINE', 640, 210);
    ctx.fillStyle = INK; ctx.font = '21px Georgia, serif';
    ctx.fillText('Five lantern-wardens. Three beacon maps. One burned valley of wraiths.', 640, 258);
    ctx.fillStyle = DIM; ctx.font = '16.5px Georgia, serif';
    const lines = [
      'Grid tactics with real positioning: blue move ranges, red strike ranges,',
      'a damage forecast before every blow, flanking, high ground and charwood cover.',
      'Knight · Lancer · Archer · Mage · Cleric  vs  Husk · Shade · Spitter · Brute',
      'Rout every wraith on each map. The beacon shrine mends whoever holds it.',
    ];
    lines.forEach((l, i) => ctx.fillText(l, 640, 306 + i * 27));
    state.units.filter((u) => u.side === 'player').forEach((u, i) => {
      drawFigure(ctx, u, 440 + i * 100, 520, 1.5, t);
      ctx.fillStyle = DIM; ctx.font = '13px Georgia, serif';
      ctx.fillText(u.name, 440 + i * 100, 566);
    });
    drawButton(ctx, state, 'start', 490, 606, 300, 54, '▶  Light the beacon', { primary: true });
    ctx.fillStyle = DIM; ctx.font = '13.5px Georgia, serif';
    ctx.fillText('Mouse + keyboard · Tab next warden · D danger zone · E end turn · M mute', 640, 700);
  } else if (state.screen === 'victory' || state.screen === 'defeat') {
    ctx.fillStyle = 'rgba(12,8,5,0.78)'; ctx.fillRect(0, 0, 1280, 800);
    ctx.textAlign = 'center';
    const win = state.screen === 'victory';
    ctx.fillStyle = win ? GOLD : '#ff7a5e'; ctx.font = 'bold 72px Georgia, serif';
    ctx.fillText(win ? '🔥 BEACON LIT' : '🌑 THE LIGHT FAILS', 640, 270);
    ctx.fillStyle = INK; ctx.font = '20px Georgia, serif';
    ctx.fillText(win
      ? state.map.title + ' cleared in ' + state.turn + ' turns (par ' + state.map.par + ') · ' + state.kills + ' wraiths routed · ' + state.losses + ' wardens lost'
      : 'The wraiths snuffed the beacon on turn ' + state.turn + '. Reposition, use cover, and try again.', 640, 322);
    if (win && state.mapIndex < 2) {
      drawButton(ctx, state, 'nextmap', 470, 380, 340, 54, '▶  Next map', { primary: true });
    } else if (win) {
      ctx.fillStyle = GOLD; ctx.font = 'bold 24px Georgia, serif';
      ctx.fillText('The whole Emberline burns again. Campaign complete!', 640, 400);
      drawButton(ctx, state, 'again', 470, 440, 340, 54, '↻  Play the campaign again', { primary: true });
    } else {
      drawButton(ctx, state, 'retry', 470, 380, 340, 54, '↻  Retry this map', { primary: true });
    }
  }
}

export function render(ctx, state, t) {
  state.buttons = [];
  ctx.fillStyle = '#17120e'; ctx.fillRect(0, 0, 1280, 800);
  drawHeader(ctx, state);
  // Board frame
  ctx.fillStyle = '#241a12';
  roundRect(ctx, BOARD_X - 8, BOARD_Y - 8, COLS * TILE + 16, ROWS * TILE + 16, 12); ctx.fill();
  ctx.strokeStyle = '#5a4632'; ctx.lineWidth = 2;
  roundRect(ctx, BOARD_X - 8, BOARD_Y - 8, COLS * TILE + 16, ROWS * TILE + 16, 12); ctx.stroke();
  drawTerrain(ctx, state, t);
  drawOverlays(ctx, state);
  drawUnits(ctx, state, t);
  drawFloaters(ctx, state, t);
  drawBanner(ctx, state, t);
  drawSidebar(ctx, state, t);
  drawLog(ctx, state);
  drawOverlayScreen(ctx, state, t);
}
