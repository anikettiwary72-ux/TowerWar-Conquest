/* =========================================================
   Tower War: Conquest — Upgraded Core Game Engine (game.js)
   - Helmet + Sword + Armour + Shield cartoon soldiers
   - Mid-lane clashes (sparks + metallic sound)
   - Distinct sounds: Clash, Hit/Push, Death, Capture, 3-Star Victory
   - 3-Star pop animation on Victory Modal
   - Source tower count NEVER drains when sending soldiers
   ========================================================= */

const STORAGE_KEY = 'towerwar_conquest_save_v1';

const FACTION_COLORS = {
  neutral: { body: '#90a4ae', roof: '#cfd8dc', lane: 'rgba(180,195,205,0.45)', flag: '#b0bec5', name: 'NEUTRAL' },
  blue:    { body: '#1e88e5', roof: '#64b5f6', lane: 'rgba(33,150,243,0.65)',  flag: '#29b6f6', name: 'BLUE' },
  red:     { body: '#e53935', roof: '#ef5350', lane: 'rgba(229,57,53,0.6)',    flag: '#ff5252', name: 'RED' },
  yellow:  { body: '#f9a825', roof: '#ffd54f', lane: 'rgba(255,193,7,0.6)',    flag: '#ffee58', name: 'YELLOW' },
  purple:  { body: '#8e24aa', roof: '#ba68c8', lane: 'rgba(156,39,176,0.6)',   flag: '#e040fb', name: 'PURPLE' },
  green:   { body: '#2e7d32', roof: '#66bb6a', lane: 'rgba(67,160,71,0.6)',    flag: '#69f0ae', name: 'GREEN' },
  orange:  { body: '#ef6c00', roof: '#ffa726', lane: 'rgba(255,152,0,0.6)',    flag: '#ffb74d', name: 'ORANGE' }
};

let state = loadState();

function defaultState() {
  return {
    playerName: 'COMMANDER',
    googleUser: null,
    playerLevel: 1,
    xp: 0,
    coins: 500,
    gems: 50,
    unlockedLevel: 1,
    currentLevel: 1,
    stars: {},
    tutorialDone: false,
    musicOn: true,
    sfxOn: true
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    return Object.assign(defaultState(), JSON.parse(raw));
  } catch {
    return defaultState();
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {}
}

/* ==================== AUDIO (Web Audio API) ==================== */
let audioCtx = null;
function ensureAudio() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) audioCtx = new AC();
  }
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
}

function playBeep(freq = 440, dur = 0.08, type = 'triangle', vol = 0.08) {
  if (!state.sfxOn) return;
  ensureAudio();
  if (!audioCtx) return;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(vol, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + dur);
}

// Alag-alag Battle Sounds
function sfxClash() { playBeep(1200 + Math.random() * 400, 0.05, 'sawtooth', 0.04); }
function sfxHitTower() { playBeep(280, 0.07, 'square', 0.05); }
function sfxDeath() { playBeep(110, 0.1, 'triangle', 0.06); }
function sfxCapture(isBlue) {
  playBeep(isBlue ? 520 : 210, 0.12, 'triangle', 0.09);
  setTimeout(() => playBeep(isBlue ? 760 : 160, 0.16, 'triangle', 0.09), 90);
}
function sfxStarDing(idx) {
  const notes = [587, 740, 880];
  playBeep(notes[idx] || 880, 0.18, 'triangle', 0.1);
}

/* ==================== SCREENS & UI SYNC ==================== */
const homeScreen = document.getElementById('home-screen');
const mapScreen = document.getElementById('map-screen');
const battleScreen = document.getElementById('battle-screen');
const modalOverlay = document.getElementById('modal-overlay');
const modalCard = document.getElementById('modal-card');

function showScreen(name) {
  [homeScreen, mapScreen, battleScreen].forEach(s => s.classList.remove('active'));
  if (name === 'home') {
    homeScreen.classList.add('active');
    updateHomeUI();
  } else if (name === 'map') {
    mapScreen.classList.add('active');
    renderCampaignMap();
  } else if (name === 'battle') {
    battleScreen.classList.add('active');
  }
}

