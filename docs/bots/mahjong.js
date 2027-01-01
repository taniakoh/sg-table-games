// Just enough mahjong for the examples. A hand is a list of 34 counts: how many it holds of each kind of tile.
// Kinds: 0-8 circles, 9-17 bamboo, 18-26 characters, 27-33 East South West North Zhong Fa Ban.
const KINDS = [...Array(34).keys()];
const count = (tiles) => { const c = Array(34).fill(0); for (const k of tiles) c[k]++; return c; };
const list = (counts) => KINDS.flatMap((k) => Array(counts[k]).fill(k));
const tileName = (k) => (k < 27 ? `${k % 9 + 1} ${['circle', 'bamboo', 'character'][Math.floor(k / 9)]}${k % 9 && Math.floor(k / 9) !== 1 ? 's' : ''}`
  : ['East', 'South', 'West', 'North', 'Hong Zhong', 'Fa Cai', 'Bai Ban'][k - 27]);

/** Every useful way to split one suit: for each number of sets, with and without a pair, the most half-made sets. */
const splits = new Map();
function splitSuit(c, start, runs) {
  const key = (runs ? 's' : 'h') + c.join('');
  if (splits.has(key)) return splits.get(key);
  const best = new Map();
  const walk = (i, sets, pair, parts, groups) => {
    while (i < c.length && !c[i]) i++;
    if (i === c.length || sets === 4) {
      const at = pair * 5 + sets;
      if (!best.has(at) || best.get(at).parts < parts) best.set(at, { sets, pair, parts, groups });
      if (i === c.length) return;
    }
    const take = (tiles, type) => {
      for (const k of tiles) c[k]--;
      if (tiles.every((k) => c[k] >= 0)) {
        walk(i, sets + (type === 'set'), pair + (type === 'pair'), parts + (type === 'half'), [...groups, { type, tiles }]);
      }
      for (const k of tiles) c[k]++;
    };
    if (sets < 4) {
      take([i, i, i], 'set');
      if (runs) take([i, i + 1, i + 2], 'set');
    }
    if (!pair) take([i, i], 'pair');
    take([i, i], 'half');
    if (runs) { take([i, i + 1], 'half'); take([i, i + 2], 'half'); }
    const held = c[i];
    c[i] = 0;
    walk(i + 1, sets, pair, parts, groups);
    c[i] = held;
  };
  walk(0, 0, 0, 0, []);
  if (splits.size > 60000) splits.clear();
  const found = [...best.values()];
  splits.set(key, found);
  return found;
}

/** The best way to split a hand, and `away`: how many good tiles it needs before it is waiting to hu. -1 is hu. */
function bestSplit(counts) {
  const suits = [0, 9, 18, 27].map((s) => splitSuit(counts.slice(s, Math.min(s + 9, 34)), s, s < 27));
  let best = { away: 9 };
  const add = (i, sets, pair, parts, used) => {
    if (i === 4) {
      const away = 8 - 2 * sets - Math.min(parts, 4 - sets) - pair;
      if (away < best.away) best = { away, used };
      return;
    }
    for (const s of suits[i]) if (sets + s.sets <= 4 && pair + s.pair <= 1) add(i + 1, sets + s.sets, pair + s.pair, parts + s.parts, [...used, s]);
  };
  add(0, 0, 0, 0, []);
  return best;
}
const away = (counts) => bestSplit(counts).away;

/** The same split as groups of tiles to show, loose tiles last */
function groupsOf(counts) {
  const groups = bestSplit(counts).used.flatMap((s, i) => s.groups.map((g) => ({ type: g.type, tiles: g.tiles.map((k) => k + i * 9) })));
  const sets = groups.filter((g) => g.type === 'set');
  const halves = groups.filter((g) => g.type === 'half').slice(0, 4 - sets.length);
  const shown = [...sets, ...halves, ...groups.filter((g) => g.type === 'pair')];
  const rest = counts.slice();
  for (const g of shown) for (const k of g.tiles) rest[k]--;
  return [...shown, ...list(rest).map((k) => ({ type: 'loose', tiles: [k] }))];
}

/** What a tile has around it in the hand. The learning bots see only these. */
const FEATURES = ['Has a twin', 'Has a tile right beside it', 'Has a tile one gap away', 'Is a wind or dragon', 'Is a 1 or a 9'];
function featuresOf(counts, k) {
  const has = (n) => (k < 27 && k % 9 + n >= 0 && k % 9 + n <= 8 && counts[k + n] > 0 ? 1 : 0);
  return [counts[k] - 1, has(-1) + has(1), has(-2) + has(2), k >= 27 ? 1 : 0, k < 27 && (k % 9 === 0 || k % 9 === 8) ? 1 : 0];
}

/** The rule bot: the throw that leaves the hand closest. On a tie, the tile with least around it. */
function ruleThrow(counts) {
  let best = null;
  for (const k of KINDS) {
    if (!counts[k]) continue;
    counts[k]--;
    const n = away(counts);
    counts[k]++;
    const [twin, beside, gap, , edge] = featuresOf(counts, k);
    const use = twin * 3 + beside * 2 + gap - edge * 0.5;
    if (!best || n < best.n || (n === best.n && use < best.use)) best = { k, n, use };
  }
  return best.k;
}
const randomThrow = (counts) => pick(list(counts));

