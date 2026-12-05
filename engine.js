let StoryDB = null;
const State = {
  started: false, loopRunning: false, sceneId: 'dalston',
  clarity: 50, elizabethTrust: 0, complicit: false, cuticleBleeding: false,
  manuscriptStage: 1, player: { x: 180, y: 158, stepTimer: 0 },
  keys: {}, touchDir: 0, activeDialogue: null, flags: {}
};

async function loadStory() {
  const res = await fetch('story.json');
  StoryDB = await res.json();
}

const canvas = document.getElementById('pixel-canvas');
const ctx = canvas.getContext('2d');

function updateHUD() {
  document.getElementById('hud-clarity').innerText = State.clarity + '%';
  document.getElementById('hud-stress').innerText = State.cuticleBleeding ? 'В КРОВИ' : 'ЦЕЛА';
  document.getElementById('game-wrapper').classList.toggle('drugged', State.clarity < 45);
}

function changeScene(id) {
  State.sceneId = id;
  State.player.x = 52;
  document.getElementById('chapter-label').innerText = StoryDB.scenes[id].title;
  closeDialogue();
}

function handleChoice(ch) {
  if (ch.clarityDelta) State.clarity = Math.max(0, Math.min(100, State.clarity + ch.clarityDelta));
  if (ch.trustDelta) State.elizabethTrust += ch.trustDelta;
  if (typeof ch.setComplicit === 'boolean') State.complicit = ch.setComplicit;
  if (ch.flag) State.flags[ch.flag] = true;
  updateHUD();

  if (ch.gotoScene) return changeScene(ch.gotoScene);
  if (ch.triggerEnding) return triggerEnding();
  if (ch.clarityBranch) {
    const branch = State.clarity >= ch.clarityBranch.threshold ? ch.clarityBranch.high : ch.clarityBranch.low;
    return renderNode(branch);
  }
  if (ch.next) return renderNode(ch.next);
  closeDialogue();
}

function renderNode(node) {
  if (node.setManuscript) State.manuscriptStage = node.setManuscript;
  State.activeDialogue = true;
  document.getElementById('thomas-thought-box').classList.add('active');
  document.getElementById('speaker-name').innerText = node.speaker || 'ТОМАС';
  document.getElementById('dialogue-text').innerText = node.text || '';
  document.getElementById('subtext-hint').innerText = node.hint || '';

  const cBox = document.getElementById('choices-box');
  cBox.innerHTML = '';
  const choices = node.choices || [];
  if (choices.length > 0) {
    choices.forEach(ch => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'choice-btn';
      btn.innerHTML = `<span>▸ ${ch.text}</span><span style="color:#d8b580;font-size:11px">${ch.tag || ''}</span>`;
      btn.onclick = () => handleChoice(ch);
      cBox.appendChild(btn);
    });
  } else {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'choice-btn';
    btn.innerHTML = `<span>▸ Продолжить осмотр</span><span>[E / Тап]</span>`;
    btn.onclick = closeDialogue;
    cBox.appendChild(btn);
  }
}

function closeDialogue() {
  State.activeDialogue = false;
  document.getElementById('thomas-thought-box').classList.remove('active');
  document.getElementById('choices-box').innerHTML = '';
  document.getElementById('speaker-name').innerText = 'ТОМАС';
}

function triggerEnding() {
  let title = 'КОНЦОВКА I (КАНОН): «ПОКА СМЕРТЬ НЕ РАЗЛУЧИТ НАС»';
  let text = 'Ты остаёшься в иллюзии с живым братом, отпустив мёртвую в ледяную воду часовни на Уз.';
  if (State.clarity >= 85 && State.cuticleBleeding && !State.complicit) {
    title = 'КОНЦОВКА V (СКРЫТАЯ): «ИДЕАЛЬНЫЙ ДУБЛЯЖ»';
    text = 'Ты перехватываешь сценарий раньше Ника и сам подаёшь ему кружку пересоленного чая с неподвижной улыбкой до ушей.';
  } else if (State.clarity >= 65 && State.complicit) {
    title = 'КОНЦОВКА II: «СЛЕПОЕ ПЯТНО ЛЮБВИ»';
    text = 'Иллюзия спадает. Ты закрываешь дверь перед Элизабет и остаёшься с Ником — вам больше не нужна маска Элис.';
  } else if (State.clarity >= 65 && !State.complicit) {
    title = 'КОНЦОВКА III: «ТРЕБНИК МЭРИ»';
    text = 'Ты отталкиваешь Ника, оставляешь кольцо на камнях часовни и уходишь с Элизабет в полицию.';
  } else if (State.clarity >= 35) {
    title = 'КОНЦОВКА IV: «ХОЛОДНАЯ ВОДА»';
    text = 'Правда и таблетки сталкиваются слишком резко. Ты спускаешься на 42 ступени под воду, повторяя судьбу Мэри.';
  }
  document.getElementById('modal-title').innerText = title;
  document.getElementById('modal-body').innerText = text;
  document.getElementById('modal').classList.add('open');
}