function getLevelTag(lvl) {
  if (lvl % 10 === 0) return `LEVEL ${lvl} (BOSS)`;
  if (lvl % 5 === 0) return `LEVEL ${lvl} (HARD)`;
  return `LEVEL ${lvl}`;
}

function updateHomeUI() {
  document.getElementById('home-player-name').textContent = state.googleUser ? state.googleUser.name : state.playerName;
  document.getElementById('home-lvl-badge').textContent = state.playerLevel;
  const xpPct = Math.min(100, (state.xp % 100));
  document.getElementById('home-xp-fill').style.width = xpPct + '%';
  document.getElementById('home-coins').textContent = state.coins.toLocaleString();
  document.getElementById('home-gems').textContent = state.gems.toLocaleString();
  document.getElementById('home-play-label').textContent = getLevelTag(state.currentLevel);
  const sfxText = state.sfxOn ? '🔊' : '🔇';
  const musText = state.musicOn ? '♪' : '✕';
  document.getElementById('home-sfx-btn').textContent = sfxText;
  document.getElementById('home-music-btn').textContent = musText;
  document.getElementById('battle-sfx-btn').textContent = sfxText;
  document.getElementById('battle-music-btn').textContent = musText;
}

/* ==================== MODALS ==================== */
function openModal(html) {
  modalCard.innerHTML = html;
  modalOverlay.classList.remove('hidden');
}

function closeModal() {
  modalOverlay.classList.add('hidden');
}

function openProfileModal() {
  const syncedText = state.googleUser
    ? `Signed in as <b>${state.googleUser.name}</b>`
    : 'Sign in with Google to sync progress across devices.';
  openModal(`
    <h2>PROFILE & SYNC</h2>
    <p>${syncedText}</p>
    <p>Level: <b>${state.playerLevel}</b> &nbsp;|&nbsp; Unlocked: <b>${state.unlockedLevel}/100</b></p>
    <button class="modal-btn" id="m-google-btn">${state.googleUser ? 'SWITCH GOOGLE ACCOUNT' : 'SIGN IN WITH GOOGLE'}</button>
    <button class="modal-btn secondary" id="m-close-btn">CLOSE</button>
  `);
  document.getElementById('m-google-btn').onclick = () => {
    playBeep(520, 0.1);
    const name = prompt('Enter Google display name (demo sync):', state.googleUser ? state.googleUser.name : 'Aniket');
    if (name && name.trim()) {
      state.googleUser = { name: name.trim() };
      saveState();
      updateHomeUI();
      openProfileModal();
    }
  };
  document.getElementById('m-close-btn').onclick = closeModal;
}

function openPauseModal() {
  paused = true;
  openModal(`
    <h2>PAUSED</h2>
    <p>${getLevelTag(activeLevel)}</p>
    <button class="modal-btn" id="m-resume-btn">RESUME</button>
    <button class="modal-btn secondary" id="m-restart-btn">RESTART</button>
    <button class="modal-btn secondary" id="m-home-btn">HOME</button>
  `);
  document.getElementById('m-resume-btn').onclick = () => { paused = false; closeModal(); };
  document.getElementById('m-restart-btn').onclick = () => { closeModal(); startLevel(activeLevel); };
  document.getElementById('m-home-btn').onclick = () => { running = false; paused = false; closeModal(); showScreen('home'); };
}

