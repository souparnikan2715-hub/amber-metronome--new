import { PhysicsWorld } from './physics.js';
import { AudioEngine } from './audio.js';
import { LEVELS } from './levels.js';
import { AmberCavern } from './cavern.js';

const LOGICAL_W = 960;
const LOGICAL_H = 600;

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

const hudLevel = document.getElementById('hud-level');
const hudShots = document.getElementById('hud-shots');
const hudTimer = document.getElementById('hud-timer');
const hudTimerPill = document.getElementById('hud-timer-pill');
const hudSurge = document.getElementById('hud-surge');
const hudSurgePill = document.getElementById('hud-surge-pill');
const hudScore = document.getElementById('hud-score');

const overlay = document.getElementById('overlay');
const overlayBadge = document.getElementById('overlay-badge');
const overlayTitle = document.getElementById('overlay-title');
const overlayDesc = document.getElementById('overlay-desc');
const btnPrimary = document.getElementById('btn-primary');
const btnSecondary = document.getElementById('btn-secondary');

const btnRestart = document.getElementById('btn-restart');
const btnAudioToggle = document.getElementById('btn-audio-toggle');
const btnCloseAudio = document.getElementById('btn-close-audio');
const audioPanel = document.getElementById('audio-panel');
const toggleMusic = document.getElementById('toggle-music');
const toggleSfx = document.getElementById('toggle-sfx');
const sliderMaster = document.getElementById('slider-master');
const sliderMusic = document.getElementById('slider-music');

const world = new PhysicsWorld(LOGICAL_W, LOGICAL_H);
const audio = new AudioEngine();
const cavern = new AmberCavern(LOGICAL_W, LOGICAL_H);

const menuViews = {
  main: document.getElementById('menu-main'),
  levels: document.getElementById('menu-levels'),
  instructions: document.getElementById('menu-instructions'),
  settings: document.getElementById('menu-settings'),
  credits: document.getElementById('menu-credits'),
  pause: document.getElementById('menu-pause'),
  result: document.getElementById('menu-result'),
};

const levelGrid = document.getElementById('level-grid');
const tutorialBanner = document.getElementById('tutorial-banner');
const tutorialText = document.getElementById('tutorial-text');
const btnTutorialDismiss = document.getElementById('btn-tutorial-dismiss');
const resultStars = document.getElementById('result-stars');
const resultReward = document.getElementById('result-reward');
const menuToggleMusic = document.getElementById('menu-toggle-music');
const menuToggleSfx = document.getElementById('menu-toggle-sfx');
const menuSliderMaster = document.getElementById('menu-slider-master');
const menuSliderMusic = document.getElementById('menu-slider-music');

let currentLevelIdx = 0;
let shots = 0;
let score = 0;
let timeRemaining = 45;
let surgeTimer = 20;
let lastWarningSec = -1;
let lastSurgeWarnSec = -1;
let gameStarted = false;
let levelWon = false;
let levelFailed = false;

// Progression & Tutorial state
const SAVE_KEY = 'amber_metronome_save';
let save = { unlockedLevel: 0, stars: {}, achievements: [] };
try {
  const raw = localStorage.getItem(SAVE_KEY);
  if (raw) save = { ...save, ...JSON.parse(raw) };
} catch {}

function persistSave() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {}
}

let tutorialStep = 0;
let tutorialDismissed = false;
const TUTORIAL_STEPS = [
  'Step 1/3: Slide the Amber Weight (↑/↓ or Drag) to tune the pendulum tempo.',
  'Step 2/3: Watch the golden platform glide in sync with the pendulum swing.',
  'Step 3/3: Drag from the amber ring and release to launch your orb into the green goal!',
];

function updateTutorialUI() {
  if (currentLevelIdx !== 0 || tutorialDismissed || !gameStarted || !overlay.classList.contains('hidden')) {
    tutorialBanner.classList.add('hidden');
    return;
  }
  tutorialText.textContent = TUTORIAL_STEPS[Math.min(tutorialStep, TUTORIAL_STEPS.length - 1)];
  tutorialBanner.classList.remove('hidden');
}

btnTutorialDismiss.addEventListener('click', () => {
  tutorialDismissed = true;
  tutorialBanner.classList.add('hidden');
});

let isAiming = false;
let aimEnd = { x: 0, y: 0 };
let draggedPendulum = null;
let hoveredPendulum = null;
let lastSlideTick = 0;
const keysDown = new Set();
let particles = [];
let shockwaves = [];
let floatingTexts = [];
let rhythmCombo = 0;
let shakeTime = 0;
let shakeIntensity = 0;

// Responsive Canvas2D scaling
let viewScale = 1;
let viewOffsetX = 0;
let viewOffsetY = 0;

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.max(1, Math.floor(rect.width * dpr));
  canvas.height = Math.max(1, Math.floor(rect.height * dpr));

  const scaleX = canvas.width / LOGICAL_W;
  const scaleY = canvas.height / LOGICAL_H;
  viewScale = Math.min(scaleX, scaleY);
  viewOffsetX = (canvas.width - LOGICAL_W * viewScale) * 0.5;
  viewOffsetY = (canvas.height - LOGICAL_H * viewScale) * 0.5;
}