function renderScene() {
  if (!StoryDB) return;
  const sc = StoryDB.scenes[State.sceneId];
  ctx.fillStyle = sc.bg; ctx.fillRect(0, 0, 480, 240);
  ctx.fillStyle = sc.wall; ctx.fillRect(16, 18, 448, 134);
  ctx.fillStyle = sc.floor; ctx.fillRect(16, 152, 448, 72);

  let nearItem = null;
  for (const item of sc.items) {
    ctx.fillStyle = '#5c4b3e';
    ctx.fillRect(item.x, item.y, item.w, item.h);
    if (Math.abs((State.player.x + 10) - (item.x + item.w/2)) < 46) nearItem = item;
  }

  const px = Math.round(State.player.x), py = Math.round(State.player.y);
  ctx.fillStyle = '#171619'; ctx.fillRect(px + 2, py - 8, 16, 26);
  ctx.fillStyle = '#c8c2bb'; ctx.fillRect(px + 3, py - 22, 14, 14);
  ctx.fillStyle = '#121114'; ctx.fillRect(px + 2, py - 25, 16, 7);

  if (nearItem && !State.activeDialogue) {
    ctx.fillStyle = 'rgba(17,15,16,0.92)';
    ctx.fillRect(nearItem.x - 20, nearItem.y - 24, nearItem.label.length * 6 + 12, 16);
    ctx.fillStyle = '#d4af7a'; ctx.font = '10px monospace';
    ctx.fillText(nearItem.label, nearItem.x - 14, nearItem.y - 12);
  }
}

function gameLoop() {
  if (State.started && !State.activeDialogue && !document.getElementById('modal').classList.contains('open')) {
    if (State.keys['a'] || State.keys['arrowleft'] || State.touchDir === -1) State.player.x = Math.max(28, State.player.x - 2.2);
    if (State.keys['d'] || State.keys['arrowright'] || State.touchDir === 1) State.player.x = Math.min(432, State.player.x + 2.2);
  }
  renderScene();
  requestAnimationFrame(gameLoop);
}

function checkInteraction() {
  const sc = StoryDB.scenes[State.sceneId];
  for (const item of sc.items) {
    if (Math.abs((State.player.x + 10) - (item.x + item.w/2)) < 46) {
      renderNode(item);
      return;
    }
  }
}

window.addEventListener('DOMContentLoaded', async () => {
  await loadStory();
  document.getElementById('btn-new-game').onclick = () => {
    document.getElementById('cover-screen').style.display = 'none';
    document.getElementById('btn-continue').style.display = 'flex';
    State.started = true;
    changeScene('dalston');
    if (!State.loopRunning) { State.loopRunning = true; requestAnimationFrame(gameLoop); }
  };
  document.getElementById('btn-continue').onclick = () => { document.getElementById('cover-screen').style.display = 'none'; };
  document.getElementById('hud-menu-btn').onclick = () => { document.getElementById('cover-screen').style.display = 'flex'; };
  document.getElementById('hud-cuticle-btn').onclick = () => {
    State.cuticleBleeding = true;
    State.clarity = Math.min(100, State.clarity + 8);
    updateHUD();
    renderNode({ speaker: 'ТОМАС', text: 'Ты срываешь кутикулу до крови и поправляешь манжету. Резкая боль прорезает туман.', hint: '+8% Ясность' });
  };
  document.getElementById('hud-manuscript-btn').onclick = () => {
    document.getElementById('modal-title').innerText = 'РУКОПИСЬ ЭЛИС';
    document.getElementById('modal-body').innerText = StoryDB.manuscripts[State.manuscriptStage];
    document.getElementById('modal').classList.add('open');
  };
  document.getElementById('modal-close-btn').onclick = () => document.getElementById('modal').classList.remove('open');
  document.getElementById('btn-interact').onclick = () => State.activeDialogue ? closeDialogue() : checkInteraction();
  document.getElementById('btn-left').ontouchstart = (e) => { e.preventDefault(); State.touchDir = -1; };
  document.getElementById('btn-right').ontouchstart = (e) => { e.preventDefault(); State.touchDir = 1; };
  document.getElementById('btn-left').ontouchend = () => State.touchDir = 0;
  document.getElementById('btn-right').ontouchend = () => State.touchDir = 0;

  canvas.addEventListener('pointerdown', (e) => {
    if (!State.started || State.activeDialogue) return;
    const rect = canvas.getBoundingClientRect();
    const clickX = ((e.clientX - rect.left) / rect.width) * 480;
    const sc = StoryDB.scenes[State.sceneId];
    for (const item of sc.items) {
      if (clickX >= item.x - 18 && clickX <= item.x + item.w + 18) {
        State.player.x = Math.max(30, Math.min(430, item.x - 12));
        renderNode(item);
        return;
      }
    }
    State.player.x = Math.max(30, Math.min(430, clickX - 10));
  });

  window.addEventListener('keydown', e => {
    State.keys[e.key.toLowerCase()] = true;
    if (e.key === ' ' || e.key.toLowerCase() === 'e') State.activeDialogue ? closeDialogue() : checkInteraction();
  });
  window.addEventListener('keyup', e => { State.keys[e.key.toLowerCase()] = false; });
});
