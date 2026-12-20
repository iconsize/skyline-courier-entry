// Renderer: chase-camera projection over a heightfield valley. Terrain is a
// grid of shaded quads drawn far-to-near; rings, the runway, pines, houses
// and clouds are projected with the same camera so everything agrees.
(function () {
  'use strict';
  const W = window.SkyWorld;

  function makeCamera(f) {
    const back = 46, up = 15;
    const cx = f.x - Math.sin(f.heading) * back;
    const cz = f.z - Math.cos(f.heading) * back;
    const cy = Math.max(f.y + up, W.terrainHeight(cx, cz) + 9);
    return {
      x: cx, y: cy, z: cz,
      sinH: Math.sin(f.heading), cosH: Math.cos(f.heading),
      pitch: f.pitch * 0.55, roll: f.roll * 0.62,
    };
  }

  // World point -> screen point (or null behind the camera).
  function project(cam, Wd, Ht, x, y, z) {
    const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
    const fwd = dx * cam.sinH + dz * cam.cosH;
    if (fwd < 6) return null;
    const right = dx * cam.cosH - dz * cam.sinH;
    const focal = Ht * 1.05;
    let sx = Wd / 2 + (right / fwd) * focal;
    let sy = Ht * 0.52 - ((dy - Math.tan(cam.pitch) * fwd) / fwd) * focal;
    // Roll the whole frame around the centre.
    const ox = sx - Wd / 2, oy = sy - Ht / 2;
    const cr = Math.cos(-cam.roll), sr = Math.sin(-cam.roll);
    sx = Wd / 2 + ox * cr - oy * sr;
    sy = Ht / 2 + ox * sr + oy * cr;
    return { x: sx, y: sy, d: fwd, s: focal / fwd };
  }

  function poly(ctx, pts, fill) {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
  }

  function sky(ctx, Wd, Ht, cam) {
    const g = ctx.createLinearGradient(0, 0, 0, Ht);
    g.addColorStop(0, '#2c5f9e'); g.addColorStop(0.42, '#7db3dd');
    g.addColorStop(0.62, '#f6c98b'); g.addColorStop(0.72, '#f2a56b');
    g.addColorStop(1, '#33506b');
    ctx.fillStyle = g; ctx.fillRect(0, 0, Wd, Ht);
    // Low dawn sun, fixed in the north-east so heading changes move it.
    const sun = project(cam, Wd, Ht, cam.x + 5200, 780, cam.z + 9000);
    if (sun) {
      const rg = ctx.createRadialGradient(sun.x, sun.y, 4, sun.x, sun.y, 190);
      rg.addColorStop(0, 'rgba(255,236,190,0.95)');
      rg.addColorStop(0.25, 'rgba(255,205,130,0.55)');
      rg.addColorStop(1, 'rgba(255,205,130,0)');
      ctx.fillStyle = rg; ctx.fillRect(sun.x - 200, sun.y - 200, 400, 400);
      ctx.fillStyle = '#fff3d6';
      ctx.beginPath(); ctx.arc(sun.x, sun.y, 26, 0, 7); ctx.fill();
    }
  }

  function terrainColour(h, slope, dist) {
    let r, g, b;
    if (h < 10) { r = 196; g = 178; b = 128; }                    // shore sand
    else if (h < 90) { r = 92; g = 148; b = 74; }                // meadow
    else if (h < 300) { r = 66; g = 118; b = 72; }               // pine slopes
    else if (h < 470) { r = 112; g = 100; b = 88; }              // rock
    else { r = 238; g = 242; b = 246; }                          // snow caps
    const shade = 0.78 + Math.min(0.34, slope * 0.5);
    const fog = Math.min(0.72, dist / 6200);
    r = r * shade + (246 - r * shade) * fog;
    g = g * shade + (201 - g * shade) * fog;
    b = b * shade + (160 - b * shade) * fog;
    return 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')';
  }

  function terrain(ctx, cam, Wd, Ht) {
    const step = 150, range = 4600;
    const cx = Math.round(cam.x / step) * step, cz = Math.round(cam.z / step) * step;
    const rows = [];
    for (let gz = cz - range; gz < cz + range; gz += step) {
      for (let gx = cx - range; gx < cx + range; gx += step) {
        const corners = [
          [gx, gz], [gx + step, gz], [gx + step, gz + step], [gx, gz + step],
        ];
        const pts = []; let ok = true, hSum = 0;
        for (const c of corners) {
          const h = W.terrainHeight(c[0], c[1]); hSum += h;
          const p = project(cam, Wd, Ht, c[0], h, c[1]);
          if (!p) { ok = false; break; }
          pts.push(p);
        }
        if (!ok) continue;
        const d = pts.reduce((a, p) => a + p.d, 0) / 4;
        if (d > range) continue;
        // Cheap screen cull keeps the quad count honest.
        if (pts.every(p => p.x < -160 || p.x > Wd + 160 || p.y < -160 || p.y > Ht + 160)) continue;
        const hAvg = hSum / 4;
        const slope = Math.abs(W.terrainHeight(gx + step, gz) - W.terrainHeight(gx, gz)) / step;
        rows.push({ pts: pts, d: d, fill: terrainColour(hAvg, slope, d) });
      }
    }
    rows.sort((a, b) => b.d - a.d);
    for (const r of rows) poly(ctx, r.pts, r.fill);
  }

  function river(ctx, cam, Wd, Ht) {
    const ptsL = [], ptsR = [];
    for (let z = cam.z - 500; z < cam.z + 5200; z += 170) {
      const rx = W.riverX(z);
      const l = project(cam, Wd, Ht, rx - 46, 4, z);
      const r = project(cam, Wd, Ht, rx + 46, 4, z);
      if (l && r) { ptsL.push(l); ptsR.unshift(r); }
    }
    if (ptsL.length > 1) poly(ctx, ptsL.concat(ptsR), 'rgba(64,138,190,0.92)');
  }

  function runway(ctx, cam, Wd, Ht, t) {
    const r = W.RUNWAY, hw = r.width / 2, hl = r.length / 2;
    const c = [[r.x - hw, r.z - hl], [r.x + hw, r.z - hl], [r.x + hw, r.z + hl], [r.x - hw, r.z + hl]]
      .map(p => project(cam, Wd, Ht, p[0], r.y + 1, p[1]));
    if (c.some(p => !p)) return;
    poly(ctx, c, '#3c4148');
    // Centreline dashes and threshold bars.
    ctx.fillStyle = '#f4f6f8';
    for (let z = -hl + 60; z < hl - 40; z += 110) {
      const a = project(cam, Wd, Ht, r.x - 2.2, r.y + 1.4, r.z + z);
      const b = project(cam, Wd, Ht, r.x + 2.2, r.y + 1.4, r.z + z + 52);
      if (a && b) ctx.fillRect(Math.min(a.x, b.x), Math.min(a.y, b.y),
        Math.max(2, Math.abs(b.x - a.x)), Math.max(2, Math.abs(b.y - a.y)));
    }
    // Edge lights blink amber down both sides.
    for (let z = -hl; z <= hl; z += 98) {
      for (const side of [-1, 1]) {
        const p = project(cam, Wd, Ht, r.x + side * (hw + 5), r.y + 3, r.z + z);
        if (!p) continue;
        const on = Math.sin(t * 3.2 - z * 0.02) > 0;
        ctx.fillStyle = on ? '#ffd166' : '#9a7b3f';
        ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.6, p.s * 1.5), 0, 7); ctx.fill();
      }
    }
    // Windsack + hangar beside the threshold.
    const hangar = project(cam, Wd, Ht, r.x + 120, r.y, r.z - hl + 120);
    if (hangar) {
      const w = hangar.s * 74, h = hangar.s * 30;
      ctx.fillStyle = '#8a4b38'; ctx.fillRect(hangar.x - w / 2, hangar.y - h, w, h);
      ctx.fillStyle = '#c96f4a';
      ctx.beginPath(); ctx.moveTo(hangar.x - w / 2 - 4, hangar.y - h);
      ctx.lineTo(hangar.x, hangar.y - h - hangar.s * 18);
      ctx.lineTo(hangar.x + w / 2 + 4, hangar.y - h); ctx.closePath(); ctx.fill();
    }
  }

  function rings(ctx, cam, Wd, Ht, f, t) {
    const sorted = W.RINGS.slice().sort((a, b) =>
      Math.hypot(b.x - cam.x, b.z - cam.z) - Math.hypot(a.x - cam.x, a.z - cam.z));
    for (const ring of sorted) {
      const centre = project(cam, Wd, Ht, ring.x, ring.y, ring.z);
      if (!centre) continue;
      const isNext = ring.id === f.nextRing && !ring.taken;
      const radius = ring.r * centre.s;
      if (radius < 3) continue;
      const pulse = isNext ? 1 + Math.sin(t * 4) * 0.035 : 1;
      ctx.lineWidth = Math.max(2, radius * 0.085);
      ctx.strokeStyle = ring.taken ? 'rgba(120,220,150,0.35)' :
        isNext ? '#ffb703' : 'rgba(255,183,3,0.45)';
      ctx.beginPath(); ctx.arc(centre.x, centre.y, radius * pulse, 0, 7); ctx.stroke();
      ctx.lineWidth = Math.max(1, radius * 0.03);
      ctx.strokeStyle = 'rgba(255,244,214,0.9)';
      ctx.beginPath(); ctx.arc(centre.x, centre.y, radius * pulse * 0.93, 0, 7); ctx.stroke();
      if (isNext) {
        ctx.fillStyle = '#fff7e0';
        ctx.font = '700 ' + Math.max(12, radius * 0.3) + 'px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(String(ring.id + 1), centre.x, centre.y - radius - 10);
      }
    }
  }

  function scatter(ctx, cam, Wd, Ht, t) {
    const items = [];
    for (const tr of W.TREES) {
      const d = Math.hypot(tr.x - cam.x, tr.z - cam.z);
      if (d < 2600) items.push({ kind: 'tree', o: tr, d: d });
    }
    for (const hs of W.HOUSES) {
      const d = Math.hypot(hs.x - cam.x, hs.z - cam.z);
      if (d < 3400) items.push({ kind: 'house', o: hs, d: d });
    }
    items.sort((a, b) => b.d - a.d);
    for (const it of items) {
      const p = project(cam, Wd, Ht, it.o.x, it.o.y, it.o.z);
      if (!p || p.x < -60 || p.x > Wd + 60) continue;
      if (it.kind === 'tree') {
        const h = it.o.s * p.s * 2.1, w = it.o.s * p.s * 0.85;
        ctx.fillStyle = '#1e4d33';
        ctx.beginPath(); ctx.moveTo(p.x, p.y - h);
        ctx.lineTo(p.x - w / 2, p.y); ctx.lineTo(p.x + w / 2, p.y);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#2c6b47';
        ctx.beginPath(); ctx.moveTo(p.x, p.y - h * 1.12);
        ctx.lineTo(p.x - w / 3, p.y - h * 0.42); ctx.lineTo(p.x + w / 3, p.y - h * 0.42);
        ctx.closePath(); ctx.fill();
      } else {
        const w = it.o.w * p.s * 1.7, h = it.o.w * p.s * 0.95;
        ctx.fillStyle = '#e8dcc8'; ctx.fillRect(p.x - w / 2, p.y - h, w, h);
        ctx.fillStyle = '#9c4a34';
        ctx.beginPath(); ctx.moveTo(p.x - w / 2 - 3, p.y - h);
        ctx.lineTo(p.x, p.y - h - h * 0.62); ctx.lineTo(p.x + w / 2 + 3, p.y - h);
        ctx.closePath(); ctx.fill();
        if (it.o.lit) {
          ctx.fillStyle = Math.sin(t * 2 + it.o.x) > -0.7 ? '#ffd98a' : '#c9a45c';
          ctx.fillRect(p.x - w * 0.22, p.y - h * 0.62, Math.max(2, w * 0.16), Math.max(2, h * 0.3));
          ctx.fillRect(p.x + w * 0.1, p.y - h * 0.62, Math.max(2, w * 0.16), Math.max(2, h * 0.3));
        }
      }
    }
    // Clouds drift slowly east; drawn as soft overlapping puffs.
    for (const cl of W.CLOUDS) {
      const x = cl.x + ((t * cl.drift) % 900);
      const p = project(cam, Wd, Ht, x, cl.y, cl.z);
      if (!p || p.x < -320 || p.x > Wd + 320) continue;
      const s = cl.s * p.s;
      ctx.fillStyle = 'rgba(255,250,244,0.82)';
      for (const puff of [[0, 0, 1], [-0.55, 0.14, 0.72], [0.55, 0.12, 0.78], [0.1, -0.24, 0.66]]) {
        ctx.beginPath();
        ctx.ellipse(p.x + puff[0] * s, p.y + puff[1] * s * 0.4,
          s * 0.62 * puff[2], s * 0.2 * puff[2], 0, 0, 7);
        ctx.fill();
      }
    }
  }

  // The courier plane from behind: cream fuselage, teal wings, lit canopy.
  function plane(ctx, Wd, Ht, f, t) {
    const cx = Wd / 2, cy = Ht * 0.60 + Math.sin(t * 2.1) * 3 - f.pitch * 60;
    const span = 330;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-f.roll * 0.38);
    // Soft shadow blob is skipped; wing first, then body over it.
    const wingGrad = ctx.createLinearGradient(-span / 2, 0, span / 2, 0);
    wingGrad.addColorStop(0, '#0f6f6a'); wingGrad.addColorStop(0.5, '#17a398');
    wingGrad.addColorStop(1, '#0f6f6a');
    ctx.fillStyle = wingGrad;
    ctx.beginPath();
    ctx.moveTo(-span / 2, 16); ctx.lineTo(-span / 2 + 16, -4);
    ctx.lineTo(-34, -16); ctx.lineTo(34, -16);
    ctx.lineTo(span / 2 - 16, -4); ctx.lineTo(span / 2, 16);
    ctx.lineTo(40, 26); ctx.lineTo(-40, 26);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffb703';
    ctx.fillRect(-span / 2 + 4, 6, 34, 7); ctx.fillRect(span / 2 - 38, 6, 34, 7);
    // Aileron hint lines + navigation lights.
    ctx.strokeStyle = 'rgba(6,60,58,0.55)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-span / 2 + 22, 15); ctx.lineTo(-52, 22);
    ctx.moveTo(span / 2 - 22, 15); ctx.lineTo(52, 22); ctx.stroke();
    ctx.fillStyle = '#ff4d4d';
    ctx.beginPath(); ctx.arc(-span / 2 + 6, 12, 5, 0, 7); ctx.fill();
    ctx.fillStyle = '#37e08b';
    ctx.beginPath(); ctx.arc(span / 2 - 6, 12, 5, 0, 7); ctx.fill();
    // Tailplane and fin.
    ctx.fillStyle = '#12877f';
    ctx.beginPath(); ctx.moveTo(-78, 58); ctx.lineTo(-66, 44); ctx.lineTo(66, 44);
    ctx.lineTo(78, 58); ctx.lineTo(30, 64); ctx.lineTo(-30, 64); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffb703';
    ctx.beginPath(); ctx.moveTo(-7, 52); ctx.lineTo(0, -6); ctx.lineTo(12, 52);
    ctx.closePath(); ctx.fill();
    // Fuselage.
    const body = ctx.createLinearGradient(0, -34, 0, 70);
    body.addColorStop(0, '#fff6e3'); body.addColorStop(0.55, '#f3dfba');
    body.addColorStop(1, '#d9b982');
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.ellipse(0, 16, 37, 56, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#e4572e';
    ctx.beginPath(); ctx.ellipse(0, 40, 37, 15, 0, 0, Math.PI); ctx.fill();
    // Canopy glass with a dawn glint.
    const glass = ctx.createLinearGradient(-20, -30, 22, 16);
    glass.addColorStop(0, '#bfe6ff'); glass.addColorStop(0.5, '#3d7ea6');
    glass.addColorStop(1, '#173f57');
    ctx.fillStyle = glass;
    ctx.beginPath(); ctx.ellipse(0, -12, 24, 27, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.ellipse(-9, -24, 8, 13, -0.5, 0, 7); ctx.fill();
    // Parcel crate strapped behind the seat.
    ctx.fillStyle = '#a9743f'; ctx.fillRect(-17, 22, 34, 24);
    ctx.strokeStyle = '#7c5227'; ctx.lineWidth = 2; ctx.strokeRect(-17, 22, 34, 24);
    ctx.beginPath(); ctx.moveTo(-17, 34); ctx.lineTo(17, 34);
    ctx.moveTo(0, 22); ctx.lineTo(0, 46); ctx.stroke();
    // Propeller blur disc ahead of the nose, implied by a faint ellipse.
    ctx.fillStyle = 'rgba(240,248,255,' + (0.10 + f.throttle * 0.13) + ')';
    ctx.beginPath(); ctx.ellipse(0, -44, 66, 15, 0, 0, 7); ctx.fill();
    ctx.restore();
  }

  function draw(ctx, Wd, Ht, f, t) {
    const cam = makeCamera(f);
    sky(ctx, Wd, Ht, cam);
    terrain(ctx, cam, Wd, Ht);
    river(ctx, cam, Wd, Ht);
    runway(ctx, cam, Wd, Ht, t);
    scatter(ctx, cam, Wd, Ht, t);
    rings(ctx, cam, Wd, Ht, f, t);
    plane(ctx, Wd, Ht, f, t);
    return cam;
  }

  window.SkyRender = { draw: draw, project: project, makeCamera: makeCamera };
})();