window.addEventListener('resize', resizeCanvas);
resizeCanvas();

function toLogical(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const dpr = canvas.width / rect.width;
  const cx = (clientX - rect.left) * dpr;
  const cy = (clientY - rect.top) * dpr;
  return {
    x: (cx - viewOffsetX) / viewScale,
    y: (cy - viewOffsetY) / viewScale,
  };
}

function loadLevel(idx) {
  currentLevelIdx = idx;
  levelWon = false;
  levelFailed = false;
  shots = 0;
  particles = [];
  shockwaves = [];
  floatingTexts = [];
  rhythmCombo = 0;
  world.clear();

  const lvl = LEVELS[idx];
  timeRemaining = lvl.timeLimit || 45;
  surgeTimer = 20;
  lastWarningSec = -1;
  lastSurgeWarnSec = -1;
  cavern.resetWater();
  for (const s of lvl.segments) {
    world.addSegment(s);
  }
  for (const b of lvl.bumpers) {
    world.addBumper(b);
  }
  if (lvl.pendulums) {
    for (const p of lvl.pendulums) {
      world.addPendulum(p);
    }
  }
  if (lvl.levers) {
    for (const l of lvl.levers) {
      world.addLever(l);
    }
  }
  if (lvl.resinEmitters) {
    for (const r of lvl.resinEmitters) {
      world.addResinEmitter(r);
    }
  }
  world.setGoal(lvl.goal);

  updateHud();
  updateTutorialUI();
}

function updateHud() {
  hudLevel.textContent = `${currentLevelIdx + 1} / ${LEVELS.length}`;
  hudShots.textContent = String(shots);
  hudScore.textContent = String(score);
  const secs = Math.max(0, Math.ceil(timeRemaining));
  hudTimer.textContent = `${secs}s`;
  hudTimerPill.classList.toggle('warning', secs <= 10 && secs > 0 && gameStarted && !levelWon);
  const surgeSecs = Math.max(0, Math.ceil(surgeTimer));
  hudSurge.textContent = `${surgeSecs}s`;
  hudSurgePill.classList.toggle('warning', surgeSecs <= 3 && gameStarted && !levelWon);
}

function spawnParticles(x, y, color, count = 10) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 60 + Math.random() * 200;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.4 + Math.random() * 0.35,
      maxLife: 0.75,
      radius: 2 + Math.random() * 3,
      color,
    });
  }
}

world.onPendulumTick = (p, intensity) => {
  if (gameStarted && overlay.classList.contains('hidden')) {
    audio.playMechanicalTick(intensity, p.tone, p.weightRatio);
  }
};

world.onPlatformTick = () => {
  if (gameStarted && overlay.classList.contains('hidden')) {
    audio.playMechanicalTick(0.42, 'copper', 0.5);
  }
};

world.onRhythmSync = (pairs) => {
  if (gameStarted && overlay.classList.contains('hidden')) {
    audio.playResonance();
    rhythmCombo++;
    const comboPts = 50 * rhythmCombo;
    score += comboPts;
    updateHud();
    for (const [a, b] of pairs) {
      const mx = (a.x1 + a.x2 + b.x1 + b.x2) * 0.25;
      const my = (a.y1 + a.y2 + b.y1 + b.y2) * 0.25;
      shockwaves.push({ x: mx, y: my, r: 10, maxR: 75, alpha: 0.85, color: '#fbbf24' });
      floatingTexts.push({ x: mx, y: my - 12, text: `SYNC x${rhythmCombo} +${comboPts}`, color: '#fbbf24', life: 1.0 });
    }
  }
};

world.onResinHarden = (x, y) => {
  if (gameStarted && overlay.classList.contains('hidden')) {
    audio.playResinHarden();
    spawnParticles(x, y, '#f59e0b', 10);
  }
};

world.onResinWaterHit = (x, y) => {
  if (gameStarted && overlay.classList.contains('hidden')) {
    cavern.spawnSplash(x, y);
    audio.playWaterSplash();
    audio.playResinHarden();
  }
};

world.onCollision = ({ x, y, speed, kind }) => {
  audio.playBounce(speed, kind);
  const color = kind === 'bumper' ? '#fbbf24' : '#f59e0b';
  spawnParticles(x, y, color, kind === 'bumper' ? 14 : 7);

  if (speed > 380) {
    shakeTime = 0.12;
    shakeIntensity = Math.min(8, speed / 110);
  }
};

