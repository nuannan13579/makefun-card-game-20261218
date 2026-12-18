// Tidebound Duel — game flow and input. Owns the state, the turn cycle
// (draw, spend energy, attack, read the enemy's intent, survive it),
// suit resonance, animation tweens, mouse/keyboard play, and the
// deterministic ?shot= staging used for screenshots.

import { SUITS, OPPONENTS, PLAYER_DECK, instantiate, buildDeck, makeRng } from './cards.js';
import { planIntent, chooseAiPlay, chooseSpellTarget, chooseAiAttack } from './ai.js';
import { drawScene, layout, W, H } from './render.js';
import { sfx, setMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = W;
canvas.height = H;

const params = new URLSearchParams(location.search);
const rng = makeRng(Number(params.get('seed')) || (Date.now() % 100000));

const state = {
  screen: 'title', level: 0, round: 1, turn: 'player', busy: false,
  player: null, enemy: null, intent: { text: 'Intent: —', strike: 0 },
  selectedHand: -1, selectedBoard: -1, hoverHand: -1, hoverEnd: false, hoverStart: false,
  validTargets: new Set(), hint: '', banner: null,
  particles: [], floaters: [], tweens: [],
  suitsThisTurn: {}, resonances: 0, score: 0, muted: false,
  titleCards: ['mist-serpent', 'phoenix-ash', 'elder-oak', 'sky-leviathan'].map(instantiate),
};

function newHero(name, title, suit, hp) {
  return { name, title, suit, hp, maxHp: hp, energy: 0, maxEnergy: 0, hand: [], deck: [], board: [] };
}

function startDuel(level) {
  const opp = OPPONENTS[level];
  state.level = level;
  state.round = 1;
  state.turn = 'player';
  state.busy = false;
  state.selectedHand = -1;
  state.selectedBoard = -1;
  state.resonances = 0;
  state.player = newHero('You, Tidebound', 'Challenger of the piers', 'wave', 30);
  state.player.deck = buildDeck(PLAYER_DECK, rng);
  state.enemy = newHero(opp.name, opp.title, opp.suit, opp.hp);
  state.enemy.deck = buildDeck(opp.deck, rng);
  for (let i = 0; i < 4; i++) drawInto(state.player, true);
  for (let i = 0; i < 4; i++) drawInto(state.enemy, true);
  state.screen = 'battle';
  beginPlayerTurn(true);
}

function drawInto(hero, silent = false) {
  if (hero.deck.length === 0 || hero.hand.length >= 8) return null;
  const card = hero.deck.pop();
  hero.hand.push(card);
  if (!silent) {
    card.dy = -60; card.alpha = 0; card.flip = 0.1;
    tween(320, (k) => { card.dy = -60 * (1 - k); card.alpha = k; card.flip = 0.1 + 0.9 * k; });
    if (hero === state.player) sfx.drawCard();
  }
  return card;
}

/** Tiny tween engine: fn(k) with k eased 0..1 over ms milliseconds. */
function tween(ms, fn, done) {
  state.tweens.push({ start: performance.now(), ms, fn, done });
}
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function burst(x, y, color, count = 22) {
  for (let i = 0; i < count; i++) {
    const angle = rng() * Math.PI * 2;
    const speed = 1 + rng() * 3.4;
    state.particles.push({
      x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 1.2,
      r: 2 + rng() * 3.5, life: 1, color,
    });
  }
}

function floater(x, y, textValue, color, size = 30) {
  state.floaters.push({ x, y, text: textValue, color, size, life: 1.15 });
}

function showBanner(textValue, sub, color, ms = 1300) {
  const banner = { text: textValue, sub, color, scale: 0.6, alpha: 0 };
  state.banner = banner;
  tween(220, (k) => { banner.scale = 0.6 + 0.4 * k; banner.alpha = k; });
  setTimeout(() => {
    tween(260, (k) => { banner.alpha = 1 - k; }, () => { if (state.banner === banner) state.banner = null; });
  }, ms);
}

function setHint(message) { state.hint = message; }

function refreshTargets() {
  state.validTargets = new Set();
  const guards = state.enemy.board.filter((c) => c.guard);
  const pool = guards.length ? guards : state.enemy.board;
  if (state.selectedBoard >= 0) {
    for (const c of pool) state.validTargets.add(c.uid);
    if (!guards.length) state.validTargets.add('hero');
  } else if (state.selectedHand >= 0) {
    const card = state.player.hand[state.selectedHand];
    if (card && card.kind === 'spell' && (card.effect.startsWith('damage') || card.effect === 'freeze')) {
      for (const c of state.enemy.board) state.validTargets.add(c.uid);
      if (card.effect.startsWith('damage')) state.validTargets.add('hero');
    }
  }
}

function beginPlayerTurn(first = false) {
  state.turn = 'player';
  state.suitsThisTurn = {};
  state.selectedHand = -1;
  state.selectedBoard = -1;
  const p = state.player;
  p.maxEnergy = Math.min(8, p.maxEnergy + 1);
  p.energy = p.maxEnergy;
  for (const c of p.board) { c.exhausted = false; }
  if (!first) drawInto(p);
  state.intent = planIntent(state);
  refreshTargets();
  setHint(first
    ? 'Your move: click a glowing card to play it. Two of a suit in one turn strike RESONANCE.'
    : 'Your turn — read the red intent banner, then answer it.');
  if (!first) { showBanner('YOUR TURN', `Round ${state.round} · energy ${p.energy}`, '#2fd06f', 800); sfx.turnStart(); }
}

function checkEnd() {
  if (state.enemy.hp <= 0 && state.screen === 'battle') {
    state.score += 300 + state.player.hp * 10;
    state.screen = 'win';
    showBanner('VICTORY!', `${state.enemy.name} yields`, '#ffd94d', 1600);
    burst(W / 2, 300, '#ffd94d', 60);
    burst(W / 2 - 200, 380, '#2fd06f', 36);
    burst(W / 2 + 200, 380, '#1f9be0', 36);
    sfx.win();
    return true;
  }
  if (state.player.hp <= 0 && state.screen === 'battle') {
    state.screen = 'lose';
    sfx.lose();
    return true;
  }
  return false;
}

function damageHero(hero, amount, x, y) {
  hero.hp = Math.max(0, hero.hp - amount);
  floater(x, y, `-${amount} ♥`, '#ff6b5e', 34);
  burst(x, y, '#ff5347', 18);
  sfx.hurt();
  if (hero === state.enemy) state.score += amount * 10;
}

function killIfDead(hero, card, rect) {
  if (card.hp > 0) return false;
  hero.board = hero.board.filter((c) => c !== card);
  burst(rect.x + rect.w / 2, rect.y + rect.h / 2, SUITS[card.suit].color, 30);
  floater(rect.x + rect.w / 2, rect.y + 30, 'sunk!', '#bfe9ff', 22);
  sfx.death();
  if (hero === state.enemy) state.score += 40;
  return true;
}

/** Suit resonance: the 2nd card of a suit in a turn draws; the 3rd rallies. */
function noteSuitPlayed(card) {
  const count = (state.suitsThisTurn[card.suit] || 0) + 1;
  state.suitsThisTurn[card.suit] = count;
  if (count === 2) {
    state.resonances++;
    state.score += 50;
    showBanner(`${SUITS[card.suit].name.toUpperCase()} RESONANCE!`, 'Two of a suit — draw a card', SUITS[card.suit].pale, 1200);
    sfx.resonance();
    setTimeout(() => drawInto(state.player), 350);
  } else if (count === 3) {
    state.resonances++;
    state.score += 80;
    for (const c of state.player.board) { c.atk += 1; c.glow = 1; }
    showBanner('TRIPLE RESONANCE!', 'Your whole board gains +1 attack', '#ffd94d', 1300);
    sfx.resonance();
  }
}

async function playHandCard(index) {
  const p = state.player;
  const card = p.hand[index];
  if (!card || state.busy || state.turn !== 'player') return;
  if (card.cost > p.energy) { setHint(`Not enough energy — ${card.name} costs ${card.cost}.`); return; }
  if (card.kind === 'minion' && p.board.length >= 4) { setHint('Your board is full (4 cards). Attack or end the turn.'); return; }
  if (card.kind === 'spell' && (card.effect.startsWith('damage') || card.effect === 'freeze')) {
    if (state.enemy.board.length === 0 && card.effect === 'freeze') { setHint('Nothing to freeze yet.'); return; }
    state.selectedHand = index;
    state.selectedBoard = -1;
    refreshTargets();
    setHint(`Choose a target for ${card.name} (click a red-rimmed enemy).`);
    sfx.click();
    return;
  }
  state.busy = true;
  p.energy -= card.cost;
  p.hand.splice(index, 1);
  state.selectedHand = -1;
  sfx.playCard();
  if (card.kind === 'minion') {
    card.exhausted = !card.rush;
    p.board.push(card);
    card.dy = 130; card.flip = 0.15; card.scale = 0.8;
    tween(380, (k) => { card.dy = 130 * (1 - k); card.flip = 0.15 + 0.85 * k; card.scale = 0.8 + 0.2 * k; });
    const L = layout(state);
    const rect = L.playerBoard[p.board.length - 1];
    burst(rect.x + rect.w / 2, rect.y + rect.h / 2, SUITS[card.suit].color, 16);
    applyOnPlay(p, card);
    setHint(card.rush ? `${card.name} can attack right now — click it, then a target.` : `${card.name} joins the board.`);
  } else {
    resolvePlayerSpell(card, null);
  }
  noteSuitPlayed(card);
  refreshTargets();
  await sleep(240);
  state.busy = false;
  checkEnd();
}

function applyOnPlay(owner, card) {
  const foe = owner === state.player ? state.enemy : state.player;
  if (card.onPlay === 'draw') setTimeout(() => drawInto(owner), 300);
  if (card.onPlay === 'ping') damageHero(foe, 1, foe === state.enemy ? 140 : 140, foe === state.enemy ? 70 : 610);
  if (card.onPlay === 'mend2' || card.onPlay === 'mend4') {
    const amount = card.onPlay === 'mend2' ? 2 : 4;
    owner.hp = Math.min(owner.maxHp, owner.hp + amount);
    floater(140, owner === state.player ? 610 : 70, `+${amount} ♥`, '#2fd06f', 30);
    sfx.heal();
  }
}

function resolvePlayerSpell(card, target) {
  const L = layout(state);
  if (card.effect === 'damage2' || card.effect === 'damage3') {
    const dmg = card.effect === 'damage3' ? 3 : 2;
    sfx.attack();
    if (target === 'hero') damageHero(state.enemy, dmg, 140, 70);
    else if (target) {
      target.hp -= dmg;
      const i = state.enemy.board.indexOf(target);
      const rect = L.enemyBoard[i];
      floater(rect.x + rect.w / 2, rect.y + 40, `-${dmg}`, '#ff6b5e', 32);
      burst(rect.x + rect.w / 2, rect.y + rect.h / 2, SUITS[card.suit].color, 20);
      killIfDead(state.enemy, target, rect);
    }
    setHint(`${card.name} lands for ${dmg}.`);
  } else if (card.effect === 'freeze' && target) {
    target.frozen = true;
    target.exhausted = true;
    sfx.freeze();
    setHint(`${target.name} is frozen solid — it skips its next attack.`);
  } else if (card.effect === 'wind') {
    state.player.hp = Math.min(state.player.maxHp, state.player.hp + 6);
    floater(140, 610, '+6 ♥', '#2fd06f', 32);
    sfx.heal();
    setTimeout(() => drawInto(state.player), 250);
    setHint('Second Wind: healed 6 and drew a card.');
  } else if (card.effect === 'insight') {
    setTimeout(() => { drawInto(state.player); setTimeout(() => drawInto(state.player), 180); }, 150);
    setHint('Pearl Insight: drew 2 cards.');
  }
}

async function castTargetedSpell(target) {
  const p = state.player;
  const card = p.hand[state.selectedHand];
  if (!card) return;
  state.busy = true;
  p.energy -= card.cost;
  p.hand.splice(state.selectedHand, 1);
  state.selectedHand = -1;
  sfx.playCard();
  resolvePlayerSpell(card, target);
  noteSuitPlayed(card);
  refreshTargets();
  await sleep(260);
  state.busy = false;
  checkEnd();
}

async function playerAttack(attacker, target) {
  if (state.busy) return;
  state.busy = true;
  state.selectedBoard = -1;
  refreshTargets();
  const L = layout(state);
  const aRect = L.playerBoard[state.player.board.indexOf(attacker)];
  const tRect = target === 'hero' ? L.enemyHero : L.enemyBoard[state.enemy.board.indexOf(target)];
  const dx = (tRect.x + tRect.w / 2) - (aRect.x + aRect.w / 2);
  const dy = (tRect.y + tRect.h / 2) - (aRect.y + aRect.h / 2);
  sfx.attack();
  await new Promise((resolve) => tween(300, (k) => {
    const reach = Math.sin(k * Math.PI) * 0.72;
    attacker.dx = dx * reach; attacker.dy = dy * reach; attacker.scale = 1 + Math.sin(k * Math.PI) * 0.14;
  }, resolve));
  attacker.dx = 0; attacker.dy = 0; attacker.scale = 1;
  attacker.exhausted = true;
  if (target === 'hero') {
    damageHero(state.enemy, attacker.atk, 140, 70);
    setHint(`${attacker.name} strikes ${state.enemy.name} for ${attacker.atk}!`);
  } else {
    target.hp -= attacker.atk;
    attacker.hp -= target.atk;
    floater(tRect.x + tRect.w / 2, tRect.y + 36, `-${attacker.atk}`, '#ff6b5e', 32);
    floater(aRect.x + aRect.w / 2, aRect.y + 36, `-${target.atk}`, '#ffb62e', 28);
    burst(tRect.x + tRect.w / 2, tRect.y + tRect.h / 2, '#ffd94d', 20);
    killIfDead(state.enemy, target, tRect);
    killIfDead(state.player, attacker, aRect);
    setHint(`${attacker.name} trades blows with ${target.name}.`);
  }
  state.busy = false;
  checkEnd();
}

async function endTurn() {
  if (state.turn !== 'player' || state.busy || state.screen !== 'battle') return;
  state.busy = true;
  state.turn = 'ai';
  state.selectedHand = -1;
  state.selectedBoard = -1;
  refreshTargets();
  showBanner(`${state.enemy.name.toUpperCase()}`, 'The intent comes due…', '#ff8a5c', 900);
  sfx.click();
  await sleep(950);
  await runAiTurn();
  if (checkEnd()) { state.busy = false; return; }
  state.round++;
  state.busy = false;
  beginPlayerTurn();
}

async function runAiTurn() {
  const e = state.enemy;
  e.maxEnergy = Math.min(8, e.maxEnergy + 1);
  e.energy = e.maxEnergy;
  for (const c of e.board) c.exhausted = c.frozen;
  drawInto(e);
  await sleep(420);
  // Spend energy: summon and cast until nothing worthwhile is affordable.
  for (let guard = 0; guard < 6; guard++) {
    const play = chooseAiPlay(state);
    if (!play) break;
    e.energy -= play.cost;
    e.hand.splice(e.hand.indexOf(play), 1);
    sfx.playCard();
    if (play.kind === 'minion') {
      play.exhausted = !play.rush;
      e.board.push(play);
      play.dy = -120; play.flip = 0.15;
      tween(380, (k) => { play.dy = -120 * (1 - k); play.flip = 0.15 + 0.85 * k; });
      applyOnPlay(e, play);
      setHint(`${e.name} summons ${play.name} (${play.atk}⚔ / ${play.hp}♥).`);
    } else {
      resolveAiSpell(play);
    }
    await sleep(620);
    if (checkEnd()) return;
  }
  // Attack with everything ready, one lunge at a time.
  for (const attacker of [...e.board]) {
    if (attacker.exhausted || attacker.frozen || !e.board.includes(attacker)) continue;
    const target = chooseAiAttack(state, attacker);
    if (!target) continue;
    await aiAttack(attacker, target);
    if (checkEnd()) return;
    await sleep(280);
  }
  for (const c of e.board) if (c.frozen) { c.frozen = false; c.exhausted = false; }
}

function resolveAiSpell(card) {
  const target = chooseSpellTarget(state, card);
  const L = layout(state);
  if (card.effect === 'damage2' || card.effect === 'damage3') {
    const dmg = card.effect === 'damage3' ? 3 : 2;
    sfx.attack();
    if (target === 'hero' || !target) damageHero(state.player, dmg, 140, 610);
    else {
      target.hp -= dmg;
      const rect = L.playerBoard[state.player.board.indexOf(target)];
      floater(rect.x + rect.w / 2, rect.y + 36, `-${dmg}`, '#ff6b5e', 32);
      killIfDead(state.player, target, rect);
    }
    setHint(`${state.enemy.name} casts ${card.name} for ${dmg}.`);
  } else if (card.effect === 'freeze' && target) {
    target.frozen = true;
    target.exhausted = true;
    sfx.freeze();
    setHint(`${target.name} is frozen by ${card.name}!`);
  } else if (card.effect === 'wind') {
    state.enemy.hp = Math.min(state.enemy.maxHp, state.enemy.hp + 6);
    floater(140, 70, '+6 ♥', '#2fd06f', 30);
    sfx.heal();
    drawInto(state.enemy);
  } else if (card.effect === 'insight') {
    drawInto(state.enemy);
    drawInto(state.enemy);
  }
}

async function aiAttack(attacker, target) {
  const L = layout(state);
  const aRect = L.enemyBoard[state.enemy.board.indexOf(attacker)];
  const tRect = target === 'hero' ? L.playerHero : L.playerBoard[state.player.board.indexOf(target)];
  const dx = (tRect.x + tRect.w / 2) - (aRect.x + aRect.w / 2);
  const dy = (tRect.y + tRect.h / 2) - (aRect.y + aRect.h / 2);
  sfx.attack();
  await new Promise((resolve) => tween(320, (k) => {
    const reach = Math.sin(k * Math.PI) * 0.72;
    attacker.dx = dx * reach; attacker.dy = dy * reach; attacker.scale = 1 + Math.sin(k * Math.PI) * 0.14;
  }, resolve));
  attacker.dx = 0; attacker.dy = 0; attacker.scale = 1;
  attacker.exhausted = true;
  if (target === 'hero') {
    damageHero(state.player, attacker.atk, 140, 610);
    setHint(`${attacker.name} hits you for ${attacker.atk}!`);
  } else {
    target.hp -= attacker.atk;
    attacker.hp -= target.atk;
    floater(tRect.x + tRect.w / 2, tRect.y + 36, `-${attacker.atk}`, '#ff6b5e', 32);
    floater(aRect.x + aRect.w / 2, aRect.y + 36, `-${target.atk}`, '#ffb62e', 28);
    burst(tRect.x + tRect.w / 2, tRect.y + tRect.h / 2, '#ffd94d', 20);
    killIfDead(state.player, target, tRect);
    killIfDead(state.enemy, attacker, aRect);
    setHint(`${attacker.name} crashes into ${target.name}.`);
  }
}

// ---------- input ----------

function pointerPos(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (W / rect.width),
    y: (event.clientY - rect.top) * (H / rect.height),
  };
}
const inside = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;

