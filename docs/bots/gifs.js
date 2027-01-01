// The scenes for the GIFs in how-bots-work.md. `node docs/bots/make-gifs.mjs` records them.
// A scene is a list of stills. Things with the same id glide from one still to the next. Every number is worked out by
// mahjong.js, with fixed luck so that the GIFs come out the same each time.
let seed = 1;
Math.random = () => { // mulberry32
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const WHITE = '#f2f8f4', MINT = '#c4ead6', RED = '#ff8f7a', DEEP = '#1f4b40';
const tile = (id, k, x, y, w = 50, more = {}) => ({ id, type: 'tile', k, x, y, w, h: w * 1.36, o: 1, ...more });
const text = (id, words, x, y, size = 20, more = {}) => ({ id, type: 'text', words, x, y, size, w: 0, h: 0, o: 1, color: WHITE, align: 'left', ...more });
const box = (id, x, y, w, h, color = MINT, more = {}) => ({ id, type: 'box', x, y, w, h, color, o: 1, ...more });
/** A hand in a row. Twins get their own ids, so each tile keeps its place. */
const row = (name, counts, x, y, w = 50, gap = 5, change = () => ({})) => list(counts).map((k, i, all) => tile(`${name}${k}-${all.slice(0, i).filter((n) => n === k).length}`, k, x + i * (w + gap), y, w, change(k, i)));
const hold = (words) => Math.max(1900, 900 + words.split(' ').length * 330);
const pct = (x) => `${Math.round(x * 100)}%`;
const signed = (n, d = 0) => `${n < 0 ? '−' : n > 0 ? '+' : ''}${Math.abs(n).toFixed(d)}`;

const FIRST = count([9, 10, 11, 12, 13, 14, 6, 6, 6, 27, 27, 30, 19, 20]);
const TWO_WAITS = count([9, 10, 11, 12, 13, 14, 6, 6, 6, 27, 27, 19, 21, 22]);
const without = (counts, k) => { const c = counts.slice(); c[k]--; return c; };

const SCENES = {
  'count'() {
    const groups = [[9, 10, 11], [12, 13, 14], [6, 6, 6], [19, 20], [27, 27]];
    const says = ['1-2-3 is a set. Take off 2.', '4-5-6 is another set. Take off 2.', 'Three 7s is a set too. Take off 2.', '2-3 is half a set. It needs a 1 or a 4. Take off 1.', 'Two Easts is a pair. Take off 1.'];
    const names = ['set', 'set', 'set', 'half', 'pair'], less = [2, 2, 2, 1, 1];
    const all = groups.flatMap((g, i) => g.map((k, j) => ({ k, g: i, j, id: `${i}${j}` })));
    const mixed = [3, 9, 0, 11, 6, 4, 12, 1, 7, 10, 5, 2, 8];
    const left = [32, 204, 376, 548, 672];
    const still = (done, number, caption, extra = []) => ({ caption, items: [
      ...all.map((t, i) => (t.g < done ? tile(t.id, t.k, left[t.g] + t.j * 52, 272, 48) : tile(t.id, t.k, 60 + mixed.indexOf(i) * 59, 170, 52))),
      ...groups.slice(0, done).map((g, i) => text(`n${i}`, `${names[i]}  −${less[i]}`, left[i] + (g.length * 52 - 4) / 2, 348, 19, { align: 'center', color: MINT })),
      text('number', String(number), 440, 56, 84, { align: 'center', loud: true }), ...extra] });
    let n = 8;
    return { title: 'How far am I from winning?', stills: [
      { ...still(0, '', 'You hold 13 tiles. To hu you need 4 sets and a pair. How close is this hand?') },
      still(0, 8, 'Start at 8. That is the worst a hand can be.'),
      ...says.map((s, i) => still(i + 1, (n -= less[i]), s)),
      still(5, 0, 'The number is 0. That means you are waiting to hu.'),
      still(5, 0, 'Draw a 1 or a 4 of characters and you win. The bot counts like this all the time.', [tile('w1', 18, 548, 180, 48), tile('w4', 21, 600, 180, 48)]),
    ] };
  },

  'rules'() {
    const hand = FIRST, kinds = KINDS.filter((k) => hand[k]), numbers = new Map(), x = 56, w = 50;
    const at = (k) => list(hand).indexOf(k);
    const still = (up, caption, more = {}) => ({ caption, ...more, items: [
      ...row('t', hand, x, 190, w, 5, (k, i) => (k === up && i === at(k) ? { y: 120 } : {})),
      ...list(hand).flatMap((k, i) => (numbers.has(k) ? [text(`n${i}`, String(numbers.get(k)), x + i * 55 + 25, 270, 30, { align: 'center', loud: true, color: numbers.get(k) ? '#9cc9b5' : WHITE })] : [])),
      ...(more.extra ?? [])] });
    const attempt = (k) => { numbers.set(k, away(without(hand, k))); return k; };
    const stills = [still(null, 'Your turn. You have 14 tiles and must throw one. Which one?')];
    const first = attempt(6);
    stills.push(still(first, `Pretend to throw a 7. That breaks a set, so the number is ${numbers.get(6)}.`));
    attempt(9);
    stills.push(still(9, `Put it back. Pretend to throw the 1 bamboo. That also gives ${numbers.get(9)}.`));
    stills.push({ ...still(null, 'Do the same for every tile, one at a time.'), hold: 1100 });
    for (const k of kinds.filter((n) => !numbers.has(n) && n !== 30)) { attempt(k); stills.push({ ...still(k, 'Do the same for every tile, one at a time.'), hold: 260 }); }
    attempt(30);
    stills.push(still(30, `Pretend to throw North. Nothing breaks, so the number is ${numbers.get(30)}.`));
    stills.push(still(30, 'Small is good. 0 is the smallest, so North is the best throw.', { extra: [box('ring', x + at(30) * 55 - 1, 268, 52, 42, '#b8321f', { under: true })] }));
    const last = still(null, 'The bot throws North. Now it is waiting to hu.');
    last.items = last.items.filter((i) => i.type === 'tile').map((i) => (i.k === 30 ? { ...i, x: 415, y: 75 } : i));
    stills.push(last);
    return { title: 'Rules: which throw hurts least?', stills };
  },

  'look-ahead'() {
    const hand = TWO_WAITS, left = hand.map((n) => 4 - n);
    const winsAfter = (t) => KINDS.filter((k) => { const c = without(hand, t); c[k]++; return left[k] > 0 && away(c) === -1; });
    const tilesOf = (t) => winsAfter(t).reduce((a, k) => a + left[k], 0);
    const grid = (wins) => KINDS.map((k) => tile(`g${k}`, k, 48 + (k % 17) * 46, 190 + Math.floor(k / 17) * 66, 41, { o: wins ? (wins.includes(k) ? 1 : 0.22) : 0.85 }));
    const still = (t, caption, extra = []) => ({ caption, items: [...row('t', hand, 56, 90, 50, 5, (k) => (k === t ? { y: 70 } : {})), ...extra] });
    const sets = (t) => [...grid(winsAfter(t)), text('c', `${tilesOf(t)} of the 122 hidden tiles win`, 440, 334, 24, { align: 'center', loud: true })];
    const checked = [1, 2].map((d) => { handsChecked = 0; for (const k of KINDS) if (hand[k]) chanceToHu(without(hand, k), left.slice(), d); return handsChecked; });
    const bars = [[19, tilesOf(19)], [22, tilesOf(22)]].flatMap(([k, n], i) => [tile(`b${k}`, k, 60, 190 + i * 88, 50), box(`bar${k}`, 130, 206 + i * 88, n * 55, 34, i ? MINT : WHITE), text(`bt${k}`, `${n} tiles`, 146 + n * 55, 209 + i * 88, 24, { loud: true })]);
    const work = [['1 draw', checked[0].toLocaleString('en'), 4], ['2 draws', checked[1].toLocaleString('en'), 40], ['3 draws', 'about 60 million', 520]];
    const cost = (n) => work.slice(0, n).flatMap(([a, b, w], i) => [text(`w${i}`, a, 60, 190 + i * 60, 24), box(`wb${i}`, 180, 190 + i * 60, w, 30, i === 2 ? RED : MINT), text(`wn${i}`, b, 196 + w > 640 ? 716 : 196 + w, 192 + i * 60, i === 2 ? 17 : 22)]);
    return { title: 'Look ahead: what could I draw next?', stills: [
      still(null, 'Throw the 2 or the 5 of characters and you are waiting to hu. Both give 0. So which is better?'),
      still(19, 'Pretend to throw the 2. Now go through every tile you might draw next.', grid(null)),
      still(19, 'A 3 or a 6 would win. There are four of each left.', sets(19)),
      still(22, 'Now pretend to throw the 5 instead. Only a 3 wins.', sets(22)),
      still(19, 'Throwing the 2 gives twice as many ways to win, so throw the 2.', bars),
      { caption: 'You can look further: every draw, then every throw, then every draw again.', items: cost(2) },
      { caption: 'But the work explodes. These are the hands it must check to choose one throw.', items: cost(3) },
    ] };
  },

  'many-tries'() {
    const hand = TWO_WAITS;
    // Starts from luck where the first three tries end differently. The other 897 are whatever comes.
    for (let from = 1; ; from++) {
      seed = from;
      const [a, b, c] = [19, 22, 27].map((k) => playOut(hand, k));
      if (/hu on [36] char/.test(a.text) && b.points === -1 && c.points === 0) { seed = from; break; }
    }
    const lucky = seed, options = [19, 22, 27].map((k) => ({ k, n: 0, total: 0 }));
    const play = (o) => { const r = playOut(hand, o.k); o.n++; o.total += r.points; return r; };
    const average = (o) => (o.n ? o.total / o.n : 0);
    const mine = row('t', hand, 56, 66);
    const others = (faces) => [0, 1, 2].flatMap((p) => Array.from({ length: 13 }, (_, i) => tile(`o${p}-${i}`, faces ? faces[p][i] : null, 170 + i * 44, 156 + p * 62, 38, faces ? {} : { back: true })));
    const names = [0, 1, 2].map((p) => text(`p${p}`, `Player ${p + 2}`, 56, 172 + p * 62, 20));
    const guess = () => { const w = wallWithout(hand); return [0, 1, 2].map(() => w.splice(0, 13).sort((a, b) => a - b)); };
    const table = () => options.flatMap((o, i) => [tile(`a${i}`, o.k, 56, 160 + i * 78, 46), box(`ab${i}`, 124, 174 + i * 78, Math.max(3, average(o) * 95), 32, i ? MINT : WHITE), text(`at${i}`, o.n ? `${signed(average(o), 1)}` : '', 138 + Math.max(3, average(o) * 95), 176 + i * 78, 24, { loud: true }), text(`an${i}`, `${o.n} ${o.n === 1 ? 'try' : 'tries'}`, 824, 178 + i * 78, 19, { align: 'right', color: MINT })]);
    const stills = [
      { caption: 'You can see your own tiles, but not the other three hands.', items: [...mine, ...names, ...others(null)] },
      { caption: 'So guess. Deal them random tiles from the ones you can’t see.', items: [...mine, ...names, ...others(guess())] },
      { caption: 'Pretend to throw the 2. Simple bots then play this pretend hand to the end.', items: [...mine.map((t) => (t.k === 19 ? { ...t, y: 46 } : t)), ...names, ...others(guess())] },
    ];
    seed = lucky;
    for (let i = 0; i < 3; i++) {
      const r = play(options[i]);
      stills.push({ caption: `${['Throw the 2', 'Throw the 5', 'Throw East'][i]}: ${r.text}. Write down ${signed(r.points)} points.${i ? '' : ' Then try another throw.'}`, items: [...mine, ...table()] });
    }
    stills.push({ caption: 'One try proves nothing. It could be luck. So guess again and play again.', items: [...mine, ...table()] });
    for (const n of [2, 3, 5, 8, 12, 20, 35, 60, 100, 200, 300]) { for (const o of options) while (o.n < n) play(o); stills.push({ caption: 'Again, and again. Watch the averages jump at first, then settle.', items: [...mine, ...table()], hold: 420 }); }
    const best = options.reduce((a, b) => (average(b) > average(a) ? b : a));
    if (best.k !== 19) throw new Error('The caption below is wrong');
    stills.push({ caption: 'After 300 tries each, throwing the 2 has the best average. So throw the 2.', items: [...mine.map((t) => (t.k === 19 ? { ...t, y: 46 } : t)), ...table()] });
    return { title: 'Many tries: play it out and count', stills };
  },

  'copy'() {
    seed = 11;
    let brain = [0, 0, 0, 0, 0];
    const test = teacherTurns(300);
    const score = () => test.filter((t) => favourite(predict(brain, t.hand)) === t.k).length / test.length;
    const turn = test.find((t) => t.k >= 27 && t.hand.every((n, k) => n < 2 && (k < 27 || !n || k === t.k))); // never learned from
    const x = 56, chance = (k) => predict(brain, turn.hand).find((o) => o.k === k).chance;
    const hand = (up) => row('t', turn.hand, x, 100, 50, 5, (k) => (up && k === turn.k ? { y: 78 } : {}));
    const bars = () => list(turn.hand).flatMap((k, i, all) => { const c = chance(k) / turn.hand[k], h = 2 + c * 120; return [box(`c${i}`, x + i * 55 + 4, 318 - h, 42, h, k === turn.k ? WHITE : MINT), text(`p${i}`, pct(c), x + i * 55 + 25, 324, 16, { align: 'center' })]; });
    const name = tileName(turn.k);
    const stills = [
      { caption: 'A student bot is learning from a teacher. First it guesses what the teacher will throw.', items: hand() },
      { caption: 'It knows nothing yet, so every tile gets the same chance.', items: [...hand(), ...bars()] },
      { caption: `Now look at the real answer. The teacher threw ${name}.`, items: [...hand(true), ...bars()] },
    ];
    const before = chance(turn.k);
    brain = adjust(brain, predict(brain, turn.hand), turn.k, 0.1);
    stills.push({ caption: `Adjust the brain a little. ${name} goes from ${(before * 100).toFixed(1)}% to ${(chance(turn.k) * 100).toFixed(1)}%. That is one step of learning.`, items: [...hand(true), ...bars()] });
    brain = [0, 0, 0, 0, 0];
    let seen = 0;
    for (const n of [10, 25, 50, 100, 200, 400, 1000]) {
      for (const t of teacherTurns(n - seen)) brain = adjust(brain, predict(brain, t.hand), t.k, 0.1);
      seen = n;
      stills.push({ caption: 'Repeat with many different turns. Guess, check, adjust.', hold: n === 10 ? 2200 : 800, items: [...hand(true), ...bars(), text('seen', `${n.toLocaleString('en')} turns`, 824, 24, 24, { align: 'right', loud: true })] });
    }
    stills.push({ caption: `After 1,000 turns it picks the teacher’s tile ${pct(score())} of the time, on turns it has never seen.`, items: [...hand(true), ...bars(), text('seen', '1,000 turns', 824, 24, 24, { align: 'right', loud: true })] });
    return { title: 'Copy players: guess, check, adjust', stills };
  },

  'practise'() {
    seed = 5;
    let brain = [0, 0, 0, 0, 0], usual = 0;
    const x = 56;
    const chances = (b, counts) => { const options = predict(b, counts); return list(counts).map((k) => options.find((o) => o.k === k).chance / counts[k]); };
    const bars = (b, counts) => chances(b, counts).flatMap((c, i) => { const h = 2 + c * 120; return [box(`c${i}`, x + i * 55 + 4, 300 - h, 42, h), text(`p${i}`, pct(c), x + i * 55 + 25, 306, 16, { align: 'center' })]; });
    // A good hand and then a bad one, played by a bot that knows nothing. The good one starts without twins.
    const find = (want) => { for (;;) { const h = practise(brain); if (want(h)) return h; } };
    const first = (h) => h.moves[0], chance = (b, h) => predict(b, count(first(h).options.map((o) => o.k))).find((o) => o.k === first(h).k).chance;
    const good = find((h) => h.steps === 2 && first(h).options.length === 14 && first(h).options.filter((o) => o.k >= 27).length === 1
      && chance(learnFrom(brain, h, 0), h) > chance(brain, h) + 0.001);
    const bad = find((h) => h.steps === -1);
    const score = (h, was) => [
      text('r1', 'this hand', 180, 262, 19, { align: 'center', color: MINT }), text('r2', signed(h.steps), 180, 286, 46, { align: 'center', loud: true }),
      text('m', '−', 300, 286, 46, { align: 'center', loud: true }),
      text('u1', 'usual', 420, 262, 19, { align: 'center', color: MINT }), text('u2', String(was), 420, 286, 46, { align: 'center', loud: true }),
      text('e', '=', 540, 286, 46, { align: 'center', loud: true }),
      text('s1', 'surprise', 680, 262, 19, { align: 'center', color: MINT }), text('s2', signed(h.steps - was), 680, 286, 46, { align: 'center', loud: true, color: h.steps > was ? WHITE : RED })];
    const m = first(good), fourteen = count(m.options.map((o) => o.k));
    const lift = (k) => { const at = list(fourteen).indexOf(k); return (n, i) => (i === at ? { y: 72 } : {}); };
    const dealt = (h) => [text('d', 'Dealt', 56, 66, 19, { color: MINT }), ...row('d', h.start, 56, 92, 46, 5), text('en', 'After 18 draws', 56, 164, 19, { color: MINT }), ...row('e', h.end, 56, 190, 46, 5)];
    const big = (h, was) => dealt(h).map((i) => ({ ...i, y: i.y - 6 })).concat(score(h, was));
    const after = learnFrom(brain, good, 0);
    const stills = [
      { caption: 'No teacher this time. It knows nothing, so every tile has the same chance.', items: [...row('t', fourteen, x, 92), ...bars(brain, fourteen)] },
      { caption: `It picks one by chance: ${tileName(m.k)}. Then it draws, picks again, and plays the whole hand.`, items: [...row('t', fourteen, x, 92, 50, 5, lift(m.k)), ...bars(brain, fourteen)] },
      { caption: `The hand is over. It is ${good.steps} steps closer to hu than when it was dealt.`, items: dealt(good) },
      { caption: 'Usually it gets nowhere, so usual is 0. This hand went better than usual.', items: big(good, 0) },
      { caption: 'So every throw it made in this hand becomes a little MORE likely next time.', items: big(good, 0) },
      { caption: `Back to its first choice. ${tileName(m.k)} went from ${(chance(brain, good) * 100).toFixed(1)}% to ${(chance(after, good) * 100).toFixed(1)}%. Each hand teaches only a little.`, items: [...row('t', fourteen, x, 92, 50, 5, lift(m.k)), ...bars(after, fourteen)] },
      { caption: `Another hand. This one ended ${-bad.steps} step further away. Worse than usual.`, items: big(bad, 0) },
      { caption: 'So every throw it made here becomes a little LESS likely next time.', items: big(bad, 0) },
    ];
    // The real thing: 2,000 hands from the start
    seed = 21;
    const averages = [];
    for (let b = 0; b < 20; b++) {
      let sum = 0;
      for (let i = 0; i < 100; i++) { const h = practise(brain); brain = learnFrom(brain, h, usual); usual += (h.steps - usual) * 0.02; sum += h.steps; }
      averages.push(sum / 100);
    }
    const Y = (v) => 330 - v * 66;
    const frame = [text('ya', 'Steps closer to hu, average of 100 hands', 56, 62, 19, { color: MINT }), box('rule', 56, Y(3.4), 690, 2, WHITE), text('rulet', 'Rule bot', 756, Y(3.4) - 11, 18), box('zero', 56, Y(0), 690, 2, WHITE), text('zerot', 'Random', 756, Y(0) - 11, 18)];
    const chart = (n) => [...frame, ...averages.slice(0, n).map((v, i) => box(`h${i}`, 60 + i * 34, Y(Math.max(v, 0.03)), 27, Math.max(v, 0.03) * 66, RED))];
    stills.push({ caption: 'One hand is mostly luck. So play 100 hands, learning a little from each.', items: chart(1) });
    for (let n = 2; n <= 20; n++) stills.push({ caption: 'Keep going. Good throws end up in more good hands, so they slowly win.', items: chart(n), hold: n === 2 ? 1500 : 200 });
    stills.push({ caption: 'After 2,000 hands it is most of the way to our rules. Nobody told it which tiles to keep.', items: chart(20) });
    const last = favourite(predict(brain, fourteen));
    stills.push({ caption: `The same first hand again. Now it has a favourite throw: ${tileName(last)}, at ${pct(Math.max(...chances(brain, fourteen)))}.`, items: [...row('t', fourteen, x, 92, 50, 5, lift(last)), ...bars(brain, fourteen)] });
    return { title: 'Practise: reinforcement learning', stills };
  },
};

// ---------------------------------------------------------------- drawing

const STEP_MS = 50;
let scene, frames;
/** Makes a scene ready and returns how long each of its frames stays, in milliseconds. */
function load(name) {
  scene = SCENES[name]();
  frames = scene.stills.flatMap((still, i) => [
    ...Array.from({ length: !i ? 0 : still.hold < 500 ? 3 : 7 }, (_, s, n = still.hold < 500 ? 4 : 8) => ({ i, t: (s + 1) / n, ms: STEP_MS })),
    { i, t: 1, ms: still.hold ?? hold(still.caption) + (i === scene.stills.length - 1 ? 1500 : 0) },
  ]);
  return frames.map((f) => f.ms);
}
function draw(n) {
  const { i, t } = frames[n], now = scene.stills[i], was = new Map((scene.stills[i - 1]?.items ?? []).map((o) => [o.id, o]));
  const ease = 1 - (1 - t) ** 3, items = [];
  for (const o of now.items) {
    const from = was.get(o.id) ?? { ...o, o: 0 };
    was.delete(o.id);
    const mid = { ...o };
    for (const key of ['x', 'y', 'w', 'h', 'o', 'size']) if (o[key] !== undefined) mid[key] = from[key] + (o[key] - from[key]) * ease;
    items.push(mid);
  }
  if (t < 1) for (const o of was.values()) items.push({ ...o, o: o.o * (1 - ease) });
  items.sort((a, b) => (b.under ? 1 : 0) - (a.under ? 1 : 0));
  const total = frames.reduce((a, f) => a + f.ms, 0), done = frames.slice(0, n + 1).reduce((a, f) => a + f.ms, 0);
  document.getElementById('stage').innerHTML = items.map((o) => {
    const at = `left:${o.x}px;top:${o.y}px;opacity:${o.o};`;
    if (o.type === 'tile') return `<div class="tile ${o.back ? 'back' : ''}" style="${at}width:${o.w}px;height:${o.h}px">${o.back ? '' : TILE_ART[o.k]}</div>`;
    if (o.type === 'box') return `<div style="${at}width:${o.w}px;height:${o.h}px;background:${o.color};border-radius:3px"></div>`;
    return `<div class="text ${o.loud ? 'loud' : ''}" style="${at}font-size:${o.size}px;color:${o.color};translate:${{ left: 0, center: '-50%', right: '-100%' }[o.align]}">${o.words}</div>`;
  }).join('') + `<div id="title">${scene.title}</div><div id="caption"><span>${now.caption}</span></div><div id="time" style="width:${(done / total) * 100}%"></div>`;
}