world.onGoalReached = (ball) => {
  if (levelWon) return;
  levelWon = true;
  audio.playGoal();
  spawnParticles(world.goal.x, world.goal.y, '#34d399', 36);
  spawnParticles(world.goal.x, world.goal.y, '#fbbf24', 18);
  shockwaves.push({ x: world.goal.x, y: world.goal.y, r: world.goal.radius, maxR: 150, alpha: 1, color: '#34d399' });
  shockwaves.push({ x: world.goal.x, y: world.goal.y, r: world.goal.radius * 0.6, maxR: 110, alpha: 0.9, color: '#fbbf24' });

  const starsEarned = shots <= 1 ? 3 : shots <= 3 ? 2 : 1;
  const baseBonus = Math.max(100, 500 - (shots - 1) * 75);
  const dryLevers = world.levers.filter((l) => !l.submerged).length;
  const dryBonus = dryLevers > 0 ? dryLevers * 250 : 0;
  const starReward = starsEarned * 150 + dryBonus;
  const totalBonus = baseBonus + starReward;
  score += totalBonus;
  updateHud();

  save.stars[currentLevelIdx] = Math.max(save.stars[currentLevelIdx] || 0, starsEarned);
  const totalStars = Object.values(save.stars).reduce((a, b) => a + b, 0);
  let rewardMsg = `+${starReward} Star Reward • ${totalStars}★ Total`;
  if (currentLevelIdx + 1 < LEVELS.length && save.unlockedLevel < currentLevelIdx + 1) {
    save.unlockedLevel = currentLevelIdx + 1;
    rewardMsg = `Level ${currentLevelIdx + 2} Unlocked! • +${starReward} Bonus • ${totalStars}★ Total`;
  }
  persistSave();
  renderLevelGrid();
  tutorialBanner.classList.add('hidden');

  const accuracy = Math.min(100, Math.round(100 / Math.max(1, shots)));
  if (!save.achievements) save.achievements = [];
  const newAch = [];
  const unlockAch = (name) => {
    if (!save.achievements.includes(name)) {
      save.achievements.push(name);
      newAch.push(name);
    }
  };
  if (accuracy === 100) unlockAch('Sharpshooter');
  if (rhythmCombo >= 3) unlockAch('Rhythm Master');
  if (dryLevers > 0) unlockAch('Dry Hands');
  persistSave();

  const isLast = currentLevelIdx >= LEVELS.length - 1;
  setTimeout(() => {
    if (isLast) audio.playVictoryMusic();
    resultStars.textContent = '★'.repeat(starsEarned) + '☆'.repeat(3 - starsEarned);
    const achText = newAch.length ? ` • 🏆 ${newAch.join(', ')}` : '';
    resultReward.textContent = `${rewardMsg} • ${accuracy}% Accuracy${achText}`;
    resultReward.classList.remove('hidden');
    showOverlay(
      isLast ? 'ALL LEVELS CLEARED' : 'LEVEL COMPLETE',
      isLast ? 'MASTER OF THE METRONOME' : LEVELS[currentLevelIdx].name.toUpperCase(),
      isLast
        ? `Final Score: ${score}. You conquered every pendulum and ricochet!`
        : `Cleared in ${shots} shot${shots === 1 ? '' : 's'} with ${accuracy}% accuracy (+${totalBonus} pts).`,
      isLast ? 'PLAY AGAIN' : 'NEXT LEVEL',
      !isLast
    );
  }, 450);
};

function showMenuView(viewName, badge = 'AMBER CAVERN', title = 'AMBER METRONOME') {
  overlayBadge.textContent = badge;
  overlayTitle.textContent = title;
  Object.entries(menuViews).forEach(([key, el]) => {
    if (el) el.classList.toggle('hidden', key !== viewName);
  });
  overlay.classList.remove('hidden');
}

function showOverlay(badge, title, desc, primaryText, showSecondary = false) {
  overlayDesc.textContent = desc;
  btnPrimary.textContent = primaryText;
  btnSecondary.classList.toggle('hidden', !showSecondary);
  showMenuView('result', badge, title);
}

function startLevel(idx) {
  audio.init();
  gameStarted = true;
  overlay.classList.add('hidden');
  loadLevel(idx);
}

// Build level select grid
function renderLevelGrid() {
  levelGrid.innerHTML = '';
  LEVELS.forEach((lvl, idx) => {
    const locked = idx > save.unlockedLevel;
    const stars = save.stars[idx] || 0;
    const tile = document.createElement('button');
    tile.className = `level-tile${locked ? ' locked' : ''}`;
    tile.disabled = locked;
    tile.innerHTML = `
      <span class="level-tile-num">${locked ? '🔒 ' : ''}LEVEL ${idx + 1}</span>
      <span class="level-tile-name">${lvl.name}</span>
      <span class="level-tile-stars">${stars ? '★'.repeat(stars) + '☆'.repeat(3 - stars) : '☆☆☆'}</span>
    `;
    if (!locked) {
      tile.addEventListener('click', () => startLevel(idx));
    }
    levelGrid.appendChild(tile);
  });
}
renderLevelGrid();

