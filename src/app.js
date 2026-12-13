(function () {
  'use strict';

  const { Engine, Themes, Audio, Storage, DiveRenderer } = window.UmEmUmMilhao;

  const CHALLENGE_ROUNDS = 5;
  const CHALLENGE_SECONDS = 20;
  const SURVIVAL_LIVES = 3;
  const SURVIVAL_SECONDS = 18;

  const state = {
    view: 'menu',
    mode: 'challenge',
    theme: Themes.THEMES[0],
    usedIds: new Set(),
    answers: [],
    score: 0,
    streak: 0,
    lives: SURVIVAL_LIVES,
    timeLeft: CHALLENGE_SECONDS,
    timerId: null,
    lastUrgentSecond: null,
    isFinished: false,
    foundMonkeyThisGame: false,
    prefs: Storage.load(),
  };

  const el = {
    diveCanvas: document.getElementById('dive-canvas'),
    viewMenu: document.getElementById('view-menu'),
    viewIntro: document.getElementById('view-intro'),
    viewSetup: document.getElementById('view-setup'),
    viewGame: document.getElementById('view-game'),
    viewVictory: document.getElementById('view-victory'),
    viewDefeat: document.getElementById('view-defeat'),
    viewSummary: document.getElementById('view-summary'),
    introCaption: document.getElementById('intro-caption'),
    btnStartStory: document.getElementById('btn-start-story'),
    btnSkipIntro: document.getElementById('btn-skip-intro'),
    victoryBadge: document.getElementById('victory-badge'),
    victoryTitle: document.getElementById('victory-title'),
    victoryCaption: document.getElementById('victory-caption'),
    btnVictoryNext: document.getElementById('btn-victory-next'),
    btnVictoryOptions: document.getElementById('btn-victory-options'),
    defeatBadge: document.getElementById('defeat-badge'),
    defeatTitle: document.getElementById('defeat-title'),
    defeatCaption: document.getElementById('defeat-caption'),
    defeatPearls: document.getElementById('defeat-pearls'),
    btnDefeatNext: document.getElementById('btn-defeat-next'),
    btnDefeatReplay: document.getElementById('btn-defeat-replay'),
    btnDefeatOptions: document.getElementById('btn-defeat-options'),
    hudStats: document.getElementById('hud-stats'),
    hudScore: document.getElementById('hud-score'),
    hudComboWrap: document.getElementById('hud-combo-wrap'),
    hudCombo: document.getElementById('hud-combo'),
    hudProgressLabel: document.getElementById('hud-progress-label'),
    hudProgress: document.getElementById('hud-progress'),

    btnHome: document.getElementById('btn-home'),
    btnZen: document.getElementById('btn-zen'),
    zenLabel: document.getElementById('zen-label'),
    btnMute: document.getElementById('btn-mute'),
    muteSvgOn: document.getElementById('mute-svg-on'),
    muteSvgOff: document.getElementById('mute-svg-off'),

    modeChallenge: document.getElementById('mode-challenge'),
    modeSurvival: document.getElementById('mode-survival'),
    btnQuickPlay: document.getElementById('btn-quick-play'),
    recBest: document.getElementById('rec-best'),
    recSecret: document.getElementById('rec-secret'),
    themesCaption: document.getElementById('themes-caption'),
    themeSearch: document.getElementById('theme-search'),
    themeGrid: document.getElementById('theme-grid'),

    stageCluster: document.getElementById('stage-cluster'),
    gameThemeEmoji: document.getElementById('game-theme-emoji'),
    gameThemeTitle: document.getElementById('game-theme-title'),
    btnSwapTheme: document.getElementById('btn-swap-theme'),
    zoneBadge: document.getElementById('zone-badge'),
    depthReadout: document.getElementById('depth-readout'),
    crowdCounter: document.getElementById('crowd-counter'),
    feedbackMessage: document.getElementById('feedback-message'),
    answerForm: document.getElementById('answer-form'),
    inputPill: document.getElementById('input-pill'),
    answerInput: document.getElementById('answer-input'),
    timerTrack: document.getElementById('timer-track'),
    timerBar: document.getElementById('timer-bar'),
    timerText: document.getElementById('timer-text'),
    livesText: document.getElementById('lives-text'),
    usedList: document.getElementById('used-list'),
    btnEndEarly: document.getElementById('btn-end-early'),
    depthRuler: document.getElementById('depth-ruler'),
    depthRailFill: document.getElementById('depth-rail-fill'),
    depthRailMarker: document.getElementById('depth-rail-marker'),

    summaryBadge: document.getElementById('summary-badge'),
    summaryTitle: document.getElementById('summary-title'),
    summaryScore: document.getElementById('summary-score'),
    summaryMonkeyBanner: document.getElementById('summary-monkey-banner'),
    summaryRarest: document.getElementById('summary-rarest'),
    summaryDeepest: document.getElementById('summary-deepest'),
    summaryBest: document.getElementById('summary-best'),
    summaryAnswers: document.getElementById('summary-answers'),
    summaryPearls: document.getElementById('summary-pearls'),
    btnReplay: document.getElementById('btn-replay'),
    btnNextRandom: document.getElementById('btn-next-random'),
    btnBackMenu: document.getElementById('btn-back-menu'),
  };

  let diveRenderer = null;

  function init() {
    diveRenderer = new DiveRenderer(el.diveCanvas);
    diveRenderer.setSceneMode('menu');
    Audio.setMuted(Boolean(state.prefs.muted));
    syncPrefButtons();
    renderMenu();
    bindEvents();
  }

  function syncPrefButtons() {
    const muted = Audio.isMuted();
    el.btnMute.setAttribute('aria-pressed', String(muted));
    el.muteSvgOn.classList.toggle('hidden', muted);
    el.muteSvgOff.classList.toggle('hidden', !muted);

    const zen = Boolean(state.prefs.zenMode);
    el.btnZen.setAttribute('aria-pressed', String(zen));
    el.zenLabel.textContent = zen ? 'Zen' : 'Tempo';
  }

  let rescueDelayTimer = null;

  function clearRescueDelay() {
    if (rescueDelayTimer) {
      clearTimeout(rescueDelayTimer);
      rescueDelayTimer = null;
    }
  }

  function setView(viewName) {
    state.view = viewName;
    el.viewMenu.classList.toggle('hidden', viewName !== 'menu');
    el.viewIntro.classList.toggle('hidden', viewName !== 'intro');
    el.viewSetup.classList.toggle('hidden', viewName !== 'setup');
    el.viewGame.classList.toggle('hidden', viewName !== 'game');
    el.viewVictory.classList.toggle('hidden', viewName !== 'victory');
    el.viewDefeat.classList.toggle('hidden', viewName !== 'defeat');
    el.viewSummary.classList.toggle('hidden', viewName !== 'summary');
    el.hudStats.classList.toggle('hidden', viewName !== 'game');
  }

  function openSetupOptions() {
    clearRescueDelay();
    stopTimer();
    Audio.stopDiveHum();
    diveRenderer.skipVictoryCutscene(false);
    diveRenderer.skipDefeatCutscene(false);
    diveRenderer.setSceneMode('setup');
    setView('setup');
    renderThemePills(el.themeSearch ? el.themeSearch.value : '');
  }

  function playDefeatStory(reasonLabel) {
    clearRescueDelay();
    stopTimer();
    Audio.stopDiveHum();
    state.isFinished = true;
    const { data } = Storage.recordGameEnd(state.mode, state.theme.id, state.score);
    state.prefs = data;

    const failedTheme = state.theme;
    const nextTheme = Themes.getRandomTheme(failedTheme.id);

    // Collect all unguessed 1-in-1,000,000 saving words (up to 6) so the player can read them calmly!
    const exactOnes = failedTheme.items.filter(
      (item) => item.crowd === 1 && !state.usedIds.has(item.id)
    );
    const savingWords =
      exactOnes.length > 0 ? exactOnes.slice(0, 6) : Engine.pickPearls(failedTheme, state.usedIds, 5);

    setView('defeat');
    el.defeatBadge.textContent = `💀 ${reasonLabel || 'Missão falhou'} em ${failedTheme.title} — ${Engine.formatPtNumber(state.score)} pts`;
    el.defeatTitle.textContent = 'Oh não... o macaco não resistiu!';
    el.defeatCaption.textContent = 'Palavras 1 em 1.000.000 que teriam salvado o macaco:';
    el.btnDefeatNext.textContent = `Ir para ${nextTheme.emoji} ${nextTheme.title}`;

    el.defeatPearls.innerHTML = '';
    for (const word of savingWords) {
      const chip = document.createElement('span');
      chip.className = 'pearl-pill';
      chip.textContent = `🐒 ${word.name}`;
      el.defeatPearls.appendChild(chip);
    }

    diveRenderer.startDefeatCutscene({
      onCue(cue) {
        if (cue === 'collapse') {
          Audio.playDefeatTrombone();
        } else if (cue === 'ghost') {
          el.defeatTitle.textContent = 'O macaco virou fantasminha 👻';
          Audio.playGhostAscend();
        }
      },
      onComplete() {
        startGame(nextTheme);
      },
    });
  }

  function playVictoryStory(winningResult) {
    clearRescueDelay();
    stopTimer();
    Audio.stopDiveHum();
    state.isFinished = true;
    const { data, isNewModeBest } = Storage.recordGameEnd(state.mode, state.theme.id, state.score);
    state.prefs = data;

    const completedTheme = state.theme;
    const nextTheme = Themes.getRandomTheme(completedTheme.id);

    setView('victory');
    el.victoryBadge.textContent = isNewModeBest ? '🏆 Novo recorde!' : '🐒 Resgate em andamento';
    el.victoryTitle.textContent = 'Você encontrou o macaco!';
    el.victoryCaption.textContent = `Com "${winningResult.item.name}" (1 em 1.000.000), ele está subindo a bordo!`;

    diveRenderer.startVictoryCutscene({
      onCue(cue) {
        if (cue === 'board') {
          Audio.playRescueBoard();
        } else if (cue === 'ascend') {
          el.victoryTitle.textContent = 'Voltando à superfície!';
          el.victoryCaption.textContent = 'Subindo a todo vapor com o macaco a salvo no submarino...';
          Audio.playAscentWhoosh();
        } else if (cue === 'surface') {
          el.victoryBadge.textContent = `🏆 Vitória em ${completedTheme.title} — ${Engine.formatPtNumber(state.score)} pts`;
          el.victoryTitle.textContent = 'Macaco resgatado!';
          el.victoryCaption.textContent = `De volta à superfície! Indo para o próximo tema: ${nextTheme.emoji} ${nextTheme.title}...`;
          Audio.playRescueVictoryFanfare();
        }
      },
      onComplete() {
        startGame(nextTheme);
      },
    });
  }

  function playIntroStory() {
    stopTimer();
    Audio.stopDiveHum();
    setView('intro');
    el.introCaption.textContent = 'Ops! Nosso macaco pulou no mar...';

    diveRenderer.startIntroCutscene({
      onCue(cue) {
        if (cue === 'jump') {
          el.introCaption.textContent = 'Ops! Nosso macaco pulou no mar atrás de uma banana!';
          Audio.playMonkeyJump();
        } else if (cue === 'splash') {
          el.introCaption.textContent = 'SPLASH! Ele afundou direto para o fundo do mar!';
          Audio.playBigSplash();
        } else if (cue === 'launch') {
          el.introCaption.textContent = 'Vamos mergulhar no submarino para ajudar ele!';
          Audio.playSubLaunch();
        }
      },
      onComplete() {
        openSetupOptions();
      },
    });
  }

  function setRailProgress(progress01) {
    const pct = Math.max(2, Math.min(100, Math.round(progress01 * 100)));
    el.depthRailFill.style.height = `${pct}%`;
    el.depthRailMarker.style.top = `${pct}%`;
  }

  function renderDepthRuler(activeZoneId) {
    const unlocked = Boolean(state.prefs.secretMonkeyUnlocked) || activeZoneId === 'monkey';
    el.depthRuler.innerHTML = '';
    for (const z of Engine.DEPTH_ZONES) {
      const li = document.createElement('li');
      li.className =
        'ruler-step' +
        (z.secret ? ' is-secret' : '') +
        (z.id === activeZoneId ? ' active' : '');
      li.style.setProperty('--zone-accent', z.accent);
      const label = z.secret ? (unlocked ? '🐒 Macaco' : '???') : z.shortName;
      li.innerHTML = `<span class="ruler-dot" aria-hidden="true"></span><span class="ruler-name">${label}</span>`;
      el.depthRuler.appendChild(li);
    }
  }

  function renderThemePills(filterQuery) {
    const q = Engine.normalizeText(filterQuery || '');
    const list = q
      ? Themes.THEMES.filter((t) => Engine.normalizeText(`${t.title} ${t.prompt}`).includes(q))
      : Themes.THEMES;

    el.themesCaption.textContent = q
      ? `${list.length} de ${Themes.THEMES.length} temáticas`
      : `Ou escolha entre ${Themes.THEMES.length} temáticas`;

    el.themeGrid.innerHTML = '';
    if (list.length === 0) {
      el.themeGrid.innerHTML = '<p class="theme-empty-msg">Nenhuma temática encontrada para essa busca.</p>';
      return;
    }

    for (const t of list) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'theme-pill-btn';
      btn.dataset.themeId = t.id;
      btn.innerHTML = `<span class="theme-pill-emoji" aria-hidden="true">${t.emoji}</span><span>${t.title}</span>`;
      btn.addEventListener('click', () => startGame(t));
      el.themeGrid.appendChild(btn);
    }
  }

  function renderMenu() {
    state.prefs = Storage.load();
    const best = state.prefs.bestScores[state.mode] || 0;
    el.recBest.textContent = Engine.formatPtNumber(best);

    if (state.prefs.secretMonkeyUnlocked) {
      el.recSecret.textContent = `🐒 Macaco Secreto (${state.prefs.monkeyFinds}x)`;
      el.recSecret.classList.add('unlocked');
    } else {
      el.recSecret.textContent = 'Nível secreto: ???';
      el.recSecret.classList.remove('unlocked');
    }

    renderThemePills(el.themeSearch ? el.themeSearch.value : '');
  }

  function startGame(theme) {
    clearRescueDelay();
    stopTimer();
    Audio.stopDiveHum();
    diveRenderer.skipVictoryCutscene(false);
    diveRenderer.skipDefeatCutscene(false);
    state.theme = theme || Themes.getRandomTheme();
    state.usedIds = new Set();
    state.answers = [];
    state.score = 0;
    state.streak = 0;
    state.lives = SURVIVAL_LIVES;
    state.isFinished = false;
    state.foundMonkeyThisGame = false;

    setView('game');
    diveRenderer.setSceneMode('game');
    diveRenderer.resetToSurface();

    el.gameThemeEmoji.textContent = state.theme.emoji;
    el.gameThemeTitle.textContent = state.theme.title;
    el.stageCluster.dataset.zone = 'surface';
    el.zoneBadge.textContent = 'Superfície';
    el.depthReadout.textContent = '0 m';
    el.crowdCounter.textContent = '1.000.000';
    setFeedback(`${state.theme.prompt}. Sem repetir!`, 'neutral');

    renderUsedList();
    renderDepthRuler('surface');
    setRailProgress(0.02);
    updateHud();
    resetRoundTimer();

    el.answerInput.value = '';
    el.answerInput.disabled = false;
    el.answerInput.focus();
  }

  function updateHud() {
    el.hudScore.textContent = Engine.formatPtNumber(state.score);
    const mult = state.streak > 1 ? Math.min(3, 1 + (state.streak - 1) * 0.5) : 1;
    if (mult > 1) {
      el.hudComboWrap.classList.remove('hidden');
      el.hudCombo.textContent = `${mult}x`;
    } else {
      el.hudComboWrap.classList.add('hidden');
    }

    if (state.mode === 'challenge') {
      el.hudProgressLabel.textContent = 'Respostas';
      el.hudProgress.textContent = `${state.answers.length}/${CHALLENGE_ROUNDS}`;
      el.livesText.textContent = '';
    } else {
      el.hudProgressLabel.textContent = 'Sequência';
      el.hudProgress.textContent = `${state.answers.length}`;
      el.livesText.textContent = '❤️'.repeat(state.lives) + '🤍'.repeat(Math.max(0, SURVIVAL_LIVES - state.lives));
    }
  }

  function setFeedback(text, kind) {
    el.feedbackMessage.textContent = text;
    el.feedbackMessage.className = 'feedback-line';
    if (kind === 'good') el.feedbackMessage.classList.add('is-good');
    if (kind === 'epic') el.feedbackMessage.classList.add('is-epic');
    if (kind === 'error') el.feedbackMessage.classList.add('is-error');
  }

  function flashError() {
    el.inputPill.classList.remove('flash-error');
    void el.inputPill.offsetWidth;
    el.inputPill.classList.add('flash-error');
  }

  function renderUsedList() {
    el.usedList.innerHTML = '';
    for (let i = state.answers.length - 1; i >= 0; i--) {
      const entry = state.answers[i];
      const chip = document.createElement('span');
      chip.className = 'answer-chip' + (entry.zone.id === 'monkey' ? ' is-monkey' : '');
      chip.style.setProperty('--chip-color', entry.zone.accent);
      const prefix = entry.zone.id === 'monkey' ? '🐒 ' : '';
      const crowdTxt = entry.item.crowd < 1000000 ? `${Engine.formatPtNumber(entry.item.crowd)}/1M` : '—';
      chip.innerHTML = `
        <span class="answer-chip-dot" aria-hidden="true"></span>
        <span>${prefix}${entry.item.name}</span>
        <span class="answer-chip-crowd">${crowdTxt}</span>
      `;
      el.usedList.appendChild(chip);
    }
  }

  function getRoundDuration() {
    return state.mode === 'challenge' ? CHALLENGE_SECONDS : SURVIVAL_SECONDS;
  }

  function stopTimer() {
    if (state.timerId) {
      clearInterval(state.timerId);
      state.timerId = null;
    }
  }

  function resetRoundTimer() {
    stopTimer();
    const total = getRoundDuration();
    state.timeLeft = total;
    state.lastUrgentSecond = null;

    if (state.prefs.zenMode) {
      el.timerTrack.classList.add('hidden');
      el.timerText.textContent = 'Modo Zen';
      return;
    }

    el.timerTrack.classList.remove('hidden');
    updateTimerUI(total, total);

    const startTs = performance.now();
    state.timerId = setInterval(() => {
      if (state.isFinished || state.view !== 'game') {
        stopTimer();
        return;
      }
      const elapsed = (performance.now() - startTs) / 1000;
      const left = Math.max(0, total - elapsed);
      state.timeLeft = left;
      updateTimerUI(left, total);

      const ceilSec = Math.ceil(left);
      if (ceilSec <= 5 && ceilSec > 0 && ceilSec !== state.lastUrgentSecond) {
        state.lastUrgentSecond = ceilSec;
        Audio.playTimerUrgent();
      }

      if (left <= 0) {
        stopTimer();
        handleTimeout();
      }
    }, 100);
  }

  function updateTimerUI(left, total) {
    const pct = Math.max(0, Math.min(100, (left / total) * 100));
    el.timerBar.style.width = `${pct}%`;
    el.timerBar.classList.toggle('is-urgent', left <= 5);
    el.timerText.textContent = `${Math.ceil(left)}s restantes`;
  }

  function handleTimeout() {
    Audio.playError();
    flashError();
    state.streak = 0;

    if (state.mode === 'survival') {
      state.lives -= 1;
      updateHud();
      if (state.lives <= 0) {
        setFeedback('Tempo esgotado! Suas vidas acabaram.', 'error');
        setTimeout(() => finishGame('Tempo esgotado'), 900);
        return;
      }
      setFeedback('Tempo esgotado — menos 1 vida. Tente outra resposta!', 'error');
      resetRoundTimer();
    } else {
      state.answers.push({
        item: { id: `timeout-${Date.now()}`, name: '(Tempo esgotado)', crowd: 1000000 },
        zone: Engine.DEPTH_ZONES[0],
        depthLabel: '0 m',
        score: { totalPoints: 0 },
      });
      renderUsedList();
      updateHud();
      setFeedback('Tempo esgotado nesta rodada (+0 pts).', 'error');
      if (state.answers.length >= CHALLENGE_ROUNDS) {
        setTimeout(() => finishGame('Desafio concluído'), 900);
      } else {
        resetRoundTimer();
      }
    }
  }

  function formatLiveDepth(depth01) {
    const maxIdx = Engine.DEPTH_ZONES.length - 1;
    const bandFloat = Math.max(0, Math.min(maxIdx, depth01 * maxIdx));
    const bandIdx = Math.min(maxIdx, Math.floor(bandFloat));
    const localT = bandFloat - bandIdx;
    const z = Engine.DEPTH_ZONES[bandIdx];
    if (!z) return '0 m';
    if (z.secret) return '∞ km';
    const val = Math.round(z.depthMin + localT * (z.depthMax - z.depthMin));
    return `${Engine.formatPtNumber(val)} ${z.unit}`;
  }

  function handleSubmit(evt) {
    evt.preventDefault();
    if (state.isFinished || state.view !== 'game') return;

    // If a previous dive is still descending and the player submits early, cleanly settle it first
    if (diveRenderer && diveRenderer.isDiving) {
      diveRenderer.finishNow();
      if (state.isFinished) return;
    }

    const raw = el.answerInput.value;
    const result = Engine.evaluateAnswer(raw, state.theme, state.usedIds, state.streak);

    if (result.status === 'empty') {
      el.answerInput.focus();
      return;
    }

    if (result.status === 'duplicate') {
      Audio.playDuplicate();
      flashError();
      el.answerInput.select();
      if (state.mode === 'survival') {
        state.lives -= 1;
        state.streak = 0;
        updateHud();
        if (state.lives <= 0) {
          setFeedback(`Repetida! "${result.matchedAs}" já saiu. Fim de jogo!`, 'error');
          setTimeout(() => finishGame('Resposta repetida'), 900);
          return;
        }
        setFeedback(`Repetida! "${result.matchedAs}" já foi usada — menos 1 vida.`, 'error');
      } else {
        setFeedback(`Você já usou "${result.matchedAs}" nesta partida! Tente outra.`, 'error');
      }
      return;
    }

    if (result.status === 'invalid') {
      Audio.playError();
      flashError();
      el.answerInput.select();
      if (state.mode === 'survival') {
        state.lives -= 1;
        state.streak = 0;
        updateHud();
        if (state.lives <= 0) {
          setFeedback(`"${raw.trim()}" não está em ${state.theme.title}. Fim de jogo!`, 'error');
          setTimeout(() => finishGame('Sem vidas restantes'), 900);
          return;
        }
        setFeedback(`Não encontrei "${raw.trim()}" em ${state.theme.title} — menos 1 vida.`, 'error');
      } else {
        setFeedback(`Não encontrei "${raw.trim()}" em ${state.theme.title}. Tente outra!`, 'error');
      }
      return;
    }

    // VALID UNIQUE ANSWER — lock ID immediately to prevent double-submit during slow descent
    state.usedIds.add(result.item.id);
    state.answers.push(result);
    if (result.secretUnlocked) {
      state.foundMonkeyThisGame = true;
    }
    state.prefs = Storage.recordAnswer(result, state.theme.title);

    el.answerInput.value = '';
    const reachedMonkey = result.zone.id === 'monkey';
    const willFinish = reachedMonkey || (state.mode === 'challenge' && state.answers.length >= CHALLENGE_ROUNDS);

    // Pause turn timer while the submarine slowly journeys through the layers!
    stopTimer();
    if (willFinish) {
      state.isFinished = true;
      el.answerInput.disabled = true;
    }
    el.timerText.textContent = state.prefs.zenMode ? 'Modo Zen' : 'Submarino descendo...';
    el.timerBar.classList.remove('is-urgent');

    // Start descent at Surface so the player watches every layer pass by
    el.stageCluster.dataset.zone = 'surface';
    el.zoneBadge.textContent = 'Mergulhando — Superfície';
    el.depthReadout.textContent = '0 m';
    renderDepthRuler('surface');
    setRailProgress(0);
    setFeedback(`Submarino descendo com "${result.item.name}"...`, 'neutral');

    let lastTickMs = performance.now() - 100;
    const targetCrowd = result.item.crowd;
    const logStart = 6;
    const logEnd = Math.log10(Math.max(1, targetCrowd));
    const targetBandIdx = result.zone.level - 1;

    Audio.startDiveHum();

    diveRenderer.diveTo(result.depthProgress, result.zone.id, {
      onLayerCross(bandIdx) {
        const crossedZone = Engine.DEPTH_ZONES[bandIdx];
        if (!crossedZone) return;
        el.stageCluster.dataset.zone = crossedZone.id;
        renderDepthRuler(crossedZone.id);
        if (crossedZone.secret) {
          el.zoneBadge.textContent = 'Rompendo o Núcleo...';
        } else {
          el.zoneBadge.textContent = `Passando por ${crossedZone.name}`;
        }
        if (bandIdx < targetBandIdx || crossedZone.secret) {
          Audio.playLayerPass(crossedZone.id);
        }
      },
      onProgress(easedProgress, curDepth, linearT, speedNorm) {
        const curLog = logStart + (logEnd - logStart) * Math.min(1, easedProgress);
        const displayVal = Math.max(targetCrowd, Math.round(Math.pow(10, curLog)));
        el.crowdCounter.textContent = Engine.formatPtNumber(displayVal);
        el.depthReadout.textContent = formatLiveDepth(curDepth);
        setRailProgress(curDepth);
        Audio.updateDiveHum(curDepth, speedNorm);

        // Continuously decelerating, rising-pitch countdown ticks all the way up to the final number!
        const now = performance.now();
        const tickIntervalMs = 85 + Math.pow(linearT || 0, 2.2) * 560;
        if (now - lastTickMs >= tickIntervalMs && (linearT || 0) < 0.985) {
          lastTickMs = now;
          Audio.playTick(curDepth, linearT);
        }
      },
      onArrive() {
        Audio.stopDiveHum();
        state.score += result.score.totalPoints;
        state.streak = result.score.nextStreak;
        renderUsedList();
        updateHud();

        el.stageCluster.dataset.zone = result.zone.id;
        el.crowdCounter.textContent = Engine.formatPtNumber(targetCrowd);
        el.depthReadout.textContent = result.depthLabel;
        el.zoneBadge.textContent = `${result.zone.name} (${result.zone.badge})`;
        setRailProgress(diveRenderer.targetDepth);
        renderDepthRuler(result.zone.id);
        Audio.playZoneReveal(result.zone.id);

        const labelPrefix = result.fuzzyCorrected
          ? `Entendido como ${result.item.name}`
          : result.item.name;
        const bonusNote = result.score.zoneBonus > 0 ? ` +${result.score.zoneBonus} bônus` : '';
        const msg = `${labelPrefix}: +${Engine.formatPtNumber(result.score.totalPoints)} pts${bonusNote} — ${result.zone.flavor}`;
        const tone =
          result.zone.level >= 8 ? 'epic' : result.zone.level >= 4 ? 'good' : 'neutral';
        setFeedback(msg, tone);

        if (reachedMonkey) {
          rescueDelayTimer = setTimeout(() => playVictoryStory(result), 2100);
        } else if (willFinish) {
          const delay = result.zone.id === 'core' ? 2100 : 1300;
          setTimeout(() => finishGame('Desafio concluído'), delay);
        } else {
          resetRoundTimer();
        }
      },
    });
  }

  function finishGame(reasonLabel) {
    if (!state.foundMonkeyThisGame) {
      playDefeatStory(reasonLabel || 'Missão falhou');
      return;
    }
    stopTimer();
    Audio.stopDiveHum();
    state.isFinished = true;
    const { data, isNewModeBest } = Storage.recordGameEnd(state.mode, state.theme.id, state.score);
    state.prefs = data;

    if (!state.foundMonkeyThisGame) {
      Audio.playVictory();
    }

    // Hide the floating probe so the summary modal sits cleanly over the atmospheric depth
    diveRenderer.sceneMode = 'summary';
    setView('summary');

    el.summaryBadge.textContent = isNewModeBest ? 'Novo recorde!' : reasonLabel || 'Fim do mergulho';
    el.summaryTitle.textContent = `${state.theme.emoji} ${state.theme.title}`;
    el.summaryScore.textContent = `${Engine.formatPtNumber(state.score)} pts`;
    el.summaryMonkeyBanner.classList.toggle('hidden', !state.foundMonkeyThisGame);

    const validAnswers = state.answers.filter((a) => a.item.crowd < 1000000);
    if (validAnswers.length > 0) {
      const rarest = [...validAnswers].sort((a, b) => a.item.crowd - b.item.crowd)[0];
      el.summaryRarest.textContent = `${rarest.item.name} (${Engine.formatPtNumber(rarest.item.crowd)}/1M)`;
      el.summaryDeepest.textContent = rarest.zone.secret
        ? '🐒 Câmara do Macaco'
        : `${rarest.zone.name} (${rarest.depthLabel})`;
    } else {
      el.summaryRarest.textContent = 'Nenhuma';
      el.summaryDeepest.textContent = 'Superfície (0 m)';
    }

    el.summaryBest.textContent = `${Engine.formatPtNumber(data.bestScores[state.mode] || 0)} pts`;

    el.summaryAnswers.innerHTML = '';
    if (state.answers.length === 0) {
      el.summaryAnswers.innerHTML = '<li><span>Nenhuma resposta enviada</span></li>';
    } else {
      for (const a of state.answers) {
        const li = document.createElement('li');
        const label = a.zone.id === 'monkey' ? `🐒 ${a.item.name}` : a.item.name;
        const crowdText = a.item.crowd < 1000000 ? `${Engine.formatPtNumber(a.item.crowd)}/1M` : '—';
        li.innerHTML = `
          <span><strong>${label}</strong><span class="item-sub">${a.zone.shortName}</span></span>
          <span class="tabular">${crowdText}</span>
        `;
        el.summaryAnswers.appendChild(li);
      }
    }

    const pearls = Engine.pickPearls(state.theme, state.usedIds, 3);
    el.summaryPearls.innerHTML = '';
    for (const p of pearls) {
      const li = document.createElement('li');
      const isOne = p.crowd === 1;
      li.innerHTML = `
        <span><strong>${p.name}</strong>${isOne ? '<span class="item-sub">Segredo</span>' : ''}</span>
        <span class="tabular">${Engine.formatPtNumber(p.crowd)}/1M</span>
      `;
      el.summaryPearls.appendChild(li);
    }
  }

  function bindEvents() {
    el.btnHome.addEventListener('click', () => {
      clearRescueDelay();
      stopTimer();
      Audio.stopDiveHum();
      diveRenderer.skipVictoryCutscene(false);
      diveRenderer.skipDefeatCutscene(false);
      diveRenderer.setSceneMode('menu');
      setView('menu');
      renderMenu();
    });

    el.btnMute.addEventListener('click', () => {
      const next = !Audio.isMuted();
      Audio.setMuted(next);
      state.prefs = Storage.setPref('muted', next);
      syncPrefButtons();
    });

    el.btnZen.addEventListener('click', () => {
      const next = !state.prefs.zenMode;
      state.prefs = Storage.setPref('zenMode', next);
      syncPrefButtons();
      if (state.view === 'game' && !state.isFinished) {
        resetRoundTimer();
      }
    });

    [el.modeChallenge, el.modeSurvival].forEach((btn) => {
      btn.addEventListener('click', () => {
        state.mode = btn.dataset.mode;
        el.modeChallenge.classList.toggle('active', state.mode === 'challenge');
        el.modeSurvival.classList.toggle('active', state.mode === 'survival');
        el.modeChallenge.setAttribute('aria-checked', String(state.mode === 'challenge'));
        el.modeSurvival.setAttribute('aria-checked', String(state.mode === 'survival'));
        renderMenu();
      });
    });

    el.btnStartStory.addEventListener('click', playIntroStory);
    el.btnSkipIntro.addEventListener('click', () => diveRenderer.skipIntroCutscene());
    el.btnVictoryNext.addEventListener('click', () => diveRenderer.skipVictoryCutscene(true));
    el.btnVictoryOptions.addEventListener('click', openSetupOptions);
    el.btnDefeatNext.addEventListener('click', () => diveRenderer.skipDefeatCutscene(true));
    el.btnDefeatReplay.addEventListener('click', () => startGame(state.theme));
    el.btnDefeatOptions.addEventListener('click', openSetupOptions);
    el.btnQuickPlay.addEventListener('click', () => startGame(Themes.getRandomTheme()));
    if (el.themeSearch) {
      el.themeSearch.addEventListener('input', () => renderThemePills(el.themeSearch.value));
    }
    el.btnSwapTheme.addEventListener('click', () => startGame(Themes.getRandomTheme(state.theme.id)));
    el.answerForm.addEventListener('submit', handleSubmit);
    el.btnEndEarly.addEventListener('click', () => {
      if (diveRenderer && diveRenderer.isDiving) {
        diveRenderer.finishNow();
      }
      if (!state.isFinished) {
        finishGame('Partida encerrada');
      }
    });

    el.btnReplay.addEventListener('click', () => startGame(state.theme));
    el.btnNextRandom.addEventListener('click', () => startGame(Themes.getRandomTheme(state.theme.id)));
    el.btnBackMenu.addEventListener('click', openSetupOptions);
  }

  init();
})();