/* ==================== CAMPAIGN MAP (1–100) ==================== */
function renderCampaignMap() {
  const container = document.getElementById('map-nodes-container');
  container.innerHTML = '';

  let totalStars = 0;
  Object.values(state.stars).forEach(s => (totalStars += s));
  document.getElementById('map-total-stars').textContent = `★ ${totalStars} / 300`;
  document.getElementById('map-current-strip').textContent = `CURRENT: ${getLevelTag(state.currentLevel)}`;

  const totalLevels = 100;
  const height = 3400;
  container.style.minHeight = height + 'px';

  const points = [];
  for (let i = 1; i <= totalLevels; i++) {
    const t = (i - 1) / (totalLevels - 1);
    const y = height - 80 - t * (height - 160);
    const xPct = 50 + Math.sin(i * 0.65) * 30;
    points.push({ lvl: i, xPct, y });
  }

  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('width', '100%');
  svg.setAttribute('height', height);
  svg.style.position = 'absolute';
  svg.style.inset = '0';
  svg.style.pointerEvents = 'none';

  let d = '';
  points.forEach((p, idx) => {
    d += (idx === 0 ? 'M ' : ' L ') + (p.xPct * 4.2) + ' ' + p.y;
  });
  const path = document.createElementNS(svgNS, 'path');
  path.setAttribute('d', d);
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', 'rgba(255,235,180,0.55)');
  path.setAttribute('stroke-width', '14');
  path.setAttribute('stroke-linecap', 'round');
  path.setAttribute('stroke-linejoin', 'round');
  svg.appendChild(path);
  svg.setAttribute('viewBox', `0 0 420 ${height}`);
  svg.setAttribute('preserveAspectRatio', 'none');
  container.appendChild(svg);

  points.forEach(p => {
    const btn = document.createElement('button');
    btn.className = 'map-node';
    const isUnlocked = p.lvl <= state.unlockedLevel;
    const isCurrent = p.lvl === state.currentLevel;
    const isBoss = p.lvl % 10 === 0;
    const isHard = !isBoss && p.lvl % 5 === 0;

    if (!isUnlocked) btn.classList.add('locked');
    if (isCurrent) btn.classList.add('current');
    if (isHard) btn.classList.add('hard');
    if (isBoss) btn.classList.add('boss');

    btn.style.left = p.xPct + '%';
    btn.style.top = p.y + 'px';
    btn.textContent = isUnlocked ? p.lvl : '🔒';

    if (isCurrent) {
      const tag = document.createElement('span');
      tag.className = 'node-tag';
      tag.textContent = 'PLAY';
      btn.appendChild(tag);
    } else if (isBoss) {
      const tag = document.createElement('span');
      tag.className = 'node-tag';
      tag.textContent = 'BOSS';
      btn.appendChild(tag);
    } else if (isHard) {
      const tag = document.createElement('span');
      tag.className = 'node-tag';
      tag.textContent = 'HARD';
      btn.appendChild(tag);
    }

    const earned = state.stars[p.lvl] || 0;
    if (isUnlocked && earned > 0) {
      const st = document.createElement('span');
      st.className = 'node-stars';
      st.textContent = '★'.repeat(earned) + '☆'.repeat(3 - earned);
      btn.appendChild(st);
    }

    btn.onclick = () => {
      if (!isUnlocked) {
        playBeep(180, 0.1, 'sawtooth');
        return;
      }
      playBeep(520, 0.08);
      state.currentLevel = p.lvl;
      saveState();
      startLevel(p.lvl);
    };

    container.appendChild(btn);
  });

  const target = points[state.currentLevel - 1];
  if (target) {
    const sc = document.getElementById('map-scroll');
    setTimeout(() => {
      sc.scrollTop = Math.max(0, target.y - sc.clientHeight * 0.6);
    }, 30);
  }
}

/* ==================== BATTLE ENGINE ==================== */
const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const battleBg = new Image();
battleBg.src = 'assets/bg_battle.png';

let running = false;
let paused = false;
let activeLevel = 1;
let towers = [];
let lanes = [];
let troops = [];
let particles = [];
let shockwaves = [];
let dragFrom = null;
let dragPos = null;
let lastTime = 0;
let speedBoostTimer = 0;
let shieldTimer = 0;
let aiTimer = 0;
let startTime = 0;