canvas.addEventListener('pointermove', (event) => {
  const p = pointerPos(event);
  state.mouse = p;
  const L = layout(state);
  state.hoverHand = -1;
  if (state.screen === 'battle') {
    for (let i = L.handRects.length - 1; i >= 0; i--) {
      if (inside(p, L.handRects[i])) { state.hoverHand = i; break; }
    }
    state.hoverEnd = inside(p, L.endTurn);
  }
  state.hoverStart = inside(p, state.screen === 'title' ? L.startButton : L.againButton);
  canvas.style.cursor = (state.hoverHand >= 0 || state.hoverEnd || state.hoverStart) ? 'pointer' : 'default';
});

canvas.addEventListener('pointerdown', (event) => {
  const p = pointerPos(event);
  const L = layout(state);
  if (state.screen === 'title') {
    if (inside(p, L.startButton)) { sfx.click(); startDuel(state.level); }
    return;
  }
  if (state.screen === 'win' || state.screen === 'lose') {
    if (inside(p, L.againButton)) {
      sfx.click();
      const next = state.screen === 'win' ? Math.min(2, state.level + 1) : state.level;
      if (state.screen === 'win' && state.level >= 2) state.score = 0;
      startDuel(state.screen === 'win' && state.level >= 2 ? 0 : next);
    }
    return;
  }
  if (state.turn !== 'player' || state.busy) return;
  if (inside(p, L.endTurn)) { endTurn(); return; }
  // Targeting a spell or an attack?
  if (state.selectedHand >= 0 || state.selectedBoard >= 0) {
    if (state.validTargets.has('hero') && inside(p, L.enemyHero)) {
      if (state.selectedHand >= 0) castTargetedSpell('hero');
      else playerAttack(state.player.board[state.selectedBoard], 'hero');
      return;
    }
    for (let i = 0; i < state.enemy.board.length; i++) {
      if (inside(p, L.enemyBoard[i])) {
        const target = state.enemy.board[i];
        if (!state.validTargets.has(target.uid)) {
          setHint(state.enemy.board.some((c) => c.guard)
            ? 'A GUARD card blocks the way — answer it first.'
            : 'That is not a valid target.');
          return;
        }
        if (state.selectedHand >= 0) castTargetedSpell(target);
        else playerAttack(state.player.board[state.selectedBoard], target);
        return;
      }
    }
  }
  // Pick an attacker.
  for (let i = 0; i < state.player.board.length; i++) {
    if (inside(p, L.playerBoard[i])) {
      const card = state.player.board[i];
      if (card.frozen) { setHint(`${card.name} is frozen and cannot attack.`); return; }
      if (card.exhausted) { setHint(`${card.name} is resting — it attacks next turn.`); return; }
      state.selectedBoard = state.selectedBoard === i ? -1 : i;
      state.selectedHand = -1;
      refreshTargets();
      if (state.selectedBoard >= 0) setHint(`${card.name} ready — click a red-rimmed target.`);
      sfx.click();
      return;
    }
  }
  // Play from hand (topmost first).
  for (let i = L.handRects.length - 1; i >= 0; i--) {
    if (inside(p, L.handRects[i])) { playHandCard(i); return; }
  }
  state.selectedHand = -1;
  state.selectedBoard = -1;
  refreshTargets();
});

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key === 'm') {
    state.muted = !state.muted;
    setMuted(state.muted);
    return;
  }
  if (state.screen === 'title' && (key === 'enter' || key === ' ')) { startDuel(state.level); return; }
  if ((state.screen === 'win' || state.screen === 'lose') && (key === 'enter' || key === ' ')) {
    canvas.dispatchEvent(new PointerEvent('pointerdown', { clientX: 0, clientY: 0 }));
    const next = state.screen === 'win' ? Math.min(2, state.level + 1) : state.level;
    startDuel(state.screen === 'win' && state.level >= 2 ? 0 : next);
    return;
  }
  if (state.screen !== 'battle' || state.turn !== 'player' || state.busy) return;
  if (key >= '1' && key <= '8') { playHandCard(Number(key) - 1); return; }
  if (key === 'e' || key === ' ') { event.preventDefault(); endTurn(); return; }
  if (key === 'a') {
    const ready = state.player.board.map((c, i) => [c, i]).filter(([c]) => !c.exhausted && !c.frozen);
    if (!ready.length) { setHint('No ready attackers — play a Rush card or end the turn.'); return; }
    const next = ready.find(([, i]) => i > state.selectedBoard) || ready[0];
    state.selectedBoard = next[1];
    state.selectedHand = -1;
    refreshTargets();
    setHint(`${next[0].name} ready — Enter strikes, or click a target.`);
    return;
  }
  if (key === 'enter' && state.selectedBoard >= 0) {
    const guards = state.enemy.board.filter((c) => c.guard);
    const target = guards.length ? guards[0] : 'hero';
    playerAttack(state.player.board[state.selectedBoard], target);
  }
  if (key === 'escape') {
    state.selectedHand = -1;
    state.selectedBoard = -1;
    refreshTargets();
  }
});

