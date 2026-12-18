// Tidebound Duel — the opponent's brain. It telegraphs an intent at the
// start of your turn (so you can read and counter it), then spends its
// energy on the best plays it can afford and attacks with simple,
// legible priorities: finish wounded cards, respect Guard, else the hero.

import { SUITS } from './cards.js';

/** Cards in hand the opponent could afford with `energy`, best first. */
function affordablePlays(enemy, energy) {
  return enemy.hand
    .filter((c) => c.cost <= energy && (c.kind === 'spell' || enemy.board.length < 4))
    .sort((a, b) => (b.cost - a.cost) || ((b.atk + b.hp) - (a.atk + a.hp)));
}

/**
 * The intent banner shown during the player's turn: what the board will
 * strike for, and the biggest thing the opponent is saving up to summon.
 * Honest but not omniscient — it never names the exact card in hand.
 */
export function planIntent(state) {
  const enemy = state.enemy;
  const strike = enemy.board.filter((c) => !c.frozen).reduce((sum, c) => sum + c.atk, 0);
  const nextEnergy = Math.min(8, enemy.maxEnergy + 1);
  const summon = affordablePlays(enemy, nextEnergy).find((c) => c.kind === 'minion');
  const spell = affordablePlays(enemy, nextEnergy).find((c) => c.kind === 'spell');
  const parts = [];
  if (strike > 0) parts.push(`board strikes for ${strike}`);
  if (summon) parts.push(`summons a ${summon.cost}-cost ${SUITS[summon.suit].name} card`);
  else if (spell) parts.push(`casts a ${SUITS[spell.suit].name} spell`);
  if (parts.length === 0) parts.push('gathers strength');
  return {
    strike,
    summonCost: summon ? summon.cost : 0,
    text: `Intent: ${parts.join('  ·  ')}`,
  };
}

/** Pick the next card the opponent plays this turn, or null to stop. */
export function chooseAiPlay(state) {
  const enemy = state.enemy;
  const plays = affordablePlays(enemy, enemy.energy);
  if (plays.length === 0) return null;
  // Hold removal spells unless they kill something or the hero is low.
  const best = plays.find((c) => {
    if (c.kind === 'minion') return enemy.board.length < 4;
    if (c.effect === 'damage2' || c.effect === 'damage3') {
      const dmg = c.effect === 'damage3' ? 3 : 2;
      return state.player.board.some((t) => t.hp <= dmg) || state.player.hp <= dmg + 2;
    }
    if (c.effect === 'freeze') return state.player.board.some((t) => t.atk >= 4 && !t.frozen);
    return true;
  });
  return best || null;
}

/** Where a damage/freeze spell should land: the most dangerous target. */
export function chooseSpellTarget(state, card) {
  const targets = [...state.player.board].sort((a, b) => b.atk - a.atk);
  if (card.effect === 'freeze') return targets.find((t) => !t.frozen) || null;
  const dmg = card.effect === 'damage3' ? 3 : 2;
  return targets.find((t) => t.hp <= dmg) || targets[0] || 'hero';
}

/**
 * Attack order for one board card: a Guard must be answered first;
 * otherwise take a kill that survives, trade up, or hit the hero.
 * Returns a player board card, 'hero', or null to hold.
 */
export function chooseAiAttack(state, attacker) {
  const guards = state.player.board.filter((c) => c.guard);
  if (guards.length > 0) {
    return guards.sort((a, b) => a.hp - b.hp)[0];
  }
  const kills = state.player.board
    .filter((t) => t.hp <= attacker.atk && t.atk < attacker.hp)
    .sort((a, b) => b.atk - a.atk);
  if (kills.length > 0) return kills[0];
  const bigThreat = state.player.board.find((t) => t.atk >= 5 && t.hp <= attacker.atk + 2);
  if (bigThreat && state.player.hp > attacker.atk + 4) return bigThreat;
  return 'hero';
}