function resizeCanvas() {
  const rect = canvas.parentElement.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.max(1, Math.floor(rect.width * dpr));
  canvas.height = Math.max(1, Math.floor(rect.height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

window.addEventListener('resize', resizeCanvas);

function buildLevel(lvl) {
  const rect = canvas.parentElement.getBoundingClientRect();
  const W = rect.width || 380;
  const H = rect.height || 560;
  const isBoss = lvl % 10 === 0;
  const isHard = !isBoss && lvl % 5 === 0;

  const list = [];
  if (lvl === 1) {
    list.push({ id: 1, x: W * 0.24, y: H * 0.72, owner: 'blue', count: 10, max: 50, regen: 0.7, spawnCd: 0 });
    list.push({ id: 2, x: W * 0.50, y: H * 0.48, owner: 'neutral', count: 6, max: 50, regen: 0, spawnCd: 0 });
    list.push({ id: 3, x: W * 0.76, y: H * 0.26, owner: 'red', count: 8, max: 50, regen: 0.45, spawnCd: 0 });
  } else {
    const enemyFactions = ['red'];
    if (lvl >= 3) enemyFactions.push('yellow');
    if (lvl >= 11) enemyFactions.push('purple');
    if (lvl >= 26) enemyFactions.push('green');
    if (lvl >= 51) enemyFactions.push('orange');

    list.push({ id: 1, x: W * 0.18, y: H * 0.22, owner: 'blue', count: 18, max: 60, regen: 0.9, spawnCd: 0 });
    list.push({ id: 2, x: W * 0.18, y: H * 0.78, owner: 'blue', count: 16, max: 60, regen: 0.9, spawnCd: 0 });
    list.push({ id: 3, x: W * 0.50, y: H * 0.50, owner: 'neutral', count: 10 + Math.floor(lvl / 5), max: 60, regen: 0, spawnCd: 0 });

    const enemySlots = [
      { x: W * 0.82, y: H * 0.22 },
      { x: W * 0.82, y: H * 0.78 },
      { x: W * 0.65, y: H * 0.36 },
      { x: W * 0.65, y: H * 0.64 }
    ];
    enemySlots.forEach((s, i) => {
      const f = enemyFactions[i % enemyFactions.length];
      const baseCount = 12 + Math.floor(lvl * 0.4) + (isBoss ? 12 : isHard ? 6 : 0);
      list.push({
        id: 4 + i,
        x: s.x,
        y: s.y,
        owner: i < Math.min(enemySlots.length, 2 + Math.floor(lvl / 8)) ? f : 'neutral',
        count: baseCount,
        max: isBoss ? 80 : 60,
        regen: 0.5 + (lvl * 0.008) + (isBoss ? 0.3 : 0),
        spawnCd: 0,
        boss: isBoss && i === 0
      });
    });
  }
  return list;
}

function startLevel(lvl) {
  activeLevel = lvl;
  showScreen('battle');
  resizeCanvas();
  towers = buildLevel(lvl);
  lanes = [];
  troops = [];
  particles = [];
  shockwaves = [];
  dragFrom = null;
  dragPos = null;
  speedBoostTimer = 0;
  shieldTimer = 0;
  aiTimer = 1.2;
  paused = false;
  running = true;
  startTime = performance.now();

  document.getElementById('battle-level-title').textContent = getLevelTag(lvl);

  const tut = document.getElementById('tutorial-overlay');
  if (lvl === 1 && !state.tutorialDone) {
    tut.classList.remove('hidden');
  } else {
    tut.classList.add('hidden');
  }

  lastTime = performance.now();
  requestAnimationFrame(loop);
}

function getPointer(e) {
  const rect = canvas.getBoundingClientRect();
  const pt = e.touches ? e.touches[0] : e;
  return { x: pt.clientX - rect.left, y: pt.clientY - rect.top };
}

function towerAt(x, y) {
  return towers.find(t => Math.hypot(t.x - x, t.y - y) <= 34);
}

function addOrToggleLane(from, to) {
  if (!from || !to || from.id === to.id) return;
  const exists = lanes.findIndex(l => l.from.id === from.id && l.to.id === to.id);
  if (exists >= 0) {
    lanes.splice(exists, 1);
    return;
  }
  const out = lanes.filter(l => l.from.id === from.id);
  if (out.length >= 3) {
    const idx = lanes.indexOf(out[0]);
    if (idx >= 0) lanes.splice(idx, 1);
  }
  lanes.push({ from, to });
  playBeep(600, 0.06);
  if (activeLevel === 1 && !state.tutorialDone) {
    document.getElementById('tutorial-text').textContent = 'Bahut badhiya! Soldiers ja rahe hain — saare towers capture karo!';
  }
}

canvas.addEventListener('pointerdown', e => {
  if (!running || paused) return;
  const p = getPointer(e);
  const t = towerAt(p.x, p.y);
  if (t && t.owner === 'blue') {
    dragFrom = t;
    dragPos = p;
  }
});

canvas.addEventListener('pointermove', e => {
  if (!dragFrom) return;
  dragPos = getPointer(e);
});

canvas.addEventListener('pointerup', e => {
  if (!dragFrom) return;
  const p = dragPos || getPointer(e);
  const target = towerAt(p.x, p.y);
  if (target && target.id !== dragFrom.id) {
    addOrToggleLane(dragFrom, target);
  }
  dragFrom = null;
  dragPos = null;
});

function spawnPop(x, y, color, count = 6, size = 3.5) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 35 + Math.random() * 65;
    particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.35, color, size });
  }
}

