import test from 'node:test';
import assert from 'node:assert/strict';
import '../flight.js';

const { WIDTH, HEIGHT, levels, initial, move, legal, solve } = globalThis.Flight;

function example(changes = {}) {
  return {
    start: [2, 3], moon: [10, 5], stars: [[1, 1], [5, 1], [8, 5]],
    stamps: [], limit: 2, ...changes
  };
}

test('复制整段位移，熄灭端点，保留其他星的顺序，最后加入旧机位', () => {
  const l = example({ stars: [[0, 0], [1, 1], [7, 5], [5, 1], [8, 5]] });
  const s = initial(l);
  const before = structuredClone(s);
  assert.deepEqual(move(l, s, 1, 3), {
    pos: [6, 3], stars: [[0, 0], [7, 5], [8, 5], [2, 3]], stamps: [], left: 1
  });
  assert.deepEqual(s, before);
  s.stars[0][0]++;
  s.pos[0]++;
  assert.deepEqual(initial(l), before);
});

test('拒绝无效星对、越界落点和未熄灭的星，边界与刚熄灭的星可以落脚', () => {
  const l = example();
  for (const pair of [[0, 0], [1, -1], [0, 3], [1, 0], [1.5, 2], ['0', 1]]) {
    assert.equal(move(l, initial(l), ...pair), null);
  }
  const blocked = example({ stars: [[1, 1], [5, 1], [6, 3]] });
  assert.equal(move(blocked, initial(blocked), 0, 1), null);
  const cleared = example({ start: [6, 3], stars: [[2, 3], [4, 3]] });
  assert.deepEqual(move(cleared, initial(cleared), 1, 0).pos, [4, 3]);
  const border = example({ start: [6, 6] });
  assert.deepEqual(move(border, initial(border), 0, 1).pos, [WIDTH, HEIGHT]);
});

test('只收飞机实际飞越或降落的邮票，借来的星线不收邮票', () => {
  const l = example({
    start: [2, 2], stars: [[1, 0], [5, 2], [9, 5]],
    stamps: [[0, 1], [4, 3], [3, 1], [6, 4], [8, 5], [5, 3]]
  });
  const next = move(l, initial(l), 0, 1);
  assert.deepEqual(next.pos, [6, 4]);
  assert.deepEqual(next.stamps, [[0, 1], [3, 1], [8, 5], [5, 3]]);
});

test('必须收齐邮票才能落月，可在最后一程收齐', () => {
  const blocked = example({ moon: [6, 3], stamps: [[8, 3]] });
  assert.equal(move(blocked, initial(blocked), 0, 1), null);
  const open = example({ moon: [6, 3], stamps: [[3, 3], [5, 3]] });
  const win = move(open, initial(open), 0, 1);
  assert.deepEqual(win.stamps, []);
  assert.equal(win.left, 1);
  assert.deepEqual(legal(open, win), []);
  assert.equal(move(open, win, 0, 1), null);
  assert.deepEqual(solve(open, win), []);
});

test('用尽步数后不可继续，失败和通关的解不同', () => {
  const l = levels[0];
  const s = initial(l);
  assert.deepEqual(solve(l, s), [[0, 1]]);
  const failed = move(l, s, 0, 2);
  assert.equal(failed.left, 0);
  assert.deepEqual(legal(l, failed), []);
  assert.equal(solve(l, failed), null);
  assert.deepEqual(solve(l, move(l, s, 0, 1)), []);
});

// 独立枚举所有合法后续，求每个局面的最小剩余步数，核对提示求解器。
test('穷举 18 关全部可达路径，验证每一局面的最短提示、通关步数和解数', t => {
  assert.equal(levels.length, 18);
  assert.equal(new Set(levels.map(level => level.name)).size, levels.length);
  let visited = 0;
  let wins = 0;
  let steps = 0;
  function visit(l, s) {
    visited++;
    const atMoon = s.pos[0] === l.moon[0] && s.pos[1] === l.moon[1];
    const nextMoves = legal(l, s);
    const hint = solve(l, s);
    if (atMoon) {
      assert.equal(s.stamps.length, 0);
      assert.deepEqual(nextMoves, []);
      assert.deepEqual(hint, []);
      wins++;
      return 0;
    }
    let best = Infinity;
    const valid = [];
    for (let i = 0; i < s.stars.length; i++) {
      for (let j = 0; j < s.stars.length; j++) {
        const next = move(l, s, i, j);
        if (!next) continue;
        valid.push([i, j]);
        assert.equal(next.left, s.left - 1);
        assert.equal(next.stars.length, s.stars.length - 1);
        assert.deepEqual(next.stars.at(-1), s.pos);
        assert.ok(next.pos[0] >= 0 && next.pos[0] <= WIDTH);
        assert.ok(next.pos[1] >= 0 && next.pos[1] <= HEIGHT);
        assert.equal(new Set([next.pos, ...next.stars].map(String)).size, s.stars.length);
        best = Math.min(best, 1 + visit(l, next));
      }
    }
    assert.deepEqual(nextMoves, valid);
    if (!Number.isFinite(best)) assert.equal(hint, null);
    else {
      assert.equal(hint.length, best);
      const end = hint.reduce((current, pair) => move(l, current, ...pair), s);
      assert.deepEqual(end.pos, l.moon);
      assert.deepEqual(end.stamps, []);
    }
    return best;
  }

  for (const [index, level] of levels.entries()) {
    const points = [level.start, level.moon, ...level.stars, ...level.stamps];
    assert.equal(new Set(points.map(String)).size, points.length, level.name);
    for (const [x, y] of points) {
      assert.ok(Number.isInteger(x) && x >= 0 && x <= WIDTH);
      assert.ok(Number.isInteger(y) && y >= 0 && y <= HEIGHT);
    }
    const previous = wins;
    const min = visit(level, initial(level));
    assert.equal(min, level.limit, level.name);
    assert.equal(wins - previous, index === 1 ? 2 : index === 15 ? 3 : 1, level.name);
    steps += min;
  }
  t.diagnostic(JSON.stringify({ levels: levels.length, visited, wins, steps }));
});