document.getElementById('btn-menu-play').addEventListener('click', () => startLevel(0));
document.getElementById('btn-menu-levels').addEventListener('click', () => showMenuView('levels', 'SELECT STAGE', 'LEVELS'));
document.getElementById('btn-menu-instructions').addEventListener('click', () => showMenuView('instructions', 'HOW TO PLAY', 'INSTRUCTIONS'));
document.getElementById('btn-menu-settings').addEventListener('click', () => showMenuView('settings', 'AUDIO & OPTIONS', 'SETTINGS'));
document.getElementById('btn-menu-credits').addEventListener('click', () => showMenuView('credits', 'ABOUT', 'CREDITS'));

document.querySelectorAll('[data-back]').forEach((btn) => {
  btn.addEventListener('click', () => showMenuView('main'));
});

btnPrimary.addEventListener('click', () => {
  audio.init();
  overlay.classList.add('hidden');
  if (!gameStarted) {
    gameStarted = true;
    loadLevel(0);
    return;
  }
  if (levelWon) {
    const nextIdx = currentLevelIdx + 1;
    if (nextIdx >= LEVELS.length) {
      score = 0;
      loadLevel(0);
    } else {
      loadLevel(nextIdx);
    }
  }
});

btnSecondary.addEventListener('click', () => {
  audio.init();
  overlay.classList.add('hidden');
  loadLevel(currentLevelIdx);
});

btnRestart.addEventListener('click', () => {
  audio.init();
  loadLevel(currentLevelIdx);
});

document.getElementById('btn-pause').addEventListener('click', () => {
  if (!gameStarted || levelWon || levelFailed) return;
  if (overlay.classList.contains('hidden')) {
    showMenuView('pause', 'PAUSED', 'AMBER METRONOME');
  } else if (!menuViews.pause.classList.contains('hidden')) {
    overlay.classList.add('hidden');
  }
});

document.getElementById('btn-resume').addEventListener('click', () => {
  audio.init();
  overlay.classList.add('hidden');
});

document.getElementById('btn-pause-restart').addEventListener('click', () => {
  startLevel(currentLevelIdx);
});

window.addEventListener('keydown', (e) => {
  keysDown.add(e.key);
  if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
    if (gameStarted && !levelWon && !levelFailed) {
      if (overlay.classList.contains('hidden')) {
        showMenuView('pause', 'PAUSED', 'AMBER METRONOME');
      } else if (!menuViews.pause.classList.contains('hidden')) {
        overlay.classList.add('hidden');
      }
    }
  }
  if (e.key === 'r' || e.key === 'R') {
    if (gameStarted && overlay.classList.contains('hidden')) {
      loadLevel(currentLevelIdx);
    }
  }
});

window.addEventListener('keyup', (e) => {
  keysDown.delete(e.key);
});

// Audio controls UI
btnAudioToggle.addEventListener('click', () => {
  audio.init();
  audioPanel.classList.toggle('hidden');
});

btnCloseAudio.addEventListener('click', () => {
  audioPanel.classList.add('hidden');
});

function syncAudioUI() {
  toggleMusic.checked = audio.musicEnabled;
  menuToggleMusic.checked = audio.musicEnabled;
  toggleSfx.checked = audio.sfxEnabled;
  menuToggleSfx.checked = audio.sfxEnabled;
  sliderMaster.value = String(audio.masterVolume);
  menuSliderMaster.value = String(audio.masterVolume);
  sliderMusic.value = String(audio.musicVolume);
  menuSliderMusic.value = String(audio.musicVolume);
}

[toggleMusic, menuToggleMusic].forEach((el) => {
  el.addEventListener('change', (e) => {
    audio.init();
    audio.setMusicEnabled(e.target.checked);
    syncAudioUI();
  });
});

[toggleSfx, menuToggleSfx].forEach((el) => {
  el.addEventListener('change', (e) => {
    audio.init();
    audio.setSfxEnabled(e.target.checked);
    syncAudioUI();
  });
});

[sliderMaster, menuSliderMaster].forEach((el) => {
  el.addEventListener('input', (e) => {
    audio.init();
    audio.setMasterVolume(parseFloat(e.target.value));
    syncAudioUI();
  });
});

[sliderMusic, menuSliderMusic].forEach((el) => {
  el.addEventListener('input', (e) => {
    audio.init();
    audio.setMusicVolume(parseFloat(e.target.value));
    syncAudioUI();
  });
});

