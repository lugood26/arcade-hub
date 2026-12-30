/**
 * Ridge Runner — Handcrafted Levels & Terrain Query Helpers
 *
 * Coordinate convention:
 * - X increases to the right (start at x = 140, finish at finishX).
 * - Y increases downward (smaller Y = higher elevation).
 * - Each level defines smooth terrain control points plus optional
 *   gaps, wooden/metal kicker ramps, suspension bridges, and coin arcs.
 */

const LEVELS = [
  {
    id: "pine-valley",
    name: "Pine Valley",
    difficulty: "Easy",
    description: "Rolling green hills, gentle wooden ramps, and wide landing zones.",
    finishX: 6200,
    starThresholds: [1800, 3500, 5500],
    physics: {
      gravity: 1120,
      friction: 0.992,
      maxSpeed: 840,
      accel: 680,
    },
    theme: {
      skyTop: "#132a4a",
      skyBottom: "#4d8b99",
      sunColor: "#fde68a",
      sunGlow: "rgba(253, 230, 138, 0.35)",
      sunPos: { x: 0.78, y: 0.2 },
      mountainFar: "#1b3b52",
      mountainMid: "#224e4c",
      treeColor: "#14382c",
      groundTop: "#34d399",
      groundBody: "#2d1f18",
      groundAccent: "#1f140f",
      rampColor: "#b45309",
      particleColor: "#a3e635",
      swatch: "linear-gradient(90deg, #34d399, #10b981)",
      sceneryType: "pine",
    },
    points: [
      [0, 360], [350, 360], [700, 410], [1050, 340], [1400, 440],
      [1850, 500], [2250, 430], [2700, 520], [3150, 470], [3600, 580],
      [4050, 520], [4500, 610], [4950, 550], [5450, 640], [5900, 600],
      [6500, 600]
    ],
    ramps: [
      { x1: 920, x2: 1080, y1: 370, y2: 310, material: "wood" },
      { x1: 2550, x2: 2730, y1: 495, y2: 430, material: "wood" },
      { x1: 4320, x2: 4510, y1: 580, y2: 505, material: "wood" },
    ],
    bridges: [],
    gaps: [],
    checkpoints: [1600, 3200, 4800],
    coins: [
      // First ramp arc
      { x: 1150, y: 245 }, { x: 1230, y: 235 }, { x: 1310, y: 265 },
      // Mid hill
      { x: 1900, y: 420 }, { x: 2050, y: 400 },
      // Second ramp arc
      { x: 2800, y: 350 }, { x: 2890, y: 340 }, { x: 2980, y: 370 },
      // Third ramp arc
      { x: 4580, y: 420 }, { x: 4670, y: 405 }, { x: 4760, y: 435 },
      // Final sprint
      { x: 5550, y: 550 }, { x: 5700, y: 540 },
    ],
  },

  {
    id: "red-rock-canyon",
    name: "Red Rock Canyon",
    difficulty: "Medium",
    description: "Steep mesas, terracotta cliffs, double-jump gaps, and fast downhill runs.",
    finishX: 6800,
    starThresholds: [2500, 4800, 7200],
    physics: {
      gravity: 1140,
      friction: 0.991,
      maxSpeed: 880,
      accel: 700,
    },
    theme: {
      skyTop: "#3b1725",
      skyBottom: "#e07a5f",
      sunColor: "#fed7aa",
      sunGlow: "rgba(251, 146, 60, 0.4)",
      sunPos: { x: 0.72, y: 0.24 },
      mountainFar: "#5c262d",
      mountainMid: "#7c3228",
      treeColor: "#9a3412",
      groundTop: "#f97316",
      groundBody: "#572318",
      groundAccent: "#3b150e",
      rampColor: "#d97706",
      particleColor: "#fdba74",
      swatch: "linear-gradient(90deg, #f97316, #dc2626)",
      sceneryType: "mesa",
    },
    points: [
      [0, 340], [320, 340], [720, 430], [1150, 430], [1600, 520],
      [2100, 520], [2600, 620], [3050, 560], [3550, 680], [4050, 620],
      [4550, 730], [5050, 690], [5600, 790], [6100, 740], [6550, 740],
      [7100, 740]
    ],
    ramps: [
      { x1: 880, x2: 1050, y1: 430, y2: 365, material: "wood" },
      { x1: 1850, x2: 2020, y1: 520, y2: 455, material: "metal" },
      { x1: 3820, x2: 4000, y1: 650, y2: 565, material: "metal" },
      { x1: 5250, x2: 5430, y1: 720, y2: 640, material: "wood" },
    ],
    bridges: [],
    gaps: [
      { x1: 1060, x2: 1300 },
      { x1: 2030, x2: 2290 },
      { x1: 4010, x2: 4290 },
    ],
    checkpoints: [1500, 2900, 4500, 5800],
    coins: [
      // Gap 1
      { x: 1120, y: 290 }, { x: 1190, y: 275 }, { x: 1260, y: 295 },
      // Gap 2
      { x: 2090, y: 375 }, { x: 2170, y: 360 }, { x: 2250, y: 385 },
      // Roller
      { x: 3100, y: 490 }, { x: 3250, y: 515 },
      // Gap 3
      { x: 4080, y: 475 }, { x: 4160, y: 460 }, { x: 4240, y: 485 },
      // Final ramp
      { x: 5500, y: 560 }, { x: 5600, y: 555 },
    ],
  },

  {
    id: "misty-bridges",
    name: "Misty Bridges",
    difficulty: "Medium-Hard",
    description: "Elevated wooden suspension bridges over deep chasms and bumpy roots.",
    finishX: 7200,
    starThresholds: [3000, 5500, 8200],
    physics: {
      gravity: 1140,
      friction: 0.990,
      maxSpeed: 890,
      accel: 710,
    },
    theme: {
      skyTop: "#0f172a",
      skyBottom: "#334155",
      sunColor: "#e2e8f0",
      sunGlow: "rgba(148, 163, 184, 0.3)",
      sunPos: { x: 0.25, y: 0.22 },
      mountainFar: "#1e293b",
      mountainMid: "#1e3a3a",
      treeColor: "#0f2e2b",
      groundTop: "#2dd4bf",
      groundBody: "#1e293b",
      groundAccent: "#0f172a",
      rampColor: "#92400e",
      particleColor: "#99f6e4",
      swatch: "linear-gradient(90deg, #2dd4bf, #64748b)",
      sceneryType: "pine",
    },
    points: [
      [0, 350], [350, 350], [750, 410], [1150, 390], [1900, 460],
      [2350, 520], [2750, 480], [3600, 560], [4050, 620], [4500, 590],
      [5350, 670], [5850, 630], [6350, 710], [6900, 680], [7500, 680]
    ],
    ramps: [
      { x1: 2580, x2: 2740, y1: 495, y2: 430, material: "wood" },
      { x1: 5650, x2: 5830, y1: 645, y2: 575, material: "metal" },
    ],
    bridges: [
      { x1: 1180, x2: 1860, y1: 395, y2: 455, sag: 34 },
      { x1: 2950, x2: 3580, y1: 500, y2: 555, sag: 30 },
      { x1: 4550, x2: 5300, y1: 595, y2: 665, sag: 38 },
    ],
    gaps: [
      { x1: 1180, x2: 1860 },
      { x1: 2750, x2: 3580 },
      { x1: 4550, x2: 5300 },
    ],
    checkpoints: [1950, 3700, 5400, 6400],
    coins: [
      // Bridge 1
      { x: 1400, y: 360 }, { x: 1520, y: 375 }, { x: 1640, y: 375 },
      // Jump onto Bridge 2
      { x: 2820, y: 360 }, { x: 2900, y: 355 },
      // Bridge 3
      { x: 4850, y: 560 }, { x: 4980, y: 575 },
      // Final metal kicker
      { x: 5900, y: 490 }, { x: 5990, y: 480 }, { x: 6080, y: 510 },
    ],
  },

  {
    id: "glacier-peak",
    name: "Glacier Peak",
    difficulty: "Hard",
    description: "Slick icy slopes, massive ski-jump ramps for huge flips, and tight landings.",
    finishX: 7600,
    starThresholds: [3800, 6800, 9800],
    physics: {
      gravity: 1080,
      friction: 0.996, // Lower rolling resistance = slick & fast
      maxSpeed: 960,
      accel: 650,
    },
    theme: {
      skyTop: "#0c1e3e",
      skyBottom: "#7dd3fc",
      sunColor: "#f0f9ff",
      sunGlow: "rgba(186, 230, 253, 0.45)",
      sunPos: { x: 0.8, y: 0.18 },
      mountainFar: "#1e3a5f",
      mountainMid: "#38618c",
      treeColor: "#0f2942",
      groundTop: "#e0f2fe",
      groundBody: "#1e3a5f",
      groundAccent: "#0c2240",
      rampColor: "#0284c7",
      particleColor: "#e0f2fe",
      swatch: "linear-gradient(90deg, #38bdf8, #e0f2fe)",
      sceneryType: "glacier",
    },
    points: [
      [0, 300], [340, 300], [820, 440], [1350, 420], [1900, 560],
      [2450, 530], [3050, 680], [3600, 650], [4200, 800], [4750, 760],
      [5350, 900], [5950, 840], [6550, 960], [7200, 920], [7900, 920]
    ],
    ramps: [
      { x1: 1120, x2: 1330, y1: 430, y2: 340, material: "metal" },
      { x1: 2800, x2: 3030, y1: 630, y2: 530, material: "metal" },
      { x1: 4520, x2: 4730, y1: 780, y2: 675, material: "metal" },
      { x1: 6280, x2: 6510, y1: 910, y2: 810, material: "metal" },
    ],
    bridges: [],
    gaps: [
      { x1: 1340, x2: 1650 },
      { x1: 3040, x2: 3380 },
      { x1: 4740, x2: 5090 },
    ],
    checkpoints: [1750, 3450, 5150, 6650],
    coins: [
      // Ski jump 1
      { x: 1420, y: 240 }, { x: 1510, y: 225 }, { x: 1600, y: 255 },
      // Ski jump 2
      { x: 3130, y: 420 }, { x: 3230, y: 405 }, { x: 3330, y: 435 },
      // Ski jump 3
      { x: 4840, y: 560 }, { x: 4940, y: 545 }, { x: 5040, y: 575 },
      // Final launch
      { x: 6600, y: 710 }, { x: 6710, y: 700 }, { x: 6820, y: 730 },
    ],
  },

  {
    id: "volcanic-ridge",
    name: "Volcanic Ridge",
    difficulty: "Expert",
    description: "Lava-lit skies, steep rocky climbs, massive canyon leaps, and rapid rollers.",
    finishX: 8000,
    starThresholds: [4500, 8000, 11500],
    physics: {
      gravity: 1160,
      friction: 0.990,
      maxSpeed: 980,
      accel: 760,
    },
    theme: {
      skyTop: "#14080e",
      skyBottom: "#7f1d1d",
      sunColor: "#fb7185",
      sunGlow: "rgba(244, 63, 94, 0.45)",
      sunPos: { x: 0.65, y: 0.28 },
      mountainFar: "#2b0d14",
      mountainMid: "#451218",
      treeColor: "#1c1917",
      groundTop: "#ef4444",
      groundBody: "#1c1917",
      groundAccent: "#0c0a09",
      rampColor: "#dc2626",
      particleColor: "#fb923c",
      swatch: "linear-gradient(90deg, #ef4444, #f59e0b)",
      sceneryType: "volcano",
    },
    points: [
      [0, 340], [320, 340], [720, 440], [1100, 380], [1500, 490],
      [1950, 450], [2500, 580], [2950, 520], [3450, 650], [3950, 580],
      [4550, 720], [5050, 660], [5600, 790], [6150, 720], [6700, 840],
      [7300, 780], [7750, 780], [8300, 780]
    ],
    ramps: [
      { x1: 1740, x2: 1930, y1: 470, y2: 385, material: "metal" },
      { x1: 3740, x2: 3930, y1: 610, y2: 520, material: "metal" },
      { x1: 5400, x2: 5580, y1: 750, y2: 655, material: "metal" },
      { x1: 7080, x2: 7280, y1: 805, y2: 715, material: "metal" },
    ],
    bridges: [
      { x1: 2560, x2: 2940, y1: 575, y2: 525, sag: 24 },
    ],
    gaps: [
      { x1: 1940, x2: 2300 },
      { x1: 2560, x2: 2940 },
      { x1: 3940, x2: 4330 },
      { x1: 5590, x2: 5970 },
    ],
    checkpoints: [2360, 4400, 6050, 7380],
    coins: [
      // Leap 1
      { x: 2040, y: 280 }, { x: 2130, y: 265 }, { x: 2220, y: 295 },
      // Bridge roller
      { x: 2700, y: 490 }, { x: 2800, y: 480 },
      // Leap 2
      { x: 4040, y: 410 }, { x: 4140, y: 395 }, { x: 4240, y: 425 },
      // Leap 3
      { x: 5690, y: 545 }, { x: 5790, y: 530 }, { x: 5890, y: 560 },
      // Final sprint leap
      { x: 7360, y: 615 }, { x: 7460, y: 610 },
    ],
  },
];

