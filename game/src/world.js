// Skyline Courier world: deterministic valley, river, runway and courier rings.
// Coordinates: x east, z north, y altitude in metres. The valley floor runs
// north along x=0; ridges rise on both sides so the route reads from the air.
(function () {
  'use strict';

  function hash(ix, iz) {
    let n = (ix * 374761393 + iz * 668265263) | 0;
    n = (n ^ (n >> 13)) | 0;
    n = Math.imul(n, 1274126177);
    return ((n ^ (n >> 16)) >>> 0) / 4294967295;
  }
  function smooth(t) { return t * t * (3 - 2 * t); }
  function noise(x, z, scale) {
    const gx = x / scale, gz = z / scale;
    const ix = Math.floor(gx), iz = Math.floor(gz);
    const fx = smooth(gx - ix), fz = smooth(gz - iz);
    const a = hash(ix, iz), b = hash(ix + 1, iz);
    const c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1);
    return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
  }

  // River centreline meanders down the valley.
  function riverX(z) { return Math.sin(z * 0.0011) * 260 + Math.sin(z * 0.00037 + 1.7) * 180; }

  function terrainHeight(x, z) {
    const side = Math.max(0, Math.abs(x) - 420) / 900;      // valley walls
    let h = Math.pow(side, 1.6) * 520;
    h += noise(x, z, 640) * 150 * Math.min(1, side + 0.15); // foothills
    h += noise(x + 9000, z - 4000, 190) * 46 * Math.min(1, side + 0.3);
    h += noise(x - 3000, z + 7000, 60) * 9;
    const river = Math.abs(x - riverX(z));
    if (river < 90) h = Math.min(h, 2 + river * 0.05);       // carved river bed
    // Flatten the airfield bench around the runway.
    const dx = Math.abs(x - RUNWAY.x), dz = Math.abs(z - RUNWAY.z);
    if (dx < 260 && dz < 760) {
      const t = Math.max(dx / 260, dz / 760);
      h = h * smooth(Math.min(1, t)) + RUNWAY.y * (1 - smooth(Math.min(1, t)));
    }
    return h;
  }

  const RUNWAY = { x: 150, z: 0, y: 24, length: 980, width: 46, heading: 0 };

  // Courier rings: a slalom up the valley, alternating altitude and offset.
  const RINGS = [];
  (function buildRings() {
    const plan = [
      [0, 150, 900], [-260, 190, 1750], [240, 140, 2600], [-120, 230, 3450],
      [330, 180, 4300], [-340, 150, 5150], [80, 260, 6000], [-220, 200, 6850],
      [300, 160, 7700], [-60, 240, 8550], [180, 190, 9400], [0, 150, 10250],
    ];
    plan.forEach(function (p, i) {
      RINGS.push({ id: i, x: p[0], y: p[1], z: p[2], r: 58, taken: false });
    });
  })();

  // Scattered pines on the lower slopes and a lakeside village of lit houses.
  const TREES = [], HOUSES = [], CLOUDS = [];
  (function scatter() {
    let seed = 20261220;
    function rnd() { seed = (Math.imul(seed, 1103515245) + 12345) | 0; return ((seed >>> 0) / 4294967295); }
    for (let i = 0; i < 900; i++) {
      const x = (rnd() - 0.5) * 4200, z = rnd() * 11800 - 900;
      const h = terrainHeight(x, z);
      if (h > 14 && h < 330 && Math.abs(x - riverX(z)) > 120) {
        TREES.push({ x: x, y: h, z: z, s: 9 + rnd() * 13 });
      }
    }
    for (let i = 0; i < 46; i++) {
      const side = i % 2 ? 1 : -1;
      const x = side * (330 + rnd() * 260), z = 500 + rnd() * 9500;
      HOUSES.push({ x: x, y: terrainHeight(x, z), z: z, w: 16 + rnd() * 14, lit: rnd() > 0.35 });
    }
    for (let i = 0; i < 42; i++) {
      CLOUDS.push({
        x: (rnd() - 0.5) * 5200, y: 430 + rnd() * 260, z: rnd() * 12000 - 600,
        s: 130 + rnd() * 230, drift: 1.5 + rnd() * 3,
      });
    }
  })();

  window.SkyWorld = {
    terrainHeight: terrainHeight, riverX: riverX, noise: noise,
    RUNWAY: RUNWAY, RINGS: RINGS, TREES: TREES, HOUSES: HOUSES, CLOUDS: CLOUDS,
    WORLD_NORTH: 11200,
  };
})();