function spawnShockwave(x, y, color) {
  shockwaves.push({ x, y, r: 10, maxR: 42, life: 0.3, color });
}

function updateDominanceBar() {
  const counts = {};
  let total = 0;
  towers.forEach(t => {
    if (t.owner === 'neutral') return;
    const v = Math.max(1, Math.round(t.count));
    counts[t.owner] = (counts[t.owner] || 0) + v;
    total += v;
  });
  const bar = document.getElementById('dominance-bar');
  bar.innerHTML = '';
  if (total === 0) return;
  Object.keys(counts).forEach(f => {
    const pct = Math.round((counts[f] / total) * 100);
    const seg = document.createElement('div');
    seg.className = 'dom-seg';
    seg.style.width = pct + '%';
    seg.style.background = FACTION_COLORS[f].body;
    seg.textContent = pct >= 14 ? `${FACTION_COLORS[f].name} ${pct}%` : '';
    bar.appendChild(seg);
  });
}

function checkWinLoss() {
  const blueCount = towers.filter(t => t.owner === 'blue').length + troops.filter(u => u.owner === 'blue').length;
  const enemyCount = towers.filter(t => t.owner !== 'blue' && t.owner !== 'neutral').length + troops.filter(u => u.owner !== 'blue').length;
  const allBlue = towers.every(t => t.owner === 'blue');

  if (allBlue) {
    running = false;
    state.tutorialDone = true;
    const secs = (performance.now() - startTime) / 1000;
    const earnedStars = secs < 35 ? 3 : secs < 65 ? 2 : 1;
    state.stars[activeLevel] = Math.max(state.stars[activeLevel] || 0, earnedStars);
    state.coins += 120 + activeLevel * 10;
    state.gems += activeLevel % 10 === 0 ? 15 : activeLevel % 5 === 0 ? 5 : 2;
    state.xp += 35;
    while (state.xp >= 100) {
      state.xp -= 100;
      state.playerLevel += 1;
    }
    if (activeLevel >= state.unlockedLevel && activeLevel < 100) {
      state.unlockedLevel = activeLevel + 1;
    }
    state.currentLevel = Math.min(100, activeLevel + 1);
    saveState();

    // Star pop sound sequence
    for (let s = 0; s < earnedStars; s++) {
      setTimeout(() => sfxStarDing(s), s * 250);
    }

    let starsHtml = '';
    for (let s = 0; s < 3; s++) {
      if (s < earnedStars) {
        starsHtml += `<span class="star-pop">★</span>`;
      } else {
        starsHtml += `<span style="font-size:36px;color:#546e7a;">☆</span>`;
      }
    }

    openModal(`
      <h2>MEGA CAPTURE!</h2>
      <div style="margin:10px 0;">${starsHtml}</div>
      <p>Coins +${120 + activeLevel * 10}</p>
      <button class="modal-btn" id="m-next-btn">NEXT LEVEL</button>
      <button class="modal-btn secondary" id="m-map-btn">TOUR MAP</button>
    `);
    document.getElementById('m-next-btn').onclick = () => { closeModal(); startLevel(state.currentLevel); };
    document.getElementById('m-map-btn').onclick = () => { closeModal(); showScreen('map'); };
  } else if (blueCount === 0 && enemyCount > 0) {
    running = false;
    playBeep(190, 0.3, 'sawtooth');
    openModal(`
      <h2>DEFEAT</h2>
      <p>Try again and capture the center bridge first!</p>
      <button class="modal-btn" id="m-retry-btn">RETRY</button>
      <button class="modal-btn secondary" id="m-map-btn">TOUR MAP</button>
    `);
    document.getElementById('m-retry-btn').onclick = () => { closeModal(); startLevel(activeLevel); };
    document.getElementById('m-map-btn').onclick = () => { closeModal(); showScreen('map'); };
  }
}