// Pointer input for drag-to-aim and movable pendulum weight
canvas.addEventListener('pointerdown', (e) => {
  if (!gameStarted || levelWon || !overlay.classList.contains('hidden')) return;
  audio.init();
  const pt = toLogical(e.clientX, e.clientY);

  // Check if clicking an accessible (non-submerged) lever
  for (const l of world.levers) {
    if (!l.submerged && Math.hypot(pt.x - l.x, pt.y - l.y) <= 24) {
      l.active = !l.active;
      audio.playMechanicalTick(0.85, 'brass', 0.4);
      const seg = world.segments[l.targetSegmentIndex];
      if (seg) {
        const dy = l.active ? -35 : 35;
        seg.baseY1 += dy;
        seg.baseY2 += dy;
        seg.y1 += dy;
        seg.y2 += dy;
      }
      return;
    }
  }

  // Check if grabbing a movable amber pendulum weight
  for (const p of world.pendulums) {
    if (Math.hypot(pt.x - p.wx, pt.y - p.wy) <= p.weightRadius + 16) {
      draggedPendulum = p;
      canvas.setPointerCapture(e.pointerId);
      return;
    }
  }

  const spawn = LEVELS[currentLevelIdx].spawn;
  const dist = Math.hypot(pt.x - spawn.x, pt.y - spawn.y);
  if (dist < 110) {
    isAiming = true;
    aimEnd = pt;
    canvas.setPointerCapture(e.pointerId);
  }
});

canvas.addEventListener('pointermove', (e) => {
  const pt = toLogical(e.clientX, e.clientY);
  if (draggedPendulum) {
    const p = draggedPendulum;
    const dx = pt.x - p.x1;
    const dy = pt.y - p.y1;
    const dirX = Math.sin(p.angle);
    const dirY = Math.cos(p.angle);
    const proj = dx * dirX + dy * dirY;
    const newRatio = Math.max(0.25, Math.min(0.95, (proj - p.arm1Len) / p.arm2Len));
    if (Math.abs(newRatio - p.targetWeightRatio) > 0.025) {
      const now = performance.now();
      if (now - lastSlideTick > 60) {
        audio.playWeightSlide();
        lastSlideTick = now;
      }
    }
    p.targetWeightRatio = newRatio;
    if (currentLevelIdx === 0 && tutorialStep === 0) {
      tutorialStep = 1;
      updateTutorialUI();
      setTimeout(() => {
        if (tutorialStep === 1) {
          tutorialStep = 2;
          updateTutorialUI();
        }
      }, 2800);
    }
    return;
  }

  // Hover detection for pendulum weight
  hoveredPendulum = null;
  for (const p of world.pendulums) {
    if (Math.hypot(pt.x - p.wx, pt.y - p.wy) <= p.weightRadius + 16) {
      hoveredPendulum = p;
      break;
    }
  }
  canvas.style.cursor = hoveredPendulum ? 'grab' : 'crosshair';

  if (!isAiming) return;
  aimEnd = pt;
});

canvas.addEventListener('pointerup', (e) => {
  if (draggedPendulum) {
    draggedPendulum = null;
    if (canvas.hasPointerCapture(e.pointerId)) {
      canvas.releasePointerCapture(e.pointerId);
    }
    return;
  }
  if (!isAiming) return;
  isAiming = false;
  if (canvas.hasPointerCapture(e.pointerId)) {
    canvas.releasePointerCapture(e.pointerId);
  }

  const spawn = LEVELS[currentLevelIdx].spawn;
  const dx = spawn.x - aimEnd.x;
  const dy = spawn.y - aimEnd.y;
  const pull = Math.min(200, Math.hypot(dx, dy));
  if (pull < 18) return;

  const angle = Math.atan2(dy, dx);
  const speed = pull * 5.6;

  world.addBall({
    x: spawn.x,
    y: spawn.y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    radius: 14,
  });

  shots++;
  updateHud();
  audio.playLaunch();
});

// Render helpers
function drawGrid() {
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.035)';
  ctx.lineWidth = 1;
  const step = 48;
  ctx.beginPath();
  for (let x = 0; x <= LOGICAL_W; x += step) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, LOGICAL_H);
  }
  for (let y = 0; y <= LOGICAL_H; y += step) {
    ctx.moveTo(0, y);
    ctx.lineTo(LOGICAL_W, y);
  }
  ctx.stroke();
}