const pick = (items) => items[Math.floor(Math.random() * items.length)];
function shuffle(items) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}
/** Every tile that is not in the hand, shuffled */
const wallWithout = (counts) => shuffle(KINDS.flatMap((k) => Array(4 - counts[k]).fill(k)));

/** One person drawing and throwing alone. Returns how close the hand got. */
function playAlone(start, wall, draws, choose) {
  const c = start.slice();
  for (let i = 0; i < draws; i++) {
    c[wall[i]]++;
    if (away(c) === -1) return { away: -1, draws: i + 1, hand: c };
    c[choose(c)]--;
  }
  return { away: away(c), draws, hand: c };
}

// ---------------------------------------------------------------- look further ahead

let handsChecked = 0;
/** The chance to hu within `draws` draws, from a hand that has just thrown. */
function chanceToHu(counts, left, draws) {
  const total = left.reduce((a, b) => a + b, 0);
  let chance = 0;
  for (const k of KINDS) {
    if (!left[k]) continue;
    counts[k]++; left[k]--; handsChecked++;
    let value = 0;
    if (away(counts) === -1) value = 1;
    else if (draws > 1) {
      for (const t of KINDS) {
        if (!counts[t]) continue;
        counts[t]--;
        value = Math.max(value, chanceToHu(counts, left, draws - 1));
        counts[t]++;
      }
    }
    counts[k]--; left[k]++;
    chance += (left[k] / total) * value;
  }
  return chance;
}

// ---------------------------------------------------------------- play it out

/** Guesses the hidden tiles, throws `first`, and lets four rule bots finish the hand. No chi or pong, to keep it short. */
function playOut(hand, first) {
  const wall = wallWithout(hand);
  const hands = [hand.slice(), ...[1, 2, 3].map(() => count(wall.splice(0, 13)))];
  let who = 0, thrown = first;
  hands[0][first]--;
  for (let turn = 1; ; turn++) {
    for (let i = 1; i < 4; i++) {
      const p = (who + i) % 4;
      hands[p][thrown]++;
      if (away(hands[p]) === -1) {
        if (p === 0) return { points: 4, text: `you hu on ${tileName(thrown)}` };
        return who === 0 ? { points: -2, text: `someone hu on your ${tileName(thrown)}` } : { points: -1, text: 'someone hu on another player’s throw' };
      }
      hands[p][thrown]--;
    }
    if (wall.length <= 15) return { points: 0, text: 'the wall ran out' };
    who = (who + 1) % 4;
    const drawn = wall.pop();
    hands[who][drawn]++;
    if (away(hands[who]) === -1) return who === 0 ? { points: 6, text: `you drew ${tileName(drawn)} and hu` } : { points: -2, text: 'someone drew their own winning tile' };
    thrown = ruleThrow(hands[who]);
    hands[who][thrown]--;
  }
}

// ---------------------------------------------------------------- the brain that learns

const scoreOf = (brain, features) => features.reduce((sum, f, i) => sum + f * brain[i], 0);
/** The brain's chance of throwing each kind it holds. A higher score gives a higher chance. */
function predict(brain, counts) {
  const options = KINDS.filter((k) => counts[k]).map((k) => { const f = featuresOf(counts, k); return { k, f, e: Math.exp(scoreOf(brain, f)) }; });
  const total = options.reduce((a, o) => a + o.e, 0);
  for (const o of options) o.chance = o.e / total;
  return options;
}
/** Makes throwing `k` a little more likely in hands like this one, or less likely if `amount` is below 0. */
function adjust(brain, options, k, amount) {
  const chosen = options.find((o) => o.k === k);
  return brain.map((w, i) => w + amount * (chosen.f[i] - options.reduce((a, o) => a + o.chance * o.f[i], 0)));
}
const favourite = (options) => options.reduce((a, b) => (b.chance > a.chance ? b : a)).k;
function pickByChance(options) {
  let r = Math.random();
  for (const o of options) if ((r -= o.chance) < 0) return o.k;
  return options[options.length - 1].k;
}

/** Turns from hands played by the rule bot: what it held, and what it threw */
function teacherTurns(n) {
  const turns = [];
  while (turns.length < n) {
    const wall = wallWithout(Array(34).fill(0));
    const c = count(wall.splice(0, 13));
    for (let i = 0; i < 12 && turns.length < n; i++) {
      c[wall.pop()]++;
      if (away(c) === -1) break;
      const k = ruleThrow(c);
      turns.push({ hand: c.slice(), k });
      c[k]--;
    }
  }
  return turns;
}

const PRACTICE_DRAWS = 18;
/** One practice hand. `steps` is how many steps closer to hu it got. */
function practise(brain) {
  const wall = wallWithout(Array(34).fill(0));
  const start = count(wall.splice(0, 13));
  const moves = [];
  const end = playAlone(start, wall, PRACTICE_DRAWS, (c) => {
    const options = predict(brain, c);
    const k = pickByChance(options);
    moves.push({ options, k });
    return k;
  });
  return { start, end: end.hand, moves, steps: away(start) - end.away, hu: end.away === -1 };
}
/** Learns from a practice hand by comparing it with the usual result. */
function learnFrom(brain, hand, usual) {
  let next = brain;
  for (const m of hand.moves) next = adjust(next, m.options, m.k, 0.01 * (hand.steps - usual));
  return next;
}
