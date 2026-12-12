(() => {
  'use strict';

  const { WIDTH, HEIGHT, initial, move, solve } = globalThis.Flight;
  const COUNT = 6;
  const LIMIT = 4;
  const columns = WIDTH + 1;
  const index = ([x, y]) => x + y * columns;
  const point = id => [id % columns, Math.floor(id / columns)];
  const grid = Array.from({ length: columns * (HEIGHT + 1) }, (_, i) => point(i));
  const inside = p => Array.isArray(p) && p.length === 2 &&
    Number.isInteger(p[0]) && p[0] >= 0 && p[0] <= WIDTH &&
    Number.isInteger(p[1]) && p[1] >= 0 && p[1] <= HEIGHT;

  function addStar(used) {
    // 优先在边框内挑选间隔至少两格的位置，留出点按空间。
    let best = -Infinity;
    let choice;
    for (const p of grid) {
      const [x, y] = p;
      const d2 = Math.min(...used.map(([u, v]) => (x - u) ** 2 + (y - v) ** 2));
      if (!d2) continue;
      const interior = x > 0 && x < WIDTH && y > 0 && y < HEIGHT;
      const score = (d2 >= 4 ? 20 : 0) + (interior ? 10 : 0) + Math.random() * 7 + Math.min(9, d2);
      if (score > best) {
        best = score;
        choice = p;
      }
    }
    return [...choice];
  }

  // 优先选择能连飞四步、每步停下都能寄出的星图。
  function depth(level, state, occupied) {
    if (!state.left) return 0;
    let best = 0;
    for (let i = 0; i < state.stars.length; i++) {
      for (let j = 0; j < state.stars.length; j++) {
        const next = move(level, state, i, j);
        if (!next || occupied.has(index(next.pos))) continue;
        best = Math.max(best, 1 + depth(level, next, occupied));
        if (best === state.left) return best;
      }
    }
    return best;
  }

  function blank(previous) {
    const start = inside(previous?.pos) ? [...previous.pos] : [1, 5];
    const kept = [];
    const seen = new Set([index(start)]);
    if (Array.isArray(previous?.stars)) {
      for (const p of previous.stars.slice(-COUNT)) {
        if (!inside(p) || seen.has(index(p))) continue;
        kept.push([...p]);
        seen.add(index(p));
      }
    }
    let best;
    let longest = -1;
    for (let attempt = 0; attempt < 12; attempt++) {
      const stars = [...kept];
      while (stars.length < COUNT) stars.push(addStar([start, ...stars]));
      const level = {
        name: '写星笺', start, moon: [-99, -99], stars, stamps: [], limit: LIMIT,
        tip: '飞一至四步，在空白处停下。这里将成为收信人的月亮。'
      };
      const length = depth(level, initial(level), new Set([start, ...stars].map(index)));
      if (length > longest) {
        best = level;
        longest = length;
      }
      if (length === LIMIT || kept.length === COUNT) break;
    }
    return best;
  }

  // 共九个字节。首字节存步数与六位校验值，其余只存格点编号。
  function header(limit, ids) {
    const check = ids.reduce((sum, id) => (sum * 31 + id) % 61, limit);
    return (check << 2) | (limit - 1);
  }

  function valid(level) {
    if (!Number.isInteger(level?.limit) || level.limit < 1 || level.limit > LIMIT ||
        !Array.isArray(level.stars) || level.stars.length !== COUNT ||
        !Array.isArray(level.stamps) || level.stamps.length) return false;
    const points = [level.start, level.moon, ...level.stars];
    return points.every(inside) && new Set(points.map(index)).size === points.length &&
      solve(level, initial(level)) !== null;
  }

  function encode(level) {
    if (!valid(level)) return null;
    const ids = [level.start, level.moon, ...level.stars].map(index);
    const bytes = String.fromCharCode(header(level.limit, ids), ...ids);
    return btoa(bytes).replace(/\+/g, '-').replace(/\//g, '_');
  }

  function received(start, moon, stars, limit) {
    return {
      name: '远方来信', start, moon, stars, stamps: [], limit,
      tip: '寄信人已经飞过这片星空。你也可以找出自己的航线。'
    };
  }

  function decode(code) {
    if (typeof code !== 'string' || code.length !== 12 || /[^A-Za-z0-9_-]/.test(code)) return null;
    const data = atob(code.replace(/-/g, '+').replace(/_/g, '/'));
    const [first, ...ids] = Array.from(data, c => c.charCodeAt(0));
    const limit = (first & 3) + 1;
    if (first !== header(limit, ids)) return null;
    const [start, moon, ...stars] = ids.map(point);
    const level = received(start, moon, stars, limit);
    return valid(level) ? level : null;
  }

  function seal(level, state) {
    if (level?.limit !== LIMIT || !inside(level.start) || !inside(state?.pos) ||
        !Number.isInteger(state.left) || !Array.isArray(level.stars) ||
        level.stars.length !== COUNT || !level.stars.every(inside)) return null;
    const letter = received([...level.start], [...state.pos], level.stars.map(p => [...p]), LIMIT - state.left);
    const code = encode(letter);
    return code ? { level: letter, code } : null;
  }

  globalThis.Letter = { blank, seal, encode, decode };
})();
