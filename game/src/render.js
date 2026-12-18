// Tidebound Duel — all drawing. A deep-sea card table on one 1280x720
// canvas: hero panels, the telegraphed intent banner, both boards, both
// hands, and the title / victory / defeat screens. Cards are painted
// procedurally per suit (colour + shape + motif), so values stay legible
// at thumbnail size and no image files are needed.

import { SUITS, OPPONENTS } from './cards.js';

export const W = 1280;
export const H = 720;
const FONT = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';

/** Geometry shared by drawing and hit-testing. */
export function layout(state) {
  const boardRow = (count, y) => {
    const w = 112, h = 152, gap = 18;
    const total = 4 * w + 3 * gap;
    const x0 = (W - total) / 2;
    return Array.from({ length: 4 }, (_, i) => ({ x: x0 + i * (w + gap), y, w, h, filled: i < count }));
  };
  const hand = state.player ? state.player.hand : [];
  const hw = 128, hh = 178;
  const step = hand.length <= 5 ? hw + 10 : Math.min(hw + 10, 760 / Math.max(1, hand.length - 1));
  const handW = hand.length ? hw + step * (hand.length - 1) : 0;
  const handRects = hand.map((card, i) => {
    const lifted = i === state.hoverHand || i === state.selectedHand;
    return { x: (W - handW) / 2 + i * step, y: H - hh - 4 - (lifted ? 30 : 0), w: hw, h: hh, card, index: i };
  });
  const enemyHand = (state.enemy ? state.enemy.hand : []).map((card, i) => {
    const bw = 52, bh = 74, bstep = 40;
    const total = bw + bstep * Math.max(0, (state.enemy ? state.enemy.hand.length : 1) - 1);
    return { x: (W - total) / 2 + i * bstep, y: 64, w: bw, h: bh, card, index: i };
  });
  return {
    enemyBoard: boardRow(state.enemy ? state.enemy.board.length : 0, 158),
    playerBoard: boardRow(state.player ? state.player.board.length : 0, 340),
    handRects,
    enemyHand,
    enemyHero: { x: 22, y: 16, w: 238, h: 104 },
    playerHero: { x: 22, y: 548, w: 238, h: 150 },
    endTurn: { x: 1046, y: 556, w: 212, h: 66 },
    startButton: { x: W / 2 - 150, y: 596, w: 300, h: 64 },
    againButton: { x: W / 2 - 150, y: 540, w: 300, h: 64 },
  };
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'left', weight = 700) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function wrapText(ctx, str, x, y, maxWidth, size, color, lineHeight) {
  ctx.font = `600 ${size}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  const words = str.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    if (ctx.measureText(`${line} ${word}`).width > maxWidth && line) { lines.push(line); line = word; }
    else line = line ? `${line} ${word}` : word;
  }
  if (line) lines.push(line);
  lines.slice(0, 3).forEach((l, i) => ctx.fillText(l, x, y + i * lineHeight));
  return lines.length;
}

/** The suit glyph: circle / triangle / diamond / square. */
export function drawSuitShape(ctx, suit, cx, cy, r, fill) {
  const shape = SUITS[suit].shape;
  ctx.beginPath();
  if (shape === 'circle') ctx.arc(cx, cy, r, 0, Math.PI * 2);
  else if (shape === 'triangle') { ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r * 0.92, cy + r * 0.78); ctx.lineTo(cx - r * 0.92, cy + r * 0.78); ctx.closePath(); }
  else if (shape === 'diamond') { ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r * 0.78, cy); ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r * 0.78, cy); ctx.closePath(); }
  else rr(ctx, cx - r * 0.82, cy - r * 0.82, r * 1.64, r * 1.64, r * 0.22);
  ctx.fillStyle = fill;
  ctx.fill();
}

/** Procedural card art: a suit motif scene inside the art window. */
function drawCardArt(ctx, card, x, y, w, h) {
  const suit = SUITS[card.suit];
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, suit.deep);
  grad.addColorStop(1, suit.color);
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  const seed = card.uid * 37 % 13;
  if (card.suit === 'wave') {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 3;
    for (let row = 0; row < 4; row++) {
      ctx.beginPath();
      for (let px = 0; px <= w; px += 6) {
        const py = y + 14 + row * (h / 3.4) + Math.sin((px + seed * 9 + row * 22) / 16) * 6;
        px === 0 ? ctx.moveTo(x + px, py) : ctx.lineTo(x + px, py);
      }
      ctx.stroke();
    }
  } else if (card.suit === 'ember') {
    for (let i = 0; i < 5; i++) {
      const fx = x + w * (0.18 + i * 0.16);
      const fh = h * (0.45 + ((seed + i * 3) % 5) * 0.1);
      ctx.beginPath();
      ctx.moveTo(fx - 9, y + h);
      ctx.quadraticCurveTo(fx - 12, y + h - fh * 0.6, fx, y + h - fh);
      ctx.quadraticCurveTo(fx + 12, y + h - fh * 0.6, fx + 9, y + h);
      ctx.closePath();
      ctx.fillStyle = i % 2 ? 'rgba(255,170,60,0.85)' : 'rgba(255,90,40,0.9)';
      ctx.fill();
    }
  } else if (card.suit === 'bloom') {
    for (let i = 0; i < 6; i++) {
      const lx = x + 12 + ((seed * 17 + i * 29) % Math.max(20, w - 24));
      const ly = y + 12 + ((seed * 11 + i * 23) % Math.max(20, h - 24));
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate((seed + i) * 0.7);
      ctx.beginPath();
      ctx.ellipse(0, 0, 11, 5.5, 0, 0, Math.PI * 2);
      ctx.fillStyle = i % 2 ? 'rgba(190,255,205,0.8)' : 'rgba(90,220,140,0.85)';
      ctx.fill();
      ctx.restore();
    }
  } else {
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 3.5;
    for (let i = 0; i < 4; i++) {
      const gy = y + 14 + i * (h / 3.6);
      ctx.beginPath();
      ctx.moveTo(x + 8, gy);
      ctx.bezierCurveTo(x + w * 0.4, gy - 12, x + w * 0.6, gy + 12, x + w - 16, gy - 4);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x + w - 16, gy - 4, 6, Math.PI * 0.4, Math.PI * 1.9);
      ctx.stroke();
    }
  }
  // The creature: a bold suit-shape silhouette with two eyes.
  const cx = x + w / 2, cy = y + h / 2 + 2;
  drawSuitShape(ctx, card.suit, cx, cy, Math.min(w, h) * 0.3, 'rgba(10,16,32,0.78)');
  ctx.fillStyle = '#fff6d8';
  ctx.beginPath();
  ctx.arc(cx - 9, cy - 3, 3.4, 0, Math.PI * 2);
  ctx.arc(cx + 9, cy - 3, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * One face-up card. opts: playable (gold rim), selected, targetable
 * (red rim), dimmed (exhausted), showText for hand-sized cards.
 */
export function drawCard(ctx, card, rect, opts = {}) {
  const { x, y, w, h } = rect;
  const suit = SUITS[card.suit];
  ctx.save();
  ctx.translate(x + w / 2 + (card.dx || 0), y + h / 2 + (card.dy || 0));
  ctx.scale((card.scale || 1) * Math.max(0.05, Math.abs(card.flip ?? 1)), card.scale || 1);
  ctx.globalAlpha = card.alpha ?? 1;
  ctx.translate(-w / 2, -h / 2);
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 5;
  rr(ctx, 0, 0, w, h, 12);
  ctx.fillStyle = '#fdf6e3';
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.lineWidth = opts.selected ? 5 : opts.targetable ? 5 : opts.playable ? 4 : 2.5;
  ctx.strokeStyle = opts.selected ? '#ffd94d' : opts.targetable ? '#ff5347' : opts.playable ? '#ffb62e' : suit.deep;
  ctx.stroke();
  // Header band in the suit colour, with the suit shape and name.
  ctx.save();
  rr(ctx, 0, 0, w, h, 12);
  ctx.clip();
  ctx.fillStyle = suit.color;
  ctx.fillRect(0, 0, w, 30);
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.fillRect(0, 26, w, 4);
  ctx.restore();
  drawSuitShape(ctx, card.suit, 17, 15, 8, '#ffffff');
  let nameSize = 15;
  ctx.font = `800 ${nameSize}px ${FONT}`;
  while (ctx.measureText(card.name).width > w - 56 && nameSize > 9) {
    nameSize -= 0.5;
    ctx.font = `800 ${nameSize}px ${FONT}`;
  }
  text(ctx, card.name, 29, 16, nameSize, '#ffffff', 'left', 800);
  // Art window.
  const artY = 34, artH = h * 0.4;
  drawCardArt(ctx, card, 7, artY, w - 14, artH);
  ctx.strokeStyle = suit.deep;
  ctx.lineWidth = 2;
  ctx.strokeRect(7, artY, w - 14, artH);
  // Rules text.
  const keyword = card.kind === 'spell' ? '✦ SPELL' : card.guard ? '⬢ GUARD' : card.rush ? '» RUSH' : '';
  if (keyword) {
    const kw = ctx.measureText(keyword).width + 34;
    rr(ctx, (w - kw) / 2, artY + artH + 4, kw, 17, 8);
    ctx.fillStyle = suit.pale;
    ctx.fill();
    text(ctx, keyword, w / 2, artY + artH + 13, 11.5, suit.deep, 'center', 800);
  }
  // Keep the rules text clear of the attack/health badges in the corners.
  wrapText(ctx, card.text, w / 2, artY + artH + (keyword ? 34 : 16), w - 42, 11, '#3c3428', 13.5);
  // Cost gem, top-right, overlapping the band.
  ctx.beginPath();
  ctx.arc(w - 2, 2, 17, 0, Math.PI * 2);
  ctx.fillStyle = '#ffd94d';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#9a6a00';
  ctx.stroke();
  text(ctx, String(card.cost), w - 2, 3, 19, '#5c3d00', 'center', 900);
  if (card.kind === 'minion') {
    // Attack sword-badge bottom-left, health shield bottom-right.
    ctx.beginPath(); ctx.arc(15, h - 15, 16, 0, Math.PI * 2);
    ctx.fillStyle = '#d63a2a'; ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = '#7c1508'; ctx.stroke();
    text(ctx, String(card.atk), 15, h - 14, 18, '#ffffff', 'center', 900);
    ctx.beginPath(); ctx.arc(w - 15, h - 15, 16, 0, Math.PI * 2);
    ctx.fillStyle = card.hp < card.maxHp ? '#e07b1f' : '#1e9e57'; ctx.fill();
    ctx.strokeStyle = '#0c4d29'; ctx.stroke();
    text(ctx, String(card.hp), w - 15, h - 14, 18, '#ffffff', 'center', 900);
  }
  if (opts.dimmed) {
    rr(ctx, 0, 0, w, h, 12);
    ctx.fillStyle = 'rgba(24,30,52,0.42)';
    ctx.fill();
    text(ctx, 'resting', w / 2, h / 2, 13, 'rgba(255,255,255,0.85)', 'center', 700);
  }
  if (card.frozen) {
    rr(ctx, 0, 0, w, h, 12);
    ctx.fillStyle = 'rgba(150,220,255,0.45)';
    ctx.fill();
    text(ctx, '❄ FROZEN', w / 2, h / 2, 15, '#0b4a73', 'center', 900);
  }
  if (card.glow > 0) {
    rr(ctx, -3, -3, w + 6, h + 6, 14);
    ctx.strokeStyle = `rgba(255,217,77,${0.75 * card.glow})`;
    ctx.lineWidth = 5;
    ctx.stroke();
  }
  ctx.restore();
}

/** A face-down card back with the tide emblem. */
export function drawCardBack(ctx, rect) {
  const { x, y, w, h } = rect;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 4;
  rr(ctx, x, y, w, h, 9);
  const grad = ctx.createLinearGradient(x, y, x + w, y + h);
  grad.addColorStop(0, '#123a6e');
  grad.addColorStop(1, '#0a5e7a');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#d9b45b';
  ctx.stroke();
  rr(ctx, x + 6, y + 6, w - 12, h - 12, 6);
  ctx.strokeStyle = 'rgba(217,180,91,0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, Math.min(w, h) * 0.26, 0, Math.PI * 2);
  ctx.fillStyle = '#d9b45b';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x + w / 2 + 6, y + h / 2 - 4, Math.min(w, h) * 0.22, 0, Math.PI * 2);
  ctx.fillStyle = '#0e4a72';
  ctx.fill();
  ctx.restore();
}

function drawTable(ctx, t) {
  const grad = ctx.createRadialGradient(W / 2, H / 2, 120, W / 2, H / 2, 780);
  grad.addColorStop(0, '#14506e');
  grad.addColorStop(0.55, '#0d3552');
  grad.addColorStop(1, '#071a30');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  // Felt ellipse and tide rings.
  ctx.save();
  ctx.translate(W / 2, H / 2 - 6);
  ctx.scale(1, 0.52);
  for (const [r, a] of [[560, 0.1], [470, 0.14], [380, 0.1]]) {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(140,220,255,${a + 0.03 * Math.sin(t / 900 + r)})`;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(0, 0, 520, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(20,110,130,0.16)';
  ctx.fill();
  ctx.restore();
  // Centre divider with moon emblem.
  ctx.strokeStyle = 'rgba(217,180,91,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(300, 330); ctx.lineTo(W / 2 - 34, 330);
  ctx.moveTo(W / 2 + 34, 330); ctx.lineTo(W - 300, 330);
  ctx.stroke();
  ctx.beginPath(); ctx.arc(W / 2, 330, 17, 0, Math.PI * 2);
  ctx.fillStyle = '#d9b45b'; ctx.fill();
  ctx.beginPath(); ctx.arc(W / 2 + 7, 325, 14, 0, Math.PI * 2);
  ctx.fillStyle = '#0d3552'; ctx.fill();
}

function drawHeroPanel(ctx, rect, hero, isPlayer, state) {
  const suit = SUITS[hero.suit || 'wave'];
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;
  rr(ctx, rect.x, rect.y, rect.w, rect.h, 14);
  ctx.fillStyle = 'rgba(8,24,44,0.92)';
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = hero.targetable ? '#ff5347' : '#d9b45b';
  ctx.stroke();
  // Portrait disc with the keeper's suit shape.
  const px = rect.x + 42, py = rect.y + 42;
  ctx.beginPath(); ctx.arc(px, py, 30, 0, Math.PI * 2);
  ctx.fillStyle = suit.deep; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = suit.color; ctx.stroke();
  drawSuitShape(ctx, hero.suit || 'wave', px, py, 17, suit.pale);
  ctx.fillStyle = '#0a1428';
  ctx.beginPath(); ctx.arc(px - 6, py - 2, 2.6, 0, Math.PI * 2); ctx.arc(px + 6, py - 2, 2.6, 0, Math.PI * 2); ctx.fill();
  text(ctx, hero.name, rect.x + 84, rect.y + 26, hero.name.length > 16 ? 16 : 18, '#ffeec2', 'left', 800);
  let titleSize = 12.5;
  ctx.font = `600 ${titleSize}px ${FONT}`;
  while (ctx.measureText(hero.title || '').width > rect.w - 92 && titleSize > 9) {
    titleSize -= 0.5;
    ctx.font = `600 ${titleSize}px ${FONT}`;
  }
  text(ctx, hero.title || '', rect.x + 84, rect.y + 48, titleSize, '#9fc6e8', 'left', 600);
  // Life total: big heart and number, plus a bar.
  text(ctx, '♥', rect.x + 30, rect.y + 82, 26, '#ff5347', 'center', 900);
  text(ctx, `${hero.hp}`, rect.x + 62, rect.y + 82, 30, '#ffffff', 'left', 900);
  text(ctx, `/ ${hero.maxHp}`, rect.x + 62 + String(hero.hp).length * 19, rect.y + 84, 15, '#9fc6e8', 'left', 700);
  const barW = rect.w - 140;
  rr(ctx, rect.x + 128, rect.y + 74, barW, 14, 7);
  ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fill();
  rr(ctx, rect.x + 128, rect.y + 74, Math.max(0, barW * hero.hp / hero.maxHp), 14, 7);
  ctx.fillStyle = hero.hp / hero.maxHp > 0.35 ? '#2fd06f' : '#ff5347'; ctx.fill();
  if (isPlayer) {
    // Energy pips: filled gold for spendable, hollow for spent.
    text(ctx, 'ENERGY', rect.x + 24, rect.y + 116, 12, '#ffd94d', 'left', 800);
    for (let i = 0; i < hero.maxEnergy; i++) {
      ctx.beginPath();
      ctx.arc(rect.x + 102 + i * 24, rect.y + 116, 9, 0, Math.PI * 2);
      if (i < hero.energy) { ctx.fillStyle = '#ffd94d'; ctx.fill(); }
      ctx.lineWidth = 2; ctx.strokeStyle = '#ffd94d'; ctx.stroke();
    }
    text(ctx, `Deck ${hero.deck.length}`, rect.x + 24, rect.y + 140, 12.5, '#9fc6e8', 'left', 600);
    text(ctx, `Score ${state.score}`, rect.x + 110, rect.y + 140, 12.5, '#ffeec2', 'left', 700);
  } else {
    text(ctx, `Deck ${hero.deck.length}   Hand ${hero.hand.length}`, rect.x + 128, rect.y + 98, 12.5, '#9fc6e8', 'left', 600);
  }
  ctx.restore();
}

function drawIntentBanner(ctx, state) {
  // A strike that would kill the player next turn gets a louder banner.
  const lethal = state.intent.strike > 0 && state.intent.strike >= state.player.hp;
  const label = lethal ? `LETHAL NEXT TURN — ${state.intent.text}` : state.intent.text;
  const w = lethal ? 700 : 620, x = (W - w) / 2, y = 12, h = 44;
  rr(ctx, x, y, w, h, 22);
  ctx.fillStyle = lethal ? 'rgba(120,10,16,0.95)' : 'rgba(60,16,20,0.88)';
  ctx.fill();
  ctx.lineWidth = lethal ? 3.5 : 2;
  ctx.strokeStyle = lethal ? '#ffd94d' : '#ff8a5c';
  ctx.stroke();
  text(ctx, '⚠', x + 30, y + h / 2, 22, '#ffb62e', 'center', 900);
  text(ctx, label, x + w / 2 + 12, y + h / 2, lethal ? 17 : 18, '#ffe3d3', 'center', 800);
}

function drawButton(ctx, rect, label, sub, enabled, hot) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;
  rr(ctx, rect.x, rect.y, rect.w, rect.h, 16);
  const grad = ctx.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.h);
  if (enabled) { grad.addColorStop(0, hot ? '#ffc93d' : '#f0a81e'); grad.addColorStop(1, '#c9740a'); }
  else { grad.addColorStop(0, '#3a4a63'); grad.addColorStop(1, '#24334a'); }
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = enabled ? '#ffe9a8' : '#5a708f';
  ctx.stroke();
  text(ctx, label, rect.x + rect.w / 2, rect.y + rect.h / 2 - (sub ? 11 : 0), 24, enabled ? '#3d2400' : '#9fc6e8', 'center', 900);
  if (sub) text(ctx, sub, rect.x + rect.w / 2, rect.y + rect.h / 2 + 17, 13, enabled ? '#6b4200' : '#7d97b5', 'center', 700);
  ctx.restore();
}

