// Tidebound Duel — card catalogue: the four suits, every card definition,
// the opponent ladder, and deck building. Pure data plus small factories;
// no rendering and no game flow live here.

// Suits are told apart by colour AND shape, never by text alone:
// Wave is a blue circle, Ember a red triangle, Bloom a green diamond,
// Gale a violet square.
export const SUITS = {
  wave:  { name: 'Wave',  shape: 'circle',   color: '#1f9be0', deep: '#0b4a73', pale: '#bfe9ff' },
  ember: { name: 'Ember', shape: 'triangle', color: '#e8502f', deep: '#7c1d0c', pale: '#ffd9c4' },
  bloom: { name: 'Bloom', shape: 'diamond',  color: '#2fae5f', deep: '#12512c', pale: '#c9f2d4' },
  gale:  { name: 'Gale',  shape: 'square',   color: '#8a5cf6', deep: '#3d1e80', pale: '#e3d7ff' },
};
export const SUIT_KEYS = Object.keys(SUITS);

// kind: 'minion' fights on the board; 'spell' resolves and leaves.
// guard: enemies must attack this card before your hero or other cards.
// rush: may attack the turn it is played. effect: spell payload.
export const CARD_DEFS = [
  { id: 'tide-pup',      name: 'Tide Pup',       suit: 'wave',  cost: 1, atk: 2, hp: 1, kind: 'minion', text: 'Rush. Barks at the moon-tide.', rush: true },
  { id: 'pearl-oracle',  name: 'Pearl Oracle',   suit: 'wave',  cost: 2, atk: 1, hp: 3, kind: 'minion', text: 'On play: draw a card.', onPlay: 'draw' },
  { id: 'brine-knight',  name: 'Brine Knight',   suit: 'wave',  cost: 3, atk: 3, hp: 4, kind: 'minion', text: 'Guard. Salt never sleeps.', guard: true },
  { id: 'mist-serpent',  name: 'Mist Serpent',   suit: 'wave',  cost: 4, atk: 5, hp: 4, kind: 'minion', text: 'It is mostly weather.' },
  { id: 'drowned-queen', name: 'Drowned Queen',  suit: 'wave',  cost: 6, atk: 6, hp: 8, kind: 'minion', text: 'Guard. The deep keeps her crown.', guard: true },
  { id: 'ember-imp',     name: 'Ember Imp',      suit: 'ember', cost: 1, atk: 2, hp: 1, kind: 'minion', text: 'Rush. Mostly sparks.', rush: true },
  { id: 'cinder-scout',  name: 'Cinder Scout',   suit: 'ember', cost: 2, atk: 3, hp: 2, kind: 'minion', text: 'Runs toward the smoke.' },
  { id: 'ash-archer',    name: 'Ash Archer',     suit: 'ember', cost: 3, atk: 4, hp: 2, kind: 'minion', text: 'On play: deal 1 to the enemy hero.', onPlay: 'ping' },
  { id: 'cinder-golem',  name: 'Cinder Golem',   suit: 'ember', cost: 5, atk: 6, hp: 6, kind: 'minion', text: 'Guard. A kiln that walks.', guard: true },
  { id: 'phoenix-ash',   name: 'Phoenix Ashling',suit: 'ember', cost: 4, atk: 4, hp: 3, kind: 'minion', text: 'Rush. First flight, no brakes.', rush: true },
  { id: 'sprout-sprite', name: 'Sprout Sprite',  suit: 'bloom', cost: 1, atk: 1, hp: 2, kind: 'minion', text: 'On play: heal your hero 2.', onPlay: 'mend2' },
  { id: 'thorn-warden',  name: 'Thorn Warden',   suit: 'bloom', cost: 2, atk: 2, hp: 4, kind: 'minion', text: 'Guard. The hedge bites back.', guard: true },
  { id: 'bloom-druid',   name: 'Bloom Druid',    suit: 'bloom', cost: 3, atk: 2, hp: 5, kind: 'minion', text: 'On play: heal your hero 4.', onPlay: 'mend4' },
  { id: 'elder-oak',     name: 'Elder Oak',      suit: 'bloom', cost: 5, atk: 4, hp: 9, kind: 'minion', text: 'Guard. Older than the harbour.', guard: true },
  { id: 'gale-dancer',   name: 'Gale Dancer',    suit: 'gale',  cost: 2, atk: 3, hp: 1, kind: 'minion', text: 'Rush. Gone before the gust.', rush: true },
  { id: 'storm-herald',  name: 'Storm Herald',   suit: 'gale',  cost: 3, atk: 3, hp: 3, kind: 'minion', text: 'On play: draw a card.', onPlay: 'draw' },
  { id: 'sky-leviathan', name: 'Sky Leviathan',  suit: 'gale',  cost: 6, atk: 7, hp: 6, kind: 'minion', text: 'It swims above the clouds.' },
  { id: 'surge',         name: 'Tidal Surge',    suit: 'wave',  cost: 2, atk: 0, hp: 0, kind: 'spell',  text: 'Deal 3 damage to any enemy.', effect: 'damage3' },
  { id: 'kindle',        name: 'Kindle',         suit: 'ember', cost: 1, atk: 0, hp: 0, kind: 'spell',  text: 'Deal 2 damage to any enemy.', effect: 'damage2' },
  { id: 'frostbind',     name: 'Frostbind',      suit: 'gale',  cost: 2, atk: 0, hp: 0, kind: 'spell',  text: 'Freeze an enemy card: it skips its next attack.', effect: 'freeze' },
  { id: 'second-wind',   name: 'Second Wind',    suit: 'bloom', cost: 2, atk: 0, hp: 0, kind: 'spell',  text: 'Heal your hero 6. Draw a card.', effect: 'wind' },
  { id: 'insight',       name: 'Pearl Insight',  suit: 'wave',  cost: 1, atk: 0, hp: 0, kind: 'spell',  text: 'Draw 2 cards.', effect: 'insight' },
];
export const DEF_BY_ID = Object.fromEntries(CARD_DEFS.map((d) => [d.id, d]));