function update(dt) {
  if (speedBoostTimer > 0) speedBoostTimer = Math.max(0, speedBoostTimer - dt);
  if (shieldTimer > 0) shieldTimer = Math.max(0, shieldTimer - dt);

  towers.forEach(t => {
    if (t.owner !== 'neutral') {
      t.count = Math.min(t.max, t.count + t.regen * dt);
      const outLanes = lanes.filter(l => l.from.id === t.id);
      if (outLanes.length > 0 && t.count >= 2) {
        const rate = (t.owner === 'blue' && speedBoostTimer > 0) ? 0.42 : 0.78;
        t.spawnCd -= dt;
        if (t.spawnCd <= 0) {
          t.spawnCd = rate;
          outLanes.forEach(l => {
            troops.push({
              x: t.x,
              y: t.y,
              from: t,
              to: l.to,
              owner: t.owner,
              speed: (t.owner === 'blue' && speedBoostTimer > 0) ? 135 : 85,
              phase: Math.random() * Math.PI * 2,
              dir: l.to.x >= t.x ? 1 : -1
            });
          });
        }
      }
    }
  });

  // Simple AI
  aiTimer -= dt;
  if (aiTimer <= 0) {
    aiTimer = 1.6;
    towers.filter(t => t.owner !== 'blue' && t.owner !== 'neutral').forEach(ai => {
      const existing = lanes.filter(l => l.from.id === ai.id);
      if (existing.length < 1 && ai.count >= 10) {
        const targets = towers.filter(x => x.id !== ai.id && x.owner !== ai.owner);
        if (targets.length) {
          targets.sort((a, b) => Math.hypot(a.x - ai.x, a.y - ai.y) - Math.hypot(b.x - ai.x, b.y - ai.y));
          lanes.push({ from: ai, to: targets[0] });
        }
      }
    });
  }

  // Mid-lane Soldier vs Soldier Clash (Sparks + Sound + Death puff)
  for (let i = troops.length - 1; i >= 0; i--) {
    const a = troops[i];
    if (!a) continue;
    for (let j = i - 1; j >= 0; j--) {
      const b = troops[j];
      if (!b || a.owner === b.owner) continue;
      if (Math.hypot(a.x - b.x, a.y - b.y) < 16) {
        const mx = (a.x + b.x) / 2;
        const my = (a.y + b.y) / 2;
        spawnPop(mx, my, '#fff176', 7, 3); // metallic sparks
        spawnPop(mx, my, '#cfd8dc', 4, 5); // death smoke
        sfxClash();
        sfxDeath();
        troops.splice(i, 1);
        troops.splice(j, 1);
        i--;
        break;
      }
    }
  }

  // Move troops & handle tower hits
  for (let i = troops.length - 1; i >= 0; i--) {
    const u = troops[i];
    const dx = u.to.x - u.x;
    const dy = u.to.y - u.y;
    const dist = Math.hypot(dx, dy);
    u.phase += dt * 14;
    u.dir = dx >= 0 ? 1 : -1;

    if (dist < 22) {
      const target = u.to;
      if (target.owner === u.owner) {
        target.count = Math.min(target.max, target.count + 0.5);
      } else {
        if (target.owner === 'blue' && shieldTimer > 0) {
          spawnPop(u.x, u.y, '#64b5f6', 6);
          sfxClash();
        } else {
          target.count -= 1;
          spawnPop(u.x, u.y, FACTION_COLORS[u.owner].body, 6);
          spawnShockwave(target.x, target.y, FACTION_COLORS[u.owner].roof);
          sfxHitTower();
          if (target.count <= 0) {
            target.owner = u.owner;
            target.count = 4;
            target.regen = target.owner === 'blue' ? 0.85 : 0.55;
            lanes = lanes.filter(l => l.from.id !== target.id);
            sfxCapture(target.owner === 'blue');
            spawnShockwave(target.x, target.y, '#ffd84d');
          }
        }
      }
      troops.splice(i, 1);
      continue;
    }
    u.x += (dx / dist) * u.speed * dt;
    u.y += (dy / dist) * u.speed * dt;
  }

  // Particles & Shockwaves
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0) particles.splice(i, 1);
  }
  for (let i = shockwaves.length - 1; i >= 0; i--) {
    const s = shockwaves[i];
    s.r += 110 * dt;
    s.life -= dt;
    if (s.life <= 0) shockwaves.splice(i, 1);
  }

  updateDominanceBar();
  checkWinLoss();
}

