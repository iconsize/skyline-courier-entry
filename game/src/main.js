// Main loop and input. Keyboard flies the plane, holding the mouse steers
// toward the pointer, and ?shot=title|play|rings|landing freezes a composed
// frame so screenshots are real gameplay, not mock-ups.
(function () {
  'use strict';
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  if (!ctx) { document.getElementById('fallback').hidden = false; return; }
  const Wd = canvas.width, Ht = canvas.height;
  const W = window.SkyWorld, P = window.SkyPlane;

  let flight = P.newFlight();
  let paused = false;
  const keys = {};
  const mouse = { down: false, x: 0.5, y: 0.5 };

  // --- tiny synth: engine hum follows throttle, chime on each ring --------
  let audio = null, engineOsc = null, engineGain = null, lastRings = 0;
  function startAudio() {
    if (audio) { audio.resume(); return; }
    try {
      audio = new (window.AudioContext || window.webkitAudioContext)();
      engineOsc = audio.createOscillator(); engineOsc.type = 'sawtooth';
      const filter = audio.createBiquadFilter();
      filter.type = 'lowpass'; filter.frequency.value = 420;
      engineGain = audio.createGain(); engineGain.gain.value = 0.0;
      engineOsc.connect(filter).connect(engineGain).connect(audio.destination);
      engineOsc.start();
    } catch (e) { audio = null; }
  }
  function chime(freq) {
    if (!audio) return;
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = 'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(0.16, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.5);
    o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + 0.55);
  }

  function reset(toTitle) {
    W.RINGS.forEach(r => { r.taken = false; });
    flight = P.newFlight();
    flight.state = toTitle ? 'title' : 'flying';
    paused = false; lastRings = 0;
    if (!toTitle) P.say(flight, 'Airborne — follow the amber ring up the valley.');
  }

  function readInput() {
    const input = { pitch: 0, roll: 0, yaw: 0, throttle: 0, brake: false };
    if (keys.ArrowUp) input.pitch -= 1;
    if (keys.ArrowDown) input.pitch += 1;
    if (keys.ArrowLeft) input.roll -= 1;
    if (keys.ArrowRight) input.roll += 1;
    if (keys.KeyA) input.yaw -= 1;
    if (keys.KeyD) input.yaw += 1;
    if (keys.KeyW) input.throttle += 1;
    if (keys.KeyS) input.throttle -= 1;
    if (keys.ShiftLeft || keys.ShiftRight) flight.throttle = Math.min(1, flight.throttle + 0.012);
    if (keys.Space) input.brake = true;
    if (mouse.down && flight.state === 'flying') {
      input.roll = P.clamp((mouse.x - 0.5) * 2.4, -1, 1);
      input.pitch = P.clamp((0.5 - mouse.y) * 2.2, -1, 1);
    }
    return input;
  }

  window.addEventListener('keydown', function (e) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    keys[e.code] = true;
    if (e.code === 'Enter' && flight.state === 'title') { startAudio(); reset(false); }
    if (e.code === 'KeyR' && flight.state !== 'title') { startAudio(); reset(false); }
    if (e.code === 'KeyP' && flight.state === 'flying') paused = !paused;
  });
  window.addEventListener('keyup', e => { keys[e.code] = false; });
  canvas.addEventListener('pointerdown', function (e) {
    startAudio();
    if (flight.state === 'title' || flight.state === 'landed' || flight.state === 'crashed') {
      reset(false); return;
    }
    mouse.down = true; moveMouse(e);
  });
  window.addEventListener('pointerup', () => { mouse.down = false; });
  canvas.addEventListener('pointermove', moveMouse);
  function moveMouse(e) {
    const r = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) / r.width;
    mouse.y = (e.clientY - r.top) / r.height;
  }

  // --- deterministic screenshot poses -------------------------------------
  const shot = new URLSearchParams(location.search).get('shot');
  if (shot) {
    reset(shot === 'title');
    const f = flight;
    if (shot === 'play') {
      Object.assign(f, { x: -40, y: 168, z: 1180, heading: 0.06, pitch: 0.05,
        roll: -0.28, speed: 71, throttle: 0.74, time: 34, rings: 1, nextRing: 1, score: 148 });
      W.RINGS[0].taken = true;
      P.say(f, 'Ring 1 of 12  +148'); f.messageUntil = 99;
    } else if (shot === 'rings') {
      Object.assign(f, { x: 60, y: 205, z: 3820, heading: 0.18, pitch: 0.08,
        roll: 0.34, speed: 84, throttle: 0.88, time: 96, rings: 4, nextRing: 4,
        score: 692, combo: 3, bestCombo: 3 });
      W.RINGS.slice(0, 4).forEach(r => { r.taken = true; });
      P.say(f, 'Ring 4 of 12  +205   combo x3'); f.messageUntil = 99;
    } else if (shot === 'landing') {
      Object.assign(f, { x: 150, y: 92, z: -760, heading: 0.02, pitch: -0.03,
        roll: 0.08, speed: 49, throttle: 0.34, time: 168, rings: 12, nextRing: 12, score: 2140 });
      W.RINGS.forEach(r => { r.taken = true; });
      P.say(f, 'All rings delivered — land on the strip to finish!'); f.messageUntil = 99;
    }
    draw(12.5);
    return;
  }

  function draw(t) {
    window.SkyRender.draw(ctx, Wd, Ht, flight, t);
    if (flight.state === 'title') window.SkyHud.titleScreen(ctx, Wd, Ht, t);
    else {
      window.SkyHud.drawHud(ctx, Wd, Ht, flight, t);
      if (flight.state === 'landed' || flight.state === 'crashed') {
        window.SkyHud.endScreen(ctx, Wd, Ht, flight);
      }
      if (paused) {
        ctx.fillStyle = 'rgba(7,18,32,0.45)'; ctx.fillRect(0, 0, Wd, Ht);
        ctx.fillStyle = '#ffffff'; ctx.font = '800 40px system-ui, sans-serif';
        ctx.textAlign = 'center'; ctx.fillText('PAUSED — P to resume', Wd / 2, Ht / 2);
      }
    }
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!paused) P.step(flight, readInput(), dt);
    if (flight.rings > lastRings) { chime(660 + flight.rings * 40); lastRings = flight.rings; }
    if (engineOsc && flight.state === 'flying') {
      engineOsc.frequency.value = 55 + flight.throttle * 85;
      engineGain.gain.value = paused ? 0 : 0.015 + flight.throttle * 0.03;
    } else if (engineGain) engineGain.gain.value = 0;
    draw(now / 1000);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
