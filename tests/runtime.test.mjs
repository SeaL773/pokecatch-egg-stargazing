import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../pokecatch-egg-stargazing.user.js', import.meta.url), 'utf8');
const core = source.slice(source.indexOf('  // ---------- Game data'), source.indexOf('  // ---------- Pokémon names,'));
function fixture(mons, linked = false) {
  const save = { trainer: { since: 1, id: 2 }, mons: [], pension: { mons: mons.map(mon => ({ mon })), laid: 5, bx: 1 } };
  const values = new Map([['gachamon-save-v1', JSON.stringify(save)]]);
  if (linked) values.set('pokecatch-cloud-user', 'test');
  const ctx = vm.createContext({ addEventListener() {}, localStorage: {
    getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value),
  } });
  vm.runInContext(core, ctx);
  return { run: code => vm.runInContext(code, ctx), values };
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