// ---------- screenshot staging (?shot=cover|title|combo|win) ----------

function stageBattle({ level = 1, round = 5, playerHp = 21, enemyHp = 17, energy = 5 } = {}) {
  startDuel(level);
  state.round = round;
  state.player.hp = playerHp;
  state.enemy.hp = enemyHp;
  state.player.maxEnergy = energy;
  state.player.energy = energy;
  state.enemy.maxEnergy = energy;
  state.score = 640;
  state.resonances = 2;
}

function give(hero, defIds, board = false) {
  const cards = defIds.map(instantiate);
  if (board) for (const c of cards) { c.exhausted = false; hero.board.push(c); }
  else hero.hand.push(...cards);
  return cards;
}

function stageShot(name) {
  if (name === 'title') { state.screen = 'title'; state.level = 0; return; }
  if (name === 'cover') {
    stageBattle();
    state.player.hand = [];
    state.enemy.hand = [];
    give(state.enemy, ['cinder-scout', 'brine-knight', 'phoenix-ash'], true);
    state.enemy.board[1].hp = 3;
    give(state.player, ['thorn-warden', 'mist-serpent', 'gale-dancer'], true);
    state.player.board[2].exhausted = true;
    give(state.player, ['tide-pup', 'surge', 'elder-oak', 'ember-imp', 'insight']);
    give(state.enemy, ['kindle', 'ash-archer', 'surge', 'cinder-golem']);
    state.selectedBoard = 1;
    state.intent = planIntent(state);
    refreshTargets();
    setHint('Mist Serpent ready — click a red-rimmed target. Two Wave cards this turn strike RESONANCE.');
    return;
  }
  if (name === 'combo') {
    stageBattle({ round: 6, playerHp: 18, enemyHp: 12, energy: 6 });
    state.player.hand = [];
    state.enemy.hand = [];
    give(state.enemy, ['brine-knight', 'ash-archer'], true);
    state.enemy.board[0].hp = 2;
    const board = give(state.player, ['pearl-oracle', 'mist-serpent', 'thorn-warden'], true);
    board[0].glow = 1; board[1].glow = 1;
    give(state.player, ['surge', 'elder-oak', 'gale-dancer', 'second-wind']);
    give(state.enemy, ['kindle', 'cinder-golem', 'surge']);
    state.intent = planIntent(state);
    state.banner = { text: 'WAVE RESONANCE!', sub: 'Two of a suit — draw a card  ·  +50 score', color: '#bfe9ff', scale: 1, alpha: 1 };
    floater(560, 300, '+50', '#ffd94d', 34);
    floater(760, 250, 'draw!', '#bfe9ff', 28);
    burst(640, 330, '#1f9be0', 34);
    burst(520, 420, '#ffd94d', 20);
    setHint('Resonance! Pearl Oracle + Mist Serpent — the tide rewards a matched suit.');
    return;
  }
  if (name === 'win') {
    stageBattle({ level: 1, round: 8, playerHp: 14, enemyHp: 0, energy: 6 });
    state.enemy.hp = 0;
    state.score = 1240;
    state.resonances = 3;
    state.screen = 'win';
    burst(420, 260, '#ffd94d', 30);
    burst(860, 260, '#2fd06f', 30);
    burst(640, 180, '#1f9be0', 30);
  }
}

// ---------- main loop ----------

function frame(now) {
  // Advance tweens with an ease-out curve.
  state.tweens = state.tweens.filter((tw) => {
    const k = Math.min(1, (now - tw.start) / tw.ms);
    tw.fn(1 - Math.pow(1 - k, 3));
    if (k >= 1 && tw.done) tw.done();
    return k < 1;
  });
  for (const p of state.particles) { p.x += p.vx; p.y += p.vy; p.vy += 0.05; p.life -= 0.016; }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const f of state.floaters) { f.y -= 0.7; f.life -= 0.012; }
  state.floaters = state.floaters.filter((f) => f.life > 0);
  for (const hero of [state.player, state.enemy]) {
    if (!hero) continue;
    for (const c of [...hero.board, ...hero.hand]) if (c.glow > 0) c.glow = Math.max(0, c.glow - 0.008);
  }
  drawScene(ctx, state, now);
  requestAnimationFrame(frame);
}

const shot = params.get('shot');
if (shot) stageShot(shot);
requestAnimationFrame(frame);
