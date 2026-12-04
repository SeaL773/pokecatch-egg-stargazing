import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../pokecatch-egg-stargazing.user.js', import.meta.url), 'utf8');
const core = source.slice(source.indexOf('  // ---------- Game data'), source.indexOf('  // ---------- Pokémon names,'));
function fixture(mons, linked = false, patch = () => {}, stored = {}) {
  const save = { trainer: { since: 1, id: 2 }, mons: [], pension: { mons: mons.map(mon => ({ mon })), laid: 5, bx: 1 } };
  patch(save);
  const values = new Map([['gachamon-save-v1', JSON.stringify(save)], ...Object.entries(stored)]);
  if (linked) values.set('pokecatch-cloud-user', 'test');
  const timers = [];
  const ctx = vm.createContext({ addEventListener() {}, console: { warn() {} }, document: { getElementById: () => null },
    setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; }, localStorage: {
    getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value),
  } });
  vm.runInContext(core, ctx);
  // A bounded run turns an endless loop into a failure instead of a hung test
  return { run: code => vm.runInContext(code, ctx, { timeout: 2000 }), values, timers };
}
test('only the first saved Ditto is the breeder; a second Ditto can lay Ditto eggs', () => {
  const g = fixture([{ id: 132, uid: 'first' }, { id: 132, uid: 'second', shiny: true }]);
  assert.deepEqual(Array.from(g.run('read().parents'), m => m.uid), ['second']);
  assert.equal(g.run('speciesOf(read(), parentAt(read(), 5).id)'), 132);
  g.run('var st = read(); st.roll = (k, slot) => slot ? 0 : .1');
  assert.equal(g.run('willBeShiny(st, 5)'), true);
  assert.equal(g.run('willBeShiny(st, 6)'), false);
});
test('saved order changes which Ditto contributes the shiny parent rate', () => {
  const g = fixture([{ id: 132, uid: 'shiny', shiny: true }, { id: 132, uid: 'plain' }, { id: 6, uid: 'charizard' }]);
  assert.deepEqual(Array.from(g.run('read().parents'), m => m.uid), ['plain', 'charizard']);
  g.run('var st = read(); st.roll = (k, slot) => slot ? 0 : .01');
  assert.equal(g.run('willBeShiny(st, 5)'), false);
});
test('a lone Ditto, noEgg and prohibited species cannot become a parent', () => {
  const g = fixture([{ id: 132, uid: 'first' }, { id: 132, uid: 'blocked', noEgg: true }, { id: 137, uid: 'porygon' }]);
  assert.deepEqual(Array.from(g.run('read().parents')), []);
});
test('quest parents require the saved quest reward, not dex ownership or shiny status', () => {
  const mons = [{ id: 132 }, { id: 442, shiny: true }, { id: 479, shiny: true }];
  for (const gifts of [undefined, {}, { spiritomb: 0, 'rotom-tv': 0 }]) {
    const g = fixture(mons, false, s => { s.adv = { gifts }; s.dex = { 442: 1, 479: 1 }; });
    assert.deepEqual(Array.from(g.run('read().parents')), []);
  }
  for (const shiny of [false, true]) {
    const g = fixture([{ id: 132 }, { id: 442, shiny }, { id: 479, shiny }], false, s => {
      s.adv = { gifts: { spiritomb: 1, 'rotom-tv': 1 } };
    });
    assert.deepEqual(Array.from(g.run('read().parents'), m => m.id), [442, 479]);
  }
});
test('each Rotom appliance needs its own quest and the base Rotom quest, and preserves its egg form', () => {
  const quests = ['rotom-heat', 'rotom-wash', 'rotom-frost', 'rotom-fan', 'rotom-mow'];
  for (const [i, quest] of quests.entries()) {
    const id = 47901 + i;
    for (const gifts of [{}, { [quest]: 1 }, { 'rotom-tv': 1 }, { 'rotom-tv': 1, [quest]: 1 }]) {
      const g = fixture([{ id: 132 }, { id, shiny: true }], false, s => { s.adv = { gifts }; });
      assert.equal(g.run('read().parents.length'), gifts[quest] && gifts['rotom-tv'] ? 1 : 0);
      assert.equal(g.run(`speciesOf(read(), ${id})`), id);
    }
  }
});
test('quest completion never overrides an individual noEgg or unrelated species restrictions', () => {
  const g = fixture([{ id: 132 }, { id: 442, noEgg: true }, { id: 47901, noEgg: true },
    ...[137, 233, 474, 556, 150].map(id => ({ id }))], false, s => {
    s.adv = { gifts: { spiritomb: 1, 'rotom-tv': 1, 'rotom-heat': 1 } };
  });
  assert.deepEqual(Array.from(g.run('read().parents')), []);
});
test('new quest parents change future parent slots and shiny rates, not existing egg inputs or samples', () => {
  const g = fixture([{ id: 132 }, { id: 6 }, { id: 442, shiny: true }], true, s => {
    s.adv = { gifts: { spiritomb: 1 } };
    s.mons = [{ uid: 'hatched', id: 442, ek: 5, esp: 2, ebx: 1, es: 0, shiny: true }];
  });
  const before = g.values.get('gachamon-save-v1');
  g.run('var st = read(); st.roll = (k, slot) => slot ? .75 : .1');
  assert.deepEqual(Array.from(g.run('st.parents'), m => m.id), [6, 442]);
  assert.equal(g.run('parentAt(st, 5).id'), 442);
  assert.equal(g.run('speciesOf(st, parentAt(st, 5).id)'), 442);
  assert.equal(g.run('willBeShiny(st, 5)'), true);
  assert.equal(g.run('willBeShiny(st, 6)'), false);
  assert.equal(g.run('formulaShiny(st, { k: 5 })'), false);
  assert.equal(g.run('eggResult(st, { k: 5, sp: 2, bx: 1 })'), null);
  assert.equal(g.run('eggResult(st, { k: 5, sp: 2, bx: 1, so: 0 })'), false);
  assert.equal(g.run('checkSamples(st).diff.length'), 0);
  assert.equal(g.run('checkSamples(st).n'), 1);
  assert.equal(g.values.get('gachamon-save-v1'), before);
});
test('server results still override local predictions and linked unsettled eggs stay unknown', () => {
  const g = fixture([{ id: 132 }, { id: 132, shiny: true }], true);
  g.run('var st = read(); st.roll = () => 0');
  assert.equal(g.run('eggResult(st, { k: 5 })'), null);
  assert.equal(g.run('eggResult(st, { k: 5, so: 0 })'), false);
  assert.equal(g.run('eggResult(st, { k: 5, so: 1 })'), true);
  const before = g.values.get('gachamon-save-v1');
  g.run('read(); willBeShiny(st, 5); speciesOf(st, 132)');
  assert.equal(g.values.get('gachamon-save-v1'), before);
});
test('malformed save entries are dropped before they reach the panel or its loops', () => {
  const g = fixture([{ id: '6" onerror="x' }, { id: 6, uid: 'ok' }, null], false, (s) => {
    s.pension.eggs = [{ id: '1" onerror="x', k: 1 }, { id: 25, k: '<img src=x onerror=alert(1)>' }, null];
    s.pension.laid = 2 ** 60;
    s.stats = { hatched: 4 };
    Object.assign(s, { travel: { to: 5 }, link: { to: '__proto__' }, mons: 'x', under: { slots: {} }, mktOut: 7 });
  });
  g.run('var st = read()');
  assert.deepEqual(Array.from(g.run('st.eggs'), e => e.id), [25]);
  assert.deepEqual(Array.from(g.run('st.parents'), m => m.uid), ['ok']);
  assert.equal(g.run('st.next'), 7);   // hatched plus every saved egg entry, as the game counts them
  assert.equal(g.run('st.isOpen(25)'), true);
  assert.doesNotThrow(() => g.run('checkSamples(st)'));
  assert.deepEqual(Array.from(g.run(`findNext(st, () => false, 1, ${Number.MAX_SAFE_INTEGER - 5}, 100)`)), []);
});
test('the check log keeps one cap: other trainers go first, and malformed rows are dropped', () => {
  const by = { 'other:1': {}, '1:2': { bad: { k: '<img>', id: 25, at: 1 } } };
  for (let i = 0; i < 4990; i++) by['other:1']['o' + i] = { k: i, id: 25, g: 0, p: 0, s: 0, at: i };
  for (let i = 0; i < 20; i++) by['1:2']['m' + i] = { k: i, id: 25, g: 0, p: i < 5 ? 1 : 0, s: 0, at: 10000 + i };
  const g = fixture([{ id: 6 }], true, (s) => { s.mons = [{ id: 6, uid: 'new', ek: 9, es: 1, esp: 0 }]; },
    { 'eggq-check': JSON.stringify({ v: 1, by }) });
  g.run('checkSamples(read())');
  const log = JSON.parse(g.values.get('eggq-check'));
  assert.equal(Object.keys(log.by['other:1']).length, 4979);
  assert.equal(Object.keys(log.by['1:2']).length, 21);
  assert.equal(log.by['1:2'].bad, undefined);
  assert.equal(log.by['other:1'].o0, undefined); assert.ok(log.by['other:1'].o11);
});
test('server tool warning: work stops immediately; only the static notice waits for cleanup', () => {
  const g = fixture([{ id: 6 }], false, (s) => { s.toolWarn = { tool: 'X', banAt: '2030-01-01T00:00:00Z' }; });
  assert.equal(g.run('read().warned'), true);
  g.run(`var undone = 0, removed = 0;
    document.getElementById = id => id === 'seal-pc-off-notice' ? { remove() { removed++; } } : null;
    cleanups.push(() => undone++); shutDown(); shutDown()`);
  assert.equal(g.run('undone'), 1); assert.equal(g.run('off'), true); assert.ok(g.values.has('seal-pc-off'));
  assert.equal(g.run('removed'), 0); assert.equal(g.timers.length, 1);
  assert.ok(g.timers[0].ms >= 120000 && g.timers[0].ms <= 300000);
  g.timers[0].fn(); assert.equal(g.run('removed'), 1);
  const kept = fixture([{ id: 6 }], false, () => {}, { 'seal-pc-off': 'earlier' });
  kept.run('shutDown()'); assert.equal(kept.values.get('seal-pc-off'), 'earlier');
});
test('server tool warning: shares the existing notice deadline with Catch Compass', () => {
  const g = fixture([{ id: 6 }]);
  g.run(`var until = Date.now() + 180000, removed = false;
    document.getElementById = id => id === 'seal-pc-off-notice' ? { dataset: { until: String(until) }, remove() { removed = true; } } : null;
    shutDown()`);
  assert.ok(g.timers[0].ms > 175000 && g.timers[0].ms <= 180000);
  assert.equal(g.run('removed'), false); g.timers[0].fn(); assert.equal(g.run('removed'), true);
});
test('names: language files are fetched only from the game origin, even when caching fails', async () => {
  const names = source.slice(source.indexOf('  // ---------- Pokémon names,'), source.indexOf('  // ---------- Static sprites'));
  for (const [file, fetches] of [['https://evil.example/bundle/lang-en.1.js', 0], ['https://pokecatch-online.app/bundle/lang-en.1.js', 1]]) {
    const fetched = [];
    const ctx = vm.createContext({
      URL, window: { LANG_FILES: { en: [file] } },
      location: { href: 'https://pokecatch-online.app/', origin: 'https://pokecatch-online.app' },
      localStorage: { getItem: () => null, setItem: () => { throw new Error('quota'); } },
      fetch: async (url) => { fetched.push(url); return { text: async () => 'pokemon:{25:["Pikachu"]}' }; },
    });
    vm.runInContext(names, ctx);
    await vm.runInContext('loadNames("en")', ctx);
    assert.equal(fetched.length, fetches);
    assert.equal(vm.runInContext('names.en?.(25)', ctx), fetches ? 'Pikachu' : undefined);
  }
});

