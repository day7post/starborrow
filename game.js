(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const { levels, initial, move, solve, legal } = Flight;
  const icon = name => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  const two = n => String(n).padStart(2, '0');
  const board = $('board');
  const panel = $('panel');
  const replies = [
    '月亮回信说，纸飞机落在了它的窗台上。',
    '你寄来的两道折痕，正好拼成一双翅膀。',
    '新星亮起的时候，我知道你来过了。',
    '信拐了个弯，躲过一场流星雨。',
    '我把你留下的光，接到了窗前的灯里。',
    '同一段路飞了两遍，第二遍是回声。',
    '第一枚邮票上，印着山顶的小邮局。',
    '中转站的小猫在邮票背面按了个爪印。',
    '这封回信里，夹着你飞过的那阵风。',
    '两枚邮票相邻，拼出一片完整的海。',
    '我在退潮的地方，捡到了你的信。',
    '海的那一边，有人学会了折纸飞机。',
    '两段路看起来一样，留下的星却不同。',
    '你飞远的时候，我差点关了窗。',
    '三枚邮票都收到了。留一枚给回信吧。',
    '去月亮的路有三条。你走的是哪一条？',
    '我留了一页空白，给还没亮起的星星。',
    '山顶邮局的灯，今晚为你亮到天明。'
  ];
  const key = 'starborrow.v1';
  const save = {};
  try {
    const stored = JSON.parse(localStorage.getItem(key));
    if (stored && typeof stored === 'object') {
      save.level = stored.level;
      save.mute = !!stored.mute;
      save.done = stored.done;
    }
  } catch { /* Storage may be disabled in private windows. */ }
  const validIndex = n => Number.isInteger(n) && n >= 0 && n < levels.length;
  let index = validIndex(save.level) ? save.level : 0;
  const done = new Set(Array.isArray(save.done) ? save.done.filter(validIndex) : []);
  function persist() {
    try {
      localStorage.setItem(key, JSON.stringify({level:index, mute:save.mute, done:[...done]}));
    } catch { /* The full game also works without localStorage. */ }
  }

  let mode, level, state, history, anim, hint, won, lost, draft;
  let from = -1, over = -1, drag = null, press = null;
  let flightTimer, resultTimer, toastTimer;
  const tutorial = () => mode === 'story' && index === 0 && !won && !lost && !anim;
  const sky = Sky.create($('sky'), () => ({
    level, state, from, over, history, hint, drag, anim, mode, guide:tutorial(), won
  }));

  function toast(text) {
    $('toast').textContent = text;
    $('toast').classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $('toast').classList.remove('show'), 2300);
  }
  function focusPoint(i) {
    board.querySelectorAll('.star')[i]?.focus({preventScroll:true});
  }
  function place() {
    sky.resize();
    for (const button of board.children) {
      const [x, y] = sky.point([+button.dataset.x,+button.dataset.y]);
      button.style.left = x + 'px';
      button.style.top = y + 'px';
    }
  }

  function renderObjects() {
    board.replaceChildren();
    function button([x,y], type, label) {
      const b = document.createElement('button');
      b.className = type;
      b.dataset.x = x;
      b.dataset.y = y;
      b.setAttribute('aria-label', `${label}，横坐标 ${x}，纵坐标 ${y}`);
      board.append(b);
      return b;
    }
    if (!won) button(state.pos,'plane','纸飞机');
    if (mode !== 'write') button(level.moon,'moon','月亮');
    state.stamps.forEach(p => button(p,'stamp','邮票'));
    state.stars.forEach((p,i) => {
      const b = button(p,'star',`星 ${i+1}`);
      b.dataset.star = i;
      b.setAttribute('aria-pressed', 'false');
    });
    place();
  }

  function guidance() {
    if (won) return mode === 'read' ? '信已送达，点月亮写回信' : '信已送达，点月亮查看回信';
    if (lost) return '暂时飞不到月亮了，试试<b>撤回</b>上一步';
    if (anim) return '两星熄灭，起飞处留下<b>一颗新星</b>';
    if (hint) return from === -1 ? '顺着<b>金色箭头</b>，依次点亮两颗星' : '再点<b>箭头指向的星</b>，沿虚线飞行';
    if (from !== -1) return '再选一颗<b>亮星</b>，飞机会沿同一方向飞出同样远';
    if (mode === 'write') {
      if (!history.length) return '连星飞行，让终点成为收信人的<b>月亮</b>';
      if (draft) return state.left && legal(level,state).length ? '继续飞，或按<b>封笺</b>把此处变成月亮' : '按<b>封笺</b>，把这片星空寄给朋友';
      return '终点与起点或原来的星重合，请<b>撤回</b>换个落点';
    }
    if (state.stamps.length) return '飞过<b>所有邮票</b>，再停在月亮上';
    if (history.length) return '起飞处留下的<b>新星</b>，也可以用来连线';
    if (tutorial()) return '连接<b>两颗星</b>，让纸飞机飞向<b>月亮</b>';
    if (mode === 'story' && index === 2) return '试着用飞机留下的<b>新星</b>，借第二段路';
    if (mode === 'read') return '借这六颗星，飞到寄信人留下的<b>月亮</b>';
    return '借两颗星之间的<b>方向和距离</b>，飞向月亮';
  }

  function status() {
    $('guide').innerHTML = guidance();
    board.querySelectorAll('.star').forEach((b,i) => b.setAttribute('aria-pressed', String(i === from)));
    $('undo').disabled = Boolean(anim || (!history.length && from < 0 && !hint));
    $('hint').disabled = Boolean(anim || (mode === 'write' && !draft));
    $('reset').disabled = Boolean(anim);
    $('levels').disabled = $('mail').disabled = $('help').disabled = Boolean(anim);
    $('game').classList.toggle('busy', !!anim);
    sky.invalidate();
  }

  function render() {
    const story = mode === 'story';
    const writing = mode === 'write';
    draft = writing ? Letter.seal(level, state) : null;
    $('chapter').textContent = story ? `第 ${two(index+1)} 关` : '';
    $('name').textContent = level.name;
    $('stats').innerHTML = `${icon('plane')}<span>还可飞 <b>${state.left}</b> 次</span>` +
      (level.stamps.length ? `<svg class="icon stamp"><use href="#i-stamp"/></svg><span>${level.stamps.length-state.stamps.length} / ${level.stamps.length}</span>` : '');
    $('hint').innerHTML = writing ? icon('mail')+'封笺' : icon('hint')+'提示';
    $('hint').title = writing ? '生成星笺 (H)' : '提示 (H)';
    $('reset').innerHTML = writing ? icon('reset')+'换图' : icon('reset')+'重来';
    $('reset').title = writing ? '换一张星图 (R)' : '重来 (R)';
    renderObjects();
    status();
  }

  function clearChoice() {
    from = over = -1;
    hint = drag = press = null;
    $('toast').classList.remove('show');
  }
  function close() { if (panel.open) panel.close(); }
  function load(nextMode, nextLevel) {
    close();
    clearTimeout(flightTimer);
    clearTimeout(resultTimer);
    clearChoice();
    mode = nextMode;
    level = nextLevel;
    state = initial(level);
    anim = null;
    history = [];
    won = lost = false;
    render();
  }
  function clearHash() {
    if (!location.hash) return;
    try { window.history.replaceState(null, '', location.href.split('#')[0]); }
    catch { /* No navigation required in sandboxed file viewers. */ }
  }
  function story(n) {
    clearHash();
    index = n;
    persist();
    load('story', levels[n]);
  }
  function cancel() {
    clearChoice();
    Music.play('cancel');
    status();
  }
  function reset() {
    if (anim) return;
    Music.play('reset');
    load(mode, mode === 'write' ? Letter.blank() : level);
  }
  function undo() {
    if (anim) return;
    close();
    if (from !== -1 || hint) return cancel();
    if (!history.length) return;
    clearTimeout(resultTimer);
    state = history.pop().before;
    won = lost = false;
    clearChoice();
    Music.play('undo');
    render();
  }
  function requestHint() {
    if (anim) return;
    if (mode === 'write') return draft && sealed();
    if (won || lost) return result();
    if (hint) return cancel();
    const path = solve(level,state);
    clearChoice();
    if (!path) {
      Music.play('blocked');
      toast('这条路已经走不通了，请撤回一步。');
    } else {
      hint = path[0];
      Music.play('hint');
      if (!history.length) toast(level.tip);
    }
    status();
  }

  function land() {
    const {next, pair} = anim;
    const collected = state.stamps.length - next.stamps.length;
    history.push({before:state,after:next,pair});
    state = next;
    anim = null;
    won = String(state.pos) === String(level.moon);
    lost = mode !== 'write' && !won && (!state.left || !legal(level,state).length);
    if (won && mode === 'story') { done.add(index); persist(); }
    Music.play(won ? (mode === 'story' && done.size === levels.length ? 'complete' : 'win')
      : lost ? 'blocked' : collected ? 'stamp' : 'land');
    render();
    if (won || lost) {
      resultTimer = setTimeout(result, sky.reduced.matches ? 5 : 440);
    } else if (mode === 'write' && !legal(level,state).length && !draft) {
      toast('当前位置无法封笺，撤回一步再试。');
    }
  }

  function fly(i,j) {
    const next = move(level,state,i,j);
    if (!next) {
      const [a,b] = [state.stars[i],state.stars[j]];
      const target = state.pos.map((n,k) => n + b[k] - a[k]);
      const x = target[0], y = target[1];
      const why = x<0 || y<0 || x>Flight.WIDTH || y>Flight.HEIGHT ?
        '会飞出星图' : String(target) === String(level.moon) ?
        '还有邮票没有收齐' : '落点上还有一颗星';
      Music.play('blocked');
      clearChoice();
      toast(why + '，换一对星试试。');
      status();
      return;
    }
    clearChoice();
    Music.play('fly',j);
    const duration = sky.reduced.matches ? 60 : 580 + Math.hypot(next.pos[0]-state.pos[0],next.pos[1]-state.pos[1]) * 50;
    anim = {next, pair:[i,j], start:performance.now(),duration};
    flightTimer = setTimeout(land,duration);
    status();
  }
  function pick(i) {
    if (anim || won || lost || panel.open) return;
    if (i < 0 || i === from) return cancel();
    if (from >= 0) return fly(from,i);
    if (!legal(level,state).some(([a]) => a === i)) {
      Music.play('blocked');
      toast('从这颗星出发没有合适的落点，换一颗试试。');
      return;
    }
    if (hint && hint[0] !== i) hint = null;
    from = i;
    $('toast').classList.remove('show');
    Music.play('pick', i);
    status();
  }

  function explain(target) {
    if (target.classList.contains('stamp')) toast('让飞机飞过这枚邮票，或直接落在它上面。');
    else if (target.classList.contains('moon')) toast('收齐场上的邮票，让飞机正好停在月亮上。');
    else if (target.classList.contains('plane')) toast('从一颗星连向另一颗星，飞机就会同步飞行。');
    else if (from >= 0 || hint) cancel();
  }
  board.addEventListener('pointerdown', e => {
    if (anim || press || !e.isPrimary || e.button !== 0) return;
    if (won || lost) return result();
    const i = sky.hit(e.clientX,e.clientY);
    press = {id:e.pointerId,x:e.clientX,y:e.clientY,i,prev:from};
    if (i >= 0 && from < 0) pick(i);
    board.setPointerCapture(e.pointerId);
  });
  board.addEventListener('pointermove', e => {
    if (anim || won || lost || !e.isPrimary) return;
    const x = e.clientX, y = e.clientY;
    over = sky.hit(x,y);
    if (press && press.id === e.pointerId && from >= 0 &&
      (drag || Math.hypot(press.x-x,press.y-y) > 9)) drag = [x,y];
    sky.invalidate();
  });
  board.addEventListener('pointerleave', () => { if (!press) { over = -1; sky.invalidate(); } });
  board.addEventListener('pointercancel', () => { if (press) cancel(); });
  board.addEventListener('pointerup', e => {
    if (press?.id !== e.pointerId) return;
    const {prev, i} = press;
    const end = sky.hit(e.clientX,e.clientY);
    const moved = !!drag;
    press = drag = null;
    over = -1;
    if (moved && from >= 0) {
      if (end >= 0 && end !== from) fly(from,end);
      else if (end < 0) cancel();
    } else if (i >= 0 && prev >= 0) pick(i);
    else if (i < 0) explain(document.elementFromPoint(e.clientX,e.clientY) || board);
    sky.invalidate();
  });
  board.addEventListener('click', e => {
    if (e.detail !== 0 || anim) return;
    if (won || lost) return result();
    const i = e.target.dataset.star;
    if (i !== undefined) pick(+i);
    else explain(e.target);
  });
  board.addEventListener('focusin', e => {
    if (e.target.dataset.star !== undefined && e.target.matches(':focus-visible')) {
      over = +e.target.dataset.star;
      sky.invalidate();
    }
  });
  board.addEventListener('focusout', () => { over = -1; sky.invalidate(); });
  function show(title, body, emblem = '') {
    clearTimeout(resultTimer);
    $('contents').innerHTML = emblem + `<h2 id="heading">${title}</h2>` + body;
    if (!panel.open) panel.showModal();
    panel.scrollTop = 0;
    (panel.querySelector('.primary,.current') || $('close')).focus({preventScroll:true});
  }
  function action(id,label,symbol,primary = false) {
    return `<button id="${id}" class="${primary ? 'primary' : ''}">${symbol ? icon(symbol) : ''}${label}</button>`;
  }
  function mark(id) {
    return `<svg class="icon mark" aria-hidden="true"><use href="#i-${id}"/></svg>`;
  }
  function result() {
    if (won) {
      const campaign = mode === 'story';
      const full = campaign && done.size === levels.length;
      const next = !full && campaign && index < levels.length-1;
      const title = full ? '星海尽头' : campaign ? '信已送达' : '收到你的星光';
      const recap = `飞行 ${history.length} 次${level.stamps.length ? '　收集 ' + level.stamps.length + ' 枚邮票' : ''}`;
      const note = full ? '十八封信，都有了回音。<br>最后一片星空，留给你写下一封。' :
        campaign ? replies[index] : '可以从这轮月亮出发，用剩下的星写封回信。';
      show(title, `<p>${note}</p><p class="sub">${recap}</p>
        <div class="actions">
        ${action('retry','再飞一次','reset')}
        ${next ? action('next','下一关','next',true) : action('newLetter',campaign ? '写星笺' : '写回信','mail',true)}
        </div>
        ${next ? '<button class="link" id="newLetter">'+icon('mail')+'用留下的星写一封星笺</button>' :
          '<button class="link" id="returnStory">'+(full ? '回到关卡图' : '继续故事关卡')+'</button>'}`, mark('mail'));
    } else if (lost) {
      show('偏离航线',`<p>${!state.left ? '飞行次数用完了。' : '剩下的星已经借不出一段路了。'}<br>撤回一步，换个方向再试试。</p>
        <div class="actions">${action('retry','重来','reset')}${action('backstep','撤回一步','undo',true)}</div>`,mark('plane'));
    }
  }
  function levelMenu() {
    Music.play('open');
    const buttons = levels.map((l,i) => `<button data-level="${i}" class="${mode === 'story' && index === i ? 'current' : ''}" aria-label="第 ${i+1} 关 ${l.name}${done.has(i) ? ' 已完成' : ''}">
      <em>${two(i+1)}</em>${l.name}${done.has(i) ? icon('spark') : ''}</button>`).join('');
    show('航行星图',`<p class="sub">已送达 ${done.size} / ${levels.length} 封信</p><div class="level-list">${buttons}</div>
      <button class="link" id="mailMenu">${icon('mail')}写一封自己的星笺</button>`);
  }

  function help() {
    Music.play('open');
    show('如何借星',`
      <svg class="demo" viewBox="0 0 310 114" aria-label="星星之间的箭头与纸飞机飞向月亮的路线平行、等长">
        <path d="M54 42 280 12m-250 88L256 70" stroke="#a2dfff" stroke-dasharray="4 5" stroke-width="1.5" fill="none"/>
        <path d="m160 22 10 5-8 7m-26 46 10 5-8 7" stroke="#ffdf97" stroke-width="2" fill="none"/>
        <g color="#ffdf97"><use href="#i-spark" x="40" y="28" width="28" height="28"/><use href="#i-spark" x="268" y="0" width="24" height="24"/></g>
        <path d="m12 92 34 6-24 13-2-10Z" fill="#fff7df"/><path d="m13 106 7-5 26-3-24 5Z" fill="#8bbaf5"/>
        <path fill="#ffeaaa" d="M260 53a17 17 0 1 0 10 27A16 16 0 0 1 260 53"/>
      </svg>
      <ul class="rules"><li><b>借路</b>从一颗星拖到另一颗星，或依次点两颗星。纸飞机会朝同一方向飞出同样远。</li>
      <li><b>留星</b>连过的星会熄灭。飞机离开的地方会长出一颗新星，下一步就能借用。</li>
      <li><b>送信</b>在限定次数内正好停在月亮上。途中有邮票时，要飞过或停在每一枚上。</li>
      <li><b>边界</b>选星后，最外圈小光点是边界。不能飞出边界，也不能停在仍亮着的星上。</li></ul>
      <p class="sub">键盘可用数字选星，Z 撤回，R 重来，H 提示。</p>
      <div class="actions">${action('ok','知道了',null,true)}</div>`);
  }
  function mailMenu() {
    Music.play('open');
    const finished = won ? '这里的月亮会成为你的起点，留下的星也会一起带上。' : '朋友会拿到最初的六颗星，自己找路飞到你的终点。';
    show('星笺',`<p>用一段飞行，给朋友出一道题。</p>
      <p>连星飞一到四步，点「封笺」。<br>你的终点会变成收信人眼里的月亮。</p>
      <p>${finished}</p>
      <div class="actions">${mode === 'write' ? action('ok','继续写','plane',true) : action('newLetter',won ? '接着写' : '写星笺','mail',true)}
      ${mode === 'story' ? '' : action('returnStory','回到关卡','next')}</div>
      <p class="sub">封笺后可以复制链接。只有你能决定把它寄给谁。</p>`,mark('mail'));
  }
  function writeLetter() {
    clearHash();
    const next = Letter.blank(won ? state : undefined);
    load('write',next);
    Music.play('open');
  }
  function sealed() {
    if (!draft) return;
    Music.play('win');
    const base = location.protocol === 'file:' ? 'https://day7post.github.io/starborrow/' : location.href.split('#')[0];
    show('星笺已封好',`<p>朋友最多可以飞 ${draft.level.limit} 次。<br>也许，另一条路也能抵达同一轮月亮。</p>
      <input id="address" readonly aria-label="星笺链接">
      <div class="actions">${action('try','自己试飞','plane')}${action('copy','复制链接','copy',true)}</div>
      <p class="sub" id="copyStatus" role="status">把这条链接发给朋友，就能一起玩。</p>
      <button class="link" id="returnStory">回到故事关卡</button>`,mark('mail'));
    $('address').value = base + '#s=' + draft.code;
    $('address').onclick = () => $('address').select();
  }

  async function copyLink() {
    const input = $('address');
    const msg = $('copyStatus');
    let ok = false;
    try {
      await navigator.clipboard.writeText(input.value);
      ok = true;
    } catch {
      input.select();
      try { ok = document.execCommand('copy'); } catch { /* manual copy */ }
    }
    msg.textContent = ok ? '已复制星笺链接，可以发给朋友了。' : '已选中链接，请长按或按 Ctrl+C 复制。';
  }
  function receive() {
    const code = location.hash.slice(3);
    const letter = location.hash.startsWith('#s=') && Letter.decode(code);
    if (letter) load('read',letter);
    else {
      const bad = !!location.hash;
      story(index);
      if (bad) toast('这封星笺不完整，请核对链接。');
    }
  }
  const actions = {
    ok:close, close, backstep:undo, retry:reset, next:() => story(index+1), mailMenu, newLetter:writeLetter,
    returnStory:() => mode === 'story' ? levelMenu() : story(index),
    copy:copyLink, try:() => {
      const hash = '#s=' + draft.code;
      try { window.history.replaceState(null,'',hash); } catch { /* play locally */ }
      load('read',draft.level);
    }
  };
  panel.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (b?.dataset.level !== undefined) story(+b.dataset.level);
    else if (b && actions[b.id]) actions[b.id]();
    else if (e.target === panel) {
      const r = panel.getBoundingClientRect();
      if (e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) close();
    }
  });

  function updateSound() {
    Music.setEnabled(!save.mute);
    $('sound').innerHTML = icon(save.mute ? 'muted' : 'sound');
    $('sound').title = save.mute ? '开启声音' : '关闭声音';
    $('sound').setAttribute('aria-label',$('sound').title);
  }
  $('sound').onclick = () => { save.mute = !save.mute; persist(); updateSound(); Music.play('pick'); };
  $('levels').onclick = levelMenu;
  $('mail').onclick = mailMenu;
  $('help').onclick = help;
  $('undo').onclick = undo;
  $('reset').onclick = reset;
  $('hint').onclick = requestHint;
  document.addEventListener('pointerdown',Music.unlock,{capture:true});
  document.addEventListener('keydown',e => {
    Music.unlock();
    if (panel.open || anim || e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
    const k = e.key.toLowerCase();
    if (k === 'escape') cancel();
    else if (k === 'z') undo();
    else if (k === 'r') reset();
    else if (k === 'h') requestHint();
    else if (k === '?') help();
    else if (k >= '1' && +k <= state.stars.length) {
      focusPoint(+k-1); pick(+k-1);
    } else if (k.startsWith('arrow')) {
      const current = Number(document.activeElement.dataset.star);
      const step = k === 'arrowright' || k === 'arrowdown' ? 1 : -1;
      const count = state.stars.length;
      focusPoint(Number.isInteger(current) ? (current+step+count)%count : 0);
    } else return;
    e.preventDefault();
  });
  window.addEventListener('hashchange',receive);
  window.addEventListener('resize',place);
  updateSound();
  receive();
  document.fonts.ready.then(place);
})();
