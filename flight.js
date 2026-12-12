(() => {
  'use strict';

  const WIDTH = 10;
  const HEIGHT = 6;
  const levels = [
    {
      name: '初航', start: [1,5], moon: [8,3],
      stars: [[2,3],[9,1],[4,1],[6,5]], stamps: [], limit: 1,
      tip: '先选离飞机最近的星，再选离它最远的星。'
    },
    {
      name: '双翼', start: [1,5], moon: [9,5],
      stars: [[8,1],[5,3],[7,4],[2,2]], stamps: [], limit: 2,
      tip: '把四颗星分成两对，两段斜线拼成一条折线。'
    },
    {
      name: '回声', start: [1,2], moon: [9,2],
      stars: [[6,1],[4,4],[7,5]], stamps: [], limit: 2,
      tip: '飞机离开后会留下一颗星，第二步从它连起。'
    },
    {
      name: '转角', start: [9,1], moon: [4,5],
      stars: [[6,1],[1,1],[9,5],[1,4]], stamps: [], limit: 2,
      tip: '有一颗星可以留着。两段航线正好垂直。'
    },
    {
      name: '接力', start: [1,5], moon: [9,1],
      stars: [[5,4],[1,2],[9,4],[7,3]], stamps: [], limit: 3,
      tip: '先借一段短线，随后两次都从新星出发。'
    },
    {
      name: '叠影', start: [9,5], moon: [1,1],
      stars: [[2,4],[5,1],[6,5],[9,1],[4,3]], stamps: [], limit: 3,
      tip: '让两颗新星相连，就能重飞第一段。'
    },
    {
      name: '来信', start: [1,2], moon: [8,5],
      stars: [[3,1],[2,5],[9,1]], stamps: [[5,2]], limit: 2,
      tip: '让飞机直接飞过邮票，就能收下它。'
    },
    {
      name: '中转', start: [9,5], moon: [3,3],
      stars: [[1,1],[7,3],[1,4],[5,1]], stamps: [[5,5]], limit: 2,
      tip: '收齐邮票才能落月。先降落在邮票上。'
    },
    {
      name: '回邮', start: [1,5], moon: [7,5],
      stars: [[9,1],[4,4],[3,1],[6,2]], stamps: [[8,4]], limit: 3,
      tip: '先飞到邮票另一侧，再倒着重飞第一段。'
    },
    {
      name: '一线双星', start: [9,1], moon: [3,4],
      stars: [[1,5],[8,5],[5,2],[1,2],[6,4]], stamps: [[8,3],[7,2]], limit: 3,
      tip: '第二段航线可以一次掠过两枚邮票。'
    },
    {
      name: '潮返', start: [1,2], moon: [8,3],
      stars: [[3,1],[3,5],[9,5],[8,1],[6,4]], stamps: [[6,2],[4,3]], limit: 3,
      tip: '先去更远的邮票，折返后再重飞第一段。'
    },
    {
      name: '远渡', start: [9,3], moon: [5,4],
      stars: [[7,4],[3,3],[7,2],[9,1],[1,2]], stamps: [[3,1],[9,5]], limit: 4,
      tip: '先落在近处的邮票上，再连续转两个直角。'
    },
    {
      name: '镜像', start: [1,4], moon: [9,1],
      stars: [[2,2],[6,1],[3,5],[9,4],[5,5]], stamps: [], limit: 4,
      tip: '两对星能飞出相同的第一步。先用靠近飞机的那对。'
    },
    {
      name: '折返', start: [9,2], moon: [1,1],
      stars: [[4,1],[1,4],[9,5],[5,5],[7,3]], stamps: [[3,3]], limit: 4,
      tip: '第三步穿过邮票，暂时飞离月亮。'
    },
    {
      name: '三星笺', start: [1,3], moon: [9,3],
      stars: [[6,4],[4,1],[7,2],[3,5],[8,5]], stamps: [[2,1],[4,3],[6,1]], limit: 4,
      tip: '先落在最近的邮票上，第二段与最后一段相同。'
    },
    {
      name: '岔路', start: [9,2], moon: [4,5],
      stars: [[9,5],[1,4],[5,4],[1,1],[7,5],[4,1]], stamps: [[4,3]], limit: 5,
      tip: '有三条航线。可以把邮票留到最后一步。'
    },
    {
      name: '留白', start: [1,5], moon: [7,3],
      stars: [[3,1],[1,1],[9,2],[5,3],[1,3],[5,1]], stamps: [[9,4],[6,5]], limit: 5,
      tip: '先把六颗星用尽，再把留下的新星两两相连。'
    },
    {
      name: '归航', start: [1,5], moon: [8,3],
      stars: [[6,3],[8,1],[8,5],[4,4],[3,1],[1,2]], stamps: [[5,5],[3,3],[5,1]], limit: 5,
      tip: '第四段重飞第一段，最后倒飞第三段。'
    }
  ];

  const same = ([x, y], [u, v]) => x === u && y === v;
  const copy = point => [...point];

  function initial(level) {
    return {
      pos: copy(level.start),
      stars: level.stars.map(copy),
      stamps: level.stamps.map(copy),
      left: level.limit
    };
  }

  function move(level, { pos, stars, stamps, left }, i, j) {
    if (left <= 0 || same(pos, level.moon) || !Number.isInteger(i) ||
        !Number.isInteger(j) || i === j || !stars[i] || !stars[j]) return null;

    const dx = stars[j][0] - stars[i][0];
    const dy = stars[j][1] - stars[i][1];
    const x = pos[0] + dx;
    const y = pos[1] + dy;
    if (x < 0 || x > WIDTH || y < 0 || y > HEIGHT) return null;

    // 两颗借用的星先熄灭，飞机可以降落在它们原来的位置。
    const remaining = [];
    for (let k = 0; k < stars.length; k++) {
      if (k === i || k === j) continue;
      if (stars[k][0] === x && stars[k][1] === y) return null;
      remaining.push(stars[k]);
    }

    // 用整数叉积判定共线，再凭投影区分线段和延长线。
    const untouched = stamps.filter(([sx, sy]) => {
      const u = sx - pos[0];
      const v = sy - pos[1];
      if (u * dy !== v * dx) return true;
      const projection = u * dx + v * dy;
      return projection < 0 || projection > dx * dx + dy * dy;
    });
    const next = [x, y];
    if (untouched.length && same(next, level.moon)) return null;
    remaining.push(pos);
    return { pos: next, stars: remaining, stamps: untouched, left: left - 1 };
  }

  function legal(level, state) {
    const pairs = [];
    for (let i = 0; i < state.stars.length; i++) {
      for (let j = 0; j < state.stars.length; j++) {
        if (move(level, state, i, j)) pairs.push([i, j]);
      }
    }
    return pairs;
  }

  function solve(level, state) {
    // 每步净少一颗星。逐层增加搜索深度，第一次成功即为最短路线。
    const path = [];
    function search(current, depth) {
      if (same(current.pos, level.moon)) return true;
      if (!depth) return false;
      const { stars, pos } = current;
      for (let i = 0; i < stars.length; i++) {
        for (let j = 0; j < stars.length; j++) {
          if (i === j) continue;
          if (depth === 1 &&
              (pos[0] + stars[j][0] - stars[i][0] !== level.moon[0] ||
               pos[1] + stars[j][1] - stars[i][1] !== level.moon[1])) continue;
          const next = move(level, current, i, j);
          if (!next) continue;
          path.push([i, j]);
          if (search(next, depth - 1)) return true;
          path.pop();
        }
      }
      return false;
    }
    const max = Math.min(state.left, Math.max(0, state.stars.length - 1));
    for (let depth = 0; depth <= max; depth++) {
      if (search(state, depth)) return path;
    }
    return null;
  }

  globalThis.Flight = { levels, initial, move, solve, legal, WIDTH, HEIGHT };
})();
