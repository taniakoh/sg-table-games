// The working examples. Each page has one function here, run the first time the page is opened.
const $ = (id) => document.getElementById(id);
const face = (k) => `<span class="tile" role="img" aria-label="${tileName(k)}">${TILE_ART[k]}</span>`;
const slot = (k, { under = '', look = '', tap = false } = {}) => `<div class="slot ${look}">${tap
  ? `<button class="tile" data-k="${k}" aria-label="Throw ${tileName(k)}">${TILE_ART[k]}</button>` : face(k)}${under}</div>`;
const mark = (id, lines) => [...$(id).children].forEach((line, i) => line.classList.toggle('on', lines.includes(i)));
const pct = (x, digits = 0) => `${(x * 100).toFixed(digits)}%`;
const many = (n, word) => `${n.toLocaleString('en')} ${word}${n === 1 ? '' : 's'}`;
const signed = (n, digits = 2) => `${n < 0 ? '−' : '+'}${Math.abs(n).toFixed(digits)}`;
const need = (n) => (n < 0 ? 'Hu!' : n === 0 ? 'waiting to hu' : `${many(n, 'good tile')} away from waiting`);
const onTile = (id, act) => $(id).addEventListener('click', (e) => { const b = e.target.closest('[data-k]'); if (b) act(Number(b.dataset.k)); });
const chanceBar = (x) => `<div class="likely"><i style="height:${Math.max(2, x * 100)}%"></i></div><div class="pct">${pct(x)}</div>`;

/** Does a long job a little at a time, so that the page can draw in between. A newer job or `stop` ends it. */
const jobs = new Map();
function work(name, times, step, show) {
  const id = Symbol(name);
  jobs.set(name, id);
  let done = 0;
  const go = () => {
    if (jobs.get(name) !== id) return;
    const until = performance.now() + 24;
    while (done < times && performance.now() < until) step(done++);
    show(done === times);
    if (done < times) setTimeout(go, 16);
  };
  go();
}
const stop = (name) => jobs.delete(name);

/** Lines with their names at the right-hand end. Each line is { name, points: [[x, y]...] }. */
function chart(id, lines, { top, bottom, right, flat = [], xName }) {
  const svg = $(id), w = svg.clientWidth, h = 230;
  const X = (x) => 40 + (x / right) * (w - 190), Y = (y) => 14 + ((top - y) / (top - bottom)) * (h - 50);
  let out = '';
  for (let y = Math.ceil(bottom); y <= top; y += top - bottom > 7 ? 2 : 1) out += `<path d="M40 ${Y(y)}H${w - 150}" stroke="#f2f8f433"/><text x="30" y="${Y(y) + 4}" text-anchor="end">${y}</text>`;
  for (const f of flat) out += `<path d="M40 ${Y(f.y)}H${w - 150}" stroke="#f2f8f4" stroke-dasharray="5 5"/><text x="${w - 142}" y="${Y(f.y) + 4}">${f.name}</text>`;
  const ends = lines.filter((l) => l.points.length).map((l) => ({ ...l, y: Y(l.points[l.points.length - 1][1]) })).sort((a, b) => a.y - b.y);
  let last = -99;
  for (const l of ends) {
    const at = (last = Math.max(l.y, last + 17));
    const [x] = l.points[l.points.length - 1];
    out += `<path d="M${l.points.map((p) => `${X(p[0]).toFixed(1)} ${Y(Math.min(top, Math.max(bottom, p[1]))).toFixed(1)}`).join('L')}" fill="none" stroke="${l.color}" stroke-width="3" stroke-linejoin="round"/>`
      + `<circle cx="${X(x)}" cy="${Math.min(h - 36, Math.max(14, l.y))}" r="4" fill="${l.color}"/>${l.name ? `<text x="${X(x) + 10}" y="${Math.min(h - 32, at + 4)}">${l.name}</text>` : ''}`;
  }
  svg.innerHTML = `${out}<text x="40" y="${h - 10}">${xName}</text>`;
}

/** The learning bots' five numbers, as bars from the middle */
const brainBars = (brain) => {
  const most = Math.max(1, ...brain.map(Math.abs));
  return FEATURES.map((name, i) => {
    const size = (Math.abs(brain[i]) / most) * 50;
    return `<div><span>${name}</span><u><i style="width:${size}%;left:${brain[i] < 0 ? 50 - size : 50}%"></i></u><span>${signed(brain[i], 1)}</span></div>`;
  }).join('') + '<div><span></span><span class="ends"><span>Keep it</span><span>Throw it</span></span><span></span></div>';
};
const byChance = (brain, counts, looks = () => '') => {
  const options = predict(brain, counts);
  return list(counts).map((k) => slot(k, { look: looks(k), under: chanceBar(options.find((o) => o.k === k).chance / counts[k]) })).join('');
};