/**
 * Evaluates terrain height, slope angle, and surface type at world X.
 * @param {object} level
 * @param {number} x
 * @returns {{ y: number, slope: number, isGap: boolean, surface: string }}
 */
function getTerrainAt(level, x) {
  // Check bridges first (they span over gaps)
  for (let i = 0; i < level.bridges.length; i++) {
    const b = level.bridges[i];
    if (x >= b.x1 && x <= b.x2) {
      const span = b.x2 - b.x1;
      const t = (x - b.x1) / span;
      const y = b.y1 + (b.y2 - b.y1) * t + Math.sin(t * Math.PI) * b.sag;
      const dydx =
        (b.y2 - b.y1) / span +
        (Math.cos(t * Math.PI) * Math.PI * b.sag) / span;
      return { y, slope: Math.atan(dydx), isGap: false, surface: "bridge" };
    }
  }

  // Check gaps
  for (let i = 0; i < level.gaps.length; i++) {
    const g = level.gaps[i];
    if (x > g.x1 && x < g.x2) {
      return { y: 2400, slope: 0, isGap: true, surface: "gap" };
    }
  }

  // Check ramps (kicker overrides base terrain if higher/above)
  for (let i = 0; i < level.ramps.length; i++) {
    const r = level.ramps[i];
    if (x >= r.x1 && x <= r.x2) {
      const span = r.x2 - r.x1;
      const t = (x - r.x1) / span;
      // Slight upward curve for smooth launch feel
      const curve = Math.pow(t, 1.18);
      const y = r.y1 + (r.y2 - r.y1) * curve;
      const dydx = ((r.y2 - r.y1) * 1.18 * Math.pow(Math.max(t, 0.001), 0.18)) / span;
      return { y, slope: Math.atan(dydx), isGap: false, surface: r.material };
    }
  }

  // Smooth cosine interpolation across control points
  const pts = level.points;
  if (x <= pts[0][0]) {
    return { y: pts[0][1], slope: 0, isGap: false, surface: "ground" };
  }
  const last = pts[pts.length - 1];
  if (x >= last[0]) {
    return { y: last[1], slope: 0, isGap: false, surface: "ground" };
  }

  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    if (x >= p0[0] && x <= p1[0]) {
      const span = p1[0] - p0[0];
      const t = (x - p0[0]) / span;
      const mu = (1 - Math.cos(t * Math.PI)) * 0.5;
      const y = p0[1] * (1 - mu) + p1[1] * mu;
      const dydx =
        ((p1[1] - p0[1]) * 0.5 * Math.PI * Math.sin(t * Math.PI)) / span;
      return { y, slope: Math.atan(dydx), isGap: false, surface: "ground" };
    }
  }

  return { y: last[1], slope: 0, isGap: false, surface: "ground" };
}