/**
 * Arcade Hub — Game Registry & Card Renderer
 *
 * HOW TO ADD A NEW GAME:
 * 1. Create a folder under /games/your-game-slug/ with an index.html inside.
 * 2. Add a new object to the GAMES array below:
 *    {
 *      title: "Snake",
 *      description: "Classic grid-based snake. Eat apples and don't hit the walls!",
 *      genre: "Classic",
 *      icon: "🐍",
 *      path: "games/snake/index.html",
 *      comingSoon: false
 *    }
 */

const GAMES = [
  {
    title: "Ridge Runner",
    description:
      "2D physics-based mountain biking! Catch huge air, land flips, collect trail coins, and conquer 5 scenic trails.",
    genre: "Physics / Sports",
    icon: "🚵",
    path: "games/ridge-runner/index.html",
    comingSoon: false,
  },
  {
    title: "Wheelie Balance",
    description:
      "Pick from 5 bikes, find the balance sweet spot, and hold an endless wheelie without looping out!",
    genre: "Balance / Arcade",
    icon: "🛞",
    path: "games/wheelie-balance/index.html",
    comingSoon: false,
  },
];

function renderGames() {
  const grid = document.getElementById("games-grid");
  const countPill = document.getElementById("game-count-pill");
  if (!grid) return;

  const liveGames = GAMES.filter((game) => !game.comingSoon);
  if (countPill) {
    const label = liveGames.length === 1 ? "1 Game Live" : `${liveGames.length} Games Live`;
    countPill.textContent = label;
  }

  grid.innerHTML = "";

  GAMES.forEach((game) => {
    const isPlaceholder = Boolean(game.comingSoon);
    const card = document.createElement(isPlaceholder ? "div" : "a");
    card.className = isPlaceholder
      ? "game-card game-card--placeholder"
      : "game-card";

    if (!isPlaceholder) {
      card.href = game.path;
    }

    card.innerHTML = `
      <div class="game-card-top">
        <span class="game-icon" aria-hidden="true">${game.icon || "🎮"}</span>
        <span class="game-tag">${game.genre || "Arcade"}</span>
      </div>
      <h3 class="game-title">${game.title}</h3>
      <p class="game-description">${game.description}</p>
      <span class="game-cta">
        ${isPlaceholder ? "In the works" : "Play Now &rarr;"}
      </span>
    `;

    grid.appendChild(card);
  });
}

document.addEventListener("DOMContentLoaded", renderGames);