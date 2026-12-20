// HUD and screens: lit instruments (attitude, compass, tapes), minimap,
// objective banner, title / landed / crashed overlays. Everything is drawn
// on the same canvas so screenshots show the full cockpit story.
(function () {
  'use strict';
  const W = window.SkyWorld;

  function panel(ctx, x, y, w, h, alpha) {
    ctx.fillStyle = 'rgba(8,22,38,' + (alpha || 0.72) + ')';
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill();
    ctx.strokeStyle = 'rgba(140,200,240,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
  }
  function text(ctx, s, x, y, size, colour, align, weight) {
    ctx.fillStyle = colour || '#eaf4fc';
    ctx.font = (weight || 600) + ' ' + size + 'px system-ui, sans-serif';
    ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(s, x, y);
  }
  function pad(n, w) { return String(Math.max(0, Math.round(n))).padStart(w, '0'); }
  function headingDeg(f) { return ((f.heading * 180 / Math.PI) % 360 + 360) % 360; }

  function topBar(ctx, Wd, f) {
    panel(ctx, 18, 16, Wd - 36, 58);
    const agl = Math.max(0, f.y - W.terrainHeight(f.x, f.z));
    const items = [
      ['ALT', pad(f.y, 4) + ' m', 'AGL ' + pad(agl, 3)],
      ['SPEED', pad(f.speed * 3.6, 3) + ' km/h', 'THR ' + Math.round(f.throttle * 100) + '%'],
      ['HEADING', pad(headingDeg(f), 3) + '°', compassPoint(headingDeg(f))],
      ['RINGS', f.rings + ' / ' + W.RINGS.length, 'SCORE ' + f.score],
      ['TIME', formatTime(f.time), f.combo > 1 ? 'COMBO x' + f.combo : 'dawn patrol'],
    ];
    const slot = (Wd - 36) / items.length;
    items.forEach(function (it, i) {
      const x = 18 + slot * i + slot / 2;
      text(ctx, it[0], x, 32, 12, '#8fc3e8', 'center', 700);
      text(ctx, it[1], x, 54, 23, '#ffffff', 'center', 800);
      text(ctx, it[2], x, 70, 11, '#bcd9ef', 'center', 600);
    });
  }
  function compassPoint(d) {
    return ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(d / 45) % 8];
  }
  function formatTime(s) {
    return Math.floor(s / 60) + ':' + pad(s % 60, 2);
  }

  function attitude(ctx, cx, cy, r, f) {
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.clip();
    ctx.translate(cx, cy); ctx.rotate(f.roll);
    const pitchPx = f.pitch * r * 1.7;
    ctx.fillStyle = '#3d7ea6'; ctx.fillRect(-r * 1.5, -r * 1.5 + pitchPx, r * 3, r * 1.5);
    ctx.fillStyle = '#7a5a34'; ctx.fillRect(-r * 1.5, pitchPx, r * 3, r * 1.5);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-r, pitchPx); ctx.lineTo(r, pitchPx); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.5;
    for (const off of [-0.5, 0.5]) {
      ctx.beginPath(); ctx.moveTo(-r * 0.34, pitchPx + off * r);
      ctx.lineTo(r * 0.34, pitchPx + off * r); ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(160,210,245,0.8)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke();
    // Fixed aircraft symbol.
    ctx.strokeStyle = '#ffb703'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.62, cy); ctx.lineTo(cx - r * 0.18, cy); ctx.lineTo(cx, cy + r * 0.14);
    ctx.lineTo(cx + r * 0.18, cy); ctx.lineTo(cx + r * 0.62, cy); ctx.stroke();
    text(ctx, 'ATTITUDE', cx, cy + r + 14, 10, '#8fc3e8', 'center', 700);
  }

  function compass(ctx, cx, cy, w, f) {
    panel(ctx, cx - w / 2, cy - 20, w, 40);
    const deg = headingDeg(f);
    ctx.save();
    ctx.beginPath(); ctx.rect(cx - w / 2 + 6, cy - 20, w - 12, 40); ctx.clip();
    for (let d = -60; d <= 60; d += 15) {
      const shown = ((Math.round((deg + d) / 15) * 15) % 360 + 360) % 360;
      const x = cx + (shown - deg + (shown - deg > 180 ? -360 : shown - deg < -180 ? 360 : 0)) * 2.4;
      const label = shown % 90 === 0 ? compassPoint(shown) : pad(shown, 3);
      text(ctx, label, x, cy - 4, shown % 90 === 0 ? 16 : 12,
        shown === 0 ? '#ffb703' : '#dbeefb', 'center', 800);
      ctx.fillStyle = '#8fc3e8'; ctx.fillRect(x - 1, cy + 8, 2, 7);
    }
    ctx.restore();
    ctx.fillStyle = '#ffb703';
    ctx.beginPath(); ctx.moveTo(cx - 7, cy - 20); ctx.lineTo(cx + 7, cy - 20);
    ctx.lineTo(cx, cy - 10); ctx.closePath(); ctx.fill();
  }

  function tape(ctx, x, y, h, value, step, label, colour) {
    panel(ctx, x, y, 74, h);
    ctx.save();
    ctx.beginPath(); ctx.rect(x + 4, y + 22, 66, h - 30); ctx.clip();
    const base = Math.round(value / step) * step;
    for (let v = base - step * 4; v <= base + step * 4; v += step) {
      if (v < 0) continue;
      const yy = y + h / 2 - (v - value) * (h / (step * 7));
      text(ctx, String(v), x + 37, yy, 13, '#cfe7f7', 'center', 700);
      ctx.fillStyle = 'rgba(160,210,245,0.6)';
      ctx.fillRect(x + 8, yy - 1, 10, 2); ctx.fillRect(x + 56, yy - 1, 10, 2);
    }
    ctx.restore();
    ctx.fillStyle = colour;
    ctx.beginPath(); ctx.roundRect(x + 8, y + h / 2 - 14, 58, 28, 6); ctx.fill();
    text(ctx, pad(value, 3), x + 37, y + h / 2 + 1, 17, '#10233a', 'center', 800);
    text(ctx, label, x + 37, y + 13, 10, '#8fc3e8', 'center', 700);
  }

  function minimap(ctx, x, y, w, h, f, t) {
    panel(ctx, x, y, w, h);
    text(ctx, 'VALLEY MAP', x + w / 2, y + 15, 10, '#8fc3e8', 'center', 700);
    const mapX = v => x + w / 2 + v / 2600 * (w / 2 - 10);
    const mapZ = v => y + h - 12 - (v + 1600) / 13000 * (h - 40);
    // River + runway + rings.
    ctx.strokeStyle = 'rgba(90,170,225,0.9)'; ctx.lineWidth = 3;
    ctx.beginPath();
    for (let z = -1400; z <= 11000; z += 500) {
      const px = mapX(W.riverX(z)), py = mapZ(z);
      z === -1400 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.fillStyle = '#f4f6f8';
    ctx.fillRect(mapX(W.RUNWAY.x) - 2, mapZ(W.RUNWAY.z + 490), 4,
      mapZ(W.RUNWAY.z - 490) - mapZ(W.RUNWAY.z + 490));
    W.RINGS.forEach(function (ring, i) {
      ctx.fillStyle = ring.taken ? '#57d977' : i === f.nextRing ? '#ffb703' : 'rgba(255,183,3,0.45)';
      ctx.beginPath(); ctx.arc(mapX(ring.x), mapZ(ring.z), i === f.nextRing ? 5 : 3.4, 0, 7); ctx.fill();
    });
    // Plane wedge.
    const px = mapX(f.x), py = mapZ(f.z);
    ctx.save(); ctx.translate(px, py); ctx.rotate(f.heading);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(6, 7); ctx.lineTo(0, 3);
    ctx.lineTo(-6, 7); ctx.closePath(); ctx.fill();
    ctx.restore();
    if (Math.sin(t * 4) > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(px, py, 13, 0, 7); ctx.stroke();
    }
  }

  function objective(ctx, Wd, f) {
    const ring = W.RINGS[f.nextRing];
    let label;
    if (ring) {
      const dist = Math.round(Math.hypot(ring.x - f.x, ring.y - f.y, ring.z - f.z));
      const bearing = Math.atan2(ring.x - f.x, ring.z - f.z);
      let rel = bearing - f.heading;
      while (rel > Math.PI) rel -= Math.PI * 2;
      while (rel < -Math.PI) rel += Math.PI * 2;
      const arrow = Math.abs(rel) < 0.18 ? '▲' : rel > 0 ? '▶' : '◀';
      label = arrow + '  Ring ' + (ring.id + 1) + ' · ' + dist + ' m · ' +
        (ring.y > f.y + 18 ? 'climb' : ring.y < f.y - 18 ? 'descend' : 'level');
    } else {
      const dist = Math.round(Math.hypot(W.RUNWAY.x - f.x, W.RUNWAY.z - f.z));
      label = '▼  Land on the strip · ' + dist + ' m · slow, level, aligned';
    }
    panel(ctx, Wd / 2 - 250, 86, 500, 40, 0.62);
    text(ctx, label, Wd / 2, 107, 17, '#ffe9b8', 'center', 700);
  }

  function warnings(ctx, Wd, Ht, f) {
    const agl = f.y - W.terrainHeight(f.x, f.z);
    let warn = '';
    if (f.speed < 36 && f.state === 'flying') warn = 'STALL — nose down, add throttle';
    else if (agl < 42 && f.verticalSpeed < -7) warn = 'SINK RATE — pull up';
    else if (agl < 30 && f.state === 'flying') warn = 'LOW — terrain ahead';
    if (!warn) return;
    ctx.fillStyle = 'rgba(160,30,20,0.82)';
    ctx.beginPath(); ctx.roundRect(Wd / 2 - 230, Ht - 168, 460, 42, 10); ctx.fill();
    text(ctx, '⚠ ' + warn, Wd / 2, Ht - 146, 18, '#ffffff', 'center', 800);
  }

  function controls(ctx, x, y) {
    panel(ctx, x, y, 292, 118, 0.6);
    const lines = [
      '↑ / ↓  pitch        ← / →  bank',
      'W / S  throttle    A / D  rudder',
      'Shift boost · Space brake · P pause',
      'Mouse steers while held · R restart',
    ];
    lines.forEach((s, i) => text(ctx, s, x + 16, y + 24 + i * 26, 14.5, '#dbeefb', 'left', 600));
  }

  function drawHud(ctx, Wd, Ht, f, t) {
    topBar(ctx, Wd, f);
    objective(ctx, Wd, f);
    compass(ctx, Wd / 2, 152, 340, f);
    attitude(ctx, 108, Ht - 118, 64, f);
    tape(ctx, 196, Ht - 208, 172, f.speed * 3.6, 20, 'KM/H', '#ffb703');
    tape(ctx, Wd - 270, Ht - 208, 172, f.y, 50, 'ALT M', '#7fd4ff');
    minimap(ctx, Wd - 178, Ht - 208, 160, 172, f, t);
    controls(ctx, 18, 92);
    warnings(ctx, Wd, Ht, f);
    if (f.message && f.time < f.messageUntil) {
      panel(ctx, Wd / 2 - 320, Ht - 118, 640, 46, 0.78);
      text(ctx, f.message, Wd / 2, Ht - 94, 19, '#ffffff', 'center', 700);
    }
  }

  function titleScreen(ctx, Wd, Ht, t) {
    ctx.fillStyle = 'rgba(7,18,32,0.34)'; ctx.fillRect(0, 0, Wd, Ht);
    panel(ctx, Wd / 2 - 400, 118, 800, 330, 0.82);
    text(ctx, 'SKYLINE COURIER', Wd / 2, 196, 58, '#ffffff', 'center', 900);
    text(ctx, '—  D A W N   P A T R O L  —', Wd / 2, 244, 20, '#ffb703', 'center', 800);
    const lines = [
      'Thread 12 courier rings up the river valley,',
      'then bring the parcels home to the lit strip.',
      'Bank to turn, trade height for speed, mind the stall.',
    ];
    lines.forEach((s, i) => text(ctx, s, Wd / 2, 292 + i * 30, 19, '#dbeefb', 'center', 600));
    if (Math.sin(t * 3) > -0.25) {
      text(ctx, 'Press ENTER or click to take off', Wd / 2, 408, 22, '#ffe9b8', 'center', 800);
    }
    controls(ctx, Wd / 2 - 146, 478);
  }

  function endScreen(ctx, Wd, Ht, f) {
    ctx.fillStyle = 'rgba(7,18,32,0.42)'; ctx.fillRect(0, 0, Wd, Ht);
    panel(ctx, Wd / 2 - 360, 150, 720, 330, 0.86);
    const won = f.state === 'landed';
    text(ctx, won ? 'DELIVERED' : 'DOWN IN THE VALLEY', Wd / 2, 222, 46,
      won ? '#8ff0b3' : '#ffb3a3', 'center', 900);
    text(ctx, f.message, Wd / 2, 272, 18, '#dbeefb', 'center', 600);
    const rows = [
      ['Rings threaded', f.rings + ' / ' + W.RINGS.length],
      ['Best combo', 'x' + Math.max(1, f.bestCombo)],
      ['Flight time', formatTime(f.time)],
      ['Final score', String(f.score)],
    ];
    rows.forEach(function (row, i) {
      text(ctx, row[0], Wd / 2 - 190, 322 + i * 34, 18, '#a9cbe4', 'left', 600);
      text(ctx, row[1], Wd / 2 + 190, 322 + i * 34, 19, '#ffffff', 'right', 800);
    });
    text(ctx, 'Press R or click to fly again', Wd / 2, 452, 19, '#ffe9b8', 'center', 800);
  }

  window.SkyHud = { drawHud: drawHud, titleScreen: titleScreen, endScreen: endScreen };
})();
