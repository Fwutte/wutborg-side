(() => {
  "use strict";

  const ALL_SONGS = Array.isArray(window.SANGQUIZ_SONGS) ? window.SANGQUIZ_SONGS : [];
  const STORAGE_KEY = "wutborg.sangquiz.game.v1";
  const TEAM_NAMES_KEY = "wutborg.sangquiz.teams.v1";
  const MODE_KEY = "wutborg.sangquiz.mode.v1";
  const CATEGORY_KEY = "wutborg.sangquiz.category.v1";
  const FILTERS_KEY = "wutborg.sangquiz.filters.v1";
  const HISTORY_KEY = "wutborg.sangquiz.history.v1";
  const BROKEN_LINKS_KEY = "wutborg.sangquiz.brokenLinks.v1";
  const CLIENT_ID_KEY = "wutborg.sangquiz.spotify.clientId";
  const DEFAULT_CLIENT_ID = "cbb2b24b20c94b12bf0682e5fb88d860";
  const TOKEN_KEY = "wutborg.sangquiz.spotify.token";
  const PKCE_KEY = "wutborg.sangquiz.spotify.pkce";
  const SOUND_KEY = "wutborg.sangquiz.sound.v1";
  const WINNING_SCORE = 10;
  const MAX_SONG_REPLACEMENTS = 2;
  const minimumSongs = (category) => category === "20s" ? 50 : 100;
  const TEAM_COLORS = ["#ef5736", "#409c95", "#ebb33c", "#9078bf", "#5092be", "#df7195"];
  const TURN_SPLASH_MS = 1500;
  const SPOTIFY_SCOPES = [
    "streaming",
    "user-read-email",
    "user-read-private",
    "user-modify-playback-state",
    "user-read-playback-state",
  ].join(" ");

  const $ = (id) => document.getElementById(id);
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const byYear = (a, b) => a.year - b.year || a.title.localeCompare(b.title, "da");
  const CATEGORY_LABELS = {
    mixed: "Standard",
    danish: "Dansk",
    international: "Internationalt",
    christmas: "Julesange",
    eurovision: "Grand Prix",
    screen: "Film og tv-serier",
    "70s": "70’erne",
    "80s": "80’erne",
    "90s": "90’erne",
    "00s": "00’erne",
    "10s": "10’erne",
    "20s": "20’erne",
    rock: "Rock",
  };
  const SPECIAL_EDITIONS = new Set(["christmas", "eurovision", "screen"]);
  const TAG_CATEGORIES = new Set(["70s", "80s", "90s", "00s", "10s", "20s", "rock"]);
  const ORIGINS = new Set(["mixed", "danish", "international"]);
  const ARTIST_LETTERS = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZÆØÅ", "0-9"];

  const els = {};
  let selectedCategory = normalizeCategory(readTextStorage(CATEGORY_KEY, "mixed"));
  let selectedFilters = normalizeFilters(readStorage(FILTERS_KEY, {}));
  if (["danish", "international"].includes(selectedCategory)) {
    selectedFilters.origin = selectedCategory;
    selectedCategory = "mixed";
    safeSetStorage(CATEGORY_KEY, selectedCategory);
    safeSetStorage(FILTERS_KEY, JSON.stringify(selectedFilters));
  }
  if (getSongPool(selectedCategory, { origin: selectedFilters.origin }).length < minimumSongs(selectedCategory)) {
    selectedFilters.origin = "mixed";
  }
  let state = createEmptyState();
  let setupTeamNames = ["Hold 1", "Hold 2"];
  let mode = readTextStorage(MODE_KEY, "screen");
  let playbackActive = false;
  let soundEnabled = readTextStorage(SOUND_KEY, "false") === "true";
  let audioContext = null;
  let splashTimer = 0;
  let feedbackTimer = 0;
  let equalizerFrame = 0;
  let pendingPlayback = null;
  let spotify = {
    deviceId: "",
    player: null,
    sdkPromise: null,
    connecting: false,
    ready: false,
    status: "Manuel DJ klar",
    validatedUris: {},
    positions: {},
    activeSongId: "",
    positionMs: 0,
    positionUpdatedAt: 0,
    durationMs: 0,
    paused: true,
    manualFallbackSongId: "",
    sessionVersion: 0,
  };

  function init() {
    bindElements();
    setupTeamNames = loadSetupTeams();
    state = normalizeState(readStorage(STORAGE_KEY, createEmptyState()));
    spotify.positions = { ...state.playbackPositions };

    bindEvents();
    // A catalogue update can retire the song in a saved round. Keep the team's turn.
    if (state.started && !state.finished && state.phase !== "starting" && !getCurrentSong()) {
      state.round = Math.max(0, state.round - 1);
      state.currentSongId = "";
      state.phase = "guess";
      drawNextSong();
      saveGame();
    }
    updateRedirectUri();
    renderSetupTeams();
    render();

    handleSpotifyCallback()
      .then(() => autoConnectSpotifyFromSavedLogin())
      .catch((error) => {
        setSpotifyStatus(`Spotify login fejlede: ${error.message}`);
      });
  }

  function bindElements() {
    [
      "sangquiz-app",
      "category-choice",
      "team-count",
      "filter-summary",
      "setup-screen",
      "game-screen",
      "finish-screen",
      "setup-teams",
      "add-team-button",
      "start-game-button",
      "spotify-client-id",
      "spotify-redirect-uri",
      "spotify-login-button",
      "spotify-connect-button",
      "spotify-forget-button",
      "spotify-mode-status",
      "spotify-status",
      "spotify-game-mode-status",
      "category-status",
      "artist-letter-options",
      "round-number",
      "deck-status",
      "active-team-name",
      "play-hidden-button",
      "play-hidden-label",
      "pause-button",
      "restart-button",
      "dj-fallback-link",
      "reveal-button",
      "timeline-songs",
      "timeline-range",
      "placement-slots",
      "timeline-nav",
      "reveal-panel",
      "reveal-title",
      "reveal-artist",
      "reveal-year",
      "reveal-source",
      "placement-result",
      "bonus-guess",
      "bonus-label-title",
      "bonus-label-help",
      "scoreboard",
      "game-actions",
      "host-panel",
      "host-panel-title",
      "host-scores",
      "score-adjustments",
      "sound-toggle-button",
      "end-game-button",
      "reset-game-button",
      "finish-title",
      "finish-summary",
      "winner-list",
      "result-save-panel",
      "save-result-button",
      "skip-result-button",
      "result-save-status",
      "history-game-count",
      "history-summary",
      "finish-history-summary",
      "broken-link-count",
      "broken-link-list",
      "new-game-button",
      "dice-overlay",
      "dice-summary",
      "dice-results",
      "continue-after-dice-button",
      "turn-splash",
      "turn-splash-team",
      "turn-splash-song",
    ].forEach((id) => {
      els[toCamel(id)] = $(id);
    });

    els.modeButtons = [...document.querySelectorAll("[data-sangquiz-mode]")];
    els.categoryButtons = [...document.querySelectorAll("[data-song-category]")];
    els.originButtons = [...document.querySelectorAll("[data-song-origin]")];
    ["", ...ARTIST_LETTERS].forEach((letter) => {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.artistLetter = letter;
      button.textContent = letter || "Alle";
      button.setAttribute("aria-label", letter ? `Kunstnere, der starter med ${letter}` : "Alle begyndelsesbogstaver");
      els.artistLetterOptions.append(button);
    });
    els.letterButtons = [...els.artistLetterOptions.querySelectorAll("button")];
    els.scoreButtons = [...document.querySelectorAll("[data-score-action]")];
    els.equalizerBars = [...document.querySelectorAll("[data-eq-bar]")];
  }

  function bindEvents() {
    els.addTeamButton.addEventListener("click", addSetupTeam);
    els.startGameButton.addEventListener("click", startGame);
    document.querySelectorAll("[data-dialog]").forEach((button) => {
      button.addEventListener("click", () => $(button.dataset.dialog).showModal());
    });
    els.resetGameButton.addEventListener("click", resetGame);
    els.endGameButton.addEventListener("click", () => finishGame("manual"));
    els.newGameButton.addEventListener("click", resetGame);
    els.revealButton.addEventListener("click", revealSong);
    els.bonusGuess.addEventListener("change", () => {
      if (state.phase !== "reveal") return;
      state.bonusGuess = els.bonusGuess.checked;
      saveGame();
    });
    els.playHiddenButton.addEventListener("click", playCurrentSong);
    els.pauseButton.addEventListener("click", () => pausePlayback());
    els.restartButton.addEventListener("click", () => playCurrentSong({ restart: true }));
    els.continueAfterDiceButton.addEventListener("click", finishStartingRoll);
    els.saveResultButton.addEventListener("click", saveGameResult);
    els.skipResultButton.addEventListener("click", skipGameResult);
    els.spotifyLoginButton.addEventListener("click", startSpotifyLogin);
    els.spotifyConnectButton.addEventListener("click", connectSpotifyPlayer);
    els.spotifyForgetButton.addEventListener("click", forgetSpotifyLogin);
    els.soundToggleButton.addEventListener("click", toggleSound);

    els.djFallbackLink.addEventListener("click", () => {
      const song = getCurrentSong();
      if (!song) return;
      spotify.manualFallbackSongId = song.id;
      setSpotifyStatus("Sangen er åbnet manuelt i Spotify");
      setPlaybackActive(true);
    });

    els.spotifyClientId.addEventListener("input", () => {
      safeSetStorage(CLIENT_ID_KEY, els.spotifyClientId.value.trim());
      updateSpotifyUi();
    });

    const songs = els.timelineSongs;
    new ResizeObserver(updateTimelineNav).observe(songs);
    songs.addEventListener("scroll", updateTimelineNav);
    els.timelineNav.querySelectorAll("button").forEach((button, index) => {
      button.addEventListener("click", () => {
        const step = songs.scrollWidth / songs.childElementCount;
        songs.scrollBy({ left: index ? step : -step });
      });
    });

    els.placementSlots.addEventListener("click", (event) => {
      const button = event.target.closest("[data-slot]");
      if (!button || state.phase !== "guess") return;
      state.selectedSlot = Number(button.dataset.slot);
      showTimelineSlot(state.selectedSlot);
      saveGame();
      els.placementSlots.querySelectorAll("[data-slot]").forEach((slot) => {
        slot.setAttribute("aria-pressed", String(slot === button));
      });
      els.revealButton.disabled = false;
    });

    els.scoreAdjustments.addEventListener("click", (event) => {
      const button = event.target.closest("[data-score-team]");
      if (!button) return;
      adjustTeamScore(Number(button.dataset.scoreTeam), Number(button.dataset.scoreDelta));
    });

    els.scoreButtons.forEach((button) => {
      button.addEventListener("click", () => applyScoreAction(button.dataset.scoreAction));
    });

    els.modeButtons.forEach((button) => {
      button.addEventListener("click", () => setMode(button.dataset.sangquizMode));
    });

    els.categoryButtons.forEach((button) => {
      button.addEventListener("click", () => setSongCategory(button.dataset.songCategory));
    });
    els.originButtons.forEach((button) => {
      button.addEventListener("click", () => setSongFilters({ ...selectedFilters, origin: button.dataset.songOrigin }));
    });
    els.letterButtons.forEach((button) => {
      button.addEventListener("click", () => {
        const letter = button.dataset.artistLetter;
        const letters = !letter ? [] : selectedFilters.letters.includes(letter)
          ? selectedFilters.letters.filter((value) => value !== letter)
          : [...selectedFilters.letters, letter];
        setSongFilters({ ...selectedFilters, letters });
      });
    });
  }

  function toCamel(id) {
    return id.replace(/-([a-z])/g, (_, char) => char.toUpperCase());
  }

  function createEmptyState() {
    return {
      version: 1,
      started: false,
      finished: false,
      phase: "setup",
      round: 0,
      activeTeamIndex: 0,
      selectedSlot: -1,
      bonusGuess: false,
      currentSongId: "",
      songCategory: selectedCategory,
      songFilters: normalizeFilters(selectedFilters),
      usedSongIds: [],
      brokenSongIds: [],
      teams: [],
      finishReason: "",
      highscoreSubmitted: false,
      startingRoll: null,
      resultId: "",
      resultSaveDecision: "",
      playbackPositions: {},
    };
  }

  function createGameState(names) {
    return {
      ...createEmptyState(),
      started: true,
      phase: "guess",
      songCategory: selectedCategory,
      teams: names.map((name, index) => ({
        id: `team-${Date.now()}-${index}`,
        name,
        score: 0,
        playedSongIds: [],
        timeline: [],
      })),
    };
  }

  function normalizeState(value) {
    const next = value && typeof value === "object" ? value : createEmptyState();
    next.usedSongIds = Array.isArray(next.usedSongIds) ? next.usedSongIds : [];
    next.brokenSongIds = Array.isArray(next.brokenSongIds) ? next.brokenSongIds : [];
    next.teams = Array.isArray(next.teams) ? next.teams : [];
    next.round = Math.max(0, Math.trunc(Number(next.round) || 0));
    next.teams = next.teams.filter(Boolean).map((team, index) => ({
      id: team.id || `team-${index}`,
      name: String(team.name || `Hold ${index + 1}`),
      score: Number.isFinite(Number(team.score)) ? Number(team.score) : 0,
      playedSongIds: Array.isArray(team.playedSongIds) ? team.playedSongIds : [],
      timeline: Array.isArray(team.timeline)
        ? team.timeline.filter(entry => entry && typeof entry.title === "string" && Number.isInteger(entry.year)).sort(byYear)
        : [],
    }));
    if (!next.teams.length) {
      next.started = false;
      next.finished = false;
    }
    next.activeTeamIndex = clamp(Math.trunc(Number(next.activeTeamIndex) || 0), 0, Math.max(0, next.teams.length - 1));
    const activeTimelineLength = getActiveTimeline(next).length;
    const slotValue = Number.isInteger(next.selectedSlot) ? next.selectedSlot : -1;
    next.selectedSlot = clamp(slotValue, activeTimelineLength ? -1 : 0, activeTimelineLength);
    next.selectedSlot = coerceSelectableSlot(getActiveTimeline(next), next.selectedSlot);
    next.songCategory = normalizeCategory(next.songCategory || selectedCategory);
    next.songFilters = normalizeFilters(next.songFilters);
    if (["danish", "international"].includes(next.songCategory)) {
      next.songFilters.origin = next.songCategory;
      next.songCategory = "mixed";
    }
    next.finished = Boolean(next.finished);
    next.phase = next.finished
      ? "finished"
      : next.phase === "starting"
        ? "starting"
        : next.phase === "reveal"
          ? "reveal"
          : next.started
            ? "guess"
            : "setup";
    if (next.phase === "reveal" && next.selectedSlot < 0) next.phase = "guess";
    next.bonusGuess = next.phase === "reveal" && next.bonusGuess === true;
    next.highscoreSubmitted = Boolean(next.highscoreSubmitted);
    next.startingRoll = normalizeStartingRoll(next.startingRoll, next.teams.length);
    if (next.phase === "starting" && !next.startingRoll?.rounds.length) {
      next.startingRoll = rollForStartingTeam(next.teams.length);
      next.activeTeamIndex = next.startingRoll.winnerIndex;
    }
    next.resultId = String(next.resultId || "");
    next.resultSaveDecision = ["saved", "skipped"].includes(next.resultSaveDecision)
      ? next.resultSaveDecision
      : "";
    next.playbackPositions = next.playbackPositions && typeof next.playbackPositions === "object"
      ? next.playbackPositions
      : {};
    return next;
  }

  function loadSetupTeams() {
    const saved = readStorage(TEAM_NAMES_KEY, null);
    if (Array.isArray(saved) && saved.length >= 2) {
      return saved.slice(0, 6).map((name, index) => String(name || `Hold ${index + 1}`));
    }

    if (state.teams.length >= 2) return state.teams.map((team) => team.name).slice(0, 6);
    return ["Hold 1", "Hold 2"];
  }

  function render() {
    const previousPagePhase = document.body.dataset.sangquizPhase;
    const pagePhase = state.finished ? "finish" : state.started ? "game" : "setup";

    document.body.dataset.sangquizMode = mode;
    document.body.dataset.sangquizPhase = pagePhase;
    document.body.dataset.playback = playbackActive ? "playing" : "idle";
    els.sangquizApp.dataset.mode = mode;
    els.setupScreen.hidden = state.started;
    els.gameScreen.hidden = !state.started || state.finished;
    els.finishScreen.hidden = !state.finished;
    els.gameActions.hidden = !state.started || state.finished;
    if (previousPagePhase !== pagePhase) els.hostPanel.close();
    els.spotifyClientId.value = getSpotifyClientId();
    updateCategoryUi();
    renderRound();
    renderScoreboard();
    renderHostScores();
    renderFinish();
    renderDiceOverlay();
    renderHistory();
    renderBrokenLinks();
    updateModeUi();
    updateSpotifyUi();
    updateSoundUi();
    if (previousPagePhase && previousPagePhase !== pagePhase) {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  }

  function renderSetupTeams() {
    els.setupTeams.replaceChildren();

    setupTeamNames.forEach((name, index) => {
      const row = document.createElement("div");
      row.className = "team-row";
      row.style.setProperty("--team-color", getTeamColor(index));

      const label = document.createElement("label");
      label.className = "team-label";
      label.textContent = `Hold ${index + 1}`;

      const input = document.createElement("input");
      input.type = "text";
      input.id = `setup-team-${index + 1}`;
      label.htmlFor = input.id;
      input.maxLength = 24;
      input.value = name;
      input.autocomplete = "off";
      input.placeholder = label.textContent;
      input.addEventListener("input", () => {
        setupTeamNames[index] = input.value;
        remove.ariaLabel = `Fjern ${input.value || input.placeholder}`;
        saveSetupTeams();
      });

      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "icon-button";
      remove.textContent = "×";
      remove.ariaLabel = `Fjern ${name || `hold ${index + 1}`}`;
      remove.hidden = setupTeamNames.length <= 2;
      remove.addEventListener("click", () => {
        setupTeamNames.splice(index, 1);
        saveSetupTeams();
        renderSetupTeams();
      });

      label.insertAdjacentHTML("beforeend", '<svg class="icon" aria-hidden="true"><use href="#i-edit"/></svg>');
      row.append(label, input, remove);
      els.setupTeams.append(row);
    });

    els.addTeamButton.hidden = setupTeamNames.length >= 6;
    els.teamCount.textContent = `${setupTeamNames.length} hold`;
  }

  function addSetupTeam() {
    if (setupTeamNames.length >= 6) return;
    const taken = new Set(collectTeamNames().map(canonicalTeamName));
    let number = setupTeamNames.length + 1;
    while (taken.has(`hold ${number}`)) number += 1;
    setupTeamNames.push(`Hold ${number}`);
    saveSetupTeams();
    renderSetupTeams();
    els.setupTeams.querySelector(".team-row:last-child input").select();
  }

  function saveSetupTeams() {
    safeSetStorage(TEAM_NAMES_KEY, JSON.stringify(setupTeamNames));
  }

  function collectTeamNames() {
    const names = [...els.setupTeams.querySelectorAll("input")]
      .map((input, index) => input.value.trim() || `Hold ${index + 1}`)
      .slice(0, 6);
    return names.length >= 2 ? names : ["Hold 1", "Hold 2"];
  }

  function startGame() {
    if (getSongPool(selectedCategory, { origin: selectedFilters.origin }).length < minimumSongs(selectedCategory)
      || !getSongPool(selectedCategory, selectedFilters).length) return;
    setupTeamNames = collectTeamNames();
    saveSetupTeams();
    state = createGameState(setupTeamNames);
    state.phase = "starting";
    state.startingRoll = rollForStartingTeam(state.teams.length);
    state.activeTeamIndex = state.startingRoll.winnerIndex;
    saveGame();
    render();
  }

  function rollForStartingTeam(teamCount) {
    let contenders = Array.from({ length: teamCount }, (_, index) => index);
    const rounds = [];

    for (let roundIndex = 0; contenders.length > 1 && roundIndex < 100; roundIndex += 1) {
      const rolls = contenders.map((teamIndex) => ({
        teamIndex,
        value: Math.floor(Math.random() * 6) + 1,
      }));
      const highest = Math.max(...rolls.map((roll) => roll.value));
      rounds.push({ rolls, highest });
      contenders = rolls.filter((roll) => roll.value === highest).map((roll) => roll.teamIndex);
    }

    const winnerIndex = contenders[0] ?? 0;
    return { rounds, winnerIndex };
  }

  function normalizeStartingRoll(value, teamCount) {
    if (!value || typeof value !== "object") return null;
    const winnerIndex = clamp(Number(value.winnerIndex) || 0, 0, Math.max(0, teamCount - 1));
    const rounds = Array.isArray(value.rounds)
      ? value.rounds.map((round) => ({
        highest: clamp(Number(round?.highest) || 1, 1, 6),
        rolls: Array.isArray(round?.rolls)
          ? round.rolls
            .map((roll) => ({
              teamIndex: clamp(Number(roll?.teamIndex) || 0, 0, Math.max(0, teamCount - 1)),
              value: clamp(Number(roll?.value) || 1, 1, 6),
            }))
          : [],
      }))
      : [];
    return { rounds, winnerIndex };
  }

  function finishStartingRoll() {
    if (!state.started || state.phase !== "starting") return;
    state.phase = "guess";
    if (!drawNextSong()) return;
    saveGame();
    render();
    showTurnSplash();
  }

  function resetGame() {
    const currentSongId = state.currentSongId;
    setPlaybackActive(false);
    void pausePlayback(currentSongId, { forgetPosition: true });
    spotify.positions = {};
    state = createEmptyState();
    safeRemoveStorage(STORAGE_KEY);
    render();
  }

  function drawNextSong({ replace = false } = {}) {
    const unused = getActiveSongPool().filter(song =>
      !state.usedSongIds.includes(song.id) && song.id !== state.currentSongId);
    if (!unused.length) {
      if (!replace) finishGame("deck");
      return false;
    }

    const song = unused[Math.floor(Math.random() * unused.length)];
    const team = getActiveTeam();
    state.currentSongId = song.id;
    if (!replace) state.round += 1;
    state.phase = "guess";
    state.selectedSlot = team?.timeline.length ? -1 : 0;
    state.bonusGuess = false;
    return true;
  }

  function revealSong() {
    const song = getCurrentSong();
    const team = getActiveTeam();
    const timeline = team ? team.timeline.slice().sort(byYear) : [];
    if (!song || state.phase !== "guess" || state.selectedSlot < 0) return;

    const result = evaluatePlacement(timeline, song, state.selectedSlot);
    state.phase = "reveal";
    saveGame();
    renderRound();
    els.revealPanel.focus({ preventScroll: true });
    els.revealPanel.scrollIntoView({ block: "nearest" });
    triggerRevealFeedback(result.correct, getTeamColor(state.activeTeamIndex));
    playUiSound(result.correct ? "flip" : "wrong");
  }

  function applyScoreAction(action) {
    const song = getCurrentSong();
    const team = getActiveTeam();
    if (!song || !team || state.phase !== "reveal") return;

    const pointDelta = action === "award" ? 1 : action === "penalty" ? -1 : 0;
    const bonusDelta = state.bonusGuess ? 1 : 0;
    const shouldKeep = action === "award" || action === "keep";
    const awardedPoints = pointDelta + bonusDelta > 0;

    team.score += pointDelta + bonusDelta;
    team.playedSongIds = [...new Set([...(team.playedSongIds || []), song.id])];
    if (shouldKeep) addSongToTimeline(team, song);
    if (awardedPoints) playUiSound("point");

    state.usedSongIds = [...new Set([...state.usedSongIds, song.id])];
    void pausePlayback(song.id, { forgetPosition: true });
    state.currentSongId = "";
    state.selectedSlot = -1;
    state.bonusGuess = false;

    if (team.score >= WINNING_SCORE) {
      finishGame("score");
      return;
    }

    state.phase = "guess";
    state.activeTeamIndex = (state.activeTeamIndex + 1) % state.teams.length;

    if (!drawNextSong()) return;
    saveGame();
    render();
    showTurnSplash();
  }

  function addSongToTimeline(team, song) {
    const item = {
      songId: song.id,
      title: song.title,
      artist: song.artist,
      year: song.year,
      round: state.round,
    };
    team.timeline = team.timeline.filter((entry) => entry.songId !== song.id).concat(item).sort(byYear);
  }

  function adjustTeamScore(index, delta) {
    const team = state.teams[index];
    if (!team || !state.started || state.finished || !els.hostPanel.open) return;
    team.score += delta;
    if (team.score >= WINNING_SCORE) {
      finishGame("score");
      return;
    }
    saveGame();
    els.scoreAdjustments.children[index].querySelector("output").value = String(team.score);
    renderScoreboard();
  }

  function finishGame(reason) {
    const currentSongId = state.currentSongId;
    // A manual stop or score correction can end the game before this draw was scored.
    if (currentSongId && !state.usedSongIds.includes(currentSongId)) {
      state.round = Math.max(0, state.round - 1);
    }
    state.finished = true;
    state.phase = "finished";
    state.finishReason = reason;
    state.resultId = state.resultId || createResultId();
    state.resultSaveDecision = "";
    state.currentSongId = "";
    setPlaybackActive(false);
    void pausePlayback(currentSongId, { forgetPosition: true });
    saveGame();
    render();
    submitHighscore();
    launchConfetti(getTeamColor(getWinnerTeamIndex()), true);
    playUiSound("fanfare");
  }

  function renderRound() {
    if (!els.gameScreen || els.gameScreen.hidden) return;

    const team = getActiveTeam();
    const song = getCurrentSong();
    const timeline = team ? team.timeline.slice().sort(byYear) : [];
    const songNumber = getTeamTurnNumber(team, song);
    const songLabel = song ? `Sang nr. ${songNumber}` : "Ingen sang";

    els.roundNumber.textContent = songLabel;
    const remaining = remainingSongCount();
    els.deckStatus.textContent = `${CATEGORY_LABELS[state.songCategory]} · ${remaining.toLocaleString("da-DK")} ${remaining === 1 ? "sang" : "sange"} tilbage`;
    els.activeTeamName.textContent = team ? team.name : "Hold";
    els.activeTeamName.style.setProperty("--letters", els.activeTeamName.textContent.length);
    els.revealButton.hidden = state.phase === "reveal";
    els.revealButton.disabled = !song || state.phase === "reveal" || state.selectedSlot < 0;

    renderPlacementTimeline(timeline);
    updateTimelineNav();
    renderRevealPanel(song, timeline);
    updateSpotifyUi();
  }

  // Centre the chosen interval on the nearest whole card without moving the page.
  function showTimelineSlot(index) {
    const songs = els.timelineSongs;
    if (!songs.childElementCount) return;
    const step = songs.scrollWidth / songs.childElementCount;
    const visible = Math.round(songs.clientWidth / step);
    songs.scrollLeft = Math.max(0, index - Math.ceil(visible / 2)) * step;
  }

  function updateTimelineNav() {
    const { scrollLeft, scrollWidth, clientWidth, childElementCount: total } = els.timelineSongs;
    els.timelineNav.hidden = scrollWidth <= clientWidth + 1;
    if (els.timelineNav.hidden) return;
    const step = scrollWidth / total;
    const visible = Math.round(clientWidth / step);
    const start = clamp(Math.round(scrollLeft / step), 0, total - visible);
    els.timelineNav.firstElementChild.disabled = start === 0;
    els.timelineNav.lastElementChild.disabled = start + visible === total;
    const range = `${start + 1}–${start + visible} af ${total} sange`;
    if (els.timelineRange.textContent !== range) els.timelineRange.textContent = range;
  }

  function renderPlacementTimeline(timeline) {
    els.timelineSongs.replaceChildren(...timeline.map(createTimelineCard));
    els.placementSlots.replaceChildren();
    const song = state.phase === "reveal" ? getCurrentSong() : null;
    // A matching year can be placed on either side of the existing card.
    const correctSlot = !song ? -1 : evaluatePlacement(timeline, song, state.selectedSlot).correct
      ? state.selectedSlot
      : getCorrectSlot(timeline, song.year);

    if (!timeline.length) state.selectedSlot = 0;
    for (let index = 0; index <= timeline.length; index += 1) {
      if (isSelectableSlot(timeline, index)) {
        els.placementSlots.append(createSlotButton(timeline, index, correctSlot));
      }
    }
    showTimelineSlot(song ? correctSlot : state.selectedSlot);
  }

  function slotLabel(timeline, index) {
    if (!timeline.length) return "Første sang";
    if (index === 0) return `Før ${timeline[0].year}`;
    if (index === timeline.length) return `Efter ${timeline[index - 1].year}`;
    return `${timeline[index - 1].year}–${timeline[index].year}`;
  }

  function createSlotButton(timeline, index, correctSlot) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "slot-button";
    button.dataset.slot = String(index);
    button.disabled = state.phase === "reveal";
    button.setAttribute("aria-label", `Placér ${formatSlot(timeline, index)}`);
    button.setAttribute("aria-pressed", index === state.selectedSlot ? "true" : "false");
    if (index === correctSlot) button.dataset.correctSlot = "true";
    if (state.phase === "reveal" && index === state.selectedSlot && index !== correctSlot) {
      button.dataset.missedSlot = "true";
    }

    button.textContent = slotLabel(timeline, index);
    if (!timeline.length) {
      const detail = document.createElement("span");
      detail.className = "slot-hint";
      detail.textContent = "Placeringen er valgt automatisk";
      button.append(detail);
    }
    return button;
  }

  function createTimelineCard(entry) {
    const card = document.createElement("article");
    card.className = "timeline-card";
    card.setAttribute("aria-label", `${entry.title} af ${entry.artist} fra ${entry.year}`);

    const year = document.createElement("strong");
    year.className = "song-card-year";
    year.textContent = entry.year;

    const title = document.createElement("span");
    title.className = "song-card-title";
    title.textContent = entry.title;

    const artist = document.createElement("small");
    artist.className = "song-card-artist";
    artist.textContent = entry.artist;

    card.append(year, title, artist);
    return card;
  }

  function renderRevealPanel(song, timeline) {
    els.bonusGuess.checked = state.bonusGuess;
    els.revealPanel.hidden = state.phase !== "reveal" || !song;
    if (!song) return;

    const result = evaluatePlacement(timeline, song, state.selectedSlot);
    els.revealTitle.textContent = song.title;
    els.revealArtist.textContent = song.artist;
    els.revealYear.textContent = String(song.year);
    const isScreenEdition = state.songCategory === "screen";
    els.revealSource.hidden = !isScreenEdition || !song.sourceTitle;
    els.revealSource.textContent = song.sourceTitle
      ? `Fra ${song.sourceType === "tv-serie" ? "tv-serien" : "filmen"}: ${song.sourceTitle}`
      : "";
    els.bonusLabelTitle.textContent = isScreenEdition ? "Film eller tv-serie gættet" : "Titel og kunstner gættet";
    els.bonusLabelHelp.textContent = isScreenEdition
      ? "+1 bonuspoint for værkets navn – ikke for titel og kunstner."
      : "+1 bonuspoint oven i rundens øvrige point.";
    els.placementResult.textContent = !timeline.length
      ? "Første sang på tidslinjen giver 1 point."
      : result.correct
        ? `Rigtigt! Sangen hører til ${formatSlot(timeline, state.selectedSlot)}.`
        : `Forkert placering. Sangen hører til ${formatSlot(timeline, getCorrectSlot(timeline, song.year))}.`;
    els.placementResult.dataset.correct = result.correct ? "true" : "false";
    const suggestedAction = result.correct ? "award" : "discard";
    els.scoreButtons.forEach((button) => {
      button.classList.toggle("primary-button", button.dataset.scoreAction === suggestedAction);
    });
  }

  function renderScoreboard() {
    els.scoreboard.replaceChildren();

    if (!state.teams.length) {
      const empty = document.createElement("p");
      empty.className = "empty-note";
      empty.textContent = "Ingen hold startet";
      els.scoreboard.append(empty);
      return;
    }

    const maxScore = Math.max(...state.teams.map((team) => team.score));

    state.teams.forEach((team, index) => {
      const teamColor = getTeamColor(index);
      const row = document.createElement("article");
      row.className = "score-row";
      row.style.setProperty("--team-color", teamColor);
      row.dataset.active = index === state.activeTeamIndex && !state.finished ? "true" : "false";
      row.dataset.leading = maxScore > 0 && team.score === maxScore ? "true" : "false";
      row.dataset.matchball = team.score >= WINNING_SCORE - 1 && team.score < WINNING_SCORE ? "true" : "false";

      const name = document.createElement("div");
      name.className = "score-name";

      const strong = document.createElement("strong");
      strong.textContent = team.name;

      const roundCount = teamSongCount(team);
      const small = document.createElement("small");
      small.textContent = `${roundCount} ${roundCount === 1 ? "runde" : "runder"} spillet`;

      name.append(strong, small);

      const score = document.createElement("div");
      score.className = "score-value";
      score.textContent = String(team.score);

      row.append(name, score, createScoreTrack(team.score));
      els.scoreboard.append(row);
    });
  }

  function createScoreTrack(score) {
    const track = document.createElement("div");
    track.className = "score-track";
    track.setAttribute("aria-label", `Aktuel score: ${score} af ${WINNING_SCORE} point`);

    const currentScore = clamp(Number(score) || 0, 0, WINNING_SCORE);
    for (let value = 1; value <= WINNING_SCORE; value += 1) {
      const tick = document.createElement("span");
      tick.className = "score-tick";
      tick.textContent = String(value);
      tick.dataset.filled = value <= currentScore ? "true" : "false";
      if (value === WINNING_SCORE) tick.dataset.target = "true";
      track.append(tick);
    }

    return track;
  }

  function renderHostScores() {
    const playing = state.started && !state.finished;
    const title = playing ? "Værtspanel" : "Indstillinger";
    els.hostPanelTitle.textContent = title;
    const settings = document.querySelector(".nav [data-dialog=host-panel]");
    settings.setAttribute("aria-label", title);
    settings.title = title;
    els.hostScores.hidden = !playing;
    els.scoreAdjustments.replaceChildren();
    if (!playing) return;

    state.teams.forEach((team, index) => {
      const row = document.createElement("div");
      row.className = "score-controls";
      row.style.setProperty("--team-color", getTeamColor(index));
      const name = document.createElement("strong");
      name.textContent = team.name;
      const score = document.createElement("output");
      score.setAttribute("aria-label", team.name + ", point");
      score.value = String(team.score);
      row.append(name, createScoreButton(index, -1), score, createScoreButton(index, 1));
      els.scoreAdjustments.append(row);
    });
  }

  function createScoreButton(index, delta) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "icon-button";
    button.dataset.scoreTeam = String(index);
    button.dataset.scoreDelta = String(delta);
    button.textContent = delta > 0 ? "+" : "−";
    button.setAttribute("aria-label", `${delta > 0 ? "Giv 1 point til" : "Træk 1 point fra"} ${state.teams[index].name}`);
    return button;
  }

  function renderFinish() {
    if (!state.finished) return;

    const winners = getWinners();
    const maxScore = winners.length ? winners[0].score : 0;
    els.finishTitle.textContent = winners.length
      ? winners.map((winner) => winner.name).join(" & ")
      : "Spillet er slut";
    const rounds = `${state.round} ${state.round === 1 ? "runde" : "runder"} spillet`;
    els.finishSummary.textContent = state.finishReason === "score"
      ? `Først til ${WINNING_SCORE} point · ${rounds}`
      : `${rounds} · vinderpoint ${maxScore}`;
    els.winnerList.replaceChildren();

    state.teams.forEach((team, index) => {
      const item = document.createElement("li");
      item.style.setProperty("--team-color", getTeamColor(index));

      const name = document.createElement("strong");
      name.textContent = team.name;

      const score = document.createElement("span");
      score.textContent = `${team.score} point`;

      const years = team.timeline
        .slice()
        .sort(byYear)
        .map((entry) => entry.year)
        .join(" · ");
      const path = document.createElement("small");
      path.textContent = years ? `${team.timeline.length} gemte kort: ${years}` : "Ingen gemte kort";

      item.append(name, score, path);
      els.winnerList.append(item);
    });

    const decision = state.resultSaveDecision || "";
    els.resultSavePanel.dataset.decision = decision;
    els.saveResultButton.disabled = decision === "saved";
    els.skipResultButton.disabled = decision === "saved" || decision === "skipped";
    els.resultSaveStatus.textContent = decision === "saved"
      ? "Resultatet er gemt i statistikken."
      : decision === "skipped"
        ? "Resultatet blev ikke gemt."
        : "";
  }

  function renderDiceOverlay() {
    if (!els.diceOverlay) return;
    const visible = state.started && !state.finished && state.phase === "starting" && state.startingRoll;
    els.diceOverlay.hidden = !visible;
    els.sangquizApp.inert = Boolean(visible);
    document.querySelector(".nav").inert = Boolean(visible);
    if (!visible) return;

    const rounds = state.startingRoll.rounds || [];
    const winner = state.teams[state.startingRoll.winnerIndex];
    const rerolls = Math.max(0, rounds.length - 1);
    els.diceSummary.textContent = winner
      ? `${winner.name} starter${rerolls ? ` efter ${rerolls} omslag` : ""}. Højeste slag vandt.`
      : "Højeste slag starter. Ved samme højeste slag slås der om.";
    els.continueAfterDiceButton.textContent = winner ? `Start med ${winner.name}` : "Start spillet";
    els.continueAfterDiceButton.focus();
    els.diceResults.replaceChildren();

    rounds.forEach((round, roundIndex) => {
      const section = document.createElement("section");
      section.className = "dice-round";

      const heading = document.createElement("strong");
      heading.textContent = roundIndex === 0 ? "Første slag" : `Omslag ${roundIndex}`;

      const rolls = document.createElement("div");
      rolls.className = "dice-rolls";
      round.rolls.forEach((roll, rollIndex) => {
        const team = state.teams[roll.teamIndex];
        if (!team) return;
        const item = document.createElement("div");
        item.className = "dice-result";
        item.dataset.highest = roll.value === round.highest ? "true" : "false";

        const name = document.createElement("span");
        name.textContent = team.name;

        const face = document.createElement("span");
        face.className = "dice-face";
        face.textContent = String(roll.value);
        face.dataset.value = String(roll.value);
        face.style.setProperty("--active-team-color", getTeamColor(roll.teamIndex));
        face.style.animationDelay = `${roundIndex * 0.12 + rollIndex * 0.05}s`;

        item.append(name, face);
        rolls.append(item);
      });

      section.append(heading, rolls);
      els.diceResults.append(section);
    });
  }

  function createResultId() {
    if (window.crypto?.randomUUID) return window.crypto.randomUUID();
    return `game-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }

  function saveGameResult() {
    if (!state.finished || state.resultSaveDecision === "saved") return;
    const history = readGameHistory();
    const resultId = state.resultId || createResultId();
    state.resultId = resultId;

    if (!history.some((entry) => entry.id === resultId)) {
      history.push({
        id: resultId,
        playedAt: new Date().toISOString(),
        category: state.songCategory,
        songFilters: normalizeFilters(state.songFilters),
        rounds: state.round,
        finishReason: state.finishReason,
        teams: state.teams.map((team) => ({
          name: team.name,
          score: team.score,
        })),
      });
      if (!safeSetStorage(HISTORY_KEY, JSON.stringify(history.slice(-1000)))) {
        els.resultSaveStatus.textContent = "Resultatet blev ikke gemt. Tjek browserens lagerplads og tilladelser, og prøv igen.";
        return;
      }
    }

    state.resultSaveDecision = "saved";
    saveGame();
    renderFinish();
    renderHistory();
  }

  function skipGameResult() {
    if (!state.finished || state.resultSaveDecision === "saved") return;
    state.resultSaveDecision = "skipped";
    saveGame();
    renderFinish();
  }

  function readGameHistory() {
    const history = readStorage(HISTORY_KEY, []);
    if (!Array.isArray(history)) return [];
    return history
      .filter((entry) => entry && Array.isArray(entry.teams) && entry.teams.length >= 2)
      .map((entry) => ({
        id: String(entry.id || ""),
        playedAt: String(entry.playedAt || ""),
        category: normalizeCategory(entry.category),
        songFilters: normalizeFilters(entry.songFilters),
        rounds: Number(entry.rounds) || 0,
        finishReason: String(entry.finishReason || ""),
        teams: entry.teams.map((team, index) => ({
          name: String(team?.name || `Hold ${index + 1}`),
          score: Number(team?.score) || 0,
        })),
      }));
  }

  function canonicalTeamName(name) {
    return String(name || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim()
      .toLocaleLowerCase("da-DK")
      .replace(/\s+/g, " ");
  }

  function calculateMatchups(history) {
    const matchups = new Map();

    history.forEach((game) => {
      const uniqueTeams = [];
      const seen = new Set();
      game.teams.forEach((team) => {
        const key = canonicalTeamName(team.name);
        if (!key || seen.has(key)) return;
        seen.add(key);
        uniqueTeams.push({ ...team, key });
      });

      for (let firstIndex = 0; firstIndex < uniqueTeams.length; firstIndex += 1) {
        for (let secondIndex = firstIndex + 1; secondIndex < uniqueTeams.length; secondIndex += 1) {
          const pair = [uniqueTeams[firstIndex], uniqueTeams[secondIndex]].sort((a, b) => a.key.localeCompare(b.key, "da"));
          const matchupKey = `${pair[0].key}::${pair[1].key}`;
          const matchup = matchups.get(matchupKey) || {
            key: matchupKey,
            teamKeys: pair.map((team) => team.key),
            names: pair.map((team) => team.name),
            games: 0,
            wins: { [pair[0].key]: 0, [pair[1].key]: 0 },
            draws: 0,
            lastPlayedAt: "",
          };

          matchup.games += 1;
          matchup.names = pair.map((team) => team.name);
          matchup.lastPlayedAt = game.playedAt || matchup.lastPlayedAt;
          if (pair[0].score === pair[1].score) matchup.draws += 1;
          else {
            const winnerKey = pair[0].score > pair[1].score ? pair[0].key : pair[1].key;
            matchup.wins[winnerKey] = (matchup.wins[winnerKey] || 0) + 1;
          }
          matchups.set(matchupKey, matchup);
        }
      }
    });

    return [...matchups.values()].sort((a, b) => {
      return String(b.lastPlayedAt).localeCompare(String(a.lastPlayedAt)) || b.games - a.games;
    });
  }

  function renderHistory() {
    const history = readGameHistory();
    if (els.historyGameCount) {
      els.historyGameCount.textContent = `${history.length} ${history.length === 1 ? "spil" : "spil"}`;
    }
    renderHistorySummary(els.historySummary, history);
    if (els.finishHistorySummary) {
      const activeKeys = new Set(state.teams.map((team) => canonicalTeamName(team.name)));
      renderHistorySummary(els.finishHistorySummary, history, activeKeys);
    }
  }

  function renderHistorySummary(container, history, activeKeys = null) {
    if (!container) return;
    container.replaceChildren();
    const matchups = calculateMatchups(history).filter((matchup) => {
      return !activeKeys || matchup.teamKeys.every((key) => activeKeys.has(key));
    });

    if (!matchups.length) {
      const empty = document.createElement("p");
      empty.className = "empty-note";
      empty.textContent = activeKeys
        ? "Gem resultatet for at starte denne indbyrdes statistik."
        : "Ingen gemte spil endnu.";
      container.append(empty);
      return;
    }

    matchups.forEach((matchup) => {
      const item = document.createElement("article");
      item.className = "history-matchup";

      const title = document.createElement("strong");
      title.textContent = `${matchup.names[0]} mod ${matchup.names[1]}`;

      const games = document.createElement("span");
      games.textContent = `${matchup.games} ${matchup.games === 1 ? "møde" : "møder"}`;

      const detail = document.createElement("small");
      const firstWins = matchup.wins[matchup.teamKeys[0]] || 0;
      const secondWins = matchup.wins[matchup.teamKeys[1]] || 0;
      detail.textContent = `${matchup.names[0]}: ${firstWins} sejre · ${matchup.names[1]}: ${secondWins} sejre · uafgjort: ${matchup.draws}`;

      item.append(title, games, detail);
      container.append(item);
    });
  }

  function updateModeUi() {
    els.modeButtons.forEach((button) => {
      button.setAttribute("aria-pressed", button.dataset.sangquizMode === mode ? "true" : "false");
    });
  }

  function setMode(nextMode) {
    mode = nextMode === "phone" ? "phone" : "screen";
    safeSetStorage(MODE_KEY, mode);
    render();
  }

  function updateSoundUi() {
    if (!els.soundToggleButton) return;
    els.soundToggleButton.textContent = soundEnabled ? "Lyde til" : "Lyde fra";
    els.soundToggleButton.setAttribute("aria-pressed", soundEnabled ? "true" : "false");
  }

  function toggleSound() {
    soundEnabled = !soundEnabled;
    safeSetStorage(SOUND_KEY, String(soundEnabled));
    updateSoundUi();
    if (soundEnabled) {
      ensureAudioContext();
      playUiSound("point");
    }
  }

  function getActiveTeam() {
    return state.teams[state.activeTeamIndex] || null;
  }

  function getActiveTimeline(source = state) {
    return source.teams[source.activeTeamIndex]?.timeline || [];
  }

  function getCurrentSong() {
    return ALL_SONGS.find((song) => song.id === state.currentSongId) || null;
  }

  function remainingSongCount() {
    return getActiveSongPool().filter(song => song.id !== state.currentSongId && !state.usedSongIds.includes(song.id)).length;
  }

  function teamSongCount(team) {
    if (Array.isArray(team.playedSongIds)) return team.playedSongIds.length;
    return team.timeline.length;
  }

  function getTeamTurnNumber(team, song) {
    if (!team) return state.round || 1;
    return teamSongCount(team) + (song ? 1 : 0);
  }

  function evaluatePlacement(timeline, song, slot) {
    const before = timeline[slot - 1];
    const after = timeline[slot];
    return {
      correct: (!before || song.year >= before.year) && (!after || song.year <= after.year),
    };
  }

  function getCorrectSlot(timeline, year) {
    const sorted = timeline.slice().sort(byYear);
    const index = sorted.findIndex((entry) => year < entry.year);
    return index === -1 ? sorted.length : index;
  }

  function isSelectableSlot(timeline, slot) {
    if (slot <= 0 || slot >= timeline.length) return true;
    return timeline[slot - 1].year !== timeline[slot].year;
  }

  function coerceSelectableSlot(timeline, slot) {
    let nextSlot = slot;
    while (nextSlot >= 0 && nextSlot < timeline.length && !isSelectableSlot(timeline, nextSlot)) {
      nextSlot += 1;
    }
    return nextSlot;
  }

  function formatSlot(timeline, slot) {
    if (!timeline.length) return "som første sang";
    if (slot <= 0) return `før ${timeline[0].year}`;
    if (slot >= timeline.length) return `efter ${timeline[timeline.length - 1].year}`;
    return `mellem ${timeline[slot - 1].year} og ${timeline[slot].year}`;
  }

  function getWinners() {
    if (!state.teams.length) return [];
    const maxScore = Math.max(...state.teams.map((team) => team.score));
    return state.teams.filter((team) => team.score === maxScore);
  }

  function getWinnerTeamIndex() {
    const winner = getWinners()[0];
    if (!winner) return state.activeTeamIndex || 0;
    const index = state.teams.findIndex((team) => team.id === winner.id);
    return index >= 0 ? index : 0;
  }

  function getTeamColor(index) {
    const safeIndex = Number.isFinite(Number(index)) ? Number(index) : 0;
    return TEAM_COLORS[((safeIndex % TEAM_COLORS.length) + TEAM_COLORS.length) % TEAM_COLORS.length];
  }

  function setSongCategory(category) {
    if (state.started && !state.finished) return;
    selectedCategory = normalizeCategory(category);
    if (getSongPool(selectedCategory, { origin: selectedFilters.origin }).length < minimumSongs(selectedCategory)) {
      selectedFilters.origin = "mixed";
      state.songFilters = normalizeFilters(selectedFilters);
      safeSetStorage(FILTERS_KEY, JSON.stringify(selectedFilters));
    }
    safeSetStorage(CATEGORY_KEY, selectedCategory);
    if (!state.started || state.finished) state.songCategory = selectedCategory;
    render();
  }

  function setSongFilters(filters) {
    if (state.started && !state.finished) return;
    const next = normalizeFilters(filters);
    if (getSongPool(selectedCategory, { origin: next.origin }).length < minimumSongs(selectedCategory)) return;
    selectedFilters = next;
    safeSetStorage(FILTERS_KEY, JSON.stringify(selectedFilters));
    state.songFilters = normalizeFilters(selectedFilters);
    render();
  }

  function normalizeFilters(filters) {
    return {
      origin: ORIGINS.has(filters?.origin) ? filters.origin : "mixed",
      letters: ARTIST_LETTERS.filter((letter) => Array.isArray(filters?.letters) && filters.letters.includes(letter)),
    };
  }

  function getArtistLetter(artist) {
    const first = [...String(artist || "").trim().normalize("NFC").toLocaleUpperCase("da-DK")][0] || "";
    if (/\d/.test(first)) return "0-9";
    if (ARTIST_LETTERS.includes(first)) return first;
    return first.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  }

  function updateCategoryUi() {
    if (!els.categoryButtons) return;
    const inProgress = state.started && !state.finished;
    const category = inProgress ? state.songCategory : selectedCategory;
    const filters = inProgress ? state.songFilters : selectedFilters;
    const minimum = minimumSongs(category);
    els.categoryButtons.forEach((button) => {
      const pressed = button.dataset.songCategory === category;
      button.setAttribute("aria-pressed", pressed ? "true" : "false");
      button.disabled = inProgress;
    });
    els.originButtons.forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.songOrigin === filters.origin));
      const originCount = getSongPool(category, { origin: button.dataset.songOrigin }).length;
      button.disabled = inProgress || originCount < minimum;
      button.title = originCount < minimum
        ? `${originCount} sange. Der kræves mindst ${minimum} sange før bogstavfilteret.` : "";
    });
    els.letterButtons.forEach((button) => {
      const letter = button.dataset.artistLetter;
      button.setAttribute("aria-pressed", String(letter ? filters.letters.includes(letter) : !filters.letters.length));
      button.disabled = inProgress;
    });
    const count = getSongPool(category, filters).length;
    const categoryCount = getSongPool(category, { origin: filters.origin }).length;
    els.startGameButton.disabled = !count || categoryCount < minimum;
    if (els.categoryChoice) {
      els.categoryChoice.textContent = CATEGORY_LABELS[category];
      els.filterSummary.textContent = filters.letters.join(", ") || "Alle";
      els.categoryStatus.classList.toggle("error", els.startGameButton.disabled && !inProgress);
    }
    if (els.categoryStatus) {
      els.categoryStatus.textContent = categoryCount < minimum
        ? `Kategorien har kun ${categoryCount} brugbare sange. Vælg en pulje med mindst ${minimum} sange.`
        : count
        ? `${count.toLocaleString("da-DK")} ${count === 1 ? "sang" : "sange"}`
        : "Ingen sange matcher dine valg. Vælg flere bogstaver, Alle eller en anden kategori.";
    }
  }

  function getActiveSongPool() {
    return state.started && !state.finished
      ? getSongPool(state.songCategory, state.songFilters)
      : getSongPool(selectedCategory, selectedFilters);
  }

  function getSongPool(category, filters = {}) {
    const normalized = normalizeCategory(category);
    const { origin, letters } = normalizeFilters(filters);
    const brokenSongIds = new Set(getBrokenLinkRecords().map((record) => record.songId));
    const availableSongs = ALL_SONGS.filter((song) => !brokenSongIds.has(song.id)
      && (origin === "mixed" || song.category === origin)
      && (!letters.length || letters.includes(getArtistLetter(song.artist))));
    if (SPECIAL_EDITIONS.has(normalized)) {
      return availableSongs.filter((song) => song.edition === normalized);
    }
    const standardSongs = availableSongs.filter((song) => !song.edition || song.edition === "standard");
    if (normalized === "mixed") return standardSongs.filter((song) => song.tags.includes("standard-pick"));
    if (TAG_CATEGORIES.has(normalized)) {
      return standardSongs.filter((song) => Array.isArray(song.tags) && song.tags.includes(normalized));
    }
    return standardSongs.filter((song) => song.category === normalized);
  }

  function normalizeCategory(category) {
    return Object.prototype.hasOwnProperty.call(CATEGORY_LABELS, category) ? category : "mixed";
  }

  function saveGame() {
    safeSetStorage(STORAGE_KEY, JSON.stringify(state));
  }

  function readStorage(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch {
      return fallback;
    }
  }

  function readTextStorage(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw === null ? fallback : raw;
    } catch {
      return fallback;
    }
  }

  function getSpotifyClientId() {
    return readTextStorage(CLIENT_ID_KEY, DEFAULT_CLIENT_ID).trim() || DEFAULT_CLIENT_ID;
  }

  function safeSetStorage(key, value) {
    try {
      localStorage.setItem(key, value);
      return true;
    } catch {
      return false;
    }
  }

  function safeRemoveStorage(key) {
    try {
      localStorage.removeItem(key);
    } catch {
      /* localStorage is optional for the quiz flow. */
    }
  }

  function getBrokenLinkRecords() {
    const records = readStorage(BROKEN_LINKS_KEY, []);
    if (!Array.isArray(records)) return [];
    return records
      .filter((record) => record && record.songId)
      .map((record) => ({
        songId: String(record.songId),
        title: String(record.title || ""),
        artist: String(record.artist || ""),
        reason: String(record.reason || "Linket kunne ikke afspilles"),
        markedAt: String(record.markedAt || ""),
      }));
  }

  function markBrokenLink(song, reason) {
    const records = getBrokenLinkRecords().filter((record) => record.songId !== song.id);
    records.push({
      songId: song.id,
      title: song.title,
      artist: song.artist,
      reason,
      markedAt: new Date().toISOString(),
    });
    safeSetStorage(BROKEN_LINKS_KEY, JSON.stringify(records));
    state.brokenSongIds = [...new Set([...state.brokenSongIds, song.id])];
    state.usedSongIds = [...new Set([...state.usedSongIds, song.id])];
  }

  function renderBrokenLinks() {
    if (!els.brokenLinkList || !els.brokenLinkCount) return;
    const records = getBrokenLinkRecords();
    els.brokenLinkCount.textContent = String(records.length);
    els.brokenLinkList.replaceChildren();

    if (!records.length) {
      const empty = document.createElement("li");
      empty.textContent = "Ingen defekte links registreret.";
      els.brokenLinkList.append(empty);
      return;
    }

    records
      .slice()
      .reverse()
      .forEach((record) => {
        const item = document.createElement("li");
        item.textContent = `${record.title} – ${record.artist}: ${record.reason}`;
        els.brokenLinkList.append(item);
      });
  }

  function replaceUnavailableSong(song, attempt, brokenLinkReason = "") {
    // A replay or a late response after "Vis svar" must never change the answer.
    if (state.phase !== "guess" || state.currentSongId !== song.id ||
        attempt >= MAX_SONG_REPLACEMENTS || !drawNextSong({ replace: true })) {
      spotify.manualFallbackSongId = song.id;
      setPlaybackActive(false);
      setSpotifyStatus("Kunne ikke finde en spilbar udgave. Prøv igen, eller åbn sangen i Spotify.");
      return false;
    }

    // A search miss or market restriction only excludes the song from this game.
    if (brokenLinkReason) {
      markBrokenLink(song, brokenLinkReason);
      renderBrokenLinks();
    } else {
      state.usedSongIds.push(song.id);
    }
    delete spotify.positions[song.id];
    delete state.playbackPositions[song.id];
    spotify.activeSongId = "";
    spotify.manualFallbackSongId = "";
    spotify.positionMs = 0;
    spotify.durationMs = 0;
    spotify.paused = true;
    setPlaybackActive(false);
    setSpotifyStatus("Sangen var ikke tilgængelig. Prøver en ny på samme tur…");
    saveGame();
    renderRound();
    return true;
  }

  function setPlaybackActive(active) {
    playbackActive = Boolean(active);
    document.body.dataset.playback = playbackActive ? "playing" : "idle";
    if (playbackActive) startEqualizer();
    else stopEqualizer();
    if (els.playHiddenButton) updateSpotifyUi();
  }

  function startEqualizer() {
    if (!els.equalizerBars?.length || equalizerFrame) return;
    equalizerFrame = window.requestAnimationFrame(renderEqualizerFrame);
  }

  function stopEqualizer() {
    if (equalizerFrame) window.cancelAnimationFrame(equalizerFrame);
    equalizerFrame = 0;
    els.equalizerBars?.forEach((bar, index) => {
      bar.style.setProperty("--eq-scale", String(0.1 + (index % 4) * 0.025));
    });
  }

  function renderEqualizerFrame(now) {
    equalizerFrame = 0;
    if (!playbackActive || !els.equalizerBars?.length) {
      stopEqualizer();
      return;
    }

    const currentPosition = spotify.positionMs
      + (spotify.paused ? 0 : Math.max(0, now - spotify.positionUpdatedAt));
    const seconds = currentPosition / 1000;
    els.equalizerBars.forEach((bar, index) => {
      const low = Math.abs(Math.sin(seconds * (3.15 + index * 0.047) + index * 0.82));
      const mid = Math.abs(Math.sin(seconds * (6.4 + (index % 5) * 0.19) - index * 0.37));
      const pulse = Math.abs(Math.sin(seconds * 1.9 * Math.PI + (index % 4) * 0.23));
      const scale = clamp(0.12 + low * 0.38 + mid * 0.26 + pulse * 0.24, 0.12, 1);
      bar.style.setProperty("--eq-scale", scale.toFixed(3));
    });
    equalizerFrame = window.requestAnimationFrame(renderEqualizerFrame);
  }

  function showTurnSplash() {
    const team = getActiveTeam();
    if (!els.turnSplash || !team) return;
    window.scrollTo({ top: 0, behavior: "instant" });
    els.playHiddenButton.focus({ preventScroll: true });
    window.clearTimeout(splashTimer);

    const color = getTeamColor(state.activeTeamIndex);
    els.turnSplash.style.setProperty("--team-color", color);
    els.turnSplash.style.setProperty("--letters", team.name.length);
    els.turnSplashTeam.textContent = team.name;
    els.turnSplashSong.textContent = els.roundNumber.textContent;
    els.turnSplash.hidden = false;
    els.turnSplash.setAttribute("aria-hidden", "false");

    splashTimer = window.setTimeout(() => {
      els.turnSplash.setAttribute("aria-hidden", "true");
      window.setTimeout(() => {
        els.turnSplash.hidden = true;
      }, 220);
    }, TURN_SPLASH_MS);
  }

  function triggerRevealFeedback(correct, color) {
    if (!els.revealPanel) return;

    delete els.revealPanel.dataset.feedback;
    void els.revealPanel.offsetWidth;
    els.revealPanel.dataset.feedback = correct ? "correct" : "wrong";

    window.clearTimeout(feedbackTimer);
    feedbackTimer = window.setTimeout(() => {
      delete els.revealPanel.dataset.feedback;
    }, 760);

    if (correct) launchConfetti(color, false);
  }

  function launchConfetti(color, big) {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

    const layer = document.createElement("div");
    layer.className = "confetti-layer";
    layer.dataset.big = big ? "true" : "false";
    layer.setAttribute("aria-hidden", "true");

    const count = big ? 86 : 108;
    const colors = [color, "#E5A83B", "#F6EFE2", "#4FD1A5", "#5B84A8"];

    if (!big) {
      [18, 50, 82].forEach((left, index) => {
        const burst = document.createElement("span");
        burst.className = "confetti-burst";
        burst.style.left = `${left}%`;
        burst.style.top = `${index === 1 ? 34 : 52}%`;
        burst.style.setProperty("--burst-color", colors[index]);
        burst.style.animationDelay = `${index * 0.08}s`;
        layer.append(burst);
      });
    }

    for (let index = 0; index < count; index += 1) {
      const piece = document.createElement("span");
      piece.className = "confetti-piece";
      piece.style.setProperty("--piece-color", colors[index % colors.length]);
      piece.style.setProperty("--piece-rotate", `${Math.round(Math.random() * 360)}deg`);
      piece.style.width = `${7 + Math.round(Math.random() * 8)}px`;
      piece.style.height = `${12 + Math.round(Math.random() * 14)}px`;

      if (big) {
        piece.style.left = `${Math.random() * 100}%`;
        piece.style.setProperty("--piece-x", `${Math.round((Math.random() - 0.5) * 180)}px`);
        piece.style.animationDelay = `${Math.random() * 0.55}s`;
      } else {
        const origin = index % 3;
        const angle = Math.random() * Math.PI * 2;
        const distance = 170 + Math.random() * 420;
        piece.style.left = `${[18, 50, 82][origin]}%`;
        piece.style.top = `${origin === 1 ? 34 : 52}%`;
        piece.style.setProperty("--piece-x", `${Math.round(Math.cos(angle) * distance)}px`);
        piece.style.setProperty("--piece-y", `${Math.round(Math.sin(angle) * distance)}px`);
        piece.style.animationDelay = `${Math.random() * 0.18}s`;
      }

      layer.append(piece);
    }

    document.body.append(layer);
    window.setTimeout(() => layer.remove(), big ? 3100 : 2100);
  }

  function ensureAudioContext() {
    if (audioContext) return audioContext;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    audioContext = new AudioContextClass();
    return audioContext;
  }

  function playUiSound(kind) {
    if (!soundEnabled) return;

    const context = ensureAudioContext();
    if (!context) return;
    if (context.state === "suspended") void context.resume().catch(() => {});

    const now = context.currentTime + 0.01;
    const patterns = {
      flip: [[420, 0.07, 0], [680, 0.09, 0.08]],
      wrong: [[180, 0.12, 0], [130, 0.14, 0.12]],
      point: [[520, 0.08, 0], [830, 0.11, 0.09]],
      fanfare: [[440, 0.16, 0], [660, 0.16, 0.16], [880, 0.24, 0.32]],
    };

    (patterns[kind] || patterns.flip).forEach(([frequency, duration, delay]) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = kind === "wrong" ? "sawtooth" : "triangle";
      oscillator.frequency.setValueAtTime(frequency, now + delay);
      gain.gain.setValueAtTime(0.0001, now + delay);
      gain.gain.exponentialRampToValueAtTime(0.055, now + delay + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + duration);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(now + delay);
      oscillator.stop(now + delay + duration + 0.02);
    });
  }

  function submitHighscore() {
    if (state.highscoreSubmitted || !window.WutborgHighscores?.submit) return;

    const winners = getWinners();
    const score = winners.length ? winners[0].score : 0;
    state.highscoreSubmitted = true;
    saveGame();

    void window.WutborgHighscores.submit({
      gameKey: "sangquiz",
      gameTitle: "Sangquiz",
      playerName: winners.map((winner) => winner.name).join(" & ") || "Sangquiz",
      score,
      outcome: "completed",
      details: {
        rounds: state.round,
        finishReason: state.finishReason,
        teams: state.teams.map((team) => ({
          name: team.name,
          score: team.score,
          songsPlayed: teamSongCount(team),
          cards: team.timeline.length,
        })),
      },
    });
  }

  function updateRedirectUri() {
    const redirectUri = getRedirectUri();
    els.spotifyRedirectUri.value = redirectUri;
  }

  function updateSpotifyUi() {
    const clientId = getSpotifyClientId();
    const token = readToken();
    const hasToken = Boolean(token?.access_token || token?.refresh_token);
    const hasPendingLogin = Boolean(readStorage(PKCE_KEY, null));
    const song = getCurrentSong();
    els.spotifyLoginButton.disabled = !clientId;
    els.spotifyConnectButton.disabled = !clientId || spotify.connecting || !hasToken;
    els.spotifyConnectButton.textContent = spotify.connecting ? "Forbinder…" : spotify.ready ? "Forbind igen" : "Forbind afspiller";
    els.spotifyForgetButton.disabled = !(hasToken || hasPendingLogin || spotify.player);
    setSpotifyStatus(spotify.status);
    const playLabel = pendingPlayback
      ? "Tjekker sanglink…"
      : playbackActive
      ? "Musik kører"
      : hasToken && spotify.ready
        ? "Afspil via Spotify"
        : "Åbn sang i Spotify";
    els.playHiddenButton.setAttribute("aria-label", playLabel);
    if (els.playHiddenLabel) els.playHiddenLabel.textContent = playLabel;
    else els.playHiddenButton.textContent = playLabel;
    els.playHiddenButton.disabled = !song || Boolean(pendingPlayback);
    els.pauseButton.disabled = !song || !playbackActive;
    els.restartButton.disabled = els.playHiddenButton.disabled;
    updateManualFallbackLink(
      song,
      Boolean(song && spotify.manualFallbackSongId === song.id),
    );
  }

  function updateManualFallbackLink(song, visible) {
    if (!els.djFallbackLink) return;

    if (song) {
      els.djFallbackLink.href = getSpotifyUrl(song);
      els.djFallbackLink.removeAttribute("aria-disabled");
    } else {
      els.djFallbackLink.href = "#";
      els.djFallbackLink.setAttribute("aria-disabled", "true");
    }

    const shouldShow = Boolean(song && visible);
    els.djFallbackLink.hidden = !shouldShow;
    els.djFallbackLink.setAttribute("aria-hidden", shouldShow ? "false" : "true");
    els.djFallbackLink.tabIndex = shouldShow ? 0 : -1;
  }

  function setSpotifyStatus(message) {
    spotify.status = message;
    [els.spotifyModeStatus, els.spotifyGameModeStatus, els.spotifyStatus].forEach((status) => {
      if (status) status.textContent = message;
    });
  }

  async function autoConnectSpotifyFromSavedLogin() {
    const token = readToken();
    if (!token?.access_token && !token?.refresh_token) return;
    if (spotify.ready || spotify.connecting) return;

    setSpotifyStatus("Forbinder Spotify automatisk");
    updateSpotifyUi();
    await connectSpotifyPlayer();
  }

  function getRedirectUri() {
    const url = new URL(window.location.href);
    url.search = "";
    url.hash = "";
    return url.toString();
  }

  async function startSpotifyLogin() {
    const clientId = getSpotifyClientId();
    if (!clientId) return;
    if (!window.crypto?.subtle) {
      setSpotifyStatus("Spotify login kræver HTTPS eller localhost");
      return;
    }

    safeSetStorage(CLIENT_ID_KEY, clientId);
    const verifier = randomString(96);
    const challenge = await createCodeChallenge(verifier);
    const authState = randomString(24);
    const redirectUri = getRedirectUri();

    safeSetStorage(PKCE_KEY, JSON.stringify({ verifier, authState, clientId, redirectUri }));

    const params = new URLSearchParams({
      response_type: "code",
      client_id: clientId,
      scope: SPOTIFY_SCOPES,
      redirect_uri: redirectUri,
      state: authState,
      code_challenge_method: "S256",
      code_challenge: challenge,
    });

    window.location.href = `https://accounts.spotify.com/authorize?${params.toString()}`;
  }

  async function handleSpotifyCallback() {
    const params = new URLSearchParams(window.location.search);
    const code = params.get("code");
    const error = params.get("error");
    if (error) {
      setSpotifyStatus(`Spotify afviste login: ${error}`);
      return;
    }
    if (!code) {
      const token = readToken();
      setSpotifyStatus(token?.refresh_token ? "Spotify login gemt" : spotify.status);
      updateSpotifyUi();
      return;
    }

    const saved = readStorage(PKCE_KEY, null);
    if (!saved?.verifier || saved.authState !== params.get("state")) {
      throw new Error("manglende PKCE state");
    }

    const body = new URLSearchParams({
      client_id: saved.clientId,
      grant_type: "authorization_code",
      code,
      redirect_uri: saved.redirectUri,
      code_verifier: saved.verifier,
    });

    const response = await fetch("https://accounts.spotify.com/api/token", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body,
    });

    if (!response.ok) throw new Error(`token status ${response.status}`);

    const token = await response.json();
    saveToken(token);
    safeSetStorage(CLIENT_ID_KEY, saved.clientId);
    safeRemoveStorage(PKCE_KEY);
    window.history.replaceState(null, document.title, saved.redirectUri);
    setSpotifyStatus("Spotify login gemt");
    updateSpotifyUi();
  }

  function readToken() {
    return readStorage(TOKEN_KEY, null);
  }

  function saveToken(token) {
    const current = readToken() || {};
    const expiresIn = Number(token.expires_in) || 3600;
    safeSetStorage(
      TOKEN_KEY,
      JSON.stringify({
        ...current,
        ...token,
        refresh_token: token.refresh_token || current.refresh_token,
        expires_at: Date.now() + expiresIn * 1000 - 60000,
      }),
    );
  }

  function forgetSpotifyLogin() {
    cancelPendingPlayback();
    const player = spotify.player;
    spotify.sessionVersion += 1;
    spotify.player = null;
    spotify.deviceId = "";
    spotify.connecting = false;
    spotify.ready = false;
    spotify.validatedUris = {};
    spotify.positions = {};
    spotify.activeSongId = "";
    spotify.positionMs = 0;
    spotify.positionUpdatedAt = 0;
    spotify.durationMs = 0;
    spotify.paused = true;
    spotify.manualFallbackSongId = getCurrentSong()?.id || "";

    if (player) {
      try {
        player.disconnect();
      } catch {
        /* Playeren kan allerede være afbrudt. */
      }
    }

    safeRemoveStorage(TOKEN_KEY);
    safeRemoveStorage(PKCE_KEY);
    safeRemoveStorage(CLIENT_ID_KEY);
    els.spotifyClientId.value = DEFAULT_CLIENT_ID;
    setSpotifyStatus("Spotify-login og afspiller er fjernet fra denne browser");
    setPlaybackActive(false);
    updateSpotifyUi();
  }

  async function getAccessToken() {
    const sessionVersion = spotify.sessionVersion;
    const token = readToken();
    if (token?.access_token && Number(token.expires_at) > Date.now()) return token.access_token;
    if (!token?.refresh_token) return "";

    const clientId = getSpotifyClientId();
    if (!clientId) return "";

    const body = new URLSearchParams({
      client_id: clientId,
      grant_type: "refresh_token",
      refresh_token: token.refresh_token,
    });

    const response = await fetch("https://accounts.spotify.com/api/token", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body,
    });

    if (!response.ok) {
      setSpotifyStatus(`Spotify token kunne ikke fornyes (${response.status})`);
      return "";
    }

    const refreshed = await response.json();
    if (sessionVersion !== spotify.sessionVersion) return "";
    saveToken(refreshed);
    return refreshed.access_token;
  }

  async function connectSpotifyPlayer() {
    const sessionVersion = spotify.sessionVersion;
    const token = await getAccessToken();
    if (sessionVersion !== spotify.sessionVersion) return;
    if (!token) {
      setSpotifyStatus("Log ind med Spotify først");
      updateSpotifyUi();
      return;
    }

    spotify.connecting = true;
    updateSpotifyUi();

    try {
      await loadSpotifySdk();
      if (sessionVersion !== spotify.sessionVersion) return;
      if (!spotify.player) {
        const player = new Spotify.Player({
          name: "Wutborg Sangquiz",
          getOAuthToken: async (callback) => callback(await getAccessToken()),
          volume: 0.85,
        });
        spotify.player = player;

        player.addListener("ready", ({ device_id: deviceId }) => {
          if (spotify.player !== player) return;
          spotify.deviceId = deviceId;
          spotify.ready = true;
          setSpotifyStatus("Spotify afspiller klar");
          updateSpotifyUi();
        });

        player.addListener("not_ready", () => {
          if (spotify.player !== player) return;
          spotify.ready = false;
          spotify.deviceId = "";
          setPlaybackActive(false);
          setSpotifyStatus("Spotify afspiller ikke klar");
          updateSpotifyUi();
        });

        player.addListener("player_state_changed", (playbackState) => {
          if (spotify.player !== player || !playbackState) return;
          syncSpotifyPlaybackState(playbackState);
          updateSpotifyUi();
        });

        player.addListener("autoplay_failed", () => {
          if (spotify.player !== player) return;
          setSpotifyStatus("iPad blokerede autoplay. Tryk Afspil igen.");
          updateSpotifyUi();
        });

        ["initialization_error", "authentication_error", "account_error", "playback_error"].forEach(
          (eventName) => {
            player.addListener(eventName, ({ message }) => {
              if (spotify.player !== player) return;
              setSpotifyStatus(`Spotify fejl: ${message}`);
              updateSpotifyUi();
            });
          },
        );
      }

      const player = spotify.player;
      await player.connect();
      if (sessionVersion !== spotify.sessionVersion || spotify.player !== player) return;
      setSpotifyStatus(spotify.ready ? "Spotify afspiller klar" : "Forbinder Spotify afspiller");
    } catch (error) {
      if (sessionVersion === spotify.sessionVersion) {
        setSpotifyStatus(`Spotify SDK fejlede: ${error.message}`);
      }
    } finally {
      if (sessionVersion === spotify.sessionVersion) {
        spotify.connecting = false;
        updateSpotifyUi();
      }
    }
  }

  function loadSpotifySdk() {
    if (window.Spotify?.Player) return Promise.resolve();
    if (spotify.sdkPromise) return spotify.sdkPromise;

    spotify.sdkPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://sdk.scdn.co/spotify-player.js";
      script.async = true;
      script.onerror = () => {
        spotify.sdkPromise = null;
        script.remove();
        reject(new Error("SDK script kunne ikke hentes"));
      };
      window.onSpotifyWebPlaybackSDKReady = () => resolve();
      document.head.append(script);
    });

    return spotify.sdkPromise;
  }

  function cancelPendingPlayback() {
    pendingPlayback?.abort();
    pendingPlayback = null;
  }

  async function playCurrentSong(options = {}) {
    if (pendingPlayback) return;
    activateSpotifyElement();

    let song = getCurrentSong();
    if (!song) return;
    const restart = Boolean(options?.restart);
    // A reply for a previous turn must never open, skip or start another team's song.
    const request = new AbortController();
    const { signal } = request;
    pendingPlayback = request;
    updateSpotifyUi();

    try {
      const savedToken = readToken();
      if (!savedToken?.access_token && !savedToken?.refresh_token) {
        for (let attempt = 0; ; attempt++) {
          const linkCheck = await validateManualSongLink(song);
          if (signal.aborted) return;
          if (!linkCheck.checked || linkCheck.valid) break;
          if (!replaceUnavailableSong(song, attempt, linkCheck.reason)) return;
          song = getCurrentSong();
        }

        if (restart) {
          spotify.positions[song.id] = 0;
          state.playbackPositions[song.id] = 0;
        }
        spotify.activeSongId = song.id;
        spotify.positionMs = spotify.positions[song.id] || 0;
        spotify.positionUpdatedAt = performanceNow();
        spotify.paused = false;
        const fallbackOpened = openDjFallback(song);
        setPlaybackActive(fallbackOpened);
        setSpotifyStatus(getFallbackStatus(fallbackOpened));
        return;
      }

      const token = await getAccessToken();
      if (signal.aborted) return;
      if (!token) {
        const fallbackOpened = openDjFallback(song);
        setPlaybackActive(fallbackOpened);
        setSpotifyStatus(getFallbackStatus(fallbackOpened));
        return;
      }

      if (!spotify.ready || !spotify.deviceId) {
        await connectSpotifyPlayer();
        if (signal.aborted) return;
        if (!spotify.ready || !spotify.deviceId) {
          const fallbackOpened = openDjFallback(song);
          setPlaybackActive(fallbackOpened);
          setSpotifyStatus(getFallbackStatus(fallbackOpened));
          return;
        }
      }

      let positionMs;
      let playbackResult;
      let replacements = 0;
      while (true) {
        const uri = await getPlayableSpotifyUri(token, song, signal);
        if (signal.aborted) return;
        if (uri) {
          const savedPosition = Number(spotify.positions[song.id] ?? state.playbackPositions[song.id]) || 0;
          positionMs = restart || replacements ? 0 : clamp(savedPosition, 0, Math.max(0, spotify.durationMs - 1000));
          playbackResult = await startSpotifyUri(token, uri, positionMs, signal);
          if (signal.aborted) return;
          if (playbackResult.ok || playbackResult.status !== 403) break;
          const body = await playbackResult.json().catch(() => null);
          if (signal.aborted) return;
          // A generic 403 may be a Premium or device issue, not a bad song.
          if (!["TRACK_NOT_PLAYABLE", "NOT_PLAYABLE"].includes(body?.error?.reason)) break;
          delete spotify.validatedUris[song.id];
        }
        if (!replaceUnavailableSong(song, replacements)) return;
        replacements++;
        song = getCurrentSong();
      }
      if (!playbackResult.ok) {
        // The player endpoint can return 404 for a missing device, even for a valid track.
        if (playbackResult.status === 404) {
          spotify.ready = false;
          spotify.deviceId = "";
        }
        spotify.manualFallbackSongId = song.id;
        setPlaybackActive(false);
        setSpotifyStatus(playbackResult.status === 403
          ? "Spotify afviste afspilning. Tjek Premium, eller åbn sangen manuelt."
          : "Afspilleren er ikke klar. Prøv igen, eller åbn sangen manuelt.");
        return;
      }

      spotify.manualFallbackSongId = "";
      spotify.activeSongId = song.id;
      spotify.positionMs = positionMs;
      spotify.positionUpdatedAt = performanceNow();
      spotify.paused = false;
      spotify.positions[song.id] = positionMs;
      state.playbackPositions[song.id] = positionMs;
      setPlaybackActive(true);
      setSpotifyStatus(replacements ? "Afspiller en ny sang på samme tur" :
        positionMs > 0 ? "Fortsætter fra pausen" : "Afspiller sang");
    } catch (error) {
      if (signal.aborted) return;
      spotify.manualFallbackSongId = song.id;
      setPlaybackActive(false);
      setSpotifyStatus(`Sangen kunne ikke kontrolleres: ${error.message}`);
    } finally {
      if (pendingPlayback === request) {
        pendingPlayback = null;
        updateSpotifyUi();
      }
    }
  }

  function openDjFallback(song) {
    spotify.manualFallbackSongId = song.id;
    updateManualFallbackLink(song, true);
    return Boolean(window.open(getSpotifyUrl(song), "_blank", "noopener,noreferrer"));
  }

  function getFallbackStatus(opened) {
    // With noopener, browsers may return null even when the new tab opened.
    if (!opened) return "Hvis Spotify ikke åbnede, så tryk på Åbn sang i Spotify.";
    return "Sangen er åbnet manuelt i Spotify";
  }

  function activateSpotifyElement() {
    if (!spotify.player?.activateElement) return false;
    try {
      const activation = spotify.player.activateElement();
      if (activation?.catch) void activation.catch(() => {});
      return true;
    } catch {
      return false;
    }
  }

  function getSpotifyUrl(song) {
    if (song.spotifyUrl) return song.spotifyUrl;
    return `https://open.spotify.com/search/${encodeURIComponent(`${song.title} ${song.artist}`)}`;
  }

  function performanceNow() {
    return window.performance?.now ? window.performance.now() : Date.now();
  }

  async function validateManualSongLink(song) {
    let url;
    try {
      url = new URL(getSpotifyUrl(song));
    } catch {
      return { checked: true, valid: false, reason: "Sanglinket er ugyldigt" };
    }

    if (url.hostname !== "open.spotify.com") {
      return { checked: true, valid: false, reason: "Sanglinket peger ikke på Spotify" };
    }

    if (url.pathname.startsWith("/search/")) {
      return {
        checked: true,
        valid: url.pathname.length > "/search/".length,
        reason: "Spotify-søgningen mangler titel og kunstner",
      };
    }

    if (!url.pathname.startsWith("/track/")) {
      return { checked: true, valid: false, reason: "Sanglinket er ikke et Spotify-track" };
    }

    const controller = typeof AbortController === "function" ? new AbortController() : null;
    const timeout = window.setTimeout(() => controller?.abort(), 6000);
    try {
      const response = await fetch(`https://open.spotify.com/oembed?url=${encodeURIComponent(url.toString())}`, {
        signal: controller?.signal,
      });
      const missing = response.status === 404 || response.status === 410;
      return {
        checked: response.ok || missing,
        valid: !missing,
        reason: `Spotify-linket svarede med status ${response.status}`,
      };
    } catch {
      return {
        checked: false,
        valid: true,
        reason: "Linkkontrollen kunne ikke få netværksforbindelse",
      };
    } finally {
      window.clearTimeout(timeout);
    }
  }

  function spotifyTrackId(uri) {
    const match = String(uri || "").match(/(?:spotify:track:|open\.spotify\.com\/track\/)([A-Za-z0-9]+)/);
    return match?.[1] || "";
  }

  async function getPlayableSpotifyUri(token, song, signal) {
    if (spotify.validatedUris[song.id]) return spotify.validatedUris[song.id];

    const checked = new Set();
    async function tryTrack(uri) {
      const id = spotifyTrackId(uri);
      if (!id || checked.has(id)) return "";
      checked.add(id);
      const response = await fetch(
        `https://api.spotify.com/v1/tracks/${encodeURIComponent(id)}?market=from_token`,
        { headers: { authorization: `Bearer ${token}` }, signal },
      );
      if (response.status === 404 || response.status === 410) return "";
      if (!response.ok) throw new Error(`Spotify-linkkontrol svarede med status ${response.status}`);
      const track = await response.json();
      if (signal.aborted || !canPlayTrack(track) || !scoreSpotifyTrack(song, track)) return "";
      spotify.durationMs = Number(track.duration_ms) || 0;
      spotify.validatedUris[song.id] = track.uri;
      return track.uri;
    }

    for (const uri of [song.spotifyUri, song.spotifyUrl]) {
      const match = await tryTrack(uri);
      if (match || signal.aborted) return match;
    }

    // A structured artist filter can miss collaborations split over multiple credits.
    const artist = song.spotifyArtist || song.artist.split(/\s+(?:feat(?:uring)?|ft)\.?\s+/i)[0];
    const queries = [`track:${song.title} artist:${artist}`, `${song.title} ${artist}`];
    for (const query of queries) {
      const response = await fetch(`https://api.spotify.com/v1/search?type=track&limit=10&q=${encodeURIComponent(query)}`, {
        headers: { authorization: `Bearer ${token}` }, signal,
      });
      if (!response.ok) throw new Error(`Spotify-søgning svarede med status ${response.status}`);
      const data = await response.json();
      if (signal.aborted) return "";
      if (!Array.isArray(data.tracks?.items)) throw new Error("Spotify returnerede et uventet svar");
      const candidates = data.tracks.items
        .filter(canPlayTrack)
        .map(track => ({ track, score: scoreSpotifyTrack(song, track) }))
        .filter(candidate => candidate.score > 0 && !checked.has(spotifyTrackId(candidate.track.uri)))
        .sort((a, b) => b.score - a.score);
      for (const { track } of candidates.slice(0, 3)) {
        const match = await tryTrack(track.uri);
        if (match || signal.aborted) return match;
      }
    }
    return "";
  }

  function canPlayTrack(track) {
    return track?.uri && track.is_playable !== false && !track.restrictions?.reason;
  }

  function normalizeTrackText(value) {
    return String(value || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLocaleLowerCase("da-DK")
      .replace(/\s+[\[(]?(?:feat(?:uring)?|ft)\b.*$/u, "")
      .replace(/['’]/gu, "")
      .replace(/[^\p{L}\p{N}]+/gu, " ")
      .trim();
  }

  function artistKey(name) {
    return normalizeTrackText(name).replace(/^the /, "").replace(/\s+(and|og)\s+/g, " ").replaceAll(" ", "");
  }

  function scoreSpotifyTrack(song, track) {
    const title = normalizeTrackText(song.title);
    const artist = artistKey(song.artist);
    if (!title || !artist) return 0;

    // Require complete credits, allowing e.g. "Nik & Jay", "Nik og Jay" and two artists.
    const credits = (track.artists || []).map(item => artistKey(item.name)).filter(Boolean);
    // The 2015 release was Sia's solo recording. Normalization strips feature credits.
    if (song.id === "sia-cheap-thrills" && (credits.length !== 1 || /\b(?:feat(?:uring)?|ft|Sean Paul)\b/i.test(track.name))) return 0;
    // Spotify lists the original Jutlandia album under Kim Larsen alone.
    const albumArtist = song.spotifyArtist || (song.id === "kim-larsen-bellami-jutlandia" ? "Kim Larsen" : "");
    const albumCredit = albumArtist && credits.length === 1 && credits[0] === artistKey(albumArtist);
    if (!albumCredit && !credits.includes(artist) && credits.join("") !== artist) {
      const collaborators = song.artist.split(/\s+&\s+|,\s+/).map(artistKey);
      if (collaborators.length < 2 || !collaborators.every(name => credits.includes(name))) return 0;
    }
    if (normalizeTrackText(track.name) === title) return 100;
    // Only reject version labels. “Live” can be part of the title, as in Live and Let Die.
    const name = String(track.name || "");
    const version = name.toLowerCase().startsWith(song.title.toLowerCase()) ? name.slice(song.title.length) : name;
    if (/\b(?:karaoke|tribute|cover|live|remix|instrumental|demo|acoustic|commentary|documentary)\b/i.test(version)) return 0;
    if (song.sourceTitle && normalizeTrackText(name) === normalizeTrackText(`${song.title} - ${song.sourceTitle}`)) return 80;
    const shortTitle = name.split(/\s+[\[(]/u)[0];
    if (normalizeTrackText(shortTitle) === title) return 65;
    const baseTitle = name.replace(
      /\s+(?:[-–—]\s*|[\[(])(?:\d{4}\s+(?:[-–—]\s*)?)?(?:(?:digital(?:ly)? )?remast(?:er(?:ed)?|ret)|radio (?:edit|version)|single (?:edit|version)|album version|edited version|original mix|bonus track|b-side|main title|(?:love theme |theme music )?from)\b.*$/iu, "",
    );
    return normalizeTrackText(baseTitle) === title ? 70 : 0;
  }

  async function startSpotifyUri(token, uri, positionMs, signal) {
    return fetch(
      `https://api.spotify.com/v1/me/player/play?device_id=${encodeURIComponent(spotify.deviceId)}`,
      {
        method: "PUT",
        headers: {
          authorization: `Bearer ${token}`,
          "content-type": "application/json",
        },
        signal,
        body: JSON.stringify({ uris: [uri], position_ms: Math.max(0, Math.round(positionMs)) }),
      },
    );
  }

  function syncSpotifyPlaybackState(playbackState, fallbackSongId = "") {
    const uri = playbackState.track_window?.current_track?.uri || "";
    const song = getCurrentSong();
    if (!song) return;
    if (uri && ![song.spotifyUri, spotify.validatedUris[song.id]].includes(uri)) return;
    const songId = song.id;
    if (!uri && (fallbackSongId || spotify.activeSongId) !== songId) return;
    const position = Math.max(0, Number(playbackState.position) || 0);
    spotify.activeSongId = songId;
    spotify.positionMs = position;
    spotify.positionUpdatedAt = performanceNow();
    spotify.durationMs = Number(playbackState.duration) || spotify.durationMs;
    spotify.paused = Boolean(playbackState.paused);
    spotify.positions[songId] = position;
    state.playbackPositions[songId] = position;
    setPlaybackActive(!spotify.paused);
  }

  async function pausePlayback(songId = state.currentSongId, { forgetPosition = false } = {}) {
    cancelPendingPlayback();
    const player = spotify.player;
    if (forgetPosition) {
      // Clear synchronously before the caller saves the next round or resets the game.
      delete spotify.positions[songId];
      delete state.playbackPositions[songId];
      spotify.activeSongId = "";
      spotify.manualFallbackSongId = "";
      spotify.positionMs = 0;
      spotify.durationMs = 0;
      setSpotifyStatus(spotify.ready ? "Spotify afspiller klar" : "Manuel DJ klar");
    } else if (songId) {
      if (player?.getCurrentState) {
        const playbackState = await player.getCurrentState().catch(() => null);
        if (player !== spotify.player || songId !== state.currentSongId || pendingPlayback) return;
        if (playbackState) syncSpotifyPlaybackState(playbackState, songId);
      }
      state.playbackPositions[songId] = spotify.positions[songId] ?? 0;
      saveGame();
      setSpotifyStatus(spotify.manualFallbackSongId === songId ? "Sæt sangen på pause i Spotify" : "Sangen er sat på pause");
    }

    spotify.paused = true;
    spotify.positionUpdatedAt = performanceNow();
    setPlaybackActive(false);
    if (!songId) return;
    if (player?.pause) {
      await player.pause().catch(() => {});
    } else if (spotify.deviceId) {
      const token = await getAccessToken().catch(() => "");
      if (token && !pendingPlayback && !playbackActive) {
        await fetch(`https://api.spotify.com/v1/me/player/pause?device_id=${encodeURIComponent(spotify.deviceId)}`, {
          method: "PUT",
          headers: { authorization: `Bearer ${token}` },
        }).catch(() => {});
      }
    }
  }

  function randomString(length) {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
    const bytes = new Uint8Array(length);
    if (window.crypto?.getRandomValues) {
      window.crypto.getRandomValues(bytes);
    } else {
      bytes.forEach((_, index) => {
        bytes[index] = Math.floor(Math.random() * 256);
      });
    }
    return [...bytes].map((byte) => chars[byte % chars.length]).join("");
  }

  async function createCodeChallenge(verifier) {
    const data = new TextEncoder().encode(verifier);
    const digest = await window.crypto.subtle.digest("SHA-256", data);
    return base64UrlEncode(digest);
  }

  function base64UrlEncode(buffer) {
    const bytes = new Uint8Array(buffer);
    let binary = "";
    bytes.forEach((byte) => {
      binary += String.fromCharCode(byte);
    });
    return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/u, "");
  }

  document.addEventListener("DOMContentLoaded", init);
})();
