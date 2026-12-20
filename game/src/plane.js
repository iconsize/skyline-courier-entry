// Flight model: a forgiving arcade courier plane. Pitch trades speed for
// height, bank turns the nose, throttle sets target speed, and flying too
// slowly stalls the wing. All state lives in one object the renderer reads.
(function () {
  'use strict';
  const W = window.SkyWorld;

  function newFlight() {
    return {
      x: 150, y: 130, z: -1250,        // on final approach, south of the strip
      heading: 0, pitch: 0.02, roll: 0,
      speed: 62, throttle: 0.62,       // m/s, 0..1
      verticalSpeed: 0, gForce: 1,
      rings: 0, score: 0, time: 0,
      state: 'title',                  // title | flying | landed | crashed
      message: '', messageUntil: 0,
      nextRing: 0, bestCombo: 0, combo: 0, comboUntil: 0,
      touchedDown: false, landingGrade: '',
    };
  }

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  function step(f, input, dt) {
    if (f.state !== 'flying') return;
    f.time += dt;

    // Controls ease toward the pilot's input so the plane feels weighted.
    const pitchTarget = input.pitch * 0.42;                    // radians
    const rollTarget = input.roll * 0.95;
    f.pitch += (pitchTarget - f.pitch) * Math.min(1, dt * 2.6);
    f.roll += (rollTarget - f.roll) * Math.min(1, dt * 3.2);
    f.throttle = clamp(f.throttle + input.throttle * dt * 0.55, 0, 1);

    // Banked turn + rudder; turn rate grows with bank, shrinks with speed.
    const turn = Math.tan(f.roll) * 9.81 / Math.max(28, f.speed) + input.yaw * 0.22;
    f.heading += turn * dt;
    f.gForce = 1 / Math.max(0.35, Math.cos(f.roll));

    // Energy: throttle pushes toward cruise, climbing bleeds speed.
    const cruise = 24 + f.throttle * 78;
    const stall = f.speed < 34;
    f.speed += ((cruise - f.speed) * 0.24 - Math.sin(f.pitch) * 21 - (input.brake ? 16 : 0)) * dt;
    f.speed = clamp(f.speed, 12, 118);

    const climb = Math.sin(f.pitch) * f.speed - (stall ? (34 - f.speed) * 0.55 : 0);
    f.verticalSpeed += (climb - f.verticalSpeed) * Math.min(1, dt * 2.2);
    const groundSpeed = Math.cos(f.pitch) * f.speed;
    f.x += Math.sin(f.heading) * groundSpeed * dt;
    f.z += Math.cos(f.heading) * groundSpeed * dt;
    f.y += f.verticalSpeed * dt;
    f.y = Math.min(f.y, 950);

    // Soft world edge: a gentle headwind pushes the courier back to the valley.
    if (Math.abs(f.x) > 2400) f.x -= Math.sign(f.x) * dt * 30;
    if (f.z > W.WORLD_NORTH) f.z = W.WORLD_NORTH;
    if (f.z < -2400) f.z = -2400;

    checkRings(f);
    checkGround(f, stall);
    if (f.combo > 0 && f.time > f.comboUntil) f.combo = 0;
  }

  function checkRings(f) {
    const ring = W.RINGS[f.nextRing];
    if (!ring) return;
    const dx = f.x - ring.x, dy = f.y - ring.y, dz = f.z - ring.z;
    if (dx * dx + dy * dy + dz * dz < ring.r * ring.r) {
      ring.taken = true;
      f.rings += 1; f.nextRing += 1;
      f.combo = f.time < f.comboUntil ? f.combo + 1 : 1;
      f.comboUntil = f.time + 26;
      f.bestCombo = Math.max(f.bestCombo, f.combo);
      const centre = Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy) / ring.r);
      const points = 100 + Math.round(centre * 60) + (f.combo - 1) * 25;
      f.score += points;
      say(f, 'Ring ' + f.rings + ' of ' + W.RINGS.length + '  +' + points +
        (f.combo > 1 ? '   combo x' + f.combo : ''));
      if (f.nextRing >= W.RINGS.length) say(f, 'All rings delivered — land on the strip to finish!');
    }
  }

  function checkGround(f, stall) {
    const ground = W.terrainHeight(f.x, f.z);
    const r = W.RUNWAY;
    const onStrip = Math.abs(f.x - r.x) < r.width / 2 + 8 &&
      Math.abs(f.z - r.z) < r.length / 2;
    if (f.y > ground + 3) return;
    const aligned = Math.abs(Math.sin(f.heading)) < 0.24;
    if (onStrip && aligned && f.verticalSpeed > -6.5 && f.speed < 74 && !stall) {
      f.state = 'landed'; f.touchedDown = true;
      const softness = clamp(1 - Math.abs(f.verticalSpeed) / 6.5, 0, 1);
      const bonus = 150 + Math.round(softness * 150) +
        (f.rings === W.RINGS.length ? 300 : 0);
      f.score += bonus;
      f.landingGrade = softness > 0.8 ? 'greased it' : softness > 0.5 ? 'firm but fair' : 'a thump, but down';
      say(f, 'Touchdown — ' + f.landingGrade + '  +' + bonus);
    } else {
      f.state = 'crashed';
      say(f, onStrip ? 'That landing was too hot or off-line.' :
        'Down in the valley. The parcels are damp but the pilot is fine.');
    }
    f.y = ground + 3;
  }

  function say(f, text) { f.message = text; f.messageUntil = f.time + 4.2; }

  window.SkyPlane = { newFlight: newFlight, step: step, clamp: clamp, say: say };
})();
