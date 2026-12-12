import test from 'node:test';
import assert from 'node:assert/strict';
import '../flight.js';
import '../letter.js';

const { levels, initial, move, legal, solve } = globalThis.Flight;
const { blank, seal, encode, decode } = globalThis.Letter;

function sample() {
  return blank({ pos: [1, 5], stars: [[9, 1], [5, 4], [5, 1], [8, 4], [2, 1], [7, 2]] });
}

test('一至四步都可寄出，收信人拿到初始星图和真实步数', () => {
  const draft = sample();
  const path = [[1, 0], [0, 1], [1, 0], [0, 1]];
  const codes = ['zDgbFDEQNA0d', '6Tg_FDEQNA0d', 'HjgvFDEQNA0d', 'hzgSFDEQNA0d'];
  let state = initial(draft);
  for (const [i, pair] of path.entries()) {
    state = move(draft, state, ...pair);
    const { level, code } = seal(draft, state);
    assert.equal(code, codes[i]);
    assert.equal(level.name, '远方来信');
    assert.equal(level.limit, i + 1);
    assert.deepEqual(level.moon, state.pos);
    assert.deepEqual(level.start, draft.start);
    assert.deepEqual(level.stars, draft.stars);
    assert.deepEqual(level.stamps, []);
    assert.deepEqual(decode(code), level);
    assert.equal(encode({ ...level, name: '更改标题', tip: '<script>' }), code);
    const solution = solve(level, initial(level));
    const win = solution.reduce((s, p) => move(level, s, ...p), initial(level));
    assert.deepEqual(win.pos, level.moon);
    assert.notEqual(level.moon, state.pos);
    assert.notEqual(level.stars[0], draft.stars[0]);
  }
});

test('起点、原星、越界、未移动和超步数均不可寄出', () => {
  const draft = sample();
  assert.equal(seal(draft, initial(draft)), null);
  for (const pos of [draft.start, ...draft.stars, [-1, 0], [2, 7], [1.8, 4]]) {
    assert.equal(seal(draft, { pos, left: 3 }), null);
  }
  for (const left of [-1, 4, 5, 2.5, NaN, undefined]) {
    assert.equal(seal(draft, { pos: [5, 2], left }), null);
  }
  const level = decode('zDgbFDEQNA0d');
  assert.equal(encode({ ...level, moon: [0, 0] }), null);
  assert.equal(encode({ ...level, stamps: [[0, 0]] }), null);
  assert.equal(encode({ ...level, stars: level.stars.slice(1) }), null);
});

test('拒绝非标准格式、错误校验、无解、越界和坐标重叠的星笺', () => {
  const malformed = [undefined, null, 12, {}, [], 'x'.repeat(100000), '', 'zDgbFDEQNA0d\n',
    '#zDgbFDEQNA0d', '6Tg/FDEQNA0d', 'zDgbFDEQNA0=', 'zDgbFDEQNA0e', '<script>', '星'.repeat(12)];
  // 以下四个码的校验值都正确，目标依次为一步到不了的位置、越界、起点、原星。
  const invalid = ['vDhMFDEQNA0d', 'BDh5FDEQNA0d', 'UDg4FDEQNA0d', 'mDgxFDEQNA0d'];
  for (const code of [...malformed, ...invalid]) assert.equal(decode(code), null);
});

test('继承末六颗星，复制坐标，保留上一局数据', () => {
  const prev = { pos: [1, 5], stars: [[0, 0], ...sample().stars] };
  const next = blank(prev);
  assert.deepEqual(next.start, prev.pos);
  assert.deepEqual(next.stars, prev.stars.slice(-6));
  next.start[0] = 0;
  next.stars[0][0] = 0;
  assert.deepEqual(prev.pos, [1, 5]);
  assert.deepEqual(prev.stars[1], [9, 1]);
});

test('空白与十八关通关后的星图都能连飞四步，每一步都可寄出', t => {
  let seed = 12345;
  t.mock.method(Math, 'random', () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  });
  const endings = levels.map(l =>
    solve(l, initial(l)).reduce((s, pair) => move(l, s, ...pair), initial(l)));
  for (const previous of [undefined, ...endings]) {
    const draft = blank(previous);
    assert.equal(draft.name, '写星笺');
    assert.equal(draft.limit, 4);
    assert.deepEqual(draft.moon, [-99, -99]);
    assert.equal(draft.stars.length, 6);
    assert.equal(new Set([draft.start, ...draft.stars].map(String)).size, 7);
    if (previous) {
      assert.deepEqual(draft.start, previous.pos);
      assert.deepEqual(draft.stars.slice(0, previous.stars.length), previous.stars);
    }
    function canSend(state) {
      if (!state.left) return true;
      return legal(draft, state).some(pair => {
        const next = move(draft, state, ...pair);
        const letter = seal(draft, next);
        return letter && decode(letter.code) && canSend(next);
      });
    }
    assert.ok(canSend(initial(draft)));
  }
});
