/**
 * Ridge Runner — Core Game Engine, 2D Suspension Physics, Tricks & Renderer
 *
 * Physics & Timing:
 * - Fixed timestep (120 Hz) accumulator inside requestAnimationFrame so behavior
 *   is identical on 60 Hz, 120 Hz, and 144 Hz displays.
 */

(() => {
  "use strict";

  // =========================================================================
  // Tunable Constants
  // =========================================================================
  const FIXED_DT = 1 / 120;
  const WHEEL_BASE = 54;
  const WHEEL_RADIUS = 13.5;
  const SUSP_REST = 11;
  const SUSP_STIFFNESS = 520;
  const SUSP_DAMPING = 28;
  const BUNNY_HOP_IMPULSE = 395;
  const AIR_TORQUE = 12.5;
  const GROUND_WHEELIE_TORQUE = 7.2;
  const MAX_ANG_VEL = 7.5;

  const STORAGE_KEY = "ridgeRunnerSaveV1";

  // =========================================================================
  // Garage Cosmetics Catalog
  // =========================================================================
  const GARAGE_CATALOG = {
    frames: [
      { id: "cobalt", name: "Cobalt Blue", color: "#38bdf8", cost: 0 },
      { id: "lime", name: "Neon Lime", color: "#a3e635", cost: 5 },
      { id: "sunset", name: "Sunset Orange", color: "#fb923c", cost: 10 },
      { id: "violet", name: "Cyber Violet", color: "#a78bfa", cost: 15 },
      { id: "gold", name: "Gold Rush", color: "#fbbf24", cost: 25 },
    ],
    trails: [
      { id: "classic", name: "Classic Dust", color: "#cbd5e1", cost: 0 },
      { id: "ice", name: "Ice Crystals", color: "#7dd3fc", cost: 8 },
      { id: "fire", name: "Fire Sparks", color: "#f97316", cost: 15 },
      { id: "rainbow", name: "Rainbow Neon", color: "linear-gradient(135deg,#f43f5e,#fbbf24,#34d399,#38bdf8)", cost: 25 },
    ],
    helmets: [
      { id: "teal", name: "Trail Teal", color: "#2dd4bf", cost: 0 },
      { id: "crimson", name: "Crimson Aero", color: "#fb7185", cost: 8 },
      { id: "champ", name: "Champion Gold", color: "#fde047", cost: 18 },
    ],
  };

  // =========================================================================
  // Save Data Management
  // =========================================================================
  function loadSave() {
    const defaults = {
      coins: 0,
      levels: {},
      unlocked: {
        frames: ["cobalt"],
        trails: ["classic"],
        helmets: ["teal"],
      },
      equipped: {
        frame: "cobalt",
        trail: "classic",
        helmet: "teal",
      },
    };
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw);
      return {
        ...defaults,
        ...parsed,
        unlocked: { ...defaults.unlocked, ...(parsed.unlocked || {}) },
        equipped: { ...defaults.equipped, ...(parsed.equipped || {}) },
      };
    } catch {
      return defaults;
    }
  }

  function persistSave() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(saveData));
    } catch {
      // Ignore storage quota errors
    }
  }

  const saveData = loadSave();
  const sfx = new SoundFX();

  // =========================================================================
  // DOM References
  // =========================================================================
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

  const hudLevelName = document.getElementById("hud-level-name");
  const hudProgressFill = document.getElementById("hud-progress-fill");
  const hudProgressPct = document.getElementById("hud-progress-pct");
  const hudScore = document.getElementById("hud-score");
  const hudCombo = document.getElementById("hud-combo");
  const hudTime = document.getElementById("hud-time");
  const hudCoins = document.getElementById("hud-coins");

  const btnMute = document.getElementById("btn-mute");
  const btnRestart = document.getElementById("btn-restart");
  const btnPause = document.getElementById("btn-pause");

  const wipeoutBanner = document.getElementById("wipeout-banner");
  const wipeoutSub = document.getElementById("wipeout-sub");

  const screenLevels = document.getElementById("screen-levels");
  const levelsGrid = document.getElementById("levels-grid");
  const menuCoinBank = document.querySelector("#menu-coin-bank span");

  const screenGarage = document.getElementById("screen-garage");
  const garageSections = document.getElementById("garage-sections");
  const garageCoinBank = document.querySelector("#garage-coin-bank span");

  const screenPause = document.getElementById("screen-pause");
  const pauseLevelName = document.getElementById("pause-level-name");

  const screenFinish = document.getElementById("screen-finish");

  // =========================================================================
  // Input State
  // =========================================================================
  const keys = {
    gas: false,
    brake: false,
    leanBack: false,
    leanFwd: false,
    jump: false,
  };
  let jumpPressedEdge = false;

  const KEY_MAP = {
    KeyW: "gas",
    ArrowUp: "gas",
    KeyS: "brake",
    ArrowDown: "brake",
    KeyA: "leanBack",
    ArrowLeft: "leanBack",
    KeyD: "leanFwd",
    ArrowRight: "leanFwd",
    Space: "jump",
  };

  window.addEventListener("keydown", (e) => {
    sfx.init();
    if (e.code === "KeyR" && gameState.mode === "playing") {
      e.preventDefault();
      startLevel(gameState.levelIndex);
      return;
    }
    if ((e.code === "Escape" || e.code === "KeyP") && (gameState.mode === "playing" || gameState.mode === "paused")) {
      e.preventDefault();
      togglePause();
      return;
    }
    if (e.code === "KeyM") {
      toggleMute();
      return;
    }

    const mapped = KEY_MAP[e.code];
    if (mapped) {
      e.preventDefault();
      if (mapped === "jump" && !keys.jump) {
        jumpPressedEdge = true;
      }
      keys[mapped] = true;
    }
  });

  window.addEventListener("keyup", (e) => {
    const mapped = KEY_MAP[e.code];
    if (mapped) {
      keys[mapped] = false;
    }
  });

  // Touch Controls
  document.querySelectorAll(".touch-btn").forEach((btn) => {
    const action = btn.dataset.key;
    const onDown = (e) => {
      e.preventDefault();
      sfx.init();
      btn.classList.add("active");
      if (action === "jump" && !keys.jump) {
        jumpPressedEdge = true;
      }
      keys[action] = true;
    };
    const onUp = (e) => {
      e.preventDefault();
      btn.classList.remove("active");
      keys[action] = false;
    };
    btn.addEventListener("pointerdown", onDown);
    btn.addEventListener("pointerup", onUp);
    btn.addEventListener("pointercancel", onUp);
    btn.addEventListener("pointerleave", onUp);
  });

  // =========================================================================
  // Game State
  // =========================================================================
  const gameState = {
    mode: "menu", // 'menu' | 'playing' | 'paused' | 'wipeout' | 'finished'
    levelIndex: 0,
    level: LEVELS[0],
    score: 0,
    unbankedCombo: 0,
    comboMultiplier: 1,
    airtime: 0,
    bestAirtime: 0,
    airRotation: 0,
    flipsThisAir: 0,
    totalFlipsLanded: 0,
    wheelieTime: 0,
    elapsedTime: 0,
    coinsCollected: 0,
    collectedCoinIndices: new Set(),
    checkpointX: 140,
    wipeoutTimer: 0,
    cleanFlashTimer: 0,
    shakeTimer: 0,
    shakeMag: 0,
    coyoteTimer: 0,
    jumpCooldown: 0,
    particles: [],
    floatingTexts: [],
    ragdoll: null,
  };

  const bike = {
    x: 140,
    y: 280,
    vx: 0,
    vy: 0,
    angle: 0,
    angVel: 0,
    wheelAngle: 0,
    rearComp: 0,
    frontComp: 0,
    rearGrounded: false,
    frontGrounded: false,
    wasAirborne: false,
  };

  const camera = {
    x: 0,
    y: 0,
    zoom: 1,
  };

  // =========================================================================
  // Resize Handling
  // =========================================================================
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
  // UI & Menu Builders
  // =========================================================================
  function formatTime(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s < 10 ? "0" : ""}${s.toFixed(1)}`;
  }

  function updateMuteIcon() {
    btnMute.textContent = sfx.muted ? "🔇" : "🔊";
  }

  function toggleMute() {
    sfx.toggleMute();
    updateMuteIcon();
  }

  function renderLevelSelect() {
    menuCoinBank.textContent = saveData.coins;
    levelsGrid.innerHTML = "";

    LEVELS.forEach((lvl, idx) => {
      const record = saveData.levels[lvl.id] || { stars: 0, bestScore: 0, bestTime: null };
      const starStr = "★".repeat(record.stars) + "☆".repeat(3 - record.stars);

      const card = document.createElement("button");
      card.className = "level-card";
      card.innerHTML = `
        <div class="level-swatch" style="background: ${lvl.theme.swatch}"></div>
        <div class="level-card-top">
          <span class="level-diff">${lvl.difficulty}</span>
          <span class="level-stars">${starStr}</span>
        </div>
        <div class="level-name">${idx + 1}. ${lvl.name}</div>
        <div class="level-desc">${lvl.description}</div>
        <div class="level-records">
          <span>Best: ${record.bestScore}</span>
          <span>Time: ${record.bestTime ? formatTime(record.bestTime) : "--"}</span>
        </div>
      `;
      card.addEventListener("click", () => {
        sfx.init();
        startLevel(idx);
      });
      levelsGrid.appendChild(card);
    });
  }

  function renderGarage() {
    garageCoinBank.textContent = saveData.coins;
    garageSections.innerHTML = "";

    const categories = [
      { key: "frames", equipKey: "frame", title: "Bike Frame Color" },
      { key: "trails", equipKey: "trail", title: "Tire Trail Effect" },
      { key: "helmets", equipKey: "helmet", title: "Rider Helmet" },
    ];

    categories.forEach((cat) => {
      const section = document.createElement("div");
      section.innerHTML = `<div class="garage-group-title">${cat.title}</div>`;
      const grid = document.createElement("div");
      grid.className = "garage-items";

      GARAGE_CATALOG[cat.key].forEach((item) => {
        const unlocked = saveData.unlocked[cat.key].includes(item.id);
        const equipped = saveData.equipped[cat.equipKey] === item.id;

        const btn = document.createElement("button");
        btn.className = `garage-item ${equipped ? "equipped" : ""}`;
        btn.innerHTML = `
          <div class="garage-swatch" style="background: ${item.color}"></div>
          <div class="garage-item-name">${item.name}</div>
          <div class="garage-item-status">
            ${equipped ? "Equipped" : unlocked ? "Equip" : `🪙 ${item.cost}`}
          </div>
        `;
        btn.addEventListener("click", () => {
          sfx.init();
          if (unlocked) {
            saveData.equipped[cat.equipKey] = item.id;
            persistSave();
            renderGarage();
          } else if (saveData.coins >= item.cost) {
            saveData.coins -= item.cost;
            saveData.unlocked[cat.key].push(item.id);
            saveData.equipped[cat.equipKey] = item.id;
            sfx.playCoin();
            persistSave();
            renderGarage();
            menuCoinBank.textContent = saveData.coins;
          }
        });
        grid.appendChild(btn);
      });

      section.appendChild(grid);
      garageSections.appendChild(section);
    });
  }

  // Button Bindings
  btnMute.addEventListener("click", () => {
    sfx.init();
    toggleMute();
  });
  btnRestart.addEventListener("click", () => {
    sfx.init();
    if (gameState.mode !== "menu") {
      startLevel(gameState.levelIndex);
    }
  });
  btnPause.addEventListener("click", () => {
    sfx.init();
    if (gameState.mode === "playing" || gameState.mode === "paused") {
      togglePause();
    }
  });

  document.getElementById("btn-open-garage").addEventListener("click", () => {
    screenLevels.classList.add("hidden");
    renderGarage();
    screenGarage.classList.remove("hidden");
  });
  document.getElementById("btn-close-garage").addEventListener("click", () => {
    screenGarage.classList.add("hidden");
    renderLevelSelect();
    screenLevels.classList.remove("hidden");
  });

  document.getElementById("btn-resume").addEventListener("click", togglePause);
  document.getElementById("btn-pause-restart").addEventListener("click", () => {
    screenPause.classList.add("hidden");
    startLevel(gameState.levelIndex);
  });
  document.getElementById("btn-pause-levels").addEventListener("click", () => {
    screenPause.classList.add("hidden");
    openMenu();
  });

  document.getElementById("btn-finish-levels").addEventListener("click", () => {
    screenFinish.classList.add("hidden");
    openMenu();
  });
  document.getElementById("btn-finish-replay").addEventListener("click", () => {
    screenFinish.classList.add("hidden");
    startLevel(gameState.levelIndex);
  });
  document.getElementById("btn-finish-next").addEventListener("click", () => {
    screenFinish.classList.add("hidden");
    const nextIdx = (gameState.levelIndex + 1) % LEVELS.length;
    startLevel(nextIdx);
  });

  function openMenu() {
    gameState.mode = "menu";
    sfx.stopLoops();
    wipeoutBanner.classList.add("hidden");
    renderLevelSelect();
    screenLevels.classList.remove("hidden");
  }

  function togglePause() {
    if (gameState.mode === "playing") {
      gameState.mode = "paused";
      sfx.stopLoops();
      pauseLevelName.textContent = gameState.level.name;
      screenPause.classList.remove("hidden");
    } else if (gameState.mode === "paused") {
      gameState.mode = "playing";
      screenPause.classList.add("hidden");
    }
  }

  // =========================================================================
  // Level Lifecycle & Respawn
  // =========================================================================
  function spawnBikeAt(x) {
    const terrain = getTerrainAt(gameState.level, x);
    bike.x = x;
    bike.y = terrain.y - WHEEL_RADIUS - 24;
    bike.vx = 0;
    bike.vy = 0;
    bike.angle = terrain.slope;
    bike.angVel = 0;
    bike.rearComp = 0;
    bike.frontComp = 0;
    bike.rearGrounded = false;
    bike.frontGrounded = false;
    bike.wasAirborne = false;
    gameState.airtime = 0;
    gameState.airRotation = 0;
    gameState.flipsThisAir = 0;
    gameState.unbankedCombo = 0;
    gameState.comboMultiplier = 1;
    gameState.ragdoll = null;
  }

  function startLevel(index) {
    gameState.levelIndex = index;
    gameState.level = LEVELS[index];
    gameState.mode = "playing";
    gameState.score = 0;
    gameState.unbankedCombo = 0;
    gameState.comboMultiplier = 1;
    gameState.airtime = 0;
    gameState.bestAirtime = 0;
    gameState.airRotation = 0;
    gameState.flipsThisAir = 0;
    gameState.totalFlipsLanded = 0;
    gameState.wheelieTime = 0;
    gameState.elapsedTime = 0;
    gameState.coinsCollected = 0;
    gameState.collectedCoinIndices.clear();
    gameState.checkpointX = 140;
    gameState.wipeoutTimer = 0;
    gameState.cleanFlashTimer = 0;
    gameState.shakeTimer = 0;
    gameState.particles = [];
    gameState.floatingTexts = [];

    spawnBikeAt(140);
    camera.x = bike.x + 150;
    camera.y = bike.y - 40;
    camera.zoom = 1;

    hudLevelName.textContent = gameState.level.name;
    screenLevels.classList.add("hidden");
    screenPause.classList.add("hidden");
    screenFinish.classList.add("hidden");
    wipeoutBanner.classList.add("hidden");
    updateHUD();
  }

  // =========================================================================
  // Helpers: Particles & Floating Text
  // =========================================================================
  function spawnParticles(x, y, count, color, speed = 160, size = 4, life = 0.45) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.35 + Math.random() * 0.75);
      gameState.particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - 40,
        size: size * (0.6 + Math.random() * 0.7),
        color,
        life,
        maxLife: life,
      });
    }
  }

  function addFloatingText(x, y, text, color = "#fde047", scale = 1) {
    gameState.floatingTexts.push({
      x,
      y,
      text,
      color,
      scale,
      life: 1.15,
      maxLife: 1.15,
    });
  }

  function getTrailColor() {
    const id = saveData.equipped.trail;
    if (id === "rainbow") {
      const hue = (performance.now() * 0.25) % 360;
      return `hsl(${hue}, 90%, 60%)`;
    }
    const found = GARAGE_CATALOG.trails.find((t) => t.id === id);
    return found ? found.color : gameState.level.theme.particleColor;
  }

  function getFrameColor() {
    const found = GARAGE_CATALOG.frames.find((f) => f.id === saveData.equipped.frame);
    return found ? found.color : "#38bdf8";
  }

  function getHelmetColor() {
    const found = GARAGE_CATALOG.helmets.find((h) => h.id === saveData.equipped.helmet);
    return found ? found.color : "#2dd4bf";
  }

  // =========================================================================
  // Physics Step (Fixed 120 Hz)
  // =========================================================================
  function triggerWipeout(reason = "Respawning...") {
    if (gameState.mode !== "playing") return;
    gameState.mode = "wipeout";
    gameState.wipeoutTimer = 1.05;
    gameState.unbankedCombo = 0;
    gameState.comboMultiplier = 1;
    gameState.airtime = 0;
    gameState.shakeTimer = 0.28;
    gameState.shakeMag = 10;

    sfx.playWipeout();
    sfx.stopLoops();

    spawnParticles(bike.x, bike.y, 22, "#fb7185", 260, 5, 0.65);
    spawnParticles(bike.x, bike.y, 14, "#fde047", 220, 4, 0.55);

    gameState.ragdoll = {
      x: bike.x,
      y: bike.y - 20,
      vx: bike.vx * 0.65 + (Math.random() - 0.5) * 120,
      vy: -240,
      angle: bike.angle,
      angVel: (Math.random() > 0.5 ? 1 : -1) * 9,
    };

    wipeoutSub.textContent = reason;
    wipeoutBanner.classList.remove("hidden");
  }

  function finishLevel() {
    gameState.mode = "finished";
    sfx.stopLoops();
    sfx.playFinish();

    // Bank any remaining combo
    if (gameState.unbankedCombo > 0) {
      gameState.score += Math.round(gameState.unbankedCombo * gameState.comboMultiplier);
      gameState.unbankedCombo = 0;
    }

    const lvl = gameState.level;
    let stars = 1;
    if (gameState.score >= lvl.starThresholds[2]) stars = 3;
    else if (gameState.score >= lvl.starThresholds[1]) stars = 2;

    const prev = saveData.levels[lvl.id] || {
      stars: 0,
      bestScore: 0,
      bestAirtime: 0,
      bestTime: null,
    };

    saveData.levels[lvl.id] = {
      stars: Math.max(prev.stars, stars),
      bestScore: Math.max(prev.bestScore, gameState.score),
      bestAirtime: Math.max(prev.bestAirtime, gameState.bestAirtime),
      bestTime: prev.bestTime === null ? gameState.elapsedTime : Math.min(prev.bestTime, gameState.elapsedTime),
    };
    persistSave();

    document.getElementById("finish-stars").textContent = "★".repeat(stars) + "☆".repeat(3 - stars);
    document.getElementById("finish-title").textContent = `${lvl.name} Complete!`;
    document.getElementById("finish-subtitle").textContent =
      stars === 3 ? "Legendary run down the ridge!" : stars === 2 ? "Great flow and big air!" : "Trail conquered — go for 3 stars!";

    document.getElementById("fin-score").textContent = gameState.score;
    document.getElementById("fin-airtime").textContent = `${gameState.bestAirtime.toFixed(1)}s`;
    document.getElementById("fin-flips").textContent = gameState.totalFlipsLanded;
    document.getElementById("fin-coins").textContent = gameState.coinsCollected;
    document.getElementById("fin-time").textContent = formatTime(gameState.elapsedTime);
    document.getElementById("fin-best").textContent = saveData.levels[lvl.id].bestScore;

    screenFinish.classList.remove("hidden");
  }

  function stepPhysics(dt) {
    const lvl = gameState.level;

    // Update particles & floating texts in all non-paused modes
    for (let i = gameState.particles.length - 1; i >= 0; i--) {
      const p = gameState.particles[i];
      p.vy += 450 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) gameState.particles.splice(i, 1);
    }
    for (let i = gameState.floatingTexts.length - 1; i >= 0; i--) {
      const ft = gameState.floatingTexts[i];
      ft.y -= 36 * dt;
      ft.life -= dt;
      if (ft.life <= 0) gameState.floatingTexts.splice(i, 1);
    }
    if (gameState.cleanFlashTimer > 0) gameState.cleanFlashTimer -= dt;
    if (gameState.shakeTimer > 0) gameState.shakeTimer -= dt;

    if (gameState.mode === "wipeout") {
      gameState.wipeoutTimer -= dt;
      if (gameState.ragdoll) {
        gameState.ragdoll.vy += lvl.physics.gravity * dt;
        gameState.ragdoll.x += gameState.ragdoll.vx * dt;
        gameState.ragdoll.y += gameState.ragdoll.vy * dt;
        gameState.ragdoll.angle += gameState.ragdoll.angVel * dt;
      }
      if (gameState.wipeoutTimer <= 0) {
        wipeoutBanner.classList.add("hidden");
        spawnBikeAt(gameState.checkpointX);
        gameState.mode = "playing";
      }
      return;
    }

    if (gameState.mode !== "playing") return;

    gameState.elapsedTime += dt;
    if (gameState.jumpCooldown > 0) gameState.jumpCooldown -= dt;

    // Gravity
    bike.vy += lvl.physics.gravity * dt;

    // Checkpoints
    for (let i = 0; i < lvl.checkpoints.length; i++) {
      const cp = lvl.checkpoints[i];
      if (bike.x >= cp && gameState.checkpointX < cp) {
        gameState.checkpointX = cp;
        addFloatingText(bike.x, bike.y - 60, "CHECKPOINT!", "#38bdf8", 1.05);
      }
    }

    // Wheel world positions
    const cos = Math.cos(bike.angle);
    const sin = Math.sin(bike.angle);
    const halfWB = WHEEL_BASE * 0.5;

    const rearX = bike.x - cos * halfWB;
    const rearY = bike.y - sin * halfWB;
    const frontX = bike.x + cos * halfWB;
    const frontY = bike.y + sin * halfWB;

    const rearTerr = getTerrainAt(lvl, rearX);
    const frontTerr = getTerrainAt(lvl, frontX);

    const prevRearGrounded = bike.rearGrounded;
    const prevFrontGrounded = bike.frontGrounded;

    bike.rearGrounded = false;
    bike.frontGrounded = false;

    let avgSlope = bike.angle;
    let groundContacts = 0;
    let totalImpactSpeed = 0;

    // Helper for wheel-ground suspension contact
    const solveWheel = (wx, wy, terr, leverArm, isRear) => {
      if (terr.isGap) return 0;
      const pen = wy + WHEEL_RADIUS - terr.y;
      if (pen > 0) {
        const clampedPen = Math.min(pen, 28);
        const nx = Math.sin(terr.slope);
        const ny = -Math.cos(terr.slope);

        // Velocity at wheel contact point
        const rvx = bike.vx - bike.angVel * (wy - bike.y);
        const rvy = bike.vy + bike.angVel * (wx - bike.x);
        const normalVel = rvx * nx + rvy * ny;

        if (normalVel < -180) {
          totalImpactSpeed = Math.max(totalImpactSpeed, -normalVel);
        }

        // Spring-damper normal force
        const springForce = clampedPen * SUSP_STIFFNESS - normalVel * SUSP_DAMPING;
        if (springForce > 0) {
          bike.vx += nx * springForce * dt;
          bike.vy += ny * springForce * dt;
          bike.angVel += ((wx - bike.x) * (ny * springForce) - (wy - bike.y) * (nx * springForce)) * 0.00048 * dt;
        }

        // Prevent sinking below hard limit
        if (pen > SUSP_REST) {
          const push = (pen - SUSP_REST) * 0.42;
          bike.x += nx * push;
          bike.y += ny * push;
          if (normalVel < 0) {
            bike.vx -= nx * normalVel * 0.35;
            bike.vy -= ny * normalVel * 0.35;
          }
        }

        if (isRear) {
          bike.rearComp = Math.min(clampedPen, SUSP_REST);
          bike.rearGrounded = true;
        } else {
          bike.frontComp = Math.min(clampedPen, SUSP_REST);
          bike.frontGrounded = true;
        }

        groundContacts++;
        avgSlope = groundContacts === 1 ? terr.slope : (avgSlope + terr.slope) * 0.5;
        return clampedPen;
      } else {
        if (isRear) bike.rearComp *= 0.85;
        else bike.frontComp *= 0.85;
        return 0;
      }
    };

    solveWheel(rearX, rearY, rearTerr, -halfWB, true);
    solveWheel(frontX, frontY, frontTerr, halfWB, false);

    const isGrounded = bike.rearGrounded || bike.frontGrounded;
    if (isGrounded) {
      gameState.coyoteTimer = 0.11;
    } else if (gameState.coyoteTimer > 0) {
      gameState.coyoteTimer -= dt;
    }

    // Drive & Brake along ground tangent
    if (isGrounded) {
      const tx = Math.cos(avgSlope);
      const ty = Math.sin(avgSlope);
      const tangVel = bike.vx * tx + bike.vy * ty;

      if (keys.gas) {
        const accelFactor = bike.rearGrounded ? 1 : 0.45;
        if (tangVel < lvl.physics.maxSpeed) {
          bike.vx += tx * lvl.physics.accel * accelFactor * dt;
          bike.vy += ty * lvl.physics.accel * accelFactor * dt;
        }
        // Kick up dirt/sparks from rear tire
        if (bike.rearGrounded && Math.random() < 0.45) {
          const pColor =
            rearTerr.surface === "metal" ? "#fde047" : getTrailColor();
          spawnParticles(rearX, rearY + WHEEL_RADIUS - 2, 1, pColor, 95, 3.2, 0.32);
        }
      }

      if (keys.brake) {
        bike.vx -= tx * 560 * dt;
        bike.vy -= ty * 560 * dt;
      }

      // Rolling friction
      const fric = Math.pow(lvl.physics.friction, dt * 60);
      bike.vx *= fric;
      bike.vy *= fric;

      // Subtle ground angular damping & wheelie control
      bike.angVel *= Math.pow(0.88, dt * 60);
      if (keys.leanBack) bike.angVel -= GROUND_WHEELIE_TORQUE * dt;
      if (keys.leanFwd) bike.angVel += GROUND_WHEELIE_TORQUE * dt;
    } else {
      // Airborne pitch control
      if (keys.leanBack) bike.angVel -= AIR_TORQUE * dt;
      if (keys.leanFwd) bike.angVel += AIR_TORQUE * dt;
      bike.angVel *= Math.pow(0.985, dt * 60);
    }

    // Bunny hop
    if (jumpPressedEdge) {
      jumpPressedEdge = false;
      if (gameState.coyoteTimer > 0 && gameState.jumpCooldown <= 0) {
        bike.vy -= BUNNY_HOP_IMPULSE;
        bike.vx += 35;
        gameState.coyoteTimer = 0;
        gameState.jumpCooldown = 0.25;
        sfx.playJump();
        spawnParticles(bike.x, bike.y + 15, 7, lvl.theme.particleColor, 110, 3.5, 0.3);
      }
    }

    // Clamp angular velocity
    bike.angVel = Math.max(-MAX_ANG_VEL, Math.min(MAX_ANG_VEL, bike.angVel));

    // Integrate bike state
    bike.x += bike.vx * dt;
    bike.y += bike.vy * dt;
    const prevAngle = bike.angle;
    bike.angle += bike.angVel * dt;
    bike.wheelAngle += (bike.vx / WHEEL_RADIUS) * dt;

    // Keep within left boundary
    if (bike.x < 60) {
      bike.x = 60;
      bike.vx = Math.max(0, bike.vx);
    }

    // =======================================================================
    // Airtime, Flips, Wheelies & Clean Landing Detection
    // =======================================================================
    if (!isGrounded) {
      if (!bike.wasAirborne) {
        bike.wasAirborne = true;
        gameState.airtime = 0;
        gameState.airRotation = 0;
        gameState.flipsThisAir = 0;
      }

      gameState.airtime += dt;
      gameState.bestAirtime = Math.max(gameState.bestAirtime, gameState.airtime);
      gameState.airRotation += bike.angle - prevAngle;

      // Detect 360° flips (subtracting a small 0.12 rad forgiveness)
      const fullTurn = Math.PI * 2 - 0.35;
      if (Math.abs(gameState.airRotation) >= fullTurn) {
        const isBackflip = gameState.airRotation < 0;
        gameState.flipsThisAir++;
        gameState.airRotation -= Math.sign(gameState.airRotation) * Math.PI * 2;

        const flipPts = gameState.flipsThisAir > 1 ? 700 : 500;
        gameState.unbankedCombo += flipPts;
        gameState.comboMultiplier = Math.min(5, gameState.comboMultiplier + 0.5);
        sfx.playFlip();

        const label =
          gameState.flipsThisAir > 1
            ? `${gameState.flipsThisAir}x ${isBackflip ? "BACKFLIP" : "FRONTFLIP"}! +${flipPts}`
            : `${isBackflip ? "BACKFLIP" : "FRONTFLIP"}! +${flipPts}`;
        addFloatingText(bike.x, bike.y - 68, label, "#22d3ee", 1.2);
      }

      // Trickle airtime points after 0.3s
      if (gameState.airtime > 0.3) {
        gameState.unbankedCombo += 100 * dt;
      }
    } else {
      // Just landed from airtime
      if (bike.wasAirborne) {
        bike.wasAirborne = false;

        if (gameState.airtime > 0.35) {
          // Normalize angle difference against ground slope
          let diff = ((bike.angle - avgSlope) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI;
          const isClean = Math.abs(diff) < 0.32 && Math.abs(bike.angVel) < 3.6;

          const baseAirtimeBonus = Math.round(gameState.airtime * 120);
          let totalLandPts = Math.round(gameState.unbankedCombo + baseAirtimeBonus);

          if (isClean) {
            totalLandPts *= 2;
            gameState.cleanFlashTimer = 0.22;
            sfx.playCleanLanding();
            addFloatingText(bike.x, bike.y - 72, `CLEAN LANDING x2! +${totalLandPts}`, "#34d399", 1.25);
            spawnParticles(bike.x, bike.y + 16, 16, "#34d399", 190, 4.5, 0.45);
          } else {
            addFloatingText(bike.x, bike.y - 55, `+${totalLandPts}`, "#fde047", 1.0);
          }

          gameState.score += totalLandPts;
          gameState.totalFlipsLanded += gameState.flipsThisAir;
          gameState.unbankedCombo = 0;
          gameState.comboMultiplier = 1;
        } else {
          // Small hop
          if (gameState.unbankedCombo > 0) {
            gameState.score += Math.round(gameState.unbankedCombo);
            gameState.unbankedCombo = 0;
            gameState.comboMultiplier = 1;
          }
        }

        if (totalImpactSpeed > 320) {
          gameState.shakeTimer = 0.14;
          gameState.shakeMag = Math.min(7, totalImpactSpeed * 0.012);
          spawnParticles(bike.x, bike.y + 14, 10, lvl.theme.particleColor, 150, 4, 0.4);
        }

        gameState.airtime = 0;
        gameState.airRotation = 0;
        gameState.flipsThisAir = 0;
      }

      // Wheelie detection (rear grounded, front airborne)
      if (bike.rearGrounded && !bike.frontGrounded && Math.abs(bike.vx) > 120) {
        gameState.wheelieTime += dt;
        if (gameState.wheelieTime > 0.25) {
          gameState.score += Math.round(140 * dt);
        }
      } else {
        gameState.wheelieTime = 0;
      }
    }

    // =======================================================================
    // Coins Collection
    // =======================================================================
    for (let i = 0; i < lvl.coins.length; i++) {
      if (gameState.collectedCoinIndices.has(i)) continue;
      const c = lvl.coins[i];
      const dx = bike.x - c.x;
      const dy = bike.y - c.y;
      if (dx * dx + dy * dy < 38 * 38) {
        gameState.collectedCoinIndices.add(i);
        gameState.coinsCollected++;
        saveData.coins++;
        gameState.score += 100;
        persistSave();
        sfx.playCoin();
        spawnParticles(c.x, c.y, 10, "#fbbf24", 150, 3.5, 0.4);
        addFloatingText(c.x, c.y - 20, "+100 🪙", "#fbbf24", 1.0);
      }
    }

    // =======================================================================
    // Head / Wipeout Collision Check
    // =======================================================================
    const headX = bike.x - sin * -34;
    const headY = bike.y + cos * -34;
    const headTerr = getTerrainAt(lvl, headX);

    if (!headTerr.isGap && headY > headTerr.y - 6) {
      triggerWipeout("Headplant! Respawning at checkpoint...");
      return;
    }

    // Chasm fall check
    const centerTerr = getTerrainAt(lvl, bike.x);
    if (centerTerr.isGap && bike.y > 1200) {
      triggerWipeout("Fell into the canyon!");
      return;
    }

    // Finish line check
    if (bike.x >= lvl.finishX) {
      finishLevel();
      return;
    }

    // Update sound loops
    sfx.updateLoops(Math.hypot(bike.vx, bike.vy), !isGrounded, true);
  }

  // =========================================================================
  // Camera Update
  // =========================================================================
  function updateCamera(dt) {
    const speed = Math.hypot(bike.vx, bike.vy);
    const terr = getTerrainAt(gameState.level, bike.x);
    const altitude = Math.max(0, terr.y - bike.y);

    // Zoom out smoothly when moving fast or high in the air
    const targetZoom = Math.max(
      0.66,
      Math.min(1.0, 1.0 - (speed - 360) * 0.00032 - altitude * 0.00045)
    );
    camera.zoom += (targetZoom - camera.zoom) * Math.min(1, dt * 3.5);

    const lookAheadX = 160 + Math.min(220, bike.vx * 0.25);
    const targetX = bike.x + lookAheadX;
    const targetY = bike.y - 25;

    camera.x += (targetX - camera.x) * Math.min(1, dt * 7);
    camera.y += (targetY - camera.y) * Math.min(1, dt * 6);
  }

  // =========================================================================
  // Rendering (Parallax Backgrounds, Terrain, Bike, Rider, Particles, HUD)
  // =========================================================================
  function render() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const lvl = gameState.level;
    const theme = lvl.theme;

    // 1. Sky Gradient
    const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
    skyGrad.addColorStop(0, theme.skyTop);
    skyGrad.addColorStop(1, theme.skyBottom);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h);

    // 2. Sun / Moon
    const sunX = w * theme.sunPos.x;
    const sunY = h * theme.sunPos.y;
    const sunGlow = ctx.createRadialGradient(sunX, sunY, 12, sunX, sunY, 140);
    sunGlow.addColorStop(0, theme.sunGlow);
    sunGlow.addColorStop(1, "transparent");
    ctx.fillStyle = sunGlow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 140, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = theme.sunColor;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
    ctx.fill();

    // 3. Parallax Clouds
    ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
    for (let i = 0; i < 6; i++) {
      const cx = (((i * 340 - camera.x * 0.06) % (w + 300)) + (w + 300)) % (w + 300) - 150;
      const cy = 60 + (i % 3) * 45;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 70, 20, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 35, cy - 10, 45, 18, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. Far Mountains Parallax
    drawParallaxRidge(w, h, camera.x * 0.14, h * 0.62, 110, 320, theme.mountainFar);
    // 5. Midground Mountains / Mesas
    drawParallaxRidge(w, h, camera.x * 0.3, h * 0.74, 75, 220, theme.mountainMid);

    // 6. World Transform
    ctx.save();
    let shakeX = 0;
    let shakeY = 0;
    if (gameState.shakeTimer > 0) {
      shakeX = (Math.random() - 0.5) * gameState.shakeMag * 2;
      shakeY = (Math.random() - 0.5) * gameState.shakeMag * 2;
    }

    ctx.translate(w * 0.38 + shakeX, h * 0.55 + shakeY);
    ctx.scale(camera.zoom, camera.zoom);
    ctx.translate(-camera.x, -camera.y);

    const viewLeft = camera.x - (w * 0.5) / camera.zoom - 120;
    const viewRight = camera.x + (w * 0.85) / camera.zoom + 120;

    // 7. Terrain & Gaps
    drawTerrain(lvl, viewLeft, viewRight);

    // 8. Bridges & Ramps
    drawBridges(lvl, viewLeft, viewRight);
    drawRamps(lvl, viewLeft, viewRight);

    // 9. Checkpoints & Finish Arch
    drawCheckpointsAndFinish(lvl, viewLeft, viewRight);

    // 10. Coins
    drawCoins(lvl, viewLeft, viewRight);

    // 11. Particles
    for (let i = 0; i < gameState.particles.length; i++) {
      const p = gameState.particles[i];
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 12. Bike & Rider (or Ragdoll on wipeout)
    if (gameState.mode === "wipeout" && gameState.ragdoll) {
      drawBike(bike.x, bike.y, bike.angle, true);
      drawRagdoll(gameState.ragdoll);
    } else {
      drawBike(bike.x, bike.y, bike.angle, false);
    }

    // 13. Floating Texts & Live Airtime Counter
    if (gameState.mode === "playing" && gameState.airtime > 0.25) {
      const bonusPreview = Math.round(gameState.airtime * 120 + gameState.unbankedCombo);
      ctx.save();
      ctx.font = "800 16px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#22d3ee";
      ctx.shadowColor = "rgba(34, 211, 238, 0.8)";
      ctx.shadowBlur = 12;
      ctx.fillText(
        `AIRTIME: ${gameState.airtime.toFixed(1)}s  +${bonusPreview}!`,
        bike.x,
        bike.y - 82
      );
      ctx.restore();
    } else if (gameState.mode === "playing" && gameState.wheelieTime > 0.25) {
      ctx.save();
      ctx.font = "800 14px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#fbbf24";
      ctx.fillText("WHEELIE!", bike.x, bike.y - 68);
      ctx.restore();
    }

    for (let i = 0; i < gameState.floatingTexts.length; i++) {
      const ft = gameState.floatingTexts[i];
      ctx.save();
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.font = `900 ${Math.round(17 * ft.scale)}px system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.fillStyle = ft.color;
      ctx.shadowColor = "rgba(0,0,0,0.85)";
      ctx.shadowBlur = 6;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    ctx.restore();

    // 14. Speed Lines when going very fast
    const speed = Math.hypot(bike.vx, bike.vy);
    if (gameState.mode === "playing" && speed > 620) {
      const alpha = Math.min(0.28, (speed - 620) / 900);
      ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
      ctx.lineWidth = 2;
      for (let i = 0; i < 8; i++) {
        const ly = ((i * 97 + performance.now() * 0.2) % h);
        const lx = w - ((performance.now() * 1.6 + i * 210) % (w + 200));
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.lineTo(lx + 90, ly);
        ctx.stroke();
      }
    }

    // 15. Clean Landing Green Flash
    if (gameState.cleanFlashTimer > 0) {
      ctx.fillStyle = `rgba(52, 211, 153, ${gameState.cleanFlashTimer * 0.7})`;
      ctx.fillRect(0, 0, w, h);
    }
  }

  function drawParallaxRidge(w, h, offset, baseY, amp, step, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, h);
    const startIdx = Math.floor(offset / step) - 1;
    const count = Math.ceil(w / step) + 3;
    for (let i = 0; i <= count; i++) {
      const idx = startIdx + i;
      const sx = idx * step - offset;
      const sy = baseY - Math.abs(Math.sin(idx * 1.7 + 0.5)) * amp;
      ctx.lineTo(sx, sy);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
  }

  function drawTerrain(lvl, left, right) {
    const step = 18;
    const bottomY = 2200;
    const theme = lvl.theme;

    // Draw solid ground segments, breaking at gaps
    let drawing = false;
    let segPoints = [];

    const flushSegment = () => {
      if (segPoints.length < 2) {
        segPoints = [];
        return;
      }
      // Dirt / rock body
      ctx.fillStyle = theme.groundBody;
      ctx.beginPath();
      ctx.moveTo(segPoints[0].x, bottomY);
      for (const pt of segPoints) ctx.lineTo(pt.x, pt.y);
      ctx.lineTo(segPoints[segPoints.length - 1].x, bottomY);
      ctx.closePath();
      ctx.fill();

      // Top turf / snow / crust strip
      ctx.strokeStyle = theme.groundTop;
      ctx.lineWidth = 8;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      for (let i = 0; i < segPoints.length; i++) {
        if (i === 0) ctx.moveTo(segPoints[i].x, segPoints[i].y);
        else ctx.lineTo(segPoints[i].x, segPoints[i].y);
      }
      ctx.stroke();

      segPoints = [];
    };

    for (let x = Math.floor(left / step) * step; x <= right; x += step) {
      // Query base terrain without bridge override so gaps render properly
      let inGap = false;
      for (const g of lvl.gaps) {
        if (x > g.x1 && x < g.x2) {
          inGap = true;
          break;
        }
      }
      if (inGap) {
        if (drawing) {
          flushSegment();
          drawing = false;
        }
      } else {
        drawing = true;
        const t = getTerrainAt(lvl, x);
        segPoints.push({ x, y: t.y });
      }
    }
    flushSegment();
  }

  function drawBridges(lvl, left, right) {
    for (const b of lvl.bridges) {
      if (b.x2 < left || b.x1 > right) continue;
      const steps = 20;
      ctx.strokeStyle = "#78350f";
      ctx.lineWidth = 10;
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const bx = b.x1 + (b.x2 - b.x1) * t;
        const by = b.y1 + (b.y2 - b.y1) * t + Math.sin(t * Math.PI) * b.sag;
        if (i === 0) ctx.moveTo(bx, by);
        else ctx.lineTo(bx, by);
      }
      ctx.stroke();

      // Suspension cables
      ctx.strokeStyle = "rgba(226, 232, 240, 0.4)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1 - 45);
      ctx.quadraticCurveTo((b.x1 + b.x2) * 0.5, (b.y1 + b.y2) * 0.5 + b.sag - 10, b.x2, b.y2 - 45);
      ctx.stroke();
    }
  }

  function drawRamps(lvl, left, right) {
    for (const r of lvl.ramps) {
      if (r.x2 < left || r.x1 > right) continue;
      ctx.fillStyle = r.material === "metal" ? "#475569" : lvl.theme.rampColor;
      ctx.beginPath();
      ctx.moveTo(r.x1, r.y1 + 26);
      ctx.lineTo(r.x1, r.y1);
      const steps = 10;
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const rx = r.x1 + (r.x2 - r.x1) * t;
        const ry = r.y1 + (r.y2 - r.y1) * Math.pow(t, 1.18);
        ctx.lineTo(rx, ry);
      }
      ctx.lineTo(r.x2, r.y1 + 26);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = r.material === "metal" ? "#38bdf8" : "#fbbf24";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(r.x1, r.y1);
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const rx = r.x1 + (r.x2 - r.x1) * t;
        const ry = r.y1 + (r.y2 - r.y1) * Math.pow(t, 1.18);
        ctx.lineTo(rx, ry);
      }
      ctx.stroke();
    }
  }

  function drawCheckpointsAndFinish(lvl, left, right) {
    for (const cp of lvl.checkpoints) {
      if (cp < left || cp > right) continue;
      const t = getTerrainAt(lvl, cp);
      const active = gameState.checkpointX >= cp;
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cp, t.y);
      ctx.lineTo(cp, t.y - 58);
      ctx.stroke();

      ctx.fillStyle = active ? "#34d399" : "#64748b";
      ctx.beginPath();
      ctx.moveTo(cp, t.y - 58);
      ctx.lineTo(cp + 26, t.y - 48);
      ctx.lineTo(cp, t.y - 38);
      ctx.closePath();
      ctx.fill();
    }

    // Finish Arch
    if (lvl.finishX >= left - 60 && lvl.finishX <= right + 60) {
      const t = getTerrainAt(lvl, lvl.finishX);
      ctx.strokeStyle = "#f8fafc";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(lvl.finishX, t.y);
      ctx.lineTo(lvl.finishX, t.y - 110);
      ctx.stroke();

      // Checkered banner
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 6; c++) {
          ctx.fillStyle = (r + c) % 2 === 0 ? "#ffffff" : "#0f172a";
          ctx.fillRect(lvl.finishX + c * 10, t.y - 110 + r * 10, 10, 10);
        }
      }
    }
  }

  function drawCoins(lvl, left, right) {
    const bob = Math.sin(performance.now() * 0.005) * 4;
    for (let i = 0; i < lvl.coins.length; i++) {
      if (gameState.collectedCoinIndices.has(i)) continue;
      const c = lvl.coins[i];
      if (c.x < left || c.x > right) continue;

      ctx.save();
      ctx.translate(c.x, c.y + bob);
      ctx.fillStyle = "#fbbf24";
      ctx.shadowColor = "rgba(251, 191, 36, 0.7)";
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "#fef08a";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawBike(x, y, angle, withoutRider) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    const halfWB = WHEEL_BASE * 0.5;
    const frameColor = getFrameColor();

    // Wheels (offset vertically by suspension compression)
    const drawWheel = (wx, wy) => {
      ctx.save();
      ctx.translate(wx, wy);
      ctx.rotate(bike.wheelAngle);
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, WHEEL_RADIUS, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 1.8;
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * -WHEEL_RADIUS, Math.sin(a) * -WHEEL_RADIUS);
        ctx.lineTo(Math.cos(a) * WHEEL_RADIUS, Math.sin(a) * WHEEL_RADIUS);
        ctx.stroke();
      }
      ctx.restore();
    };

    drawWheel(-halfWB, -bike.rearComp * 0.45);
    drawWheel(halfWB, -bike.frontComp * 0.45);

    // Bike Frame
    ctx.strokeStyle = frameColor;
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(-halfWB, -bike.rearComp * 0.45);
    ctx.lineTo(-4, -18); // Seat post top
    ctx.lineTo(18, -20); // Head tube
    ctx.lineTo(halfWB, -bike.frontComp * 0.45); // Front fork
    ctx.moveTo(-4, -18);
    ctx.lineTo(-2, -2); // Crank
    ctx.lineTo(-halfWB, -bike.rearComp * 0.45);
    ctx.moveTo(-2, -2);
    ctx.lineTo(18, -20);
    ctx.stroke();

    // Handlebars & Seat
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(18, -20);
    ctx.lineTo(14, -27);
    ctx.lineTo(20, -28);
    ctx.stroke();

    if (!withoutRider) {
      // Rider Legs & Torso
      ctx.strokeStyle = "#1e293b";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-6, -20); // Hip
      ctx.lineTo(2, -11); // Knee
      ctx.lineTo(-2, -2); // Pedal
      ctx.stroke();

      ctx.strokeStyle = frameColor;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(-6, -20);
      ctx.lineTo(5, -34); // Shoulders
      ctx.stroke();

      // Arms
      ctx.strokeStyle = "#f1f5f9";
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(5, -34);
      ctx.lineTo(17, -27);
      ctx.stroke();

      // Helmet
      ctx.fillStyle = getHelmetColor();
      ctx.beginPath();
      ctx.arc(7, -43, 8.5, 0, Math.PI * 2);
      ctx.fill();
      // Visor
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(10, -45, 7, 4);
    }

    ctx.restore();
  }

  function drawRagdoll(rag) {
    ctx.save();
    ctx.translate(rag.x, rag.y);
    ctx.rotate(rag.angle);

    ctx.strokeStyle = getFrameColor();
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-8, 10);
    ctx.lineTo(4, -6);
    ctx.stroke();

    ctx.fillStyle = getHelmetColor();
    ctx.beginPath();
    ctx.arc(7, -14, 8.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  // =========================================================================
  // HUD Update
  // =========================================================================
  function updateHUD() {
    const pct = Math.max(0, Math.min(100, Math.round((bike.x / gameState.level.finishX) * 100)));
    hudProgressFill.style.width = `${pct}%`;
    hudProgressPct.textContent = `${pct}%`;
    hudScore.textContent = gameState.score;
    hudCombo.textContent = `x${gameState.comboMultiplier.toFixed(1).replace(/\.0$/, "")}`;
    hudTime.textContent = formatTime(gameState.elapsedTime);
    hudCoins.textContent = saveData.coins;
  }

  // =========================================================================
  // Main Animation Loop
  // =========================================================================
  let lastTime = performance.now();
  let accumulator = 0;

  function loop(now) {
    const frameDt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;

    if (gameState.mode === "playing" || gameState.mode === "wipeout") {
      accumulator += frameDt;
      while (accumulator >= FIXED_DT) {
        stepPhysics(FIXED_DT);
        accumulator -= FIXED_DT;
      }
      updateCamera(frameDt);
      updateHUD();
    }

    render();
    requestAnimationFrame(loop);
  }

  // Boot
  updateMuteIcon();
  renderLevelSelect();
  requestAnimationFrame(loop);
})();