function drawSpawnAndAim() {
  const spawn = LEVELS[currentLevelIdx].spawn;

  // Launch zone ring
  ctx.save();
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.45)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.arc(spawn.x, spawn.y, 26, 0, Math.PI * 2);
  ctx.stroke();
  // Shockwaves (tick & goal success)
  for (let i = shockwaves.length - 1; i >= 0; i--) {
    const sw = shockwaves[i];
    sw.r += (sw.maxR - sw.r) * Math.min(1, dt * 6);
    sw.alpha -= dt * 1.8;
    if (sw.alpha <= 0) {
      shockwaves.splice(i, 1);
      continue;
    }
    ctx.globalAlpha = Math.max(0, sw.alpha);
    ctx.strokeStyle = sw.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Floating animated score & combo popups
  for (let i = floatingTexts.length - 1; i >= 0; i--) {
    const ft = floatingTexts[i];
    ft.y -= 28 * dt;
    ft.life -= dt;
    if (ft.life <= 0) {
      floatingTexts.splice(i, 1);
      continue;
    }
    ctx.globalAlpha = Math.max(0, ft.life);
    ctx.fillStyle = ft.color;
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(ft.text, ft.x, ft.y);
  }
  ctx.globalAlpha = 1;

  ctx.restore();

  if (isAiming) {
    const dx = spawn.x - aimEnd.x;
    const dy = spawn.y - aimEnd.y;
    const pull = Math.min(200, Math.hypot(dx, dy));
    const angle = Math.atan2(dy, dx);
    const vx = Math.cos(angle) * pull * 5.6;
    const vy = Math.sin(angle) * pull * 5.6;

    // Trajectory preview dots
    ctx.fillStyle = 'rgba(251, 191, 36, 0.75)';
    for (let i = 1; i <= 14; i++) {
      const t = i * 0.045;
      const px = spawn.x + vx * t;
      const py = spawn.y + vy * t + 0.5 * world.gravity * t * t;
      const r = Math.max(1.5, 4 - i * 0.2);
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function render(dt) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();

  let sx = 0;
  let sy = 0;
  if (shakeTime > 0) {
    shakeTime -= dt;
    sx = (Math.random() - 0.5) * shakeIntensity;
    sy = (Math.random() - 0.5) * shakeIntensity;
  }

  ctx.translate(viewOffsetX + sx, viewOffsetY + sy);
  ctx.scale(viewScale, viewScale);

  // Glowing amber cavern background
  cavern.draw(ctx);
  drawGrid();

  // Goal
  if (world.goal) {
    const g = world.goal;
    const pulseR = g.radius + Math.sin(g.pulse) * 4;
    const grad = ctx.createRadialGradient(g.x, g.y, 4, g.x, g.y, pulseR + 12);
    grad.addColorStop(0, 'rgba(52, 211, 153, 0.95)');
    grad.addColorStop(0.6, 'rgba(16, 185, 129, 0.35)');
    grad.addColorStop(1, 'rgba(16, 185, 129, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(g.x, g.y, pulseR + 12, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(g.x, g.y, g.radius, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Segments + Visual Rhythm Indicators
  for (const seg of world.segments) {
    ctx.lineCap = 'round';
    ctx.lineWidth = seg.thickness;
    ctx.strokeStyle = seg.oscillate || seg.pendulumLink ? '#fbbf24' : '#4b5563';
    ctx.beginPath();
    ctx.moveTo(seg.x1, seg.y1);
    ctx.lineTo(seg.x2, seg.y2);
    ctx.stroke();

    if (seg.oscillate && seg.rhythmPulse > 0.02) {
      const mx = (seg.x1 + seg.x2) * 0.5;
      const my = (seg.y1 + seg.y2) * 0.5;
      ctx.strokeStyle = `rgba(251, 191, 36, ${(seg.rhythmPulse * 0.8).toFixed(2)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(mx, my, 8 + (1 - seg.rhythmPulse) * 18, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (seg.oscillate && seg.oscillate.type === 'pendulum') {
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(seg.oscillate.pivotX, seg.oscillate.pivotY, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Bumpers
  for (const b of world.bumpers) {
    const r = b.radius + b.pulse * 6;
    ctx.fillStyle = 'rgba(245, 158, 11, 0.18)';
    ctx.beginPath();
    ctx.arc(b.x, b.y, r + 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(b.x, b.y, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.arc(b.x, b.y, r * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Interactive Levers (disabled when submerged)
  for (const l of world.levers) {
    ctx.save();
    ctx.globalAlpha = l.submerged ? 0.35 : 1;
    ctx.fillStyle = l.submerged ? '#4b5563' : '#d97706';
    ctx.fillRect(l.x - 12, l.y - 4, 24, 8);
    ctx.strokeStyle = l.submerged ? '#6b7280' : '#fef3c7';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(l.x, l.y);
    ctx.lineTo(l.x + (l.active ? 14 : -14), l.y - 20);
    ctx.stroke();
    ctx.fillStyle = l.submerged ? '#6b7280' : l.active ? '#34d399' : '#fbbf24';
    ctx.beginPath();
    ctx.arc(l.x + (l.active ? 14 : -14), l.y - 20, 5, 0, Math.PI * 2);
    ctx.fill();
    // Floating animated score & combo popups
  for (let i = floatingTexts.length - 1; i >= 0; i--) {
    const ft = floatingTexts[i];
    ft.y -= 28 * dt;
    ft.life -= dt;
    if (ft.life <= 0) {
      floatingTexts.splice(i, 1);
      continue;
    }
    ctx.globalAlpha = Math.max(0, ft.life);
    ctx.fillStyle = ft.color;
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(ft.text, ft.x, ft.y);
  }
  ctx.globalAlpha = 1;

  ctx.restore();
  }

  // Resin Emitters, Warning Indicators & Falling Droplets
  for (const em of world.resinEmitters) {
    ctx.fillStyle = '#92400e';
    ctx.beginPath();
    ctx.arc(em.x, em.y, 8, 0, Math.PI);
    ctx.fill();
    if (em.warning > 0) {
      ctx.strokeStyle = `rgba(251, 191, 36, ${em.warning.toFixed(2)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(em.x, em.y + 6, 6 + em.warning * 8, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  for (const d of world.resinDroplets) {
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.radius, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2-Node Pendulums with Movable Amber Weight
  for (const p of world.pendulums) {
    // Rod
    ctx.strokeStyle = '#9ca3af';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p.x1, p.y1);
    ctx.lineTo(p.tipX, p.tipY);
    ctx.stroke();

    // Connection Nodes (2 or 3) + Rotating Gear Spokes + Synchronized Tick Pulse
    const nodeList = [
      { x: p.x1, y: p.y1, r: 8 },
      { x: p.x2, y: p.y2, r: 7 },
    ];
    if (p.nodes >= 3) {
      nodeList.push({
        x: (p.x2 + p.tipX) * 0.5,
        y: (p.y2 + p.tipY) * 0.5,
        r: 6,
      });
    }
    nodeList.forEach((node, idx) => {
      if (p.tickPulse > 0.02) {
        ctx.strokeStyle = `rgba(251, 191, 36, ${(p.tickPulse * 0.75).toFixed(2)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(node.x, node.y, node.r + (1 - p.tickPulse) * 20, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.save();
      ctx.translate(node.x, node.y);
      ctx.rotate(p.angle * (idx % 2 === 0 ? 3 : -3));
      ctx.fillStyle = p.tickPulse > 0.4 ? '#fef3c7' : '#d97706';
      ctx.beginPath();
      ctx.arc(0, 0, node.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fef3c7';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      // Gear spoke cross
      ctx.beginPath();
      ctx.moveTo(-node.r * 0.65, 0);
      ctx.lineTo(node.r * 0.65, 0);
      ctx.moveTo(0, -node.r * 0.65);
      ctx.lineTo(0, node.r * 0.65);
      ctx.stroke();
      // Floating animated score & combo popups
  for (let i = floatingTexts.length - 1; i >= 0; i--) {
    const ft = floatingTexts[i];
    ft.y -= 28 * dt;
    ft.life -= dt;
    if (ft.life <= 0) {
      floatingTexts.splice(i, 1);
      continue;
    }
    ctx.globalAlpha = Math.max(0, ft.life);
    ctx.fillStyle = ft.color;
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(ft.text, ft.x, ft.y);
  }
  ctx.globalAlpha = 1;

  ctx.restore();
    });

    // Movable Amber Weight
    const isActive = draggedPendulum === p || hoveredPendulum === p;
    ctx.save();
    if (isActive) {
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.65)';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(p.wx, p.wy, p.weightRadius + 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = 'rgba(254, 243, 199, 0.85)';
      ctx.font = '600 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('↑/↓ or DRAG', p.wx, p.wy - p.weightRadius - 14);
    }

    ctx.shadowColor = '#f59e0b';
    ctx.shadowBlur = isActive ? 24 : 18;
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(p.wx, p.wy, p.weightRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.strokeStyle = '#fef3c7';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.arc(p.wx, p.wy, p.weightRadius * 0.35, 0, Math.PI * 2);
    ctx.fill();
    // Shockwaves (tick & goal success)
  for (let i = shockwaves.length - 1; i >= 0; i--) {
    const sw = shockwaves[i];
    sw.r += (sw.maxR - sw.r) * Math.min(1, dt * 6);
    sw.alpha -= dt * 1.8;
    if (sw.alpha <= 0) {
      shockwaves.splice(i, 1);
      continue;
    }
    ctx.globalAlpha = Math.max(0, sw.alpha);
    ctx.strokeStyle = sw.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Floating animated score & combo popups
  for (let i = floatingTexts.length - 1; i >= 0; i--) {
    const ft = floatingTexts[i];
    ft.y -= 28 * dt;
    ft.life -= dt;
    if (ft.life <= 0) {
      floatingTexts.splice(i, 1);
      continue;
    }
    ctx.globalAlpha = Math.max(0, ft.life);
    ctx.fillStyle = ft.color;
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(ft.text, ft.x, ft.y);
  }
  ctx.globalAlpha = 1;

  ctx.restore();
  }

  drawSpawnAndAim();

  // Balls & trails
  for (const ball of world.balls) {
    for (const t of ball.trail) {
      ctx.fillStyle = `rgba(245, 158, 11, ${t.alpha * 0.35})`;
      ctx.beginPath();
      ctx.arc(t.x, t.y, ball.radius * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }
    if (!ball.active) continue;

    ctx.shadowColor = '#f59e0b';
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  // Particles
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0) {
      particles.splice(i, 1);
      continue;
    }
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Shockwaves (tick & goal success)
  for (let i = shockwaves.length - 1; i >= 0; i--) {
    const sw = shockwaves[i];
    sw.r += (sw.maxR - sw.r) * Math.min(1, dt * 6);
    sw.alpha -= dt * 1.8;
    if (sw.alpha <= 0) {
      shockwaves.splice(i, 1);
      continue;
    }
    ctx.globalAlpha = Math.max(0, sw.alpha);
    ctx.strokeStyle = sw.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Floating animated score & combo popups
  for (let i = floatingTexts.length - 1; i >= 0; i--) {
    const ft = floatingTexts[i];
    ft.y -= 28 * dt;
    ft.life -= dt;
    if (ft.life <= 0) {
      floatingTexts.splice(i, 1);
      continue;
    }
    ctx.globalAlpha = Math.max(0, ft.life);
    ctx.fillStyle = ft.color;
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(ft.text, ft.x, ft.y);
  }
  ctx.globalAlpha = 1;

  ctx.restore();
}

function handleKeyboardWeightSlide(dt) {
  if (!gameStarted || !overlay.classList.contains('hidden') || world.pendulums.length === 0) return;
  const up = keysDown.has('ArrowUp') || keysDown.has('w') || keysDown.has('W');
  const down = keysDown.has('ArrowDown') || keysDown.has('s') || keysDown.has('S');
  if (!up && !down) return;

  const dir = (down ? 1 : 0) - (up ? 1 : 0);
  if (dir === 0) return;

  for (const p of world.pendulums) {
    const next = Math.max(0.25, Math.min(0.95, p.targetWeightRatio + dir * dt * 0.65));
    if (Math.abs(next - p.targetWeightRatio) > 0.0001) {
      p.targetWeightRatio = next;
      const now = performance.now();
      if (now - lastSlideTick > 75) {
        audio.init();
        audio.playWeightSlide();
        lastSlideTick = now;
      }
      if (currentLevelIdx === 0 && tutorialStep === 0) {
        tutorialStep = 1;
        updateTutorialUI();
        setTimeout(() => {
          if (tutorialStep === 1) {
            tutorialStep = 2;
            updateTutorialUI();
          }
        }, 2800);
      }
    }
  }
}

let lastTime = performance.now();
function loop(now) {
  const dt = (now - lastTime) / 1000;
  lastTime = now;

  cavern.update(dt);
  handleKeyboardWeightSlide(dt);
  if (gameStarted && !levelWon && !levelFailed && overlay.classList.contains('hidden')) {
    timeRemaining -= dt;
    surgeTimer -= dt;
    const surgeSecs = Math.max(0, Math.ceil(surgeTimer));
    if (surgeSecs <= 3 && surgeSecs > 0 && surgeSecs !== lastSurgeWarnSec) {
      lastSurgeWarnSec = surgeSecs;
      audio.playWarningBeep();
    }
    if (surgeTimer <= 0) {
      surgeTimer = 20;
      lastSurgeWarnSec = -1;
      cavern.surgeWater(45);
      audio.playWaterSplash();
    }

    for (const l of world.levers) {
      if (!l.submerged && cavern.waterLevel <= l.y) {
        l.submerged = true;
        cavern.spawnSplash(l.x, cavern.waterLevel);
        audio.playWaterSplash();
      }
    }

    const secs = Math.max(0, Math.ceil(timeRemaining));
    audio.setIntense(secs <= 12 || surgeSecs <= 5);
    if (secs <= 10 && secs > 0 && secs !== lastWarningSec) {
      lastWarningSec = secs;
      audio.playWarningBeep();
    }
    if (timeRemaining <= 0) {
      timeRemaining = 0;
      levelFailed = true;
      resultStars.textContent = '☆☆☆';
      resultReward.classList.add('hidden');
      showOverlay(
        'TIME EXPIRED',
        "TIME'S UP!",
        'The cavern metronome ran out of time. Try tuning the pendulum faster!',
        'RETRY LEVEL',
        false
      );
      btnPrimary.onclick = () => startLevel(currentLevelIdx);
    }
    updateHud();
  }

  if (gameStarted && overlay.classList.contains('hidden')) {
    // Dynamic tempo modulation scaled by level difficulty
    const baseTempo = 1.0 + currentLevelIdx * 0.08;
    const tempo = baseTempo + 0.22 * Math.sin(world.time * 0.25);
    world.tempoMultiplier = tempo;
    audio.setTempo(112 * tempo);
    world.step(dt, cavern.waterLevel);

    // Underwater bubbles & sound effects for submerged pendulums/platforms
    for (const p of world.pendulums) {
      if (p.underwater && Math.random() < dt * 5) {
        cavern.spawnBubble(p.wx, p.wy);
        if (Math.random() < 0.35) audio.playBubble();
      }
    }
    for (const seg of world.segments) {
      if (seg.oscillate && (seg.y1 >= cavern.waterLevel || seg.y2 >= cavern.waterLevel) && Math.random() < dt * 4) {
        cavern.spawnBubble((seg.x1 + seg.x2) * 0.5, Math.max(seg.y1, seg.y2));
      }
    }
  }
  render(dt);
  requestAnimationFrame(loop);
}

loadLevel(0);
requestAnimationFrame(loop);