const FIRST = count([9, 10, 11, 12, 13, 14, 6, 6, 6, 27, 27, 30, 19, 20]); // one throw from waiting
const TWO_WAITS = count([9, 10, 11, 12, 13, 14, 6, 6, 6, 27, 27, 19, 21, 22]);
const deal = (n) => count(wallWithout(Array(34).fill(0)).slice(0, n));
/** A dealt hand that leaves something to do */
const dealFair = (n) => { let c; do c = deal(n); while (away(c) < 2 || away(c) > 4); return c; };

const PAGES = {
  start() {
    $('start-hand').innerHTML = list(TWO_WAITS).map((k) => slot(k)).join('');
    $('ways').innerHTML = [
      ['random', 'Random', 'I’ll throw anything.'],
      ['rules', 'Rules', 'I’ll throw the one that hurts my hand the least.'],
      ['ahead', 'Look ahead', 'If I throw this, what could I draw next? And after that?'],
      ['tries', 'Many tries', 'I’ll play this hand out 300 times with each throw and see which did best.'],
      ['copy', 'Copy players', 'I’ve watched a lot of games. Good players usually throw this one.'],
      ['practise', 'Practise', 'I’ve played this a lot. Throwing this one usually went well for me.'],
    ].map(([id, name, says]) => `<li><a href="#${id}"><b>${name}</b><span>“${says}”</span></a></li>`).join('');
  },

  random() {
    let bots, wall, turn;
    const show = () => {
      for (const b of bots) {
        $(b.id).innerHTML = list(b.hand).map((k) => slot(k)).join('');
        $(`${b.id}-n`).textContent = `· ${need(away(b.hand))}`;
        $(`${b.id}-say`).textContent = b.said;
      }
      const done = turn >= 18 || bots.some((b) => b.hu);
      $('race-step').disabled = $('race-end').disabled = done;
      const [a, b] = bots.map((x) => away(x.hand));
      $('race-say').textContent = turn === 0 ? 'Same hand, same draws. Press Next turn.'
        : !done ? `Turn ${turn} of 18.`
        : bots[1].hu ? `The rule bot hu on turn ${turn}.`
        : bots[0].hu ? `The random bot hu on turn ${turn}. Very lucky!`
        : b < a ? `After ${turn} turns the rule bot is ${many(a - b, 'step')} ahead.` : `After ${turn} turns they are ${a === b ? 'level' : 'the wrong way round'}. Luck does that sometimes. Try a new hand.`;
    };
    const play = () => {
      turn++;
      const drawn = wall.pop();
      for (const b of bots) {
        if (b.hu) continue;
        b.hand[drawn]++;
        if (away(b.hand) === -1) { b.hu = true; b.said = `Drew ${tileName(drawn)}. Hu!`; continue; }
        const k = b.choose(b.hand);
        b.hand[k]--;
        b.said = `Drew ${tileName(drawn)}, threw ${tileName(k)}.`;
      }
    };
    const fresh = () => {
      const hand = dealFair(13);
      wall = wallWithout(hand); turn = 0;
      bots = [['race-a', randomThrow], ['race-b', ruleThrow]].map(([id, choose]) => ({ id, choose, hand: hand.slice(), said: '', hu: false }));
      show();
    };
    $('race-step').onclick = () => { play(); show(); };
    $('race-end').onclick = () => { while (turn < 18 && !bots.some((b) => b.hu)) play(); show(); };
    $('race-new').onclick = fresh;
    fresh();
  },

  rules() {
    let hand, tried, picked, note;
    const pretend = (k) => { hand[k]--; const r = { n: away(hand), groups: groupsOf(hand) }; hand[k]++; return r; };
    const show = () => {
      const hu = away(hand) === -1;
      const lowest = Math.min(...tried.values());
      const all = KINDS.every((k) => !hand[k] || tried.has(k));
      $('rules-hand').innerHTML = list(hand).map((k) => slot(k, {
        tap: !hu, look: `${k === picked ? 'up' : ''} ${tried.get(k) === lowest ? 'best' : ''}`, under: `<span class="badge">${tried.get(k) ?? ''}</span>`,
      })).join('');
      const groups = hu || picked === null ? groupsOf(hand) : pretend(picked).groups;
      const names = { set: 'set', half: 'half a set', pair: 'pair', loose: 'loose' };
      $('rules-groups').innerHTML = groups.map((g) => `<div class="group ${g.type}"><div>${g.tiles.map(face).join('')}</div>${names[g.type]}</div>`).join('');
      const sets = groups.filter((g) => g.type === 'set').length, halves = groups.filter((g) => g.type === 'half').length, pair = groups.some((g) => g.type === 'pair') ? 1 : 0;
      $('rules-say').textContent = hu ? 'Four sets and a pair. Hu!'
        : picked === null ? `${note} Tap a tile, or press Try the next tile.`
        : `Without ${tileName(picked)}: 8 − ${2 * sets} for ${many(sets, 'set')} − ${halves} for ${halves === 1 ? 'a half' : 'halves'} − ${pair} for ${pair ? 'the pair' : 'no pair'} = ${tried.get(picked)}.${all ? ` Lowest is ${lowest}, so throw a tile marked ${lowest}.` : ''}`;
      $('rules-next').disabled = hu || all; $('rules-all').disabled = hu || all; $('rules-throw').disabled = hu;
      mark('rules-code', hu || picked === null ? [0, 1] : all ? [10] : tried.get(picked) === lowest ? [2, 3, 4, 5, 6, 7] : [2, 3, 4, 5]);
    };
    const attempt = (k) => { tried.set(k, pretend(k).n); picked = k; };
    const tryAll = () => { for (const k of KINDS) if (hand[k]) attempt(k); picked = ruleThrow(hand); };
    const start = (h, text) => { hand = h; tried = new Map(); picked = null; note = text; };
    onTile('rules-hand', (k) => { attempt(k); show(); });
    $('rules-next').onclick = () => { attempt(KINDS.find((k) => hand[k] && !tried.has(k))); show(); };
    $('rules-all').onclick = () => { tryAll(); show(); };
    $('rules-throw').onclick = () => {
      const k = ruleThrow(hand), drawn = pick(wallWithout(hand));
      const next = hand.slice(); next[k]--; next[drawn]++;
      start(next, `Threw ${tileName(k)}, drew ${tileName(drawn)}.`); show();
    };
    $('rules-new').onclick = () => { start(dealFair(14), 'A new hand.'); show(); };
    start(FIRST.slice(), ''); attempt(30); attempt(19); show();
  },

  ahead() {
    const hand = TWO_WAITS.slice(), left = hand.map((n) => 4 - n), kinds = KINDS.filter((k) => hand[k]);
    const results = {};
    let picked = 19, depth = 1;
    const show = () => {
      $('ahead-hand').innerHTML = list(hand).map((k) => slot(k, { tap: true, look: k === picked ? 'up' : '' })).join('');
      hand[picked]--;
      const wins = KINDS.filter((k) => { if (!left[k]) return false; hand[k]++; const hu = away(hand) === -1; hand[k]--; return hu; });
      hand[picked]++;
      const good = wins.reduce((a, k) => a + left[k], 0);
      $('ahead-title').textContent = `Throw ${tileName(picked)}. Then ${good} of the 122 tiles you can’t see let you hu on the next draw:`;
      $('ahead-draws').innerHTML = KINDS.map((k) => face(k).replace('class="tile"', `class="tile ${wins.includes(k) ? 'win' : ''}"`)).join('');
      const r = results[depth] ?? { chances: new Map(), checked: 0 };
      const rows = [...new Set([19, 22, 21, picked])].filter((k) => r.chances.has(k)).sort((a, b) => r.chances.get(b) - r.chances.get(a));
      const most = Math.max(...r.chances.values(), 0.01);
      $('ahead-bars').innerHTML = depth === 3 ? '' : rows.map((k) => `<div class="bar ${r.chances.get(k) === most ? 'top' : ''}">${face(k)}<div class="track"><i style="width:${(r.chances.get(k) / most) * 100}%"></i></div><span>${pct(r.chances.get(k), 1)} to hu</span></div>`).join('');
      $('ahead-say').textContent = depth === 3 ? 'Too many to run here: about 60 million hands to check. Real programs skip the throws that look bad.'
        : r.chances.size < kinds.length ? 'Counting...'
        : `Best throw: ${tileName(kinds.find((k) => r.chances.get(k) === most))}. It checked ${r.checked.toLocaleString('en')} hands to look ${many(depth, 'draw')} ahead.`;
      for (const b of $('ahead-depth').children) { b.classList.toggle('quiet', Number(b.dataset.d) !== depth); b.setAttribute('aria-pressed', Number(b.dataset.d) === depth); }
    };
    const look = () => {
      if (depth === 3 || results[depth]?.chances.size === kinds.length) { stop('ahead'); show(); return; }
      const d = depth, r = (results[d] = { chances: new Map(), checked: 0 });
      work('ahead', kinds.length, (i) => {
        handsChecked = 0;
        const rest = hand.slice(); rest[kinds[i]]--;
        r.chances.set(kinds[i], chanceToHu(rest, left.slice(), d));
        r.checked += handsChecked;
      }, show);
    };
    onTile('ahead-hand', (k) => { picked = k; show(); });
    $('ahead-depth').onclick = (e) => { const d = Number(e.target.dataset.d); if (d) { depth = d; look(); } };
    look();
  },

  tries() {
    const hand = TWO_WAITS, options = [{ k: 19, color: '#ffffff' }, { k: 22, color: '#8fd6b6' }, { k: 27, color: '#ff8f7a' }];
    let turn;
    const average = (o) => (o.n ? o.total / o.n : 0);
    const play = () => {
      const o = options[turn++ % options.length];
      const r = playOut(hand, o.k);
      o.n++; o.total += r.points;
      o.points.push([o.n, average(o)]);
      return { o, r };
    };
    const show = () => {
      const best = Math.max(...options.map(average));
      $('tries-bars').innerHTML = options.map((o) => `<div class="bar ${o.n && average(o) === best ? 'top' : ''}">${face(o.k)}<div class="track"><i style="width:${Math.max(0, average(o) / 6) * 100}%"></i></div><span>${o.n ? signed(average(o)) : 'no tries yet'}</span></div>`).join('');
      const right = Math.max(10, ...options.map((o) => o.n));
      chart('tries-chart', options.map((o) => ({ name: `Throw ${tileName(o.k)}`, color: o.color, points: o.points.filter((_, i) => i % Math.ceil(o.points.length / 200) === 0 || i === o.points.length - 1) })), { top: 6, bottom: -2, right, xName: `${right} tries each` });
    };
    const run = (each) => work('tries', each * 3, play, (done) => {
      show();
      const best = options.reduce((a, b) => (average(b) > average(a) ? b : a));
      $('tries-say').textContent = done ? `${many(options[0].n, 'try').replace('trys', 'tries')} each. Throwing ${tileName(best.k)} has done best so far, with an average of ${signed(average(best))} points.` : 'Playing...';
    });
    const fresh = () => { stop('tries'); turn = 0; for (const o of options) Object.assign(o, { n: 0, total: 0, points: [] }); };
    $('tries-hand').innerHTML = list(hand).map((k) => slot(k, { look: options.some((o) => o.k === k) ? '' : 'off' })).join('');
    $('tries-1').onclick = () => { stop('tries'); const { o, r } = play(); show(); $('tries-say').textContent = `Throw ${tileName(o.k)}, try ${o.n}: ${r.text}. ${r.points ? signed(r.points, 0) : 0} points.`; };
    $('tries-50').onclick = () => run(50);
    $('tries-300').onclick = () => run(300);
    $('tries-new').onclick = () => { fresh(); show(); $('tries-say').textContent = 'Comparing the three bright tiles. Press Play 1 try.'; };
    fresh(); run(5);
    addEventListener('resize', show);
  },

  copy() {
    const test = teacherTurns(300);
    let brain, seen, now, note;
    const score = () => test.reduce((sum, t) => {
      const options = predict(brain, t.hand), top = Math.max(...options.map((o) => o.chance));
      const liked = options.filter((o) => o.chance > top - 1e-9);
      return sum + (liked.some((o) => o.k === t.k) ? 1 / liked.length : 0);
    }, 0) / test.length;
    const learn = (t) => { brain = adjust(brain, predict(brain, t.hand), t.k, 0.1); seen++; };
    const chance = () => predict(brain, now.hand).find((o) => o.k === now.k).chance;
    const show = () => {
      $('copy-hand').innerHTML = byChance(brain, now.hand, (k) => (k === now.k ? 'up' : ''));
      $('copy-acc').textContent = pct(score());
      $('copy-seen').textContent = `after learning from ${many(seen, 'turn')}`;
      $('copy-brain').innerHTML = brainBars(brain);
      $('copy-say').textContent = `${note}The teacher threw the raised tile, ${tileName(now.k)}. The student gave it ${pct(chance())}.`;
    };
    const next = () => { [now] = teacherTurns(1); };
    const fresh = () => { stop('copy'); brain = [0, 0, 0, 0, 0]; seen = 0; note = 'It knows nothing yet, so every tile is equal. '; next(); show(); };
    let learned = false;
    $('copy-1').onclick = () => {
      stop('copy');
      if (learned) { next(); learned = false; note = 'A new turn. '; $('copy-1').textContent = 'Learn from this turn'; show(); return; }
      const before = chance();
      learn(now); learned = true; $('copy-1').textContent = 'Next turn'; show();
      $('copy-say').textContent = `Adjusted. ${tileName(now.k)} went from ${pct(before, 1)} to ${pct(chance(), 1)}, and the five numbers moved a little.`;
    };
    const batch = (n) => () => work('copy', n, () => learn(teacherTurns(1)[0]), (done) => {
      if (done) { next(); learned = false; $('copy-1').textContent = 'Learn from this turn'; }
      note = done ? 'A new turn. ' : 'Learning... '; show();
    });
    $('copy-50').onclick = batch(50);
    $('copy-1000').onclick = batch(1000);
    $('copy-new').onclick = () => { learned = false; $('copy-1').textContent = 'Learn from this turn'; fresh(); };
    fresh();
  },

  practise() {
    const sample = count([1, 2, 3, 10, 10, 14, 15, 18, 21, 23, 26, 28, 31, 5]);
    // Measured over 1,500 hands each, with the same 18 draws
    const flat = [{ name: 'Rule bot', y: 3.4 }, { name: 'Random', y: 0 }];
    let brain, usual, played, points, batch;
    const play = () => {
      const hand = practise(brain), before = usual;
      brain = learnFrom(brain, hand, usual);
      usual += (hand.steps - usual) * 0.02;
      played++; batch.push(hand.steps);
      if (batch.length === 100) { points.push([played, batch.reduce((a, b) => a + b) / 100]); batch = []; }
      return { hand, before };
    };
    const show = ({ hand, before }, one) => {
      $('prac-start').innerHTML = list(hand.start).map((k) => slot(k)).join('');
      $('prac-end').innerHTML = list(hand.end).map((k) => slot(k)).join('');
      const better = hand.steps > before;
      $('prac-say').textContent = one
        ? `${hand.hu ? 'Hu! ' : ''}It got ${hand.steps === 0 ? 'no closer to' : hand.steps < 0 ? `${many(-hand.steps, 'step')} further from` : `${many(hand.steps, 'step')} closer to`} hu. Usual is ${before.toFixed(1)}, so all ${hand.moves.length} throws become a little ${better ? 'more' : 'less'} likely.`
        : `${many(played, 'hand')} played. It now gets about ${usual.toFixed(1)} steps closer in a usual hand.`;
      mark('prac-code', one ? [9, 10, 11, 12] : [1]);
      $('prac-hand').innerHTML = byChance(brain, sample);
      $('prac-brain').innerHTML = brainBars(brain);
      draw();
    };
    const draw = () => chart('prac-chart', [{ name: 'Practising', color: '#ff8f7a', points }], { top: 4, bottom: -1, right: Math.max(1000, played), flat, xName: points.length ? `${many(played, 'hand')} played` : 'Play 100 hands to see the line start' });
    let latest;
    const run = (n) => work('practise', n, () => { latest = play(); }, () => show(latest, false));
    const fresh = () => {
      stop('practise'); brain = [0, 0, 0, 0, 0]; usual = 0; played = 0; points = []; batch = [];
      latest = play(); show(latest, true);
    };
    $('prac-1').onclick = () => { stop('practise'); latest = play(); show(latest, true); };
    $('prac-100').onclick = () => run(100);
    $('prac-2000').onclick = () => run(2000);
    $('prac-new').onclick = fresh;
    fresh();
    addEventListener('resize', draw);
  },
};

const ORDER = Object.keys(PAGES), opened = new Set();
function open() {
  const id = ORDER.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'start';
  for (const s of document.querySelectorAll('main > section')) s.hidden = s.id !== `page-${id}`;
  for (const a of document.querySelectorAll('nav a')) {
    if (a.hash === `#${id}`) { a.setAttribute('aria-current', 'page'); a.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } else a.removeAttribute('aria-current');
  }
  const next = ORDER[(ORDER.indexOf(id) + 1) % ORDER.length];
  $('next').hash = next;
  $('next').textContent = next === 'start' ? 'Back to the start' : `Next: ${document.querySelector(`#page-${next} h1`).textContent}`;
  if (!opened.has(id)) { opened.add(id); PAGES[id](); }
  scrollTo(0, 0);
}
addEventListener('hashchange', open);
open();
