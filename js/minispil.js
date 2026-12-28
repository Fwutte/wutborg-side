(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const all = selector => [...document.querySelectorAll(selector)];
  const search = $('#game-search');
  const reset = $('#reset-games');
  const empty = $('#no-games');
  const shuffle = $('#shuffle');
  const filters = all('[data-game-filter]');
  const slides = all('.slide');
  const dots = all('.dots button');
  const dialog = $('dialog');
  const favouriteKey = 'wutborg.minispil.favoritter.v1';
  const normalize = text => text.toLocaleLowerCase('da-DK').normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').replaceAll('æ','ae').replaceAll('ø','oe');
  const games = all('.tile').map(tile => ({
    tile,
    href: tile.querySelector('a').getAttribute('href'),
    title: tile.querySelector('h3').textContent,
    description: tile.querySelector('p').textContent,
    modes: tile.dataset.gameMode.split(' '),
    words: normalize(tile.dataset.gameSearch + ' ' + tile.querySelector('h3').textContent),
    image: tile.querySelector('img'),
    hearts: [tile.querySelector('.heart')]
  }));
  function readFavourites() {
    try {
      const parsed = JSON.parse(localStorage.getItem(favouriteKey));
      return new Set(Array.isArray(parsed) ? parsed : []);
    } catch { return new Set(); }
  }
  let favourites = readFavourites();
  let active = 'all';
  let slide = 0;
  let previousPick;
  let hideNotice;
  function announce(message) {
    clearTimeout(hideNotice);
    $('#notice').textContent = message;
    hideNotice = setTimeout(() => { $('#notice').textContent = ''; }, 2300);
  }
  function renderHearts(game) {
    const saved = favourites.has(game.href);
    const label = saved ? 'Fjern ' + game.title + ' fra favoritter' : 'Gem ' + game.title + ' som favorit';
    for (const heart of game.hearts) {
      heart.setAttribute('aria-pressed', String(saved));
      heart.setAttribute('aria-label', label);
      heart.title = label;
    }
  }
  function filterGames() {
    const terms = normalize(search.value.trim()).split(/\s+/);
    const byHeart = active === 'heart';
    const nothingSaved = byHeart && !games.some(g => favourites.has(g.href));
    let count = 0;
    for (const game of games) {
      const matches = byHeart ? favourites.has(game.href) : active === 'all' || game.modes.includes(active);
      game.tile.hidden = !(matches && terms.every(term => game.words.includes(term)));
      if (!game.tile.hidden) count++;
    }
    for (const el of filters) el.setAttribute('aria-pressed', String(el.dataset.gameFilter === active));
    $('#catalog-status').textContent = count + ' af ' + games.length + ' spil';
    $('#game-grid').classList.toggle('full', count === games.length);
    empty.hidden = count > 0;
    shuffle.disabled = !count;
    if (!count) {
      empty.querySelector('h3').textContent = nothingSaved ? 'Hvilke spil er dine favoritter?' : 'Ingen spil fundet';
      empty.querySelector('p').textContent = nothingSaved
        ? 'Tryk på hjertet på et spil for at gemme det her på enheden.'
        : 'Prøv et andet søgeord, eller vis alle spil igen.';
    }
    // Keep the search field and results on the same screen when typing.
    $('.showcase').hidden = !!search.value.trim() || active !== 'all';
  }
  function toggleGame(game) {
    const saved = favourites.has(game.href);
    if (saved) favourites.delete(game.href);
    else favourites.add(game.href);
    let note = saved ? ' fjernet fra favoritter' : ' gemt som favorit';
    try { localStorage.setItem(favouriteKey, JSON.stringify([...favourites])); }
    catch { note += ' · Kun i denne fane'; }
    renderHearts(game);
    announce(game.title + note);
    if (active === 'heart') {
      filterGames();
      (games.find(g => !g.tile.hidden)?.hearts[0] || reset).focus({preventScroll: true});
    }
  }
  for (const s of slides) {
    const game = games.find(g => g.href === s.dataset.feature + '.html');
    game.hearts.push(s.querySelector('.heart'));
  }
  for (const game of games) {
    renderHearts(game);
    for (const heart of game.hearts) {
      heart.hidden = false;
      heart.addEventListener('click', () => toggleGame(game));
    }
  }
  function showSlide(index) {
    slide = (index + slides.length) % slides.length;
    slides.forEach((s, i) => {
      s.hidden = i !== slide;
      dots[i].setAttribute('aria-current', String(i === slide));
    });
    $('#hero-status').textContent = slides[slide].querySelector('a').getAttribute('aria-label');
  }
  const hero = $('.showcase');
  for (const b of all('[data-step]')) b.addEventListener('click', () => showSlide(slide + Number(b.dataset.step)));
  dots.forEach((dot,i) => dot.addEventListener('click', () => showSlide(i)));
  hero.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const inSlide = event.target.closest('.slide');
    showSlide(slide + (event.key === 'ArrowRight' ? 1 : -1));
    if (inSlide) slides[slide].querySelector(event.target.closest('a') ? 'a' : 'button').focus();
    else if (event.target.closest('.dots')) dots[slide].focus();
  });
  let gesture;
  hero.addEventListener('pointerdown', e => {
    gesture = e.isPrimary && !e.target.closest('button,a') ? {x:e.clientX, y:e.clientY, id:e.pointerId} : null;
    if (gesture) hero.setPointerCapture(e.pointerId);
  });
  hero.addEventListener('pointercancel', () => { gesture = null; });
  hero.addEventListener('pointerup', e => {
    if (gesture?.id !== e.pointerId) return;
    const dx = e.clientX - gesture.x, dy = e.clientY - gesture.y;
    gesture = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)*1.5) showSlide(slide + (dx < 0 ? 1 : -1));
  });
  for (const button of filters) {
    button.addEventListener('click', () => {
      active = button.dataset.gameFilter;
      filterGames();
    });
  }
  search.addEventListener('input', filterGames);
  search.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !search.value) search.blur();
    if (e.key === 'Enter') search.blur();
  });
  reset.addEventListener('click', () => {
    search.value = '';
    active = 'all';
    filterGames();
    filters[0].focus();
  });
  function pick() {
    const available = games.filter(g => !g.tile.hidden);
    if (!available.length) return;
    const pool = available.length === 1 ? available : available.filter(g => g !== previousPick);
    const game = pool[Math.floor(Math.random() * pool.length)];
    previousPick = game;
    const image = dialog.querySelector('img');
    image.src = game.image.src;
    image.style.objectPosition = getComputedStyle(game.image).objectPosition;
    image.style.objectFit = getComputedStyle(game.image).objectFit;
    $('#pick-title').textContent = game.title;
    dialog.querySelector('p').textContent = game.description;
    dialog.querySelector('a').href = game.href;
    $('#again').hidden = available.length === 1;
    if (!dialog.open) dialog.showModal();
  }
  shuffle.addEventListener('click', pick);
  $('#again').addEventListener('click', pick);
  $('#close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', e => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
  });
  function records() {
    const grid = $('#local-record-grid');
    grid.replaceChildren();
    for (const game of games) {
      if (!game.tile.dataset.score) continue;
      const best = window.WutborgHighscores?.best(game.tile.dataset.score);
      if (!best) continue;
      const link = document.createElement('a');
      link.href = game.href;
      const label = document.createElement('span');
      label.textContent = game.title;
      const score = document.createElement('strong');
      score.textContent = Number(best.score).toLocaleString('da-DK') + ' point';
      label.append(score);
      const thumb = game.image.cloneNode();
      thumb.loading = 'lazy';
      link.append(thumb,label,game.tile.querySelector('.go .icon').cloneNode(true));
      grid.append(link);
    }
    $('#records-info').textContent = grid.childElementCount
      ? 'Dine bedste resultater i denne browser. Vælg et spil for at slå din rekord.'
      : 'Spil en runde, så dukker din første rekord op her. Rekorder gemmes i denne browser.';
  }
  for (const el of all('.tools,.search,.controls')) el.hidden = false;
  function sync() {
    favourites = readFavourites();
    games.forEach(renderHearts);
    filterGames();
    records();
  }
  window.addEventListener('pageshow', event => {
    if (event.persisted) { dialog.close(); sync(); }
  });
  window.addEventListener('storage', sync);
  filterGames();
  records();
})();