function drawHeroSoldier(u) {
  const col = FACTION_COLORS[u.owner];
  const bob = Math.abs(Math.sin(u.phase)) * 3;
  const swing = Math.sin(u.phase * 1.3) * 0.45;

  ctx.save();
  ctx.translate(u.x, u.y - bob);
  ctx.scale(u.dir, 1);

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.ellipse(0, 10 + bob, 7, 3, 0, 0, Math.PI * 2);
  ctx.fill();

  // Armour torso
  ctx.fillStyle = col.body;
  ctx.strokeStyle = '#1b2631';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(-6, -3, 12, 11, 3);
  ctx.fill();
  ctx.stroke();

  // Chest belt / strap
  ctx.fillStyle = '#5d4037';
  ctx.fillRect(-6, 3, 12, 2.5);

  // Round shield (left side)
  ctx.fillStyle = col.roof;
  ctx.strokeStyle = '#ffd54f';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(-6, 2, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Head
  ctx.fillStyle = '#ffe0b2';
  ctx.beginPath();
  ctx.arc(0, -7, 5, 0, Math.PI * 2);
  ctx.fill();

  // Helmet + goggles
  ctx.fillStyle = col.roof;
  ctx.strokeStyle = '#1b2631';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, -8.5, 5.8, Math.PI, 0);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#263238';
  ctx.fillRect(-3.5, -10, 7, 2.2);

  // Swinging Sword (right hand)
  ctx.save();
  ctx.translate(6, 1);
  ctx.rotate(-0.6 + swing);
  ctx.fillStyle = '#eceff1';
  ctx.strokeStyle = '#37474f';
  ctx.lineWidth = 1;
  ctx.fillRect(0, -11, 2.5, 11);
  ctx.strokeRect(0, -11, 2.5, 11);
  ctx.fillStyle = '#ffd54f';
  ctx.fillRect(-2, -1.5, 6.5, 2.2);
  ctx.restore();

  ctx.restore();
}

