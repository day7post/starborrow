(() => {
  'use strict';
  const tau = Math.PI * 2;
  const pi = Math.PI;
  const gold = '#ffdd8b';
  const ice = '#b5e7ff';
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const interpolate = (a, b, t) => a.map((n, i) => n + (b[i] - n) * t);
  const curve = t => t * t * (3 - 2 * t);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  function create(canvas, read) {
    const ctx = canvas.getContext('2d');
    let w, h, x0, y0, dx, dy, s, portrait, pitch, ratio, time, frame, last;
    const dust = [];
    let seed = 285;
    const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < 320; ++i) dust.push([rnd(), rnd() * .84, rnd(), rnd() * 6]);

    function resize() {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      portrait = h / w > 1.24;
      ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
      // 整张星图一起变换。无论屏幕比例如何，连线和位移都平行且等长。
      const compact = h <= 500 && w > h;
      const narrow = w <= 560 && h >= w;
      const info = document.querySelector('#stats').getBoundingClientRect();
      const controls = document.querySelector('.controls').getBoundingClientRect();
      const top = Math.max(info.bottom + (compact ? 20 : 38), (portrait ? .188 : .165) * h);
      const bottom = Math.min((compact ? .83 : portrait ? .78 : .718) * h,
        controls.top - (compact ? 18 : narrow ? 87 : 100));
      const field = Math.max(1, bottom - top);
      const span = Math.min(w - (w <= 760 ? 68 : 110), w * (portrait ? .85 : .79), field * (portrait ? 1.06 : 2.38));
      x0 = (w - span) / 2;
      y0 = top;
      dx = span / (portrait ? 6 : 10);
      dy = field / (portrait ? 10 : 6);
      pitch = Math.min(dx, dy);
      s = clamp(Math.min(pitch / 58, w / 1150, h / 690), compact ? .5 : .6, 1.24);
      if (portrait) s = clamp(pitch / 64, .53, 1);
      canvas.parentElement.style.setProperty('--hit', clamp(pitch, 40, 66) + 'px');
      invalidate();
    }

    function point([x, y]) {
      return portrait ? [x0 + (6 - y) * dx, y0 + (10 - x) * dy] : [x0 + x * dx, y0 + y * dy];
    }

    function hit(x, y) {
      let found = -1;
      let distance = clamp(pitch * .65, 24, 41);
      read().state.stars.forEach((star, i) => {
        const [u, v] = point(star);
        const d = Math.hypot(x - u, y - v);
        if (d <= distance) { distance = d; found = i; }
      });
      return found;
    }

    function line(a, b, color, width = 1, dash = [], offset = 0) {
      ctx.beginPath();
      ctx.moveTo(...a);
      ctx.lineTo(...b);
      ctx.strokeStyle = color;
      ctx.setLineDash(dash);
      ctx.lineDashOffset = offset;
      ctx.lineWidth = width;
      ctx.stroke();
      ctx.setLineDash([]);
    }

    function circle(x, y, r, fill, stroke, weight = 1, start = 0, end = tau) {
      ctx.beginPath();
      ctx.arc(x, y, r, start, end);
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = weight; ctx.stroke(); }
    }

    function glow(x, y, r, color, strength = 1) {
      const grd = ctx.createRadialGradient(x, y, 0, x, y, r);
      grd.addColorStop(0, color);
      grd.addColorStop(.3, color + '81');
      grd.addColorStop(1, color + '00');
      ctx.save();
      ctx.globalAlpha *= strength;
      ctx.fillStyle = grd;
      ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
      ctx.restore();
    }

    function spark(x, y, r, color, aspect = .77) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(r * aspect, r);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, -1);
      for (let i = 0; i < 4; i++) {
        ctx.quadraticCurveTo(.11, -.13, 1, 0);
        ctx.rotate(pi / 2);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    function background() {
      for (const [u, v, k, f] of dust) {
        const brightness = .58 + .37 * Math.sin(f + time * (.52 + k * 1.5));
        ctx.globalAlpha = brightness * (v > .65 ? .4 : 1);
        const x = u * w, y = v * h;
        if (k > .954) {
          glow(x, y, 11 * s, '#70b1ff', .46);
          spark(x, y, (f * .57 + 2.3) * s, f < 2 ? '#ffdf9d' : '#dae8ff');
        } else {
          circle(x, y, .3 + k * k * s, f < 1 ? '#ffda91' : '#d1eaff');
        }
      }
      ctx.globalAlpha = 1;
      if (reduced.matches) return;
      for (const [k, p] of [[.74, 0], [.24, 5.5], [.95, 10]]) {
        const t = ((time + p) % 16) / 1.31;
        if (t > 1) continue;
        ctx.globalAlpha = Math.sin(t * pi) * .78;
        const x = (k - t * .18) * w, y = (.045 + k * .1 + .22 * t) * h;
        const ex = x + .102 * w, ey = y - .124 * h;
        const trail = ctx.createLinearGradient(x, y, ex, ey);
        trail.addColorStop(0, '#ffffe3');
        trail.addColorStop(1, '#8bc5ff00');
        line([x,y], [ex,ey], trail, 1.4);
        glow(x,y,8,ice,.5);
        circle(x,y,1.25,'#fffbdc');
        ctx.globalAlpha = 1;
      }
    }

    function star(p, i, mode) {
      const [x, y] = point(p);
      const lit = mode === 'from' || mode === 'hint' || mode === 'goal';
      const color = lit ? gold : ice;
      const pulse = .5 + .5 * Math.sin(time * 2.7 + i * 1.4);
      const factor = mode === 'over' || mode === 'goal' ? 1.17 : 1;
      ctx.save();
      ctx.translate(x,y);
      ctx.scale(s * factor, s * factor);
      glow(0,0,74,lit ? '#ffa738' : '#4797ff',.29 + pulse * .09);
      glow(0,0,32,lit ? '#ffc159' : '#88d9ff',.66);
      circle(0,0,25,null,color + (lit ? 'c0' : '66'),1.1);
      if (lit) {
        const r = 29 + pulse * 6;
        circle(0,0,r,null,'#ffdd8b72',1.2);
        for (let n = 0; n < 4; n++) {
          const a = n * pi / 2 + time * .36;
          circle(31*Math.cos(a),31*Math.sin(a),1.7,gold);
        }
      } else {
        circle(0,0,29,null,'#9bcaff28',.8);
        const u = time * .44 + i * 2.6;
        circle(25*Math.cos(u),25*Math.sin(u),1.65,'#d6f1ff');
      }
      ctx.rotate(pi / 4);
      spark(0,0,14 + pulse * 1.4,lit ? '#fff1b7d7' : '#bdecffce',1);
      ctx.rotate(-pi / 4);
      spark(0,0,22 + pulse * 2.5,lit ? '#ffe49e' : '#cdf4ff',.84);
      spark(0,0,17 + pulse * 2,'white',.89);
      circle(0,0,4.4,'#ffffff');
      ctx.restore();
    }

    function moon(pos, won) {
      const [x,y] = point(pos);
      ctx.save();
      ctx.translate(x,y);
      const scale = s * (pitch < 54 ? .87 : 1);
      ctx.scale(scale,scale);
      glow(0,0,105,'#ffba57',won ? .68 : .32);
      glow(0,0,60,'#ffca65',.39);
      circle(0,0,43,null,'#f6cc7970',1);
      circle(0,0,48,null,'#fce4a766',.9,.63,2.61);
      circle(0,0,48,null,'#fce4a78c',.9,3.75,5.6);
      for (const [a,d,r] of [[3.72,48,4],[.65,48,3.5],[1.96,43,3.2],[5.64,48,2],[2.62,48,2]]) {
        spark(Math.cos(a)*d,Math.sin(a)*d,r,gold);
      }
      ctx.rotate(-.48);
      const g = ctx.createLinearGradient(0,-32,0,32);
      g.addColorStop(0, '#fffdf0'); g.addColorStop(.52, '#fff7b5'); g.addColorStop(1, '#ffd572');
      ctx.beginPath();
      ctx.moveTo(9,-31);
      ctx.bezierCurveTo(-40,-37,-45,35,2,33);
      ctx.bezierCurveTo(17,33,27,24,31,12);
      ctx.bezierCurveTo(4,30,-22,-10,9,-31);
      ctx.fillStyle = g;
      ctx.shadowColor = '#ffba47'; ctx.shadowBlur = 14 * s; ctx.fill();
      ctx.lineWidth = .9; ctx.strokeStyle = '#ffffed'; ctx.stroke();
      ctx.rotate(.48);
      spark(14,-10,11 + Math.sin(2*time), '#fff5bd');
      spark(4,1,4.2, '#fff3c1');
      spark(24,-23,4,'#fffcd9');
      ctx.restore();
    }

    function stamp(pos, i) {
      ctx.save();
      ctx.translate(...point(pos));
      ctx.scale(s,s);
      ctx.rotate(i % 2 ? .17 : -.13);
      glow(0,0,47,'#ff8267',.52);
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#ffe2c3';
      ctx.setLineDash([3,3]);
      ctx.strokeRect(-15,-19,30,38);
      ctx.setLineDash([]);
      ctx.fillStyle = '#ffe2c3'; ctx.fillRect(-15,-19,30,38);
      ctx.fillStyle = '#e57160'; ctx.fillRect(-12,-16,24,32);
      spark(0,-2,11,'#fff0cc');
      line([-7,11],[7,11],'#ffe2c3',1.3);
      ctx.restore();
    }

    function plane(p, angle, initial) {
      ctx.save();
      ctx.translate(...p);
      ctx.scale(s,s);
      ctx.rotate(angle);
      if (initial) {
        ctx.save();
        ctx.setLineDash([5,6]); ctx.lineWidth = 1.35;
        ctx.beginPath();
        ctx.moveTo(-28,0);
        ctx.bezierCurveTo(-71,-5,-103,45,-123,12);
        ctx.bezierCurveTo(-136,-12,-89,-16,-100,10);
        ctx.bezierCurveTo(-113,38,-180,27,-215,18);
        const g = ctx.createLinearGradient(-215,0,-35,0);
        g.addColorStop(0,'#ffffff00'); g.addColorStop(1,'#fff0cddd');
        ctx.strokeStyle = g; ctx.stroke(); ctx.restore();
      }
      glow(0,0,61,'#ffd891',.28);
      const part = (points, color) => {
        ctx.fillStyle = color;
        ctx.beginPath(); ctx.moveTo(...points[0]);
        for (let i = 1; i < points.length; ++i) ctx.lineTo(...points[i]);
        ctx.closePath(); ctx.fill();
      };
      part([[-14,1],[-24,14],[39,-4]],'#7196cc');
      part([[-24,14],[-5,6],[39,-4]],'#34558d');
      part([[-34,-22],[39,-4],[-15,3]],'#fff8de');
      part([[-16,0],[39,-4],[-8,24]],'#ecf4ff');
      part([[-16,0],[39,-4],[-9,14]],'#bdcff0');
      part([[-8,24],[39,-4],[-7,20]],'#fffdf0');
      part([[-31,-18],[-24,-17],[-10,-2],[-16,-2]],'#ed9365');
      part([[-12,0],[-8,0],[-1,20],[-5,22]],'#e87f58');
      line([-34,-22],[39,-4],'#fffef6',1.3);
      ctx.restore();
    }

    function arrow(a, b, color, faint = false) {
      const length = Math.hypot(b[0]-a[0], b[1]-a[1]);
      if (!length) return;
      ctx.save();
      ctx.translate(...a);
      ctx.rotate(Math.atan2(b[1]-a[1],b[0]-a[0]));
      const pad = Math.min(29*s,length*.22);
      line([pad,0],[length-pad,0],color+(faint?'ad':'dc'),faint ? 1.45 : 1.9, [5*s,8*s],-time * 10);
      const tip = length * (.49 + Math.sin(time*2)*.024);
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      for (let n = 0; n < 2; ++n) {
        const x = tip + n*10*s;
        ctx.beginPath(); ctx.moveTo(x-8*s,-6*s); ctx.lineTo(x,0); ctx.lineTo(x-8*s,6*s);
        ctx.strokeStyle = color + (n ? 'ff' : 'a4'); ctx.lineWidth = Math.max(1.6,2.4*s);
        ctx.stroke();
      }
      ctx.restore();
    }

    function flightPath(a,b) {
      line(a,b,'#d6f6ffb8',1.5,[s*3,s*6],-time*10);
      const [x,y] = b;
      circle(x,y,13*s,'#b8dcff29','#ddf7ff',1.5);
      spark(x,y,8*s,'#d6f0ff');
    }

    function burst(p, t, color) {
      if (t < 0 || t > 1) return;
      ctx.save();
      ctx.translate(...point(p));
      ctx.scale(s,s);
      ctx.globalAlpha *= 1 - t;
      circle(0,0,18+35*t,null,color,1.4);
      for (let n = 0; n < 14; ++n) {
        const a = n * 2.414;
        const r = (26 + n % 5 * 15) * Math.sqrt(t);
        spark(Math.cos(a)*r,Math.sin(a)*r,4*(1-t)+1,color);
      }
      ctx.restore();
    }

    function draw(now) {
      const {level,state,from,over,history,hint,drag,anim,mode,guide,won} = read();
      const {stars,pos,stamps} = state;
      const player = point(pos);
      const moonPoint = point(level.moon);
      time = reduced.matches ? 0 : now / 1000;
      ctx.setTransform(ratio,0,0,ratio,0,0);
      ctx.clearRect(0,0,w,h);
      background();
      if (from !== -1 || mode === 'write') {
        for (let i = 0; i <= 10; ++i) for (let j = 0; j <= 6; ++j) {
          const edge = i === 0 || i === 10 || j === 0 || j === 6;
          circle(...point([i,j]),edge ? 1.65 : 1.3,edge ? '#a9d3ff80' : '#c5e3ff55');
        }
      }
      const elapsed = anim ? clamp((now - anim.start) / anim.duration, 0, 1) : 0;
      const progress = curve(clamp((elapsed-.07)/.82,0,1));
      let planePos = player;
      let angle = Math.atan2(moonPoint[1]-player[1],moonPoint[0]-player[0]);
      if (mode === 'write') angle = -.43;
      history.forEach(({before,after},i) => {
        line(point(before.pos),point(after.pos),'#c4e4ff8a',1.45,[3,6]);
        if (i === history.length-1) {
          const [x,y] = point(before.pos);
          angle = Math.atan2(player[1]-y,player[0]-x);
        }
      });
      if (mode !== 'write') moon(level.moon, won);
      let pair = hint || (guide ? [0,1] : null);
      if (from !== -1 && (!pair || from !== pair[0])) pair = null;
      if (from !== -1 && over !== -1 && from !== over) pair = [from,over];
      if (drag && over < 0 && from >= 0) {
        const src = point(stars[from]);
        pair = null;
        line(src,drag,gold+'bf',1.8,[5,6],-time*10);
        flightPath(player,[player[0]+drag[0]-src[0],player[1]+drag[1]-src[1]]);
      }
      if (anim) {
        pair = null;
        const [i,j] = anim.pair;
        const target = point(anim.next.pos);
        const a = point(stars[i]), b = point(stars[j]);
        const lift = curve(clamp(elapsed*1.86,0,1));
        ctx.globalAlpha = (1-lift)*.9;
        arrow(interpolate(a,player,lift),interpolate(b,target,lift),gold);
        ctx.globalAlpha = 1;
        planePos = interpolate(player,target,progress);
        angle = Math.atan2(target[1]-player[1],target[0]-player[0]);
        line(player,planePos,'#ffeab4',2,[3,5],-time*5);
        for (let i = 1; i < 25; i++) {
          const t = progress - i * .016;
          if (t <= 0) continue;
          const [x,y] = interpolate(player,target,t);
          spark(x + Math.sin(i*4)*6*s,y + Math.cos(i*5)*7*s,(4-i/7)*s,gold);
        }
        burst(stars[i], elapsed*1.75,ice); burst(stars[j], elapsed*1.75,ice);
        if (progress > .13) {
          ctx.globalAlpha = clamp((progress-.13)*2,0,1);
          star(pos,stars.length,''); ctx.globalAlpha = 1;
        }
        burst(anim.next.pos,(elapsed-.8)*4.8,gold);
      } else if (pair) {
        const [i,j] = pair;
        const a = point(stars[i]), b = point(stars[j]);
        const next = Flight.move(level,state,i,j);
        arrow(a,b,next ? gold : '#ffa697',from < 0 && !hint);
        if (from >= 0 || hint) {
          const target = next ? point(next.pos) : [player[0]+b[0]-a[0],player[1]+b[1]-a[1]];
          if (next) flightPath(player,target);
          else line(player,target,'#ffa697ac',1.5,[5,7]);
          angle = Math.atan2(b[1]-a[1],b[0]-a[0]);
        }
      }
      stamps.forEach((p,i) => {
        if (anim && !anim.next.stamps.includes(p)) {
          const fraction = Math.hypot(p[0]-pos[0],p[1]-pos[1]) /
            Math.hypot(anim.next.pos[0]-pos[0],anim.next.pos[1]-pos[1]);
          if (progress >= fraction) { burst(p,(progress-fraction)*2,'#ff9977'); return; }
        }
        stamp(p,i);
      });
      stars.forEach((p,i) => {
        if (anim && anim.pair.includes(i)) return;
        let type = '';
        if (from === i) type = 'from';
        else if (pair?.[0] === i) type = 'hint';
        else if (pair?.[1] === i && (from !== -1 || hint)) type = 'goal';
        else if (over === i) type = 'over';
        if (from >= 0 && from !== i && !Flight.move(level,state,from,i)) ctx.globalAlpha = .32;
        star(p,i,type);
        ctx.globalAlpha = 1;
        if (document.activeElement?.classList.contains('star') && document.activeElement.matches(':focus-visible')) {
          const [x,y] = point(p);
          ctx.fillStyle = '#f9f8ff';
          ctx.font = 'bold 14px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(String(i+1), x + 26*s, y - 23*s);
        }
      });
      if (!won) plane(planePos,angle,!history.length && !anim);
    }

    function animate(now) {
      frame = null;
      const active = read().anim;
      if (active || !last || now - last >= 32) {
        draw(now);
        last = now;
      }
      if (!reduced.matches || active) frame = requestAnimationFrame(animate);
    }
    function invalidate() {
      last = 0;
      if (!frame) frame = requestAnimationFrame(animate);
    }
    reduced.addEventListener('change',invalidate);
    return { point, hit, resize, invalidate, reduced };
  }
  globalThis.Sky = { create };
})();