function drawBattle(ctx, state, t) {
  const L = layout(state);
  drawTable(ctx, t);
  // Round / ladder marker, top right.
  text(ctx, `Duel ${state.level + 1} of 3 · Round ${state.round}`, W - 24, 30, 16, '#ffeec2', 'right', 800);
  text(ctx, state.turn === 'player' ? 'Your turn' : 'Enemy turn', W - 24, 56, 14,
    state.turn === 'player' ? '#2fd06f' : '#ff8a5c', 'right', 800);
  drawIntentBanner(ctx, state);
  for (const r of L.enemyHand) drawCardBack(ctx, r);
  // Empty board slots.
  for (const row of [L.enemyBoard, L.playerBoard]) {
    for (const slot of row) {
      if (!slot.filled) {
        rr(ctx, slot.x, slot.y, slot.w, slot.h, 12);
        ctx.strokeStyle = 'rgba(160,210,240,0.28)';
        ctx.lineWidth = 2;
        ctx.setLineDash([7, 6]);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
  }
  const targeting = state.selectedBoard >= 0 || state.selectedHand >= 0;
  state.enemy.board.forEach((card, i) => {
    drawCard(ctx, card, L.enemyBoard[i], { targetable: targeting && state.validTargets.has(card.uid) });
  });
  state.player.board.forEach((card, i) => {
    drawCard(ctx, card, L.playerBoard[i], {
      selected: i === state.selectedBoard,
      playable: state.turn === 'player' && !card.exhausted && !card.frozen && state.selectedBoard !== i,
      dimmed: card.exhausted,
    });
  });
  drawHeroPanel(ctx, L.enemyHero, { ...state.enemy, targetable: targeting && state.validTargets.has('hero') }, false, state);
  drawHeroPanel(ctx, L.playerHero, state.player, true, state);
  // Hint / log line above the hand, on a pill so it stays readable over
  // the table art and the hand's key hints.
  ctx.font = `700 16.5px ${FONT}`;
  const hintW = Math.min(W - 80, ctx.measureText(state.hint).width + 36);
  rr(ctx, (W - hintW) / 2, 502, hintW, 28, 14);
  ctx.fillStyle = 'rgba(8,24,44,0.78)';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(160,210,240,0.45)';
  ctx.stroke();
  text(ctx, state.hint, W / 2, 517, 16.5, '#ffeec2', 'center', 700);
  // Aiming line from the selected attacker to the pointer.
  if (state.selectedBoard >= 0 && state.mouse) {
    const from = L.playerBoard[state.selectedBoard];
    ctx.save();
    ctx.setLineDash([8, 7]);
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(255,83,71,0.9)';
    ctx.beginPath();
    ctx.moveTo(from.x + from.w / 2, from.y);
    ctx.quadraticCurveTo((from.x + from.w / 2 + state.mouse.x) / 2,
      Math.min(from.y, state.mouse.y) - 70, state.mouse.x, state.mouse.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(state.mouse.x, state.mouse.y, 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  // Player hand, selected/hovered last so it sits on top.
  const order = [...L.handRects].sort((a, b) =>
    ((a.index === state.hoverHand || a.index === state.selectedHand) ? 1 : 0) -
    ((b.index === state.hoverHand || b.index === state.selectedHand) ? 1 : 0));
  for (const r of order) {
    const affordable = state.turn === 'player' && r.card.cost <= state.player.energy &&
      (r.card.kind === 'spell' || state.player.board.length < 4);
    drawCard(ctx, r.card, r, { playable: affordable, selected: r.index === state.selectedHand });
    text(ctx, String(r.index + 1), r.x + r.w / 2, r.y - 12, 13, 'rgba(255,238,194,0.75)', 'center', 800);
  }
  drawButton(ctx, L.endTurn, 'END TURN', 'press E or Space', state.turn === 'player' && !state.busy, state.hoverEnd);
  text(ctx, state.muted ? 'M: sound off' : 'M: sound on', W - 24, 648, 13, '#9fc6e8', 'right', 600);
  text(ctx, '1–7 play card · click a ready card, then a target', W - 24, 672, 13, '#9fc6e8', 'right', 600);
  drawFx(ctx, state);
  if (state.banner) drawBanner(ctx, state.banner);
}

function drawFx(ctx, state) {
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fillStyle = p.color;
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of state.floaters) {
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life * 1.6));
    text(ctx, f.text, f.x, f.y, f.size || 30, f.color, 'center', 900);
  }
  ctx.globalAlpha = 1;
}

function drawBanner(ctx, banner) {
  const scale = banner.scale ?? 1;
  ctx.save();
  ctx.translate(W / 2, 330);
  ctx.scale(scale, scale);
  ctx.globalAlpha = banner.alpha ?? 1;
  const w = Math.max(460, banner.text.length * 21);
  rr(ctx, -w / 2, -46, w, 92, 20);
  ctx.fillStyle = 'rgba(10,20,40,0.92)';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = banner.color || '#ffd94d';
  ctx.stroke();
  text(ctx, banner.text, 0, banner.sub ? -16 : 0, 36, banner.color || '#ffd94d', 'center', 900);
  if (banner.sub) text(ctx, banner.sub, 0, 22, 17, '#e8f4ff', 'center', 700);
  ctx.restore();
}

function drawTitle(ctx, state, t) {
  drawTable(ctx, t);
  text(ctx, '🌊', W / 2, 74, 44, '#ffffff', 'center', 400);
  text(ctx, 'TIDEBOUND DUEL', W / 2, 138, 76, '#ffeec2', 'center', 900);
  text(ctx, 'A card duel of suits, resonance and readable intent', W / 2, 188, 21, '#bfe9ff', 'center', 700);
  // Four suit cards fanned as the emblem row.
  const suits = ['wave', 'ember', 'bloom', 'gale'];
  suits.forEach((suit, i) => {
    const card = state.titleCards[i];
    const x = W / 2 - 262 + i * 138;
    const bob = Math.sin(t / 700 + i * 1.4) * 5;
    drawCard(ctx, card, { x, y: 222 + bob, w: 124, h: 172 }, { playable: true });
  });
  // The ladder of keepers.
  OPPONENTS.forEach((opp, i) => {
    const x = W / 2 - 462 + i * 316, y = 428, w = 292, h = 92;
    rr(ctx, x, y, w, h, 14);
    ctx.fillStyle = i === state.level ? 'rgba(20,60,90,0.95)' : 'rgba(8,24,44,0.85)';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = i === state.level ? '#ffd94d' : 'rgba(159,198,232,0.5)';
    ctx.stroke();
    drawSuitShape(ctx, opp.suit, x + 34, y + 34, 16, SUITS[opp.suit].color);
    text(ctx, `${i + 1}. ${opp.name}`, x + 62, y + 30, 17, '#ffeec2', 'left', 800);
    text(ctx, `♥ ${opp.hp} · ${opp.title}`, x + 62, y + 54, 13, '#9fc6e8', 'left', 600);
    wrapText(ctx, opp.blurb, x + w / 2, y + 76, w - 28, 12.5, '#cfe8fa', 15);
  });
  const L = layout(state);
  drawButton(ctx, L.startButton, state.level === 0 ? '▶  START DUEL' : `▶  DUEL ${state.level + 1}`, 'click or press Enter', true, state.hoverStart);
  text(ctx, 'Play cards with energy · two of a suit in one turn = RESONANCE · the red banner foretells the enemy',
    W / 2, 688, 15, '#9fc6e8', 'center', 600);
  drawFx(ctx, state);
}

function drawEndScreen(ctx, state, t, won) {
  drawTable(ctx, t);
  const L = layout(state);
  // Dim the table behind the verdict panel.
  ctx.fillStyle = 'rgba(4,12,26,0.55)';
  ctx.fillRect(0, 0, W, H);
  const pw = 640, ph = 430, px = (W - pw) / 2, py = 96;
  rr(ctx, px, py, pw, ph, 24);
  ctx.fillStyle = 'rgba(8,24,44,0.96)';
  ctx.fill();
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = won ? '#ffd94d' : '#ff5347';
  ctx.stroke();
  text(ctx, won ? '🏆' : '🌊', W / 2, py + 66, 56, '#ffffff', 'center', 400);
  text(ctx, won ? 'VICTORY!' : 'THE TIDE TAKES YOU', W / 2, py + 132, won ? 62 : 46,
    won ? '#ffd94d' : '#ff8a7a', 'center', 900);
  const opp = OPPONENTS[state.level];
  text(ctx, won
    ? (state.level >= 2 ? 'The Drowned Queen bows. The deep court is yours!' : `${opp.name} yields the pier. The next keeper awaits…`)
    : `${opp.name} keeps the pier — this time. Shuffle up and try again.`,
    W / 2, py + 182, 18, '#e8f4ff', 'center', 700);
  // Score ledger.
  const rows = [
    ['Life remaining', won ? `${state.player.hp} ♥` : '0 ♥'],
    ['Rounds fought', String(state.round)],
    ['Resonances struck', String(state.resonances)],
    ['Score', String(state.score)],
  ];
  rows.forEach(([label, value], i) => {
    const y = py + 232 + i * 38;
    text(ctx, label, W / 2 - 170, y, 18, '#9fc6e8', 'left', 600);
    text(ctx, value, W / 2 + 170, y, 20, '#ffeec2', 'right', 900);
  });
  // Ladder progress pips.
  OPPONENTS.forEach((o, i) => {
    const cx = W / 2 - 70 + i * 70, cy = py + ph - 34;
    drawSuitShape(ctx, o.suit, cx, cy, 15, i < state.level || (won && i === state.level) ? '#ffd94d' : 'rgba(159,198,232,0.35)');
  });
  drawButton(ctx, L.againButton,
    won ? (state.level >= 2 ? '↻  PLAY AGAIN' : `▶  NEXT DUEL: ${OPPONENTS[state.level + 1].name.split(' ').slice(-1)[0].toUpperCase()}`) : '↻  TRY AGAIN',
    'click or press Enter', true, state.hoverStart);
  drawFx(ctx, state);
  if (state.banner) drawBanner(ctx, state.banner);
}

/** Draw whichever screen the state is on. */
export function drawScene(ctx, state, t) {
  ctx.clearRect(0, 0, W, H);
  if (state.screen === 'title') drawTitle(ctx, state, t);
  else if (state.screen === 'win') drawEndScreen(ctx, state, t, true);
  else if (state.screen === 'lose') drawEndScreen(ctx, state, t, false);
  else drawBattle(ctx, state, t);
}
