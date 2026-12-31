/* =====================================================================
   Wheelie Balance — Golden Hour Edition
   Full game engine + visual overhaul. Vanilla HTML5 Canvas 2D, no
   external images — every texture, gradient and sprite is generated
   procedurally so it runs natively (e.g. GitHub Pages).
   
   Preserved mechanics: physics, controls, bike selection, scoring,
   hub links. Upgraded: background, road, bike/rider art, particles,
   HUD and juice.
   ===================================================================== */

(function () {
  'use strict';

  // ------------------------------------------------------------------
  // Canvas / sizing
  // ------------------------------------------------------------------
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d', { alpha: false });
  let W, H, DPR;

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    const r = canvas.getBoundingClientRect();
    W = Math.max(320, Math.floor(r.width) || 800);
    H = Math.max(240, Math.floor(r.height) || 600);
    canvas.width = W * DPR;
    canvas.height = H * DPR;
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    buildRoadTile();
    buildSun();
  }
  window.addEventListener('resize', resize);
  resize();

  // ------------------------------------------------------------------
  // Input
  // ------------------------------------------------------------------
  const KEY = { up: false, down: false, left: false, right: false };
  function setKey(e, v) {
    const c = e.code;
    if (c === 'ArrowUp' || c === 'KeyW') KEY.up = v;
    else if (c === 'ArrowDown' || c === 'KeyS') KEY.down = v;
    else if (c === 'ArrowLeft' || c === 'KeyA') KEY.left = v;
    else if (c === 'ArrowRight' || c === 'KeyD') KEY.right = v;
  }
  window.addEventListener('keydown', e => setKey(e, true));
  window.addEventListener('keyup', e => setKey(e, false));
  window.addEventListener('blur', () => { for (const k in KEY) KEY[k] = false; });

  let TILT = 0; // device orientation balance -1..1
  window.addEventListener('deviceorientation', e => {
    TILT = Math.max(-1, Math.min(1, (e.gamma || 0) / 50));
  }, { passive: true });

  function bindBtn(id, prop) {
    const el = document.getElementById(id);
    if (!el) return;
    const down = () => { KEY[prop] = true; };
    const up = () => { KEY[prop] = false; };
    el.addEventListener('mousedown', down);
    el.addEventListener('mouseup', up);
    el.addEventListener('mouseleave', up);
    el.addEventListener('touchstart', e => { e.preventDefault(); down(); }, { passive: false });
    el.addEventListener('touchend', e => { e.preventDefault(); up(); });
  }
  bindBtn('btnLeft', 'left');
  bindBtn('btnRight', 'right');
  bindBtn('btnThrottle', 'up');
  bindBtn('btnBrake', 'down');

  // ------------------------------------------------------------------
  // Bikes (5 existing bikes — mechanics & stats preserved, visuals upgraded)
  // ------------------------------------------------------------------
  const BIKES = [
    { id: 'bmx', name: 'BMX', color: '#ef4444', accent: '#fbbf24',
      lift: 0.015, maxAngle: 42, sweet: 7, stab: 0.93, maxSpeed: 6.2, wheel: 20, susp: false,
      details: ['chain', 'spokes', 'rotor'], extra: 'none' },
    { id: 'mountain', name: 'Mountain Bike', color: '#22c55e', accent: '#94a3b8',
      lift: 0.013, maxAngle: 48, sweet: 9, stab: 0.96, maxSpeed: 5.6, wheel: 27.5, susp: true,
      details: ['chain', 'spokes', 'rotor', 'suspension'], extra: 'none' },
    { id: 'surron', name: 'Surron', color: '#06b6d4', accent: '#ffffff',
      lift: 0.019, maxAngle: 52, sweet: 8, stab: 0.90, maxSpeed: 7.4, wheel: 19, susp: true,
      details: ['chain', 'spokes', 'rotor', 'suspension', 'battery'], extra: 'battery' },
    { id: 'dirtbike', name: 'Dirtbike', color: '#ea580c', accent: '#fbbf24',
      lift: 0.023, maxAngle: 58, sweet: 6, stab: 0.85, maxSpeed: 8.0, wheel: 21, susp: true,
      details: ['chain', 'spokes', 'rotor', 'suspension'], extra: 'exhaust' },
    { id: 'sportbike', name: 'Sportbike', color: '#a855f7', accent: '#fbbf24',
      lift: 0.017, maxAngle: 40, sweet: 5, stab: 0.82, maxSpeed: 9.0, wheel: 17, susp: true,
      details: ['chain', 'spokes', 'rotor', 'suspension', 'fairing'], extra: 'exhaust' }
  ];

  // ------------------------------------------------------------------
  // Deterministic pseudo-random (for parallax placement, no RNG drift)
  // ------------------------------------------------------------------
  let SEED = 12345;
  function hash(n) {
    n = (n >>> 0) * 1664525 + 1013904223;
    n ^= n >>> 16;
    return (n >>> 0) / 4294967296;
  }

  // ------------------------------------------------------------------
  // Procedural assets
  // ------------------------------------------------------------------
  const roadTile = document.createElement('canvas');
  const rctx = roadTile.getContext('2d');
  let roadPattern;
  function buildRoadTile() {
    const t = 120;
    roadTile.width = t; roadTile.height = t;
    rctx.setTransform(1, 0, 0, 1, 0, 0);
    const g = rctx.createLinearGradient(0, 0, 0, t);
    g.addColorStop(0, '#2d2c36');
    g.addColorStop(1, '#383642');
    rctx.fillStyle = g;
    rctx.fillRect(0, 0, t, t);
    // grain / asphalt noise
    rctx.fillStyle = 'rgba(255,255,255,0.035)';
    for (let i = 0; i < t * t * 0.6; i++) rctx.fillRect(hash(i) * t, hash(i + 1000) * t, Math.random() * 2 + 1, Math.random() * 2 + 1);
    rctx.fillStyle = 'rgba(0,0,0,0.05)';
    for (let i = 0; i < t * t * 0.4; i++) rctx.fillRect(hash(i + 2000) * t, hash(i + 3000) * t, Math.random() * 2 + 1, Math.random() * 2 + 1);
    // faint dark oil / tire patches
    rctx.fillStyle = 'rgba(0,0,0,0.10)';
    for (let i = 0; i < 6; i++) {
      rctx.beginPath();
      rctx.arc(hash(i + 4000) * t, hash(i + 5000) * t, Math.random() * 14 + 4, 0, Math.PI * 2);
      rctx.fill();
    }
    roadPattern = ctx.createPattern(roadTile, 'repeat');
  }

  const sunCanvas = document.createElement('canvas');
  let sunPattern;
  function buildSun() {
    const s = 260;
    sunCanvas.width = s; sunCanvas.height = s;
    const sc = sunCanvas.getContext('2d');
    const grad = sc.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    grad.addColorStop(0, '#fff7e6');
    grad.addColorStop(0.28, '#ffd166');
    grad.addColorStop(0.55, '#ef9522');
    grad.addColorStop(1, 'rgba(239,149,34,0)');
    sc.fillStyle = grad;
    sc.fillRect(0, 0, s, s);
    sunPattern = ctx.createPattern(sunCanvas, 'no-repeat');
  }

  // drifting cloud (procedural puff)
  function drawCloud(x, y, scale, alpha) {
    const w = 120 * scale, h = 52 * scale;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.arc(30, 30, 28, 0, Math.PI * 2);
    ctx.arc(72, 22, 36, 0, Math.PI * 2);
    ctx.arc(114, 30, 26, 0, Math.PI * 2);
    ctx.arc(52, 46, 22, 0, Math.PI * 2);
    ctx.arc(94, 44, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // ------------------------------------------------------------------
  // Particles (dust, sparks, ambient motes, wind lines)
  // ------------------------------------------------------------------
  const PARTICLES = [];
  function spawn(x, y, kind, count) {
    for (let i = 0; i < count; i++) {
      PARTICLES.push({
        x: x + (Math.random() - 0.5) * 16, y: y + (Math.random() - 0.5) * 12,
        vx: (Math.random() - 0.5) * 5, vy: (Math.random() - 0.5) * 4 - 1,
        life: 1.0, maxlife: 0.5 + Math.random() * 0.8,
        kind, size: Math.random() * 3 + 1,
        rot: Math.random() * Math.PI * 2, vr: (Math.random() - 0.5) * 0.25
      });
    }
  }
  function updateParticles(speed) {
    for (let i = PARTICLES.length - 1; i >= 0; i--) {
      const p = PARTICLES[i];
      p.x += p.vx; p.y += p.vy;
      p.life -= 1 / p.maxlife;
      p.rot += p.vr;
      if (p.kind === 'mote') { p.vx *= 0.97; p.vy *= 0.97; p.y += Math.sin(Date.now() / 700 + p.x) * 0.06; }
      if (p.kind === 'wind') p.life -= 1 / 0.3;
      if (p.life <= 0) PARTICLES.splice(i, 1);
    }
    // ambient dust motes always drifting
    if (Math.random() < 0.25) spawn(Math.random() * W, Math.random() * H * 0.6, 'mote', 1);
  }
  function drawParticles() {
    for (const p of PARTICLES) {
      ctx.save();
      ctx.globalAlpha = p.life * 0.95;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      if (p.kind === 'spark') {
        ctx.fillStyle = '#ffea8a';
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
      } else if (p.kind === 'dust') {
        ctx.fillStyle = '#c9bdb0';
        ctx.beginPath(); ctx.arc(0, 0, p.size, 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'mote') {
        ctx.fillStyle = 'rgba(255,255,255,' + (0.12 + 0.4 * p.life) + ')';
        ctx.fillRect(-0.6, -0.6, 1.2, 1.2);
      } else if (p.kind === 'wind') {
        ctx.strokeStyle = 'rgba(255,255,255,0.16)';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(-p.size, 0); ctx.lineTo(0, 0); ctx.stroke();
      }
      ctx.restore();
    }
  }

  // ------------------------------------------------------------------
  // Game state
  // ------------------------------------------------------------------
  let state = 'start';            // start | bikes | playing | crashed
  let selBike = 0;
  let worldX = 0;                 // distance travelled (world units)
  let cloudOffset = 0;
  let bike, speed, angle, angleVel, targetAngle, multiplier, score, dist, crashTimer;

  const ROAD_Y = H - 52;          // road surface line
  const WHEELBASE = 96;
  const REAR_R = 16, FRONT_R = 16;

  function startGame(id) {
    const b = BIKES.find(x => x.id === id) || BIKES[0];
    bike = b;
    speed = 1.0; angle = 6; angleVel = 0; targetAngle = 14;
    multiplier = 1; score = 0; dist = 0; crashTimer = 0; worldX = 0;
    SEED = 12345;
    PARTICLES.length = 0;
    state = 'playing';
    document.getElementById('overlay').style.display = 'none';
    loop();
  }
  function crash() {
    state = 'crashed';
    crashTimer = 0;
    const wx = W * 0.28;
    for (let i = 0; i < 14; i++) spawn(wx, ROAD_Y - 26, 'spark', 1);
    for (let i = 0; i < 10; i++) spawn(wx, ROAD_Y - 30, 'dust', 1);
  }

  // ------------------------------------------------------------------
  // Physics
  // ------------------------------------------------------------------
  function updatePhysics() {
    if (state !== 'playing') return;

    let torque = 0;
    if (KEY.up) torque += bike.lift * 72;       // throttle lifts front wheel
    if (KEY.down) torque -= bike.lift * 54;     // brake / lean brings it down
    torque += TILT * 14;                        // tilt balance

    // gravity pulls the front wheel down harder the higher the wheelie
    const gravityPull = Math.sin(angle * Math.PI / 180) * 0.72 * (1 + angle / 60);
    const aero = -angleVel * 0.55;              // momentum stabilization
    angleVel += (torque - gravityPull + aero);
    angleVel *= bike.stab;
    angle += angleVel;

    // speed
    const drag = 0.012 * speed;
    const thrust = (KEY.up ? 0.16 : 0) - (KEY.down ? 0.10 : 0);
    speed += (thrust - drag) * (1 - Math.min(angle / 95, 0.45));
    if (speed < 0.2) speed = 0.2;
    if (speed > bike.maxSpeed) speed = bike.maxSpeed;

    worldX += speed * 0.9;
    cloudOffset += speed * 0.12;

    // sweet spot / multiplier
    const inSweet = Math.abs(angle - targetAngle) <= bike.sweet;
    if (inSweet) {
      multiplier = Math.min(5, multiplier + 0.0018);
      score += Math.floor(speed * multiplier * 0.12);
    } else {
      multiplier = Math.max(1, multiplier - 0.0012);
      score += Math.floor(speed * 0.04);
    }
    dist += speed;

    // sweet-spot target drifts slowly
    targetAngle += (Math.random() - 0.5) * 0.25;
    targetAngle = Math.max(7, Math.min(bike.maxAngle - 6, targetAngle));

    // crash conditions
    if (angle <= -9 || angle >= bike.maxAngle + 8) crash();

    // juice particles (spawn under the bike's fixed on-screen position)
    const bX = W * 0.28;
    if (speed > 4.5 && Math.random() < 0.14) spawn(bX, ROAD_Y - 30, 'mote', 1);
    if (inSweet && speed > 5 && Math.random() < 0.04) spawn(bX, ROAD_Y - 34, 'wind', 1);
  }

  // ------------------------------------------------------------------
  // Parallax scenery (4 layers + haze)
  // ------------------------------------------------------------------
  function drawHaze(y0, y1) {
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, 'rgba(26, 22, 38, 0.45)');
    g.addColorStop(1, 'rgba(26, 22, 38, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, y0, W, y1 - y0);
  }

  function layer(wx, speed, spacing, size, draw) {
    const worldStart = wx * speed;
    let i0 = Math.floor((worldStart - size - W) / spacing);
    let i1 = Math.floor((worldStart + W + size) / spacing);
    for (let i = i0; i <= i1; i++) {
      const j = hash(i);
      const wxPos = i * spacing + (j - 0.5) * spacing * 0.5;
      const sx = wxPos - worldStart;
      if (sx < -size || sx > W + size) continue;
      draw(i, sx, j);
    }
  }

  // Layer 1 — distant hazy mountain silhouettes
  function drawMountains(wx) {
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = '#1e1a30';
    layer(wx, 0.17, 360, 220, (i, sx, j) => {
      const h = 50 + j * 80;
      const w = 300 + j * 140;
      ctx.beginPath();
      ctx.moveTo(sx, ROAD_Y - 18);
      ctx.lineTo(sx + w * 0.35, ROAD_Y - 18 - h);
      ctx.lineTo(sx + w, ROAD_Y - 18);
      ctx.closePath();
      ctx.fill();
      // second ridge behind
      ctx.globalAlpha = 0.35;
      ctx.beginPath();
      ctx.moveTo(sx + w * 0.2, ROAD_Y - 18);
      ctx.lineTo(sx + w * 0.6, ROAD_Y - 18 - h * 0.6);
      ctx.lineTo(sx + w * 1.05, ROAD_Y - 18);
      ctx.closePath();
      ctx.fill();
    });
    ctx.restore();
    drawHaze(ROAD_Y - 190, ROAD_Y - 40);
  }

  // Layer 2 — mid-ground city skyline with lit windows, billboards, water towers
  function drawCity(wx) {
    ctx.save();
    layer(wx, 0.34, 250, 180, (i, sx, j) => {
      const bw = 50 + j * 70;
      const bh = 90 + j * 130;
      const x = sx;
      // building mass
      const g = ctx.createLinearGradient(x, ROAD_Y - 18 - bh, x, ROAD_Y - 18);
      g.addColorStop(0, '#161422');
      g.addColorStop(1, '#2a2738');
      ctx.fillStyle = g;
      ctx.fillRect(x, ROAD_Y - 18 - bh, bw, bh);
      // lit windows
      ctx.fillStyle = '#ffe08a';
      const rows = Math.floor(bh / 14), cols = Math.floor(bw / 10);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (hash(i * 131 + r * 37 + c) > 0.72) {
            ctx.fillRect(x + 6 + c * 10, ROAD_Y - 18 - bh + 6 + r * 14, 5, 8);
          }
        }
      }
      // billboard on side
      if (j > 0.75) {
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(x + bw - 10, ROAD_Y - 18 - bh + 30, 26, 16);
        ctx.fillStyle = '#22d3ee';
        ctx.fillRect(x + bw - 8, ROAD_Y - 18 - bh + 34, 10, 6);
      }
      // water tower on tall buildings
      if (bh > 160 && j > 0.6) {
        ctx.fillStyle = 'rgba(148,163,184,0.45)';
        ctx.beginPath(); ctx.arc(x + bw * 0.55, ROAD_Y - 18 - bh + 12, 9, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(148,163,184,0.35)';
        ctx.fillRect(x + bw * 0.55 - 2, ROAD_Y - 18 - bh + 21, 4, 6);
      }
    });
    ctx.restore();
    drawHaze(ROAD_Y - 150, ROAD_Y - 10);
  }

  // Layer 3 — closer hills, trees, chain-link fences, streetlamps
  function drawMidground(wx) {
    ctx.save();
    layer(wx, 0.6, 130, 120, (i, sx, j) => {
      const type = (i % 4);
      if (type === 0) {
        // hill
        ctx.fillStyle = '#14532d';
        ctx.beginPath(); ctx.arc(sx + 60, ROAD_Y - 18 + 40, 70 + j * 20, 0, Math.PI); ctx.fill();
      } else if (type === 1) {
        // tree
        ctx.fillStyle = '#166534';
        ctx.beginPath(); ctx.arc(sx + 20, ROAD_Y - 18 - 30 - j * 20, 22 + j * 10, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#374151';
        ctx.fillRect(sx + 16, ROAD_Y - 18 - 30 - j * 20, 8, 36 + j * 20);
      } else if (type === 2) {
        // chain-link fence posts
        ctx.strokeStyle = 'rgba(99,102,241,0.35)';
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(sx + 10, ROAD_Y - 18); ctx.lineTo(sx + 10, ROAD_Y - 18 - 26); ctx.stroke();
        ctx.fillStyle = 'rgba(99,102,241,0.35)';
        ctx.fillRect(sx + 6, ROAD_Y - 18 - 3, 4, 3);
      } else {
        // streetlamp
        ctx.strokeStyle = '#6b7280';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(sx + 14, ROAD_Y - 18); ctx.lineTo(sx + 14, ROAD_Y - 18 - 46); ctx.lineTo(sx - 10, ROAD_Y - 18 - 46); ctx.stroke();
        ctx.fillStyle = '#9ca3af';
        ctx.fillRect(sx - 12, ROAD_Y - 18 - 48, 4, 4);
        // lamp glow pool on ground (drawn subtly here, stronger one below)
        const g = ctx.createRadialGradient(sx - 4, ROAD_Y - 18, 0, sx - 4, ROAD_Y - 18, 40);
        g.addColorStop(0, 'rgba(255,220,150,0.12)');
        g.addColorStop(1, 'rgba(255,220,150,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(sx - 4, ROAD_Y - 18, 40, 0, Math.PI * 2); ctx.fill();
      }
    });
    ctx.restore();
    drawHaze(ROAD_Y - 90, ROAD_Y);
  }

  // Layer 4 — foreground guardrails, curbs, grass tufts, signs, cones
  function drawForeground(wx) {
    ctx.save();
    layer(wx, 0.9, 100, 100, (i, sx, j) => {
      const type = (i % 5);
      if (type === 0) {
        // guardrail posts
        ctx.strokeStyle = 'rgba(55,65,81,0.8)';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(sx + 12, ROAD_Y - 18); ctx.lineTo(sx + 12, ROAD_Y - 18 - 14); ctx.stroke();
        ctx.fillStyle = '#374151';
        ctx.fillRect(sx + 10, ROAD_Y - 18 - 16, 4, 2);
      } else if (type === 1) {
        // curb / shoulder line
        ctx.strokeStyle = 'rgba(255,255,255,0.5)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(sx, ROAD_Y - 18); ctx.lineTo(sx + 70, ROAD_Y - 18); ctx.stroke();
      } else if (type === 2) {
        // grass tuft
        ctx.fillStyle = '#15803d';
        for (let k = 0; k < 3; k++) {
          ctx.beginPath();
          ctx.moveTo(sx + k * 5 - 4, ROAD_Y - 18);
          ctx.lineTo(sx + k * 5 - 4 - (Math.sin(k) * 6), ROAD_Y - 18 - (8 + j * 6));
          ctx.strokeStyle = '#16a34a';
          ctx.lineWidth = 2;
          ctx.stroke();
        }
      } else if (type === 3) {
        // road sign
        ctx.fillStyle = '#374151';
        ctx.fillRect(sx + 6, ROAD_Y - 18 - 22, 3, 22);
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath(); ctx.moveTo(sx + 2, ROAD_Y - 18 - 24); ctx.lineTo(sx + 10, ROAD_Y - 18 - 16); ctx.lineTo(sx + 2, ROAD_Y - 18 - 8); ctx.closePath(); ctx.fill();
      } else {
        // cone
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath(); ctx.moveTo(sx + 8, ROAD_Y - 18); ctx.lineTo(sx + 4, ROAD_Y - 18 - 14); ctx.lineTo(sx + 12, ROAD_Y - 18 - 14); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(sx + 7, ROAD_Y - 18 - 14, 2, 3);
      }
    });
    ctx.restore();
  }

  // ------------------------------------------------------------------
  // Sky & atmosphere
  // ------------------------------------------------------------------
  function drawSky() {
    // sunset / golden-hour gradient: deep indigo top → warm orange → soft gold horizon
    const sky = ctx.createLinearGradient(0, 0, 0, ROAD_Y - 10);
    sky.addColorStop(0, '#1e1b4b');    // deep indigo / purple
    sky.addColorStop(0.42, '#5a189a'); // purple
    sky.addColorStop(0.72, '#ff7b25'); // warm orange
    sky.addColorStop(1, '#f5b942');    // soft gold at horizon
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, ROAD_Y - 10);

    // sun position (moves slightly with time for life)
    const t = Date.now() / 4000;
    const sx = W * 0.72 + Math.sin(t) * 14;
    const sy = (ROAD_Y - 10) * 0.55 + Math.cos(t * 0.5) * 6;

    // subtle light rays
    ctx.save();
    ctx.globalAlpha = 0.18;
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2;
    for (let a = -20; a <= 20; a += 5) {
      const ra = (a * Math.PI) / 180;
      const len = 260;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + Math.sin(ra) * len, sy - Math.cos(ra) * len);
      ctx.stroke();
    }
    ctx.restore();

    // glowing sun
    ctx.save();
    ctx.globalAlpha = 0.95;
    ctx.translate(sx, sy);
    ctx.scale(1.2, 1.0);
    ctx.fillStyle = sunPattern;
    ctx.beginPath();
    ctx.arc(0, 0, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // clouds drifting
    drawCloud(W * 0.15 - (cloudOffset * 0.25) % (W + 200) - 100, H * 0.22, 1.1, 0.85);
    drawCloud(W * 0.6 + (cloudOffset * 0.18) % (W + 260) - 140, H * 0.30, 0.9, 0.75);
    drawCloud(W * 0.85 - (cloudOffset * 0.3) % (W + 300) - 180, H * 0.16, 1.0, 0.65);
  }

  // ------------------------------------------------------------------
  // Road surface
  // ------------------------------------------------------------------
  const SKID_MARKS = [];
  function addSkid() {
    if (state !== 'playing') return;
    if (Math.random() < 0.18) SKID_MARKS.push({ x: W * 0.28, life: 1 });
    if (SKID_MARKS.length > 40) SKID_MARKS.shift();
  }

  function drawRoad(wx) {
    addSkid();
    ctx.save();

    // asphalt textured base
    ctx.fillStyle = roadPattern;
    ctx.fillRect(0, ROAD_Y - 10, W, H - ROAD_Y + 10);

    // slight road shadow / vignette at horizon
    const g = ctx.createLinearGradient(0, ROAD_Y - 10, 0, H);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.35)');
    ctx.fillStyle = g;
    ctx.fillRect(0, ROAD_Y - 10, W, H - ROAD_Y + 10);

    // shoulder lines (solid white at edges)
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([10, 14]);
    ctx.lineDashOffset = -(wx * 2.5);
    ctx.beginPath(); ctx.moveTo(0, ROAD_Y - 8); ctx.lineTo(W, ROAD_Y - 8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, ROAD_Y + 4); ctx.lineTo(W, ROAD_Y + 4); ctx.stroke();
    ctx.setLineDash([]);

    // center lane stripes (dashed yellow)
    const stripeW = 40, gap = 60;
    const laneX = -(wx * 3) % (stripeW + gap);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    for (let x = laneX; x < W + stripeW + gap; x += stripeW + gap) {
      ctx.beginPath(); ctx.moveTo(x, ROAD_Y - 2); ctx.lineTo(x + stripeW, ROAD_Y - 2); ctx.stroke();
    }

    // faint tire skid marks under road surface
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    for (const s of SKID_MARKS) {
      const sx = s.x; // already in screen space (under the bike)
      if (sx < -80 || sx > W + 80) continue;
      ctx.globalAlpha = s.life * 0.25;
      ctx.fillStyle = '#000';
      ctx.beginPath();
      ctx.ellipse(sx, ROAD_Y - 14, 22 + s.life * 14, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    ctx.restore();
  }

  // stronger streetlamp glow pools on the road (drawn after road, before bike)
  function drawStreetlampPools(wx) {
    ctx.save();
    layer(wx, 0.6, 130, 120, (i, sx, j) => {
      if ((i % 4) !== 3) return; // only streetlamp positions from midground
      const g = ctx.createRadialGradient(sx - 4, ROAD_Y - 18, 0, sx - 4, ROAD_Y - 18, 70);
      g.addColorStop(0, 'rgba(255,224,160,0.28)');
      g.addColorStop(0.45, 'rgba(255,204,120,0.08)');
      g.addColorStop(1, 'rgba(255,204,120,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(sx - 4, ROAD_Y - 18, 70, 0, Math.PI * 2); ctx.fill();
    });
    ctx.restore();
  }

  // ------------------------------------------------------------------
  // Bike & rider vector art
  // ------------------------------------------------------------------
  function drawWheel(cx, cy, r, spinAngle, bike, front) {
    ctx.save();
    ctx.translate(cx, cy);
    // tire
    ctx.strokeStyle = '#111';
    ctx.lineWidth = r * 0.18;
    ctx.beginPath(); ctx.arc(0, 0, r - r * 0.09, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#0a0a0a';
    ctx.beginPath(); ctx.arc(0, 0, r - r * 0.28, 0, Math.PI * 2); ctx.fill();
    // rim
    const grad = ctx.createRadialGradient(-r * 0.22, -r * 0.22, 0, 0, 0, r * 0.62);
    grad.addColorStop(0, '#b9c0cc');
    grad.addColorStop(0.5, '#6e7682');
    grad.addColorStop(1, '#2c313a');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2); ctx.fill();
    // spokes + rotor (spinning)
    ctx.strokeStyle = '#4b5563';
    ctx.lineWidth = 1.4;
    const spokes = front ? 16 : 12;
    for (let s = 0; s < spokes; s++) {
      const a = (s / spokes) * Math.PI * 2 + spinAngle * 0.5;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * r * 0.58, Math.sin(a) * r * 0.58); ctx.stroke();
    }
    // disc brake rotor
    ctx.strokeStyle = '#9ca3af';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.44, 0, Math.PI * 2); ctx.stroke();
    for (let s = 0; s < 8; s++) {
      const a = (s / 8) * Math.PI * 2;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * 0.34, Math.sin(a) * r * 0.34);
      ctx.lineTo(Math.cos(a) * r * 0.42, Math.sin(a) * r * 0.42); ctx.stroke();
    }
    // brake caliper
    ctx.fillStyle = bike.color;
    ctx.beginPath(); ctx.arc(r * 0.46, 0, r * 0.16, 0, Math.PI * 2); ctx.fill();
    // hub
    const hg = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.18);
    hg.addColorStop(0, '#e5e7eb'); hg.addColorStop(1, '#9ca3af');
    ctx.fillStyle = hg;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.18, 0, Math.PI * 2); ctx.fill();
    // specular shine on rim
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.5, Math.PI * 1.55 + spinAngle, Math.PI * 1.95 + spinAngle); ctx.stroke();
    ctx.restore();
  }

  function drawBike(x, y, ang, bike, spin) {
    const a = (ang * Math.PI) / 180;
    const fx = x + Math.cos(a) * WHEELBASE;
    const fy = y - Math.sin(a) * WHEELBASE;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);

    // ---- rear wheel (grounded) ----
    drawWheel(0, 0, REAR_R, spin, bike, false);

    // ---- frame ----
    const frameGrad = ctx.createLinearGradient(-20, 0, 40, 0);
    frameGrad.addColorStop(0, bike.color);
    frameGrad.addColorStop(0.5, '#ffffff');
    frameGrad.addColorStop(1, bike.color);
    ctx.strokeStyle = frameGrad;
    ctx.lineWidth = 5.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // top tube + down tube (simple diamond)
    ctx.beginPath();
    ctx.moveTo(-14, 0);           // rear axle
    ctx.lineTo(28, -12);          // seat tube top
    ctx.lineTo(66, -6);           // head tube
    ctx.lineTo(20, 6);            // bottom bracket
    ctx.closePath();
    ctx.stroke();

    // seat stay + chain stay
    ctx.strokeStyle = bike.color;
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(28, -12); ctx.lineTo(0, 0); ctx.stroke();   // seat stay
    ctx.beginPath(); ctx.moveTo(20, 6); ctx.lineTo(0, 0); ctx.stroke();     // chain stay

    // head tube / fork
    ctx.strokeStyle = '#4b5563';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(66, -6); ctx.lineTo(86, -4); ctx.stroke();  // fork
    // suspension springs (if bike has suspension)
    if (bike.susp) {
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.6;
      for (let k = 0; k < 4; k++) {
        const t = k / 3;
        ctx.beginPath();
        ctx.moveTo(66 + Math.sin(t * Math.PI) * 3, -6 + t * 24);
        ctx.lineTo(66 - Math.sin(t * Math.PI) * 3, -6 + t * 24 + 4);
        ctx.stroke();
      }
    }

    // handlebars
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(86, -4); ctx.lineTo(98, 2); ctx.lineTo(108, 4); ctx.stroke();

    // ---- front wheel ----
    drawWheel(WHEELBASE * Math.cos(a), -WHEELBASE * Math.sin(a), FRONT_R, spin, bike, true);

    // ---- details ----
    ctx.restore();
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);

    if (bike.details.includes('chain')) {
      // chain line (chainring at rear, cog near front)
      ctx.strokeStyle = '#374151';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(-6, 4); ctx.lineTo(24, 2); ctx.stroke();
      // chainring teeth
      ctx.fillStyle = '#6b7280';
      for (let k = 0; k < 8; k++) {
        const an = (k / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(Math.cos(an) * 6, Math.sin(an) * 6 + 4, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (bike.susp) {
      // rear suspension spring
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(-8, 2); ctx.lineTo(16, 0); ctx.stroke();
    }
    if (bike.extra === 'battery') {
      // Surron battery pack
      ctx.fillStyle = '#e5e7eb';
      ctx.fillRect(-24, 8, 20, 10);
      ctx.strokeStyle = '#9ca3af';
      ctx.strokeRect(-24, 8, 20, 10);
      ctx.fillStyle = '#111827';
      ctx.fillRect(-20, 10, 4, 6); // port
    }
    if (bike.extra === 'exhaust') {
      // exhaust pipe
      ctx.strokeStyle = '#4b5563';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-10, 6); ctx.lineTo(-30, 6); ctx.lineTo(-34, 10); ctx.stroke();
      ctx.fillStyle = '#9ca3af';
      ctx.fillRect(-36, 8, 4, 6);
    }
    if (bike.details.includes('fairing')) {
      // sportbike fairing nose
      ctx.fillStyle = bike.color;
      ctx.beginPath(); ctx.moveTo(90, 0); ctx.lineTo(108, 2); ctx.lineTo(100, 8); ctx.closePath(); ctx.fill();
    }

    // metallic specular shine on frame
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(10, -4); ctx.lineTo(42, -8); ctx.stroke();

    ctx.restore();
  }

  function drawRider(x, y, ang, bike) {
    const a = (ang * Math.PI) / 180;
    // torso anchor: sits behind rear axle, shifts back as wheelie rises
    const lean = Math.min(1, Math.max(0, ang / 34));
    const tx = x - Math.cos(a) * (20 + lean * 18) + Math.sin(a) * (6 + lean * 8);
    const ty = y - Math.sin(a) * (20 + lean * 18) - Math.cos(a) * (6 + lean * 8);
    const neckX = tx + Math.cos(a) * 14;
    const neckY = ty - Math.sin(a) * 14;

    ctx.save();
    ctx.translate(tx, ty);
    ctx.rotate(a);

    // ---- body / torso (shaded, clothing folds) ----
    const bodyGrad = ctx.createLinearGradient(-10, 0, 10, 26);
    bodyGrad.addColorStop(0, '#111827');
    bodyGrad.addColorStop(0.55, '#1f2937');
    bodyGrad.addColorStop(1, '#0b0d14');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(-10, 0);
    ctx.lineTo(-8, 28);
    ctx.lineTo(4, 30);
    ctx.lineTo(10, 0);
    ctx.closePath();
    ctx.fill();
    // clothing fold highlight
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-2, 6); ctx.lineTo(2, 26); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-6, 14); ctx.lineTo(-4, 30); ctx.stroke();

    // ---- arms reaching to handlebars ----
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    const reach = 22 + lean * 6;
    ctx.beginPath(); ctx.moveTo(-6, 4); ctx.lineTo(-16 + reach, -10 - lean * 4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(6, 4); ctx.lineTo(18 + reach, -10 - lean * 4); ctx.stroke();
    // gloves
    ctx.fillStyle = '#0b0d14';
    ctx.beginPath(); ctx.arc(-16 + reach, -12 - lean * 4, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(18 + reach, -12 - lean * 4, 4.5, 0, Math.PI * 2); ctx.fill();

    // ---- legs bending with angle ----
    const bend = lean * 10;
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 5.5;
    ctx.beginPath(); ctx.moveTo(-6, 22); ctx.lineTo(-10 - bend, 40); ctx.lineTo(-14 - bend, 46); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(6, 22); ctx.lineTo(8 - bend, 38); ctx.lineTo(10 - bend, 44); ctx.stroke();
    // shoes / pegs
    ctx.fillStyle = '#1f2937';
    ctx.beginPath(); ctx.arc(-14 - bend, 47, 4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(10 - bend, 45, 4, 0, Math.PI * 2); ctx.fill();
    // foot pegs
    ctx.strokeStyle = '#6b7280';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-8, 26); ctx.lineTo(-12 - bend, 42); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(8, 26); ctx.lineTo(10 - bend, 40); ctx.stroke();

    // ---- neck ----
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 0, -12); ctx.stroke(); // simplified
    ctx.translate(Math.cos(a) * 0, -14);

    // ---- helmet (black, glossy highlight) ----
    ctx.save();
    const hx = 0, hy = 0;
    ctx.fillStyle = '#0b0d14';
    ctx.beginPath(); ctx.arc(hx, hy - 6, 9, 0, Math.PI * 2); ctx.fill();
    // glossy helmet highlight
    const hg = ctx.createRadialGradient(hx - 2, hy - 9, 1, hx, hy - 6, 9);
    hg.addColorStop(0, 'rgba(255,255,255,0.75)');
    hg.addColorStop(0.35, 'rgba(255,255,255,0.15)');
    hg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = hg;
    ctx.beginPath(); ctx.arc(hx - 2, hy - 9, 9, 0, Math.PI * 2); ctx.fill();
    // helmet rim
    ctx.strokeStyle = '#374151';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(hx, hy - 6, 9, 0, Math.PI); ctx.stroke();

    // ---- red goggles with reflective tint ----
    ctx.fillStyle = 'rgba(239,68,68,0.85)';
    ctx.beginPath(); ctx.ellipse(hx, hy - 6, 7, 4.5, 0, 0, Math.PI * 2); ctx.fill();
    // reflective tint / glare on goggles
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.ellipse(hx - 1.5, hy - 7, 2.5, 1.6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(hx, hy - 6, 7, 4.5, 0, 0, Math.PI * 2); ctx.stroke();

    ctx.restore();
    ctx.restore();
  }

  function drawContactShadow(x, y, ang) {
    // soft grounded shadow under bike; stretches & fades as front wheel lifts
    const a = (ang * Math.PI) / 180;
    const stretch = 1 + Math.min(ang / 40, 1.6);
    const alpha = Math.max(0.15, 0.55 - (ang / 60) * 0.4);
    const g = ctx.createRadialGradient(x, y + 2, 2, x, y + 2, 42 * stretch);
    g.addColorStop(0, 'rgba(0,0,0,' + alpha + ')');
    g.addColorStop(0.5, 'rgba(0,0,0,' + alpha * 0.35 + ')');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.save();
    ctx.translate(x, y + 4);
    ctx.rotate(-a * 0.15); // slight tilt with bike
    ctx.beginPath();
    ctx.ellipse(0, 0, 44 * stretch, 10 * stretch, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // ------------------------------------------------------------------
  // HUD (glass-style, canvas drawn)
  // ------------------------------------------------------------------
  function drawHUD(ang, inSweet) {
    // score panel
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 14;
    drawGlassPanel(18, 18, 210, 56);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px system-ui';
    ctx.fillText('SCORE', 34, 40);
    ctx.font = 'bold 20px system-ui';
    ctx.fillStyle = '#ffd166';
    ctx.fillText(Math.floor(score), 34, 62);
    ctx.restore();

    // multiplier panel
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 14;
    drawGlassPanel(W - 236, 18, 218, 56);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px system-ui';
    ctx.fillText('MULTIPLIER', W - 220, 40);
    ctx.font = 'bold 20px system-ui';
    ctx.fillStyle = inSweet ? '#fbbf24' : '#fff';
    ctx.fillText(multiplier.toFixed(2) + 'x', W - 220, 62);
    if (inSweet) {
      // sweet spot golden glow pulse
      const pulse = 0.6 + 0.4 * Math.sin(Date.now() / 250);
      ctx.fillStyle = 'rgba(251,191,36,' + pulse * 0.35 + ')';
      ctx.beginPath(); ctx.arc(W - 130, 38, 12 + Math.sin(Date.now() / 150) * 2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    // balance meter (bottom center)
    const mx = W / 2;
    const my = H - 56;
    const barW = 260, barH = 10;
    ctx.save();
    drawGlassPanel(mx - 160, my - 52, 320, 72);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(mx - barW / 2, my, barW, barH);
    // sweet spot zone
    ctx.fillStyle = 'rgba(251,191,36,0.25)';
    const sx0 = mx - (bike.sweet * 2.6);
    const sx1 = mx + (bike.sweet * 2.6);
    ctx.fillRect(sx0, my, sx1 - sx0, barH);
    // needle (current angle mapped around target)
    const range = bike.maxAngle;
    const nx = mx + ((ang - targetAngle) / range) * (barW / 2);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(nx, my); ctx.lineTo(nx, my + barH); ctx.stroke();
    // needle glow when in sweet spot
    if (inSweet) {
      ctx.shadowColor = '#fbbf24';
      ctx.shadowBlur = 10;
      ctx.strokeStyle = '#fbbf24';
      ctx.beginPath(); ctx.moveTo(nx, my); ctx.lineTo(nx, my + barH); ctx.stroke();
      ctx.shadowBlur = 0;
    }
    ctx.restore();

    // speed hint (top right under multiplier)
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = '11px system-ui';
    ctx.fillText('SPD ' + speed.toFixed(1), W - 150, 68);
  }

  function drawGlassPanel(x, y, w, h) {
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, 'rgba(255,255,255,0.14)');
    g.addColorStop(1, 'rgba(255,255,255,0.04)');
    ctx.fillStyle = g;
    ctx.strokeStyle = 'rgba(255,255,255,0.32)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 12);
    ctx.fill();
    ctx.stroke();
  }

  // ------------------------------------------------------------------
  // Render frame
  // ------------------------------------------------------------------
  function draw() {
    ctx.clearRect(0, 0, W, H);

    const wx = worldX;

    // 1. sky
    drawSky();

    // 2. parallax layers back → front
    drawMountains(wx);
    drawCity(wx);
    drawMidground(wx);

    // 3. road
    drawRoad(wx);
    drawStreetlampPools(wx);

    // 4. foreground edge detail
    drawForeground(wx);

    if (state === 'playing' || state === 'crashed') {
      // contact shadow under bike (grounded, stretches with wheelie)
      const bx = W * 0.28;
      const by = ROAD_Y - 26;
      drawContactShadow(bx, by, angle);

      // bike spin angle (wheel rotation from speed)
      const spin = (Date.now() / 15) * speed;

      drawBike(bx, by, angle, bike, spin);
      drawRider(bx, by, angle, bike);
    }

    // 5. particles
    drawParticles();

    // 6. HUD
    if (state === 'playing') {
      const inSweet = Math.abs(angle - targetAngle) <= bike.sweet;
      drawHUD(angle, inSweet);
    }
  }

  // ------------------------------------------------------------------
  // Main loop
  // ------------------------------------------------------------------
  function loop() {
    updatePhysics();
    updateParticles(speed);
    draw();
    if (state === 'playing' || state === 'crashed') {
      requestAnimationFrame(loop);
    }
    if (state === 'crashed') {
      crashTimer++;
      if (crashTimer > 90) {
        state = 'start';
        document.getElementById('overlay').style.display = 'flex';
        setScreen('screen-start');
      }
    }
  }

  // ------------------------------------------------------------------
  // UI screens
  // ------------------------------------------------------------------
  function setScreen(id) {
    document.querySelectorAll('.screen').forEach(el => el.classList.remove('active'));
    const el = document.getElementById(id);
    if (el) el.classList.add('active');
  }

  function renderBikeGrid() {
    const grid = document.getElementById('bikeGrid');
    grid.innerHTML = '';
    BIKES.forEach((b, i) => {
      const card = document.createElement('div');
      card.className = 'bike-card' + (i === selBike ? ' selected' : '');
      card.innerHTML =
        '<div class="thumb" style="border-left:4px solid ' + b.accent + '">' +
        '<span style="display:inline-block;transform:rotate(-12deg);font-size:34px;">' +
        (b.extra === 'exhaust' ? '🏍️' : b.extra === 'battery' ? '🛵' : '🚲') +
        '</span></div>' +
        '<div class="meta">' +
        '<div class="name">' + b.name + '</div>' +
        '<div class="stat">Max angle: ' + b.maxAngle + '° &bull; Sweet spot: ±' + b.sweet + '° &bull; Stability ' + Math.round(b.stab * 100) + '%</div>' +
        '</div>' +
        '<div class="pick">' + (i === selBike ? 'SELECTED' : 'SELECT') + '</div>';
      card.addEventListener('click', () => { selBike = i; renderBikeGrid(); });
      grid.appendChild(card);
    });
  }

  document.getElementById('btnStart').addEventListener('click', () => {
    state = 'bikes';
    setScreen('screen-bikes');
    renderBikeGrid();
  });
  document.getElementById('btnBack').addEventListener('click', () => {
    state = 'start';
    setScreen('screen-start');
  });
  document.getElementById('bikeGrid').addEventListener('click', e => {
    // delegation fallback
  });

  // hub links (kept from original game — placeholders)
  document.getElementById('btnHub').addEventListener('click', e => { e.preventDefault(); alert('Hub coming soon.'); });
  document.getElementById('btnAllGames').addEventListener('click', e => { e.preventDefault(); alert('All games hub coming soon.'); });

  // kick off
  setScreen('screen-start');

})();
