/**
 * Wheelie Balance — Core Game Engine, 5 Bikes, Custom Rider & Web Audio
 *
 * Physics:
 * - Fixed 120 Hz step inside requestAnimationFrame (clamped dt <= 0.05s)
 *   for consistent balance feel across 60 Hz, 120 Hz, and 144 Hz displays.
 */

(() => {
  "use strict";

  const FIXED_DT = 1 / 120;
  const STORAGE_KEY = "wheelieBalanceBestV1";

  // =========================================================================
  // 5 Selectable Bikes
  // =========================================================================
  const BIKES = [
    {
      id: "bmx",
      name: "BMX",
      tag: "Lightweight",
      description: "Small, lightweight, snaps up quickly, and requires fast corrections.",
      frameColor: "#fbbf24",
      accentColor: "#f59e0b",
      wheelRadius: 18,
      wheelBase: 64,
      throttlePower: 8.6,
      brakePower: 9.8,
      gravityTorque: 5.8,
      loopTorque: 6.4,
      damping: 2.3,
      sweetCenter: 0.94,
      sweetHalf: 0.16,
      loopAngle: 1.46,
      baseSpeed: 230,
      maxSpeed: 480,
      soundType: "pedal",
    },
    {
      id: "mtb",
      name: "Mountain Bike",
      tag: "Balanced",
      description: "Mid-weight, responsive rear brake, steady and versatile on long runs.",
      frameColor: "#34d399",
      accentColor: "#10b981",
      wheelRadius: 24,
      wheelBase: 82,
      throttlePower: 7.4,
      brakePower: 10.2,
      gravityTorque: 5.3,
      loopTorque: 5.8,
      damping: 2.7,
      sweetCenter: 0.90,
      sweetHalf: 0.18,
      loopAngle: 1.46,
      baseSpeed: 250,
      maxSpeed: 520,
      soundType: "pedal",
    },
    {
      id: "surron",
      name: "Surron",
      tag: "Electric",
      description: "Instant electric torque, smooth throttle, and a light nimble frame.",
      frameColor: "#22d3ee",
      accentColor: "#06b6d4",
      wheelRadius: 25,
      wheelBase: 86,
      throttlePower: 8.2,
      brakePower: 9.4,
      gravityTorque: 5.4,
      loopTorque: 6.1,
      damping: 2.6,
      sweetCenter: 0.92,
      sweetHalf: 0.17,
      loopAngle: 1.47,
      baseSpeed: 280,
      maxSpeed: 620,
      soundType: "electric",
    },
    {
      id: "dirtbike",
      name: "Dirtbike",
      tag: "High Power",
      description: "High-powered pop, chunky knobby tires, and a slightly heavier front end.",
      frameColor: "#fb923c",
      accentColor: "#ea580c",
      wheelRadius: 27,
      wheelBase: 94,
      throttlePower: 8.5,
      brakePower: 9.6,
      gravityTorque: 6.1,
      loopTorque: 6.2,
      damping: 2.8,
      sweetCenter: 0.88,
      sweetHalf: 0.17,
      loopAngle: 1.45,
      baseSpeed: 300,
      maxSpeed: 680,
      soundType: "engine",
    },
    {
      id: "sportbike",
      name: "Sportbike",
      tag: "Heavy & Fast",
      description: "Wide slick tires, high top speed, and smoother balance in the sweet spot.",
      frameColor: "#fb7185",
      accentColor: "#e11d48",
      wheelRadius: 25,
      wheelBase: 98,
      throttlePower: 7.1,
      brakePower: 8.8,
      gravityTorque: 5.7,
      loopTorque: 5.5,
      damping: 3.3,
      sweetCenter: 0.84,
      sweetHalf: 0.19,
      loopAngle: 1.44,
      baseSpeed: 340,
      maxSpeed: 790,
      soundType: "sport",
    },
  ];

  // =========================================================================
  // Procedural Web Audio Engine
  // =========================================================================
  class WheelieAudio {
    constructor() {
      this.ctx = null;
      this.muted = localStorage.getItem("wheelieMuted") === "true";
      this.osc = null;
      this.osc2 = null;
      this.gain = null;
      this.clickTimer = 0;
    }

    init() {
      if (this.ctx) {
        if (this.ctx.state === "suspended") this.ctx.resume();
        return;
      }
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      this.osc = this.ctx.createOscillator();
      this.osc2 = this.ctx.createOscillator();
      this.gain = this.ctx.createGain();
      this.gain.gain.value = 0;

      this.osc.connect(this.gain);
      this.osc2.connect(this.gain);
      this.gain.connect(this.ctx.destination);
      this.osc.start();
      this.osc2.start();
    }

    toggleMute() {
      this.muted = !this.muted;
      localStorage.setItem("wheelieMuted", String(this.muted));
      if (this.muted) this.stopLoop();
      return this.muted;
    }

    stopLoop() {
      if (!this.ctx || !this.gain) return;
      this.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
    }

    updateLoop(bikeCfg, throttle, speed, isPlaying, dt) {
      if (!this.ctx || this.muted || !isPlaying) {
        this.stopLoop();
        return;
      }
      const now = this.ctx.currentTime;
      const speedNorm = Math.min(1, speed / bikeCfg.maxSpeed);

      if (bikeCfg.soundType === "pedal") {
        // Quiet roll + freehub clicking when coasting
        this.osc.type = "triangle";
        this.osc.frequency.setTargetAtTime(45 + speedNorm * 45, now, 0.05);
        this.osc2.type = "sine";
        this.osc2.frequency.setTargetAtTime(90, now, 0.05);
        this.gain.gain.setTargetAtTime(0.012 + speedNorm * 0.012, now, 0.05);

        if (!throttle) {
          this.clickTimer -= dt;
          if (this.clickTimer <= 0) {
            this._tone(1100, 700, 0.018, "triangle", 0.018);
            this.clickTimer = Math.max(0.04, 0.12 - speedNorm * 0.07);
          }
        }
      } else if (bikeCfg.soundType === "electric") {
        // Surron electric whine
        this.osc.type = "sine";
        this.osc2.type = "triangle";
        const baseF = 180 + speedNorm * 420 + (throttle ? 120 : 0);
        this.osc.frequency.setTargetAtTime(baseF, now, 0.04);
        this.osc2.frequency.setTargetAtTime(baseF * 2, now, 0.04);
        this.gain.gain.setTargetAtTime(throttle ? 0.036 : 0.016, now, 0.05);
      } else if (bikeCfg.soundType === "engine") {
        // Dirtbike punchy rev
        this.osc.type = "sawtooth";
        this.osc2.type = "triangle";
        const baseF = 58 + speedNorm * 95 + (throttle ? 42 : 0);
        this.osc.frequency.setTargetAtTime(baseF, now, 0.04);
        this.osc2.frequency.setTargetAtTime(baseF * 1.5, now, 0.04);
        this.gain.gain.setTargetAtTime(throttle ? 0.032 : 0.015, now, 0.05);
      } else {
        // Sportbike smooth inline-4 hum
        this.osc.type = "sawtooth";
        this.osc2.type = "sine";
        const baseF = 110 + speedNorm * 220 + (throttle ? 65 : 0);
        this.osc.frequency.setTargetAtTime(baseF, now, 0.04);
        this.osc2.frequency.setTargetAtTime(baseF * 2, now, 0.04);
        this.gain.gain.setTargetAtTime(throttle ? 0.028 : 0.014, now, 0.05);
      }
    }

    _tone(freq, endFreq, dur, type = "sine", vol = 0.09) {
      if (!this.ctx || this.muted) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== freq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);
      }
      g.gain.setValueAtTime(vol, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    }

    playSweetSpotChime() {
      this._tone(660, 880, 0.14, "sine", 0.07);
    }

    playFail() {
      this._tone(190, 62, 0.25, "sawtooth", 0.12);
    }
  }

  const audio = new WheelieAudio();

  // =========================================================================
  // DOM & Persistence
  // =========================================================================
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

  const hudBikeName = document.getElementById("hud-bike-name");
  const hudScore = document.getElementById("hud-score");
  const hudMult = document.getElementById("hud-mult");
  const hudDist = document.getElementById("hud-dist");
  const hudTime = document.getElementById("hud-time");
  const hudBest = document.getElementById("hud-best");
  const startHint = document.getElementById("start-hint");

  const btnMute = document.getElementById("btn-mute");
  const btnRestart = document.getElementById("btn-restart");
  const btnBikes = document.getElementById("btn-bikes");

  const screenBikes = document.getElementById("screen-bikes");
  const bikesGrid = document.getElementById("bikes-grid");
  const menuBestScore = document.getElementById("menu-best-score");

  const screenGameover = document.getElementById("screen-gameover");
  const gameoverTag = document.getElementById("gameover-tag");
  const gameoverTitle = document.getElementById("gameover-title");
  const gameoverSub = document.getElementById("gameover-sub");

  let bestScore = Number(localStorage.getItem(STORAGE_KEY) || "0");

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.parentElement.getBoundingClientRect();
    canvas.width = Math.floor(rect.width * dpr);
    canvas.height = Math.floor(rect.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener("resize", resizeCanvas);
  resizeCanvas();

  // =========================================================================
  // Input
  // =========================================================================
  const input = {
    throttle: false,
    brake: false,
  };

  window.addEventListener("keydown", (e) => {
    audio.init();
    if (e.code === "KeyR" && (state.mode === "playing" || state.mode === "gameover")) {
      e.preventDefault();
      startRun(state.bikeIndex);
      return;
    }
    if (e.code === "KeyM") {
      audio.toggleMute();
      btnMute.textContent = audio.muted ? "🔇" : "🔊";
      return;
    }
    if (e.code === "KeyW" || e.code === "ArrowUp" || e.code === "Space") {
      e.preventDefault();
      input.throttle = true;
    }
    if (e.code === "KeyS" || e.code === "ArrowDown") {
      e.preventDefault();
      input.brake = true;
    }
  });

  window.addEventListener("keyup", (e) => {
    if (e.code === "KeyW" || e.code === "ArrowUp" || e.code === "Space") {
      input.throttle = false;
    }
    if (e.code === "KeyS" || e.code === "ArrowDown") {
      input.brake = false;
    }
  });

  function bindTouch(el, prop) {
    const down = (e) => {
      e.preventDefault();
      audio.init();
      el.classList.add("active");
      input[prop] = true;
    };
    const up = (e) => {
      e.preventDefault();
      el.classList.remove("active");
      input[prop] = false;
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("pointerleave", up);
  }
  bindTouch(document.getElementById("touch-throttle"), "throttle");
  bindTouch(document.getElementById("touch-brake"), "brake");

  // =========================================================================
  // Game State
  // =========================================================================
  const state = {
    mode: "menu", // 'menu' | 'playing' | 'looping_out' | 'gameover'
    bikeIndex: 1,
    bike: BIKES[1],
    angle: 0,
    angVel: 0,
    speed: 250,
    distance: 0,
    wheelieTime: 0,
    score: 0,
    multiplier: 1,
    hasLifted: false,
    dropTimer: 0,
    inSweetSpot: false,
    windForce: 0,
    windTarget: 0,
    windTimer: 2.5,
    bumpTimer: 3.0,
    loopOutTimer: 0,
    riderTumbleX: 0,
    riderTumbleY: 0,
    riderTumbleAng: 0,
    wheelRot: 0,
    scrollX: 0,
    particles: [],
  };

  function renderBikeSelect() {
    menuBestScore.textContent = bestScore;
    bikesGrid.innerHTML = "";

    BIKES.forEach((b, idx) => {
      const card = document.createElement("button");
      card.className = "bike-card";
      card.innerHTML = `
        <div class="bike-card-top">
          <span class="bike-card-title">${b.name}</span>
          <span class="bike-card-tag">${b.tag}</span>
        </div>
        <div class="bike-card-desc">${b.description}</div>
        <div class="bike-card-stats">
          <span>Pop: ${b.throttlePower.toFixed(1)}</span>
          <span>Top Speed: ${Math.round(b.maxSpeed / 10)}</span>
        </div>
      `;
      card.addEventListener("click", () => {
        audio.init();
        startRun(idx);
      });
      bikesGrid.appendChild(card);
    });
  }

  function startRun(bikeIdx) {
    state.bikeIndex = bikeIdx;
    state.bike = BIKES[bikeIdx];
    state.mode = "playing";
    state.angle = 0;
    state.angVel = 0;
    state.speed = state.bike.baseSpeed;
    state.distance = 0;
    state.wheelieTime = 0;
    state.score = 0;
    state.multiplier = 1;
    state.hasLifted = false;
    state.dropTimer = 0;
    state.inSweetSpot = false;
    state.windForce = 0;
    state.windTarget = 0;
    state.windTimer = 2.5;
    state.bumpTimer = 3.2;
    state.loopOutTimer = 0;
    state.particles = [];

    hudBikeName.textContent = state.bike.name;
    hudBest.textContent = bestScore;
    startHint.classList.remove("hidden");
    screenBikes.classList.add("hidden");
    screenGameover.classList.add("hidden");
    updateHUD();
  }

  function endRun(reasonTitle, reasonSub) {
    state.mode = "gameover";
    audio.stopLoop();
    audio.playFail();

    const finalScore = Math.floor(state.score);
    if (finalScore > bestScore) {
      bestScore = finalScore;
      localStorage.setItem(STORAGE_KEY, String(bestScore));
    }

    gameoverTag.textContent = reasonTitle === "LOOPED OUT!" ? "TOO FAR BACK" : "FRONT WHEEL DOWN";
    gameoverTitle.textContent = reasonTitle;
    gameoverSub.textContent = reasonSub;
    document.getElementById("go-score").textContent = finalScore;
    document.getElementById("go-best").textContent = bestScore;
    document.getElementById("go-dist").textContent = `${Math.floor(state.distance)}m`;
    document.getElementById("go-time").textContent = `${state.wheelieTime.toFixed(1)}s`;

    screenGameover.classList.remove("hidden");
  }

  // UI Button Listeners
  btnMute.addEventListener("click", () => {
    audio.init();
    audio.toggleMute();
    btnMute.textContent = audio.muted ? "🔇" : "🔊";
  });
  btnRestart.addEventListener("click", () => {
    audio.init();
    if (state.mode !== "menu") startRun(state.bikeIndex);
  });
  btnBikes.addEventListener("click", () => {
    audio.stopLoop();
    state.mode = "menu";
    screenGameover.classList.add("hidden");
    renderBikeSelect();
    screenBikes.classList.remove("hidden");
  });
  document.getElementById("btn-go-retry").addEventListener("click", () => {
    audio.init();
    startRun(state.bikeIndex);
  });
  document.getElementById("btn-go-bikes").addEventListener("click", () => {
    state.mode = "menu";
    screenGameover.classList.add("hidden");
    renderBikeSelect();
    screenBikes.classList.remove("hidden");
  });

  // =========================================================================
  // Physics Step
  // =========================================================================
  /* ------------------------------------------------------------------ */
  // Richer layered particles (dust, smoke, sparks, ambient motes, wind)
  /* ------------------------------------------------------------------ */
  function spawnSmoke(x, y, count = 2, color = "rgba(226, 232, 240, 0.55)") {
    for (let i = 0; i < count; i++) {
      state.particles.push({
        x,
        y,
        vx: -state.speed * 0.45 - Math.random() * 60,
        vy: -15 - Math.random() * 45,
        size: 4 + Math.random() * 5,
        color,
        life: 0.45,
        maxLife: 0.45,
        kind: "smoke",
      });
    }
  }

  function spawnSparks(x, y, count = 6) {
    for (let i = 0; i < count; i++) {
      state.particles.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 120,
        vy: (Math.random() - 0.5) * 120 - 40,
        size: 1.5 + Math.random() * 2.5,
        color: "#fbbf24",
        life: 0.25 + Math.random() * 0.3,
        maxLife: 0.55,
        kind: "spark",
      });
    }
  }

  function spawnWindLine(x, y) {
    state.particles.push({
      x,
      y,
      vx: -state.speed * 1.5,
      vy: 0,
      size: 12 + Math.random() * 16,
      color: "rgba(255, 255, 255, 0.14)",
      life: 0.3,
      maxLife: 0.3,
      kind: "wind",
    });
  }

  function spawnMote() {
    state.particles.push({
      x: Math.random() * canvas.clientWidth,
      y: Math.random() * (canvas.clientHeight * 0.62),
      vx: -0.5 + Math.random() * 1,
      vy: (Math.random() - 0.5) * 0.4,
      size: 0.8 + Math.random() * 1.2,
      color: "rgba(255, 255, 255, 0.35)",
      life: 3 + Math.random() * 4,
      maxLife: 7,
      kind: "mote",
    });
  }

  function stepPhysics(dt) {
    // Update particles
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === "mote") {
        p.vx *= 0.96;
        p.vy *= 0.96;
        p.y += Math.sin(performance.now() / 700 + p.x) * 0.05;
      }
      if (p.kind === "spark") {
        p.vy += 90 * dt;
        p.vx *= 0.92;
      }
      if (p.kind === "wind") {
        p.life -= dt / 0.3;
      }
      if (p.kind !== "wind") p.size += 8 * dt;
      p.life -= dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }

    if (state.mode === "looping_out") {
      state.loopOutTimer -= dt;
      state.angle += 2.8 * dt;
      state.riderTumbleX -= 110 * dt;
      state.riderTumbleY += 260 * dt;
      state.riderTumbleAng -= 7.5 * dt;
      if (state.loopOutTimer <= 0) {
        endRun("LOOPED OUT!", "You tipped too far past the balance point!");
      }
      return;
    }

    if (state.mode !== "playing") return;

    const b = state.bike;

    // Speed ramps up gently during wheelie
    if (state.hasLifted) {
      const targetSpeed = Math.min(b.maxSpeed, b.baseSpeed + state.wheelieTime * 11);
      state.speed += (targetSpeed - state.speed) * dt * 0.9;
      if (input.throttle) state.speed = Math.min(b.maxSpeed, state.speed + 45 * dt);
      if (input.brake) state.speed = Math.max(b.baseSpeed * 0.75, state.speed - 95 * dt);
    }

    state.scrollX += state.speed * dt;
    state.wheelRot += (state.speed / b.wheelRadius) * dt;

    // Mild wind gusts & tiny road bumps once wheelie is underway
    if (state.hasLifted && state.wheelieTime > 1.5) {
      state.windTimer -= dt;
      if (state.windTimer <= 0) {
        state.windTarget = (Math.random() - 0.5) * 1.45;
        state.windTimer = 2.0 + Math.random() * 2.2;
      }
      state.windForce += (state.windTarget - state.windForce) * dt * 1.6;

      state.bumpTimer -= dt;
      if (state.bumpTimer <= 0) {
        state.angVel += (Math.random() - 0.45) * 0.75;
        state.bumpTimer = 2.4 + Math.random() * 2.5;
        spawnSmoke(-b.wheelBase * 0.5, 0, 3, "rgba(148, 163, 184, 0.5)");
      }
    }

    // Ambient dust motes always drifting
    if (Math.random() < 0.15) spawnMote();
    // Subtle horizontal wind/speed lines when going fast
    if (state.hasLifted && state.speed > 300 && Math.random() < 0.12) {
      spawnWindLine(-b.wheelBase * 0.5, -b.wheelRadius - 8);
    }

    // Angular forces:
    // Below sweetCenter, gravity pulls front wheel down.
    // Past sweetCenter, gravity pulls bike backward toward loop-out!
    const gravSign = state.angle < b.sweetCenter ? -1 : 1;
    const gravFactor =
      state.angle < b.sweetCenter
        ? Math.cos(state.angle) * b.gravityTorque
        : Math.sin(state.angle - b.sweetCenter) * b.loopTorque * 1.35;

    let netTorque = gravSign * gravFactor + state.windForce;

    if (input.throttle) {
      // Slightly less leverage at very steep angles for realistic feel
      const leverage = Math.max(0.45, 1.0 - state.angle * 0.32);
      netTorque += b.throttlePower * leverage;
      if (!state.hasLifted && state.angle < 0.1) {
        spawnSmoke(0, 0, 1);
      }
    }
    if (input.brake) {
      netTorque -= b.brakePower;
    }

    state.angVel += netTorque * dt;
    state.angVel *= Math.exp(-b.damping * dt);
    state.angle += state.angVel * dt;

    // Ground floor clamp
    if (state.angle <= 0) {
      state.angle = 0;
      if (state.angVel < 0) state.angVel = 0;
    }

    // Track lift & fail conditions
    if (state.angle > 0.14) {
      if (!state.hasLifted) {
        state.hasLifted = true;
        startHint.classList.add("hidden");
        spawnSmoke(0, 0, 5);
      }
    }

    if (state.hasLifted) {
      if (state.angle <= 0.03) {
        state.dropTimer += dt;
        if (state.dropTimer >= 0.3) {
          endRun("FRONT WHEEL DROPPED!", "Keep the front tire off the asphalt!");
          return;
        }
      } else {
        state.dropTimer = 0;
        state.wheelieTime += dt;
        state.distance += (state.speed / 42) * dt;

        // Sweet spot multiplier
        const distFromSweet = Math.abs(state.angle - b.sweetCenter);
        if (distFromSweet <= b.sweetHalf * 0.48) {
          state.multiplier = 3;
          if (!state.inSweetSpot) {
            state.inSweetSpot = true;
            audio.playSweetSpotChime();
          }
        } else if (distFromSweet <= b.sweetHalf) {
          state.multiplier = 2;
          if (!state.inSweetSpot) {
            state.inSweetSpot = true;
            audio.playSweetSpotChime();
          }
        } else {
          state.multiplier = 1;
          state.inSweetSpot = false;
        }

        state.score += 120 * state.multiplier * dt;
      }
    }

    // Loop-out check
    if (state.angle >= b.loopAngle) {
      state.mode = "looping_out";
      state.loopOutTimer = 0.55;
      state.riderTumbleX = 0;
      state.riderTumbleY = 0;
      state.riderTumbleAng = 0;
      audio.stopLoop();
      audio.playFail();
      spawnSmoke(0, 0, 10, "rgba(251, 113, 133, 0.7)");
      spawnSparks(0, 0, 10);
      return;
    }

    audio.updateLoop(b, input.throttle, state.speed, true, dt);
  }

  // =========================================================================
  // Rendering
  // =========================================================================
  // Rendering — Golden Hour visual overhaul (physics untouched)
  // =========================================================================
  let wRender = canvas.clientWidth;

  function hashParallax(n) {
    n = (n >>> 0) * 1664525 + 1013904223;
    n ^= n >>> 16;
    return (n >>> 0) / 4294967296;
  }

  function drawHaze(y0, y1) {
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, "rgba(15, 20, 34, 0.5)");
    g.addColorStop(1, "rgba(15, 20, 34, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, y0, wRender, y1 - y0);
  }

  function layerParallax(wx, speed, spacing, size, drawFn) {
    const worldStart = wx * speed;
    let i0 = Math.floor((worldStart - size - wRender) / spacing);
    let i1 = Math.floor((worldStart + wRender + size) / spacing);
    for (let i = i0; i <= i1; i++) {
      const j = hashParallax(i);
      const wxPos = i * spacing + (j - 0.5) * spacing * 0.5;
      const sx = wxPos - worldStart;
      if (sx < -size || sx > wRender + size) continue;
      drawFn(i, sx, j);
    }
  }

  function drawCloud(x, y, scale, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
    ctx.beginPath();
    ctx.arc(30, 30, 28, 0, Math.PI * 2);
    ctx.arc(72, 22, 36, 0, Math.PI * 2);
    ctx.arc(114, 30, 26, 0, Math.PI * 2);
    ctx.arc(52, 46, 22, 0, Math.PI * 2);
    ctx.arc(94, 44, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawStreetlampPost(x, topY) {
    ctx.save();
    ctx.translate(x, topY);
    ctx.strokeStyle = "#6b7280";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -46);
    ctx.lineTo(-14, -46);
    ctx.stroke();
    ctx.fillStyle = "#9ca3af";
    ctx.fillRect(-16, -48, 4, 4);
    ctx.restore();
  }

  function drawStreetlampGlow(x, y) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, 70);
    g.addColorStop(0, "rgba(255, 224, 160, 0.28)");
    g.addColorStop(0.45, "rgba(255, 204, 120, 0.08)");
    g.addColorStop(1, "rgba(255, 204, 120, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, 70, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawContactShadow(x, y, angle) {
    const stretch = 1 + Math.min(angle / 40, 1.6);
    const alpha = Math.max(0.12, 0.5 - (angle / 60) * 0.4);
    const g = ctx.createRadialGradient(x, y + 2, 2, x, y + 2, 44 * stretch);
    g.addColorStop(0, "rgba(0, 0, 0, " + alpha + ")");
    g.addColorStop(0.5, "rgba(0, 0, 0, " + alpha * 0.35 + ")");
    g.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = g;
    ctx.save();
    ctx.translate(x, y + 4);
    ctx.rotate(-angle * 0.1);
    ctx.beginPath();
    ctx.ellipse(0, 0, 44 * stretch, 10 * stretch, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function render() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const roadY = h * 0.76;

    // 1. Sky: sunset / golden-hour gradient
    const sky = ctx.createLinearGradient(0, 0, 0, roadY);
    sky.addColorStop(0, "#1e1b4b");
    sky.addColorStop(0.42, "#5a189a");
    sky.addColorStop(0.72, "#ff7b25");
    sky.addColorStop(1, "#f5b942");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, roadY);

    // Sun (moves subtly with time)
    const t = performance.now() / 4000;
    const sunX = w * 0.72 + Math.sin(t) * 14;
    const sunY = roadY * 0.55 + Math.cos(t * 0.5) * 6;

    // Light rays
    ctx.save();
    ctx.globalAlpha = 0.16;
    ctx.strokeStyle = "#ffd166";
    ctx.lineWidth = 2;
    for (let a = -24; a <= 24; a += 6) {
      const ra = (a * Math.PI) / 180;
      const len = 300;
      ctx.beginPath();
      ctx.moveTo(sunX, sunY);
      ctx.lineTo(sunX + Math.sin(ra) * len, sunY - Math.cos(ra) * len);
      ctx.stroke();
    }
    ctx.restore();

    // Glowing sun
    ctx.save();
    ctx.globalAlpha = 0.95;
    ctx.translate(sunX, sunY);
    ctx.scale(1.2, 1.0);
    const sunGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, 52);
    sunGrad.addColorStop(0, "#fff7e6");
    sunGrad.addColorStop(0.3, "#ffd166");
    sunGrad.addColorStop(0.6, "#ef9522");
    sunGrad.addColorStop(1, "rgba(239,149,34,0)");
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Drifting clouds
    const cloudOffset = state.scrollX * 0.06;
    drawCloud(w * 0.12 - (cloudOffset * 0.25) % (w + 220) - 110, h * 0.22, 1.1, 0.82);
    drawCloud(w * 0.58 + (cloudOffset * 0.18) % (w + 280) - 150, h * 0.30, 0.9, 0.72);
    drawCloud(w * 0.86 - (cloudOffset * 0.3) % (w + 320) - 190, h * 0.16, 1.0, 0.62);

    // ---- 2. Parallax scenery (back to front) ----
    // Layer 1: distant hazy mountain silhouettes
    layerParallax(state.scrollX, 0.17, 360, 240, (i, sx, j) => {
      const mh = 55 + j * 90;
      const mw = 320 + j * 160;
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = "#1e1a30";
      ctx.beginPath();
      ctx.moveTo(sx, roadY - 18);
      ctx.lineTo(sx + mw * 0.35, roadY - 18 - mh);
      ctx.lineTo(sx + mw, roadY - 18);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 0.35;
      ctx.beginPath();
      ctx.moveTo(sx + mw * 0.2, roadY - 18);
      ctx.lineTo(sx + mw * 0.62, roadY - 18 - mh * 0.6);
      ctx.lineTo(sx + mw * 1.08, roadY - 18);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });
    drawHaze(roadY - 200, roadY - 30);

    // Layer 2: mid-ground city skyline with lit windows, billboards, water towers
    layerParallax(state.scrollX, 0.34, 250, 180, (i, sx, j) => {
      const bw = 52 + j * 72;
      const bh = 95 + j * 140;
      const x = sx;
      const g = ctx.createLinearGradient(x, roadY - 18 - bh, x, roadY - 18);
      g.addColorStop(0, "#161422");
      g.addColorStop(1, "#2a2738");
      ctx.fillStyle = g;
      ctx.fillRect(x, roadY - 18 - bh, bw, bh);
      // Lit windows
      ctx.fillStyle = "#ffe08a";
      const rows = Math.floor(bh / 14), cols = Math.floor(bw / 10);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (hashParallax(i * 131 + r * 37 + c) > 0.72) {
            ctx.fillRect(x + 6 + c * 10, roadY - 18 - bh + 6 + r * 14, 5, 8);
          }
        }
      }
      // Billboard
      if (j > 0.75) {
        ctx.fillStyle = "#ef4444";
        ctx.fillRect(x + bw - 10, roadY - 18 - bh + 30, 26, 16);
        ctx.fillStyle = "#22d3ee";
        ctx.fillRect(x + bw - 8, roadY - 18 - bh + 34, 10, 6);
      }
      // Water tower
      if (bh > 160 && j > 0.6) {
        ctx.fillStyle = "rgba(148,163,184,0.45)";
        ctx.beginPath();
        ctx.arc(x + bw * 0.55, roadY - 18 - bh + 12, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(148,163,184,0.35)";
        ctx.fillRect(x + bw * 0.55 - 2, roadY - 18 - bh + 21, 4, 6);
      }
    });
    drawHaze(roadY - 150, roadY - 10);

    // Layer 3: closer hills, trees, chain-link fences, streetlamps
    layerParallax(state.scrollX, 0.6, 130, 120, (i, sx, j) => {
      const type = i % 4;
      if (type === 0) {
        // Hill
        ctx.fillStyle = "#14532d";
        ctx.beginPath();
        ctx.arc(sx + 60, roadY - 18 + 40, 72 + j * 22, 0, Math.PI);
        ctx.fill();
      } else if (type === 1) {
        // Tree
        ctx.fillStyle = "#166534";
        ctx.beginPath();
        ctx.arc(sx + 20, roadY - 18 - 32 - j * 22, 24 + j * 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#374151";
        ctx.fillRect(sx + 16, roadY - 18 - 32 - j * 22, 8, 38 + j * 22);
      } else if (type === 2) {
        // Chain-link fence post
        ctx.strokeStyle = "rgba(99, 102, 241, 0.35)";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(sx + 10, roadY - 18);
        ctx.lineTo(sx + 10, roadY - 18 - 26);
        ctx.stroke();
        ctx.fillStyle = "rgba(99, 102, 241, 0.35)";
        ctx.fillRect(sx + 6, roadY - 18 - 3, 4, 3);
      } else {
        // Streetlamp
        drawStreetlampPost(sx + 14, roadY - 18);
        drawStreetlampGlow(sx - 4, roadY - 18);
      }
    });
    drawHaze(roadY - 90, roadY);

    // Layer 4: foreground guardrails, curbs, grass tufts, signs, cones
    layerParallax(state.scrollX, 0.9, 100, 100, (i, sx, j) => {
      const type = i % 5;
      if (type === 0) {
        // Guardrail post
        ctx.strokeStyle = "rgba(55, 65, 81, 0.8)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(sx + 12, roadY - 18);
        ctx.lineTo(sx + 12, roadY - 18 - 14);
        ctx.stroke();
        ctx.fillStyle = "#374151";
        ctx.fillRect(sx + 10, roadY - 18 - 16, 4, 2);
      } else if (type === 1) {
        // Curb / shoulder line
        ctx.strokeStyle = "rgba(255, 255, 255, 0.5)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sx, roadY - 18);
        ctx.lineTo(sx + 70, roadY - 18);
        ctx.stroke();
      } else if (type === 2) {
        // Grass tuft
        ctx.strokeStyle = "#16a34a";
        ctx.lineWidth = 2;
        for (let k = 0; k < 3; k++) {
          ctx.beginPath();
          ctx.moveTo(sx + k * 5 - 4, roadY - 18);
          ctx.lineTo(sx + k * 5 - 4 - Math.sin(k) * 6, roadY - 18 - (9 + j * 6));
          ctx.stroke();
        }
      } else if (type === 3) {
        // Road sign
        ctx.fillStyle = "#374151";
        ctx.fillRect(sx + 6, roadY - 18 - 22, 3, 22);
        ctx.fillStyle = "#fbbf24";
        ctx.beginPath();
        ctx.moveTo(sx + 2, roadY - 18 - 24);
        ctx.lineTo(sx + 10, roadY - 18 - 16);
        ctx.lineTo(sx + 2, roadY - 18 - 8);
        ctx.closePath();
        ctx.fill();
      } else {
        // Cone
        ctx.fillStyle = "#f59e0b";
        ctx.beginPath();
        ctx.moveTo(sx + 8, roadY - 18);
        ctx.lineTo(sx + 4, roadY - 18 - 14);
        ctx.lineTo(sx + 12, roadY - 18 - 14);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#fbbf24";
        ctx.fillRect(sx + 7, roadY - 18 - 14, 2, 3);
      }
    });

    // ---- 3. Road surface ----
    const roadGrad = ctx.createLinearGradient(0, roadY - 8, 0, h);
    roadGrad.addColorStop(0, "#2d2c36");
    roadGrad.addColorStop(1, "#1f2937");
    ctx.fillStyle = roadGrad;
    ctx.fillRect(0, roadY - 8, w, h - roadY + 8);

    // Asphalt grain/noise
    ctx.fillStyle = "rgba(255, 255, 255, 0.03)";
    for (let i = 0; i < w * 0.8; i++) {
      ctx.fillRect(Math.random() * w, roadY - 8 + Math.random() * (h - roadY + 8), Math.random() * 2 + 1, Math.random() * 2 + 1);
    }
    ctx.fillStyle = "rgba(0, 0, 0, 0.05)";
    for (let i = 0; i < w * 0.5; i++) {
      ctx.fillRect(Math.random() * w, roadY - 8 + Math.random() * (h - roadY + 8), Math.random() * 2 + 1, Math.random() * 2 + 1);
    }

    // Shoulder lines (white edges)
    ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
    ctx.lineWidth = 2.5;
    ctx.setLineDash([10, 14]);
    ctx.lineDashOffset = -(state.scrollX * 2.5);
    ctx.beginPath();
    ctx.moveTo(0, roadY - 8);
    ctx.lineTo(w, roadY - 8);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, roadY + 4);
    ctx.lineTo(w, roadY + 4);
    ctx.stroke();
    ctx.setLineDash([]);

    // Center lane stripes (dashed yellow)
    const dashStep = 110;
    const dashOffset = state.scrollX % dashStep;
    ctx.fillStyle = "#fbbf24";
    for (let x = -dashOffset; x < w + dashStep; x += dashStep) {
      ctx.fillRect(x, roadY - 2, 52, 6);
    }

    // ---- 4. Contact shadow under bike ----
    const b = state.bike;
    const rearAxleX = w * 0.32;
    const rearAxleY = roadY - b.wheelRadius;
    drawContactShadow(rearAxleX, rearAxleY, state.angle);

    // ---- 5. Bike & Rider ----
    ctx.save();
    ctx.translate(rearAxleX, rearAxleY);

    // Balance angle meter arc
    if (state.mode === "playing" || state.mode === "looping_out") {
      drawBalanceMeter(b, state.angle, state.inSweetSpot);
    }

    ctx.rotate(-state.angle);
    drawSelectedBikeAndRider(b, state.angle, state.mode === "looping_out");
    ctx.restore();

    // Sweet-spot golden glow on the bike
    if (state.mode === "playing" && state.inSweetSpot) {
      const pulse = 0.5 + 0.4 * Math.sin(performance.now() / 200);
      ctx.save();
      ctx.translate(rearAxleX, rearAxleY);
      ctx.rotate(-state.angle);
      ctx.fillStyle = "rgba(251, 191, 36, " + pulse * 0.25 + ")";
      ctx.beginPath();
      ctx.arc(0, 0, b.wheelBase + 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // ---- 6. Particles ----
    ctx.save();
    ctx.translate(rearAxleX, roadY);
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      if (p.kind === "spark") {
        ctx.fillStyle = "#fbbf24";
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === "wind") {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(p.x - p.size, p.y);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      } else if (p.kind === "mote") {
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    // Wind gust indicator
    if (state.mode === "playing" && Math.abs(state.windForce) > 0.35) {
      ctx.save();
      ctx.font = "700 13px system-ui, sans-serif";
      ctx.fillStyle = "rgba(125, 211, 252, 0.85)";
      ctx.fillText(
        state.windForce > 0 ? "💨 TAILWIND" : "💨 HEADWIND",
        rearAxleX - 42,
        roadY - 190
      );
      ctx.restore();
    }
  }

  function drawHills(w, roadY, offset, color, amp, step) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, roadY);
    const startIdx = Math.floor(offset / step) - 1;
    const count = Math.ceil(w / step) + 3;
    for (let i = 0; i <= count; i++) {
      const idx = startIdx + i;
      const sx = idx * step - offset;
      const sy = roadY - 30 - Math.abs(Math.sin(idx * 1.4)) * amp;
      ctx.lineTo(sx, sy);
    }
    ctx.lineTo(w, roadY);
    ctx.closePath();
    ctx.fill();
  }

  function drawSkyline(w, roadY, offset, color) {
    ctx.fillStyle = color;
    const step = 64;
    const startIdx = Math.floor(offset / step) - 1;
    const count = Math.ceil(w / step) + 3;
    for (let i = 0; i <= count; i++) {
      const idx = startIdx + i;
      const bx = idx * step - offset;
      const bh = 36 + ((Math.abs(idx * 37) % 5) * 18);
      ctx.fillRect(bx, roadY - bh, step - 6, bh);
    }
  }

  function drawBalanceMeter(b, angle, inSweetSpot) {
    const r = b.wheelBase + 34;
    ctx.lineWidth = 7;
    ctx.lineCap = "round";

    // Background arc (0 to loopAngle)
    ctx.strokeStyle = "rgba(148, 163, 184, 0.25)";
    ctx.beginPath();
    ctx.arc(0, 0, r, -b.loopAngle, 0);
    ctx.stroke();

    // Sweet spot zone
    const sweetStart = -(b.sweetCenter + b.sweetHalf);
    const sweetEnd = -(b.sweetCenter - b.sweetHalf);
    ctx.strokeStyle = inSweetSpot ? "rgba(251, 191, 36, 0.95)" : "rgba(52, 211, 153, 0.75)";
    ctx.beginPath();
    ctx.arc(0, 0, r, sweetStart, sweetEnd);
    ctx.stroke();

    // Danger loop-out zone
    ctx.strokeStyle = "rgba(251, 113, 133, 0.85)";
    ctx.beginPath();
    ctx.arc(0, 0, r, -b.loopAngle, sweetStart);
    ctx.stroke();

    // Current angle needle dot
    const nx = Math.cos(-angle) * r;
    const ny = Math.sin(-angle) * r;
    const glow = inSweetSpot ? 10 : 0;
    ctx.shadowColor = inSweetSpot ? "#fbbf24" : "transparent";
    ctx.shadowBlur = glow;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(nx, ny, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  function drawWheel(x, y, radius, tireWidth, rimColor, bike, front) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(state.wheelRot);

    // Tire
    ctx.strokeStyle = "#090d16";
    ctx.lineWidth = tireWidth;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#0a0a0a";
    ctx.beginPath();
    ctx.arc(0, 0, radius - tireWidth * 0.6, 0, Math.PI * 2);
    ctx.fill();

    // Rim with metallic gradient
    const rimGrad = ctx.createRadialGradient(-radius * 0.22, -radius * 0.22, 0, 0, 0, radius * 0.62);
    rimGrad.addColorStop(0, "#b9c0cc");
    rimGrad.addColorStop(0.5, "#6e7682");
    rimGrad.addColorStop(1, "#2c313a");
    ctx.fillStyle = rimGrad;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.62, 0, Math.PI * 2);
    ctx.fill();

    // Spokes (spinning)
    ctx.strokeStyle = "#4b5563";
    ctx.lineWidth = 1.4;
    const spokes = front ? 16 : 12;
    for (let s = 0; s < spokes; s++) {
      const a = (s / spokes) * Math.PI * 2 + state.wheelRot * 0.5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * radius * 0.58, Math.sin(a) * radius * 0.58);
      ctx.stroke();
    }

    // Disc brake rotor
    ctx.strokeStyle = "#9ca3af";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.44, 0, Math.PI * 2);
    ctx.stroke();
    for (let s = 0; s < 8; s++) {
      const a = (s / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * radius * 0.34, Math.sin(a) * radius * 0.34);
      ctx.lineTo(Math.cos(a) * radius * 0.42, Math.sin(a) * radius * 0.42);
      ctx.stroke();
    }

    // Brake caliper
    if (bike) {
      ctx.fillStyle = bike.frameColor;
      ctx.beginPath();
      ctx.arc(radius * 0.46, 0, radius * 0.16, 0, Math.PI * 2);
      ctx.fill();
    }

    // Hub
    const hubGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, radius * 0.18);
    hubGrad.addColorStop(0, "#e5e7eb");
    hubGrad.addColorStop(1, "#9ca3af");
    ctx.fillStyle = hubGrad;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.18, 0, Math.PI * 2);
    ctx.fill();

    // Specular shine on rim
    ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.5, Math.PI * 1.55 + state.wheelRot, Math.PI * 1.95 + state.wheelRot);
    ctx.stroke();

    ctx.restore();
  }


  function drawSelectedBikeAndRider(b, angle, isLoopingOut) {
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // ---- Frame with metallic gradient ----
    const frameGrad = ctx.createLinearGradient(-20, -40, 60, 10);
    frameGrad.addColorStop(0, b.frameColor);
    frameGrad.addColorStop(0.5, "#ffffff");
    frameGrad.addColorStop(1, b.frameColor);

    if (b.id === "bmx") {
      ctx.strokeStyle = frameGrad;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(20, -24);
      ctx.lineTo(44, -26);
      ctx.lineTo(wb, 0);
      ctx.moveTo(20, -24);
      ctx.lineTo(24, -2);
      ctx.lineTo(0, 0);
      ctx.moveTo(24, -2);
      ctx.lineTo(44, -26);
      ctx.stroke();
      // Chain (BMX)
      ctx.strokeStyle = "#374151";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-4, 4);
      ctx.lineTo(24, 2);
      ctx.stroke();
      // High-rise BMX bars
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(44, -26);
      ctx.lineTo(40, -44);
      ctx.lineTo(46, -44);
      ctx.stroke();
      // Specular shine on frame
      ctx.strokeStyle = "rgba(255,255,255,0.35)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(8, -8);
      ctx.lineTo(32, -12);
      ctx.stroke();
    } else if (b.id === "mtb") {
      ctx.strokeStyle = frameGrad;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(26, -28);
      ctx.lineTo(58, -32);
      ctx.lineTo(wb, 0);
      ctx.moveTo(26, -28);
      ctx.lineTo(32, -2);
      ctx.lineTo(0, 0);
      ctx.moveTo(32, -2);
      ctx.lineTo(58, -32);
      ctx.stroke();
      // Suspension springs (front fork)
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 1.6;
      for (let k = 0; k < 4; k++) {
        const t = k / 3;
        ctx.beginPath();
        ctx.moveTo(58 + Math.sin(t * Math.PI) * 3, -32 + t * 14);
        ctx.lineTo(58 - Math.sin(t * Math.PI) * 3, -32 + t * 14 + 4);
        ctx.stroke();
      }
      // Chain
      ctx.strokeStyle = "#374151";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-4, 4);
      ctx.lineTo(28, 2);
      ctx.stroke();
      // Bars
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(58, -32);
      ctx.lineTo(54, -44);
      ctx.lineTo(62, -45);
      ctx.stroke();
      // Specular shine
      ctx.strokeStyle = "rgba(255,255,255,0.35)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(10, -10);
      ctx.lineTo(36, -14);
      ctx.stroke();
    } else if (b.id === "surron") {
      // Central battery block
      ctx.fillStyle = "#e5e7eb";
      ctx.fillRect(24, -28, 20, 10);
      ctx.strokeStyle = "#9ca3af";
      ctx.strokeRect(24, -28, 20, 10);
      ctx.fillStyle = "#111827";
      ctx.fillRect(28, -26, 4, 4);
      // Frame
      ctx.strokeStyle = frameGrad;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(28, -28);
      ctx.lineTo(60, -34);
      ctx.lineTo(wb, 0);
      ctx.stroke();
      // Suspension springs
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 1.6;
      for (let k = 0; k < 4; k++) {
        const t = k / 3;
        ctx.beginPath();
        ctx.moveTo(60 + Math.sin(t * Math.PI) * 3, -34 + t * 16);
        ctx.lineTo(60 - Math.sin(t * Math.PI) * 3, -34 + t * 16 + 4);
        ctx.stroke();
      }
      // Chain
      ctx.strokeStyle = "#374151";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-4, 4);
      ctx.lineTo(26, 2);
      ctx.stroke();
      // Seat
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(14, -30);
      ctx.lineTo(42, -32);
      ctx.stroke();
      // Bars
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(60, -34);
      ctx.lineTo(55, -48);
      ctx.stroke();
      // Specular shine
      ctx.strokeStyle = "rgba(255,255,255,0.35)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(8, -12);
      ctx.lineTo(34, -16);
      ctx.stroke();
    } else if (b.id === "dirtbike") {
      // Engine block
      ctx.fillStyle = "#334155";
      ctx.fillRect(26, -22, 22, 16);
      // Exhaust pipe
      ctx.strokeStyle = "#4b5563";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-8, 6);
      ctx.lineTo(-28, 6);
      ctx.lineTo(-32, 10);
      ctx.stroke();
      ctx.fillStyle = "#9ca3af";
      ctx.fillRect(-34, 8, 4, 6);
      // Frame
      ctx.strokeStyle = frameGrad;
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(30, -30);
      ctx.lineTo(66, -36);
      ctx.lineTo(wb, 0);
      ctx.stroke();
      // Suspension springs
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 1.6;
      for (let k = 0; k < 4; k++) {
        const t = k / 3;
        ctx.beginPath();
        ctx.moveTo(66 + Math.sin(t * Math.PI) * 3, -36 + t * 18);
        ctx.lineTo(66 - Math.sin(t * Math.PI) * 3, -36 + t * 18 + 4);
        ctx.stroke();
      }
      // Chain
      ctx.strokeStyle = "#374151";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-4, 4);
      ctx.lineTo(30, 2);
      ctx.stroke();
      // High front fender
      ctx.strokeStyle = b.accentColor;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(66, -28);
      ctx.quadraticCurveTo(82, -32, 92, -22);
      ctx.stroke();
      // Seat
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(12, -32);
      ctx.lineTo(48, -34);
      ctx.stroke();
      // Specular shine
      ctx.strokeStyle = "rgba(255,255,255,0.35)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(8, -14);
      ctx.lineTo(38, -18);
      ctx.stroke();
    } else {
      // Sportbike aerodynamic fairing
      ctx.fillStyle = frameGrad;
      ctx.beginPath();
      ctx.moveTo(16, -28);
      ctx.lineTo(72, -36);
      ctx.lineTo(86, -16);
      ctx.lineTo(40, -6);
      ctx.closePath();
      ctx.fill();
      // Exhaust pipe
      ctx.strokeStyle = "#4b5563";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-8, 6);
      ctx.lineTo(-28, 6);
      ctx.lineTo(-32, 10);
      ctx.stroke();
      ctx.fillStyle = "#9ca3af";
      ctx.fillRect(-34, 8, 4, 6);
      // Swingarm & front fork
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(34, -10);
      ctx.moveTo(68, -32);
      ctx.lineTo(wb, 0);
      ctx.stroke();
      // Suspension springs
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 1.6;
      for (let k = 0; k < 4; k++) {
        const t = k / 3;
        ctx.beginPath();
        ctx.moveTo(68 + Math.sin(t * Math.PI) * 3, -32 + t * 14);
        ctx.lineTo(68 - Math.sin(t * Math.PI) * 3, -32 + t * 14 + 4);
        ctx.stroke();
      }
      // Chain
      ctx.strokeStyle = "#374151";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-4, 4);
      ctx.lineTo(30, 2);
      ctx.stroke();
      // Specular shine on fairing
      ctx.strokeStyle = "rgba(255,255,255,0.4)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(24, -30);
      ctx.lineTo(56, -34);
      ctx.stroke();
    }

    // Custom Rider (Always Black Dirtbike Helmet + Red Goggles)
    ctx.save();
    if (isLoopingOut) {
      ctx.translate(state.riderTumbleX, state.riderTumbleY);
      ctx.rotate(state.riderTumbleAng);
    }

    // Smooth lean with bike angle — natural arm/leg bending
    const lean = Math.min(1, Math.max(0, angle / 0.9));
    const leanOffset = Math.sin(angle) * 6;
    const hipX = isMoto ? 26 - leanOffset : 22 - leanOffset;
    const hipY = isMoto ? -34 : -30;
    const shoulderX = hipX + 10 - leanOffset * 0.5;
    const shoulderY = hipY - 24;
    const handX = isMoto ? 58 : 48;
    const handY = isMoto ? -46 : -44;

    // Legs with knee bend reacting to angle
    const kneeBend = lean * 8;
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.moveTo(hipX, hipY);
    ctx.lineTo(hipX + 10 - kneeBend, hipY + 14);
    ctx.lineTo(hipX + 4 - kneeBend * 0.5, -6);
    ctx.stroke();
    // Second leg
    ctx.beginPath();
    ctx.moveTo(hipX + 2, hipY + 1);
    ctx.lineTo(hipX + 12 - kneeBend, hipY + 15);
    ctx.lineTo(hipX + 6 - kneeBend * 0.5, -5);
    ctx.stroke();

    // Jacket / Torso with shaded clothing folds
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 8.5;
    ctx.beginPath();
    ctx.moveTo(hipX, hipY);
    ctx.lineTo(shoulderX, shoulderY);
    ctx.stroke();
    // Shaded fold highlight
    ctx.strokeStyle = "rgba(255,255,255,0.12)";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(hipX + 2, hipY + 6);
    ctx.lineTo(shoulderX + 2, shoulderY + 6);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(hipX - 2, hipY + 12);
    ctx.lineTo(shoulderX - 2, shoulderY + 12);
    ctx.stroke();

    // Arms reaching handlebars with elbow bend
    const elbowBend = lean * 4;
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(shoulderX, shoulderY);
    ctx.lineTo(shoulderX + 12 - elbowBend, shoulderY - 6);
    ctx.lineTo(handX, handY);
    ctx.stroke();

    // Black Dirtbike Helmet with glossy highlight
    const headX = shoulderX + 4;
    const headY = shoulderY - 13;
    // Helmet base
    ctx.fillStyle = "#090a0f";
    ctx.beginPath();
    ctx.arc(headX, headY, 11, 0, Math.PI * 2);
    ctx.fill();
    // Glossy helmet highlight
    const helmGrad = ctx.createRadialGradient(headX - 3, headY - 4, 1, headX, headY, 11);
    helmGrad.addColorStop(0, "rgba(255,255,255,0.7)");
    helmGrad.addColorStop(0.4, "rgba(255,255,255,0.1)");
    helmGrad.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = helmGrad;
    ctx.beginPath();
    ctx.arc(headX - 3, headY - 4, 11, 0, Math.PI * 2);
    ctx.fill();
    // Helmet rim
    ctx.strokeStyle = "#374151";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(headX, headY, 11, 0, Math.PI);
    ctx.stroke();

    // Dirtbike Helmet Peak / Visor & Chin Guard
    ctx.fillStyle = "#18181b";
    ctx.beginPath();
    ctx.moveTo(headX + 2, headY - 9);
    ctx.lineTo(headX + 16, headY - 11);
    ctx.lineTo(headX + 11, headY - 5);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#090a0f";
    ctx.beginPath();
    ctx.moveTo(headX + 4, headY + 2);
    ctx.lineTo(headX + 14, headY + 4);
    ctx.lineTo(headX + 10, headY + 10);
    ctx.lineTo(headX + 2, headY + 9);
    ctx.closePath();
    ctx.fill();

    // Red Goggles with reflective tint
    ctx.fillStyle = "#ef4444";
    ctx.beginPath();
    ctx.ellipse(headX, headY - 2, 8.5, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Reflective tint / glare
    ctx.fillStyle = "rgba(255,255,255,0.5)";
    ctx.beginPath();
    ctx.ellipse(headX - 1.5, headY - 3, 3, 1.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#111827";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(headX, headY - 2, 8.5, 5, 0, 0, Math.PI * 2);
    ctx.stroke();
    // Goggle strap
    ctx.beginPath();
    ctx.moveTo(headX - 9, headY - 2);
    ctx.lineTo(headX + 4, headY - 2);
    ctx.stroke();

    ctx.restore();
  }

  // =========================================================================
  // HUD & Loop
  // =========================================================================
  function updateHUD() {
    hudScore.textContent = Math.floor(state.score);
    hudMult.textContent = `${state.multiplier}x`;
    hudMult.style.color =
      state.multiplier === 3 ? "#34d399" : state.multiplier === 2 ? "#22d3ee" : "#9aa3b8";
    if (state.inSweetSpot) hudMult.classList.add("in-sweet");
    else hudMult.classList.remove("in-sweet");
    hudDist.textContent = `${Math.floor(state.distance)}m`;
    hudTime.textContent = `${state.wheelieTime.toFixed(1)}s`;
    hudBest.textContent = Math.max(bestScore, Math.floor(state.score));
  }

  let lastTime = performance.now();
  let accumulator = 0;

  function loop(now) {
    const frameDt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;

    if (state.mode === "playing" || state.mode === "looping_out") {
      accumulator += frameDt;
      while (accumulator >= FIXED_DT) {
        stepPhysics(FIXED_DT);
        accumulator -= FIXED_DT;
      }
      updateHUD();
    }

    render();
    requestAnimationFrame(loop);
  }

  // Boot
  btnMute.textContent = audio.muted ? "🔇" : "🔊";
  renderBikeSelect();
  requestAnimationFrame(loop);
})();