// The three-rung ladder. Each keeper fields a stronger, more focused deck.
export const OPPONENTS = [
  { name: 'Pip the Gull-Keeper', title: 'Keeper of the Low Pier', hp: 24, suit: 'gale',
    blurb: 'Fast little birds and faster little cards.',
    deck: ['ember-imp','tide-pup','gale-dancer','cinder-scout','sprout-sprite','thorn-warden','pearl-oracle','ash-archer','kindle','brine-knight','bloom-druid','storm-herald','surge','mist-serpent','phoenix-ash','cinder-golem','tide-pup','gale-dancer','cinder-scout','thorn-warden'] },
  { name: 'Captain Brine', title: 'Scourge of the Salt Roads', hp: 30, suit: 'ember',
    blurb: 'Guards up front, fire over the top.',
    deck: ['ember-imp','cinder-scout','thorn-warden','ash-archer','brine-knight','kindle','surge','phoenix-ash','bloom-druid','storm-herald','mist-serpent','cinder-golem','elder-oak','cinder-scout','ash-archer','brine-knight','surge','phoenix-ash','mist-serpent','sky-leviathan'] },
  { name: 'The Drowned Queen', title: 'Sovereign of the Deep Court', hp: 36, suit: 'wave',
    blurb: 'Every suit answers to her. So will you.',
    deck: ['tide-pup','pearl-oracle','brine-knight','mist-serpent','surge','frostbind','thorn-warden','bloom-druid','elder-oak','storm-herald','sky-leviathan','cinder-golem','drowned-queen','pearl-oracle','brine-knight','mist-serpent','surge','phoenix-ash','elder-oak','drowned-queen'] },
];

// The player's tide-deck: a balanced mix built to hunt suit resonance.
export const PLAYER_DECK = [
  'tide-pup','ember-imp','sprout-sprite','gale-dancer','pearl-oracle','cinder-scout',
  'thorn-warden','insight','kindle','brine-knight','ash-archer','bloom-druid',
  'storm-herald','surge','frostbind','phoenix-ash','mist-serpent','second-wind',
  'cinder-golem','elder-oak','sky-leviathan','drowned-queen','tide-pup','gale-dancer',
];

let nextUid = 1;
/** Turn a card definition into a live instance with its own health. */
export function instantiate(defId) {
  const def = DEF_BY_ID[defId];
  return {
    uid: nextUid++, defId, name: def.name, suit: def.suit, cost: def.cost,
    atk: def.atk, hp: def.hp, maxHp: def.hp, kind: def.kind, text: def.text,
    guard: !!def.guard, rush: !!def.rush, onPlay: def.onPlay || null,
    effect: def.effect || null, exhausted: false, frozen: false,
    dx: 0, dy: 0, scale: 1, alpha: 1, flip: 1, glow: 0,
  };
}

/** Small seeded RNG so screenshot staging and shuffles stay reproducible. */
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

/** Build a shuffled deck of live card instances from definition ids. */
export function buildDeck(defIds, rng) {
  const deck = defIds.map(instantiate);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}