function draw() {
  const rect = canvas.parentElement.getBoundingClientRect();
  const W = rect.width;
  const H = rect.height;
  ctx.clearRect(0, 0, W, H);

  if (battleBg.complete && battleBg.naturalWidth > 0) {
    ctx.drawImage(battleBg, 0, 0, W, H);
  } else {
    ctx.fillStyle = '#6db34a';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#3c9ed6';
    ctx.fillRect(W * 0.42, 0, W * 0.16, H);
    ctx.fillStyle = '#b0a695';
    ctx.fillRect(W * 0.39, H * 0.22, W * 0.22, 28);
    ctx.fillRect(W * 0.39, H * 0.47, W * 0.22, 28);
    ctx.fillRect(W * 0.39, H * 0.72, W * 0.22, 28);
  }

  lanes.forEach(l => {
    const col = FACTION_COLORS[l.from.owner].lane;
    ctx.save();
    ctx.strokeStyle = col;
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(l.from.x, l.from.y);
    ctx.lineTo(l.to.x, l.to.y);
    ctx.stroke();
    ctx.restore();
  });

  if (dragFrom && dragPos) {
    ctx.save();
    ctx.strokeStyle = '#80d8ff';
    ctx.lineWidth = 8;
    ctx.setLineDash([12, 8]);
    ctx.beginPath();
    ctx.moveTo(dragFrom.x, dragFrom.y);
    ctx.lineTo(dragPos.x, dragPos.y);
    ctx.stroke();
    ctx.restore();
  }

  // Shockwaves
  shockwaves.forEach(s => {
    ctx.save();
    ctx.strokeStyle = s.color;
    ctx.globalAlpha = Math.max(0, s.life * 3);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  });

  // Hero Soldiers with Helmet + Sword + Shield
  troops.forEach(drawHeroSoldier);

  // Towers
  towers.forEach(t => {
    const col = FACTION_COLORS[t.owner];
    ctx.save();
    ctx.translate(t.x, t.y);
    if (t.owner === 'blue' && shieldTimer > 0) {
      ctx.strokeStyle = '#64b5f6';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 36, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 22, 26, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = col.body;
    ctx.strokeStyle = '#1b2631';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-22, -20, 44, 42, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = col.roof;
    ctx.beginPath();
    ctx.roundRect(-25, -26, 50, 14, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = '900 18px Segoe UI, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.lineWidth = 3;
    const label = String(Math.floor(t.count));
    ctx.strokeText(label, 0, 3);
    ctx.fillText(label, 0, 3);
    ctx.restore();
  });

  // Particles
  particles.forEach(p => {
    ctx.fillStyle = p.color;
    ctx.globalAlpha = Math.max(0, p.life * 2.5);
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size || 4, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.globalAlpha = 1;
}

function loop(now) {
  if (!running) return;
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  if (!paused) update(dt);
  draw();
  requestAnimationFrame(loop);
}

/* ==================== POWER-UPS ==================== */
document.querySelectorAll('.power-btn').forEach(btn => {
  btn.onclick = () => {
    if (!running || paused) return;
    const p = btn.dataset.power;
    if (p === 'speed') {
      speedBoostTimer = 6;
      playBeep(740, 0.12);
    } else if (p === 'bomb') {
      const enemy = towers.find(t => t.owner !== 'blue' && t.owner !== 'neutral');
      if (enemy) {
        enemy.count = Math.max(1, enemy.count - 8);
        spawnPop(enemy.x, enemy.y, '#ff7043', 12, 5);
        spawnShockwave(enemy.x, enemy.y, '#ff5722');
        playBeep(160, 0.25, 'sawtooth');
      }
    } else if (p === 'shield') {
      shieldTimer = 6;
      playBeep(620, 0.15);
    } else if (p === 'upgrade') {
      towers.filter(t => t.owner === 'blue').forEach(t => {
        t.count = Math.min(t.max, t.count + 5);
        spawnPop(t.x, t.y, '#69f0ae', 8);
      });
      playBeep(820, 0.15);
    }
  };
});

/* ==================== BUTTON BINDINGS ==================== */
document.getElementById('btn-play-current').onclick = () => startLevel(state.currentLevel);
document.getElementById('btn-open-map').onclick = () => showScreen('map');
document.getElementById('nav-map-btn').onclick = () => showScreen('map');
document.getElementById('map-back-btn').onclick = () => showScreen('home');
document.getElementById('map-battle-btn').onclick = () => startLevel(state.currentLevel);
document.getElementById('open-profile-btn').onclick = openProfileModal;
document.getElementById('home-settings-btn').onclick = openProfileModal;
document.getElementById('battle-pause-btn').onclick = openPauseModal;

document.getElementById('tutorial-skip-btn').onclick = () => {
  state.tutorialDone = true;
  saveState();
  document.getElementById('tutorial-overlay').classList.add('hidden');
};

function toggleSfx() { state.sfxOn = !state.sfxOn; saveState(); updateHomeUI(); }
function toggleMusic() { state.musicOn = !state.musicOn; saveState(); updateHomeUI(); }
document.getElementById('home-sfx-btn').onclick = toggleSfx;
document.getElementById('battle-sfx-btn').onclick = toggleSfx;
document.getElementById('home-music-btn').onclick = toggleMusic;
document.getElementById('battle-music-btn').onclick = toggleMusic;

updateHomeUI();