// The whole script on a fake page: the build guard sees the verified main script inserted, then start() runs a task later
const MAIN = 'https://pokecatch-online.app/bundle/app.6cf4932077.js';
function page() {
  const el = (tag) => {
    const cls = new Set();
    const e = { tagName: tag.toUpperCase(), style: {}, dataset: {}, children: [], parent: null,
      classList: { toggle: (c, on = !cls.has(c)) => (on ? cls.add(c) : cls.delete(c), on), contains: c => cls.has(c) },
      append: (...nodes) => nodes.forEach((n) => { n.parent = e; e.children.push(n); }),
      appendChild: (n) => (e.append(n), n),
      remove: () => { if (e.parent) e.parent.children.splice(e.parent.children.indexOf(e), 1); e.parent = null; },
      querySelector: () => el('div'), querySelectorAll: () => [], addEventListener() {}, setAttribute() {} };
    return e;
  };
  const app = el('div'), head = el('head'), timers = [], observers = [], infos = [], warns = [], writes = [];
  const values = new Map([['gachamon-save-v1', JSON.stringify({ trainer: { since: 1, id: 2 }, pension: { mons: [], laid: 5 } })]]);
  let intervals = 0;
  const ctx = vm.createContext({
    URL, location: { origin: 'https://pokecatch-online.app', href: 'https://pokecatch-online.app/' }, navigator: { language: 'en' },
    console: { info: (m) => infos.push(m), warn: (m) => warns.push(m) },
    setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; }, clearTimeout() {},
    setInterval: () => ++intervals, clearInterval() {}, addEventListener() {}, removeEventListener() {},
    MutationObserver: class { constructor(cb) { this.cb = cb; observers.push(this); } observe() {} disconnect() {} },
    localStorage: { getItem: key => values.get(key) ?? null, setItem: (key, value) => { writes.push(key); values.set(key, value); } },
    document: { scripts: [], readyState: 'loading', addEventListener() {}, querySelector: () => null, querySelectorAll: () => [],
      getElementById: id => (id === 'app' ? app : null), createElement: el, head, body: el('body') },
  });
  ctx.window = ctx;
  ctx.BUILD = '451b9f1a63';
  vm.runInContext(source, ctx);
  return {
    ctx, app, head, infos, warns, writes, intervals: () => intervals,
    insertMain: () => observers[0].cb([{ type: 'childList', addedNodes: [{ nodeType: 1, tagName: 'SCRIPT', src: MAIN, isConnected: true, querySelectorAll: () => [] }] }]),
    // Runs due timers, not the 3-minute guard deadline
    tick: () => { for (const t of timers.splice(0).filter(t => !(t.ms > 0))) t.fn(); },
    pcTools: () => { ctx.__pcTools = '3.0.0'; ctx.__eggQuery = true; },
  };
}
function assertStoodDown(p) {
  assert.equal(p.app.children.length, 0); assert.equal(p.head.children.length, 0);
  assert.equal(p.intervals(), 0); assert.deepEqual(p.writes, []); assert.deepEqual(p.warns, []);
  assert.equal(p.infos.length, 1); assert.match(p.infos[0], /PokeCatch/);
}
test('PokeCatch Tools starting first: Egg Stargazing mounts nothing and logs one notice', () => {
  const p = page();
  p.pcTools();
  p.insertMain(); p.tick(); p.tick();
  assertStoodDown(p);
});
test('Egg Stargazing starting first: it waits a task, sees PokeCatch Tools and mounts nothing', () => {
  const p = page();
  p.insertMain();
  assert.equal(p.app.children.length, 0);   // start() is deferred, not run inside the observer callback
  p.pcTools();
  p.tick(); p.tick();
  assertStoodDown(p);
});
test('without PokeCatch Tools the panel still mounts', () => {
  const p = page();
  p.insertMain(); p.tick();
  assert.deepEqual(p.app.children.map(e => e.id), ['eq-btn', 'eq-panel']);
  assert.equal(p.head.children.length, 1); assert.equal(p.intervals(), 1);
  assert.equal(p.ctx.__eggQuery, true); assert.deepEqual(p.infos, []); assert.deepEqual(p.warns, []);
});
