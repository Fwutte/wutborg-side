let questions = [];
let deck = [];

function shuffle(items) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

// Træk ét spørgsmål fra hvert emne ad gangen i tilfældig rækkefølge.
function buildDeck() {
  const groups = new Map();
  for (const question of questionBank) {
    const topic = question[0];
    if (!groups.has(topic)) groups.set(topic, []);
    groups.get(topic).push(question);
  }
  const batches = [...groups.values()].map(shuffle);
  const result = [];
  while (result.length < questionBank.length) {
    for (const batch of shuffle(batches)) {
      if (batch.length) result.push(batch.pop());
    }
  }
  return result;
}

function drawRound() {
  const round = deck.splice(0, 12);
  if (round.length < 12) {
    deck = buildDeck();
    // Ved skift mellem puljer må samme spørgsmål ikke optræde to gange.
    for (let i = 0; round.length < 12;) {
      if (round.includes(deck[i])) i++;
      else round.push(deck.splice(i, 1)[0]);
    }
  }
  return round;
}

const paths = {
  back:'M21 12H3m8-8-8 8 8 8',
  next:'M3 12h18m-8-8 8 8-8 8',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2l-2 2v1m0 3v.1',
  crown:'M2 6l5 4 5-7 5 7 5-4-3 11H5ZM6 21h12',
  solo:'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2a8 6 0 0 1 16 0v2Z',
  team:'M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M2 21v-2a7 6 0 0 1 14 0v2ZM16 3a4 4 0 0 1 0 8m2 3q5 1 4 7h-3',
  time:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2',
  cards:'M6 3H3v18h14v-3M7 3h14v14H7ZM11 8h6m-6 4h4'
};
const icon = name => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;
document.querySelectorAll('[data-icon]').forEach(el => el.innerHTML = icon(el.dataset.icon));
document.querySelector('#help').onclick = () => document.querySelector('dialog').showModal();
const main = document.querySelector('main');
const crown = `<div class="ornament">${icon('crown')}</div>`;
let teams = false, historyAnswers = [], scores;
function render(html) {
  main.innerHTML = html;
  main.focus({preventScroll:true});
  window.scrollTo(0,0);
}
function home(){
  render(`${crown}<h1>Året der gik <strong>2026</strong></h1>
    <div class="meta"><span>${icon('cards')} 12 af ${questionBank.length} spørgsmål</span> · <span>${icon('time')} Ca. 5 min.</span></div>
    <div class="line">Vælg spilform</div>
    <div class="modes">
      <button aria-pressed="${!teams}">${icon('solo')}<span>Spil alene<small>1 spiller</small></span></button>
      <button aria-pressed="${teams}">${icon('team')}<span>Spil på hold<small>2 hold</small></span></button>
    </div>
    <button class="primary">Start quizzen ${icon('next')}</button>`);
  const modes = main.querySelectorAll('.modes button');
  modes.forEach((button,i) => button.onclick = () => {
    teams = Boolean(i);
    modes.forEach(item => item.setAttribute('aria-pressed', item === button));
  });
  main.querySelector('.primary').onclick = start;
}
function start(){
  questions = drawRound();
  historyAnswers = [];
  scores = [0,0];
  ask();
}
function score(){
  return teams ? `Hold 1 · ${scores[0]} &nbsp; | &nbsp; Hold 2 · ${scores[1]}` : `${scores[0]} af 12 point`;
}
function ask(){
  const i = historyAnswers.length;
  const [category, title, ...options] = questions[i];
  const player = teams ? i%2 : 0;
  shuffle(options);
  render(`<section class="panel"><div class="label">Spørgsmål ${i+1} af 12</div>
    <progress aria-label="Besvaret" value="${i}" max="12"></progress>
    <div>${teams ? 'Hold '+(player+1)+' svarer · ' : ''}${category}</div>
    <h2>${title}</h2><div class="answers">${options.map((option,n)=>`<button><b>${'ABCD'[n]}</b> ${option}</button>`).join('')}</div>
    <div role="status">${score()}</div></section><button class="exit">Afslut quiz</button>`);
  main.querySelector('.exit').onclick = () => {
    if(confirm('Afslut quizzen og mist dine point?')) home();
  };
  const buttons = main.querySelectorAll('.answers button');
  buttons.forEach((button,n)=>button.onclick = () => {
    const correct = questions[i][2];
    historyAnswers.push(options[n]);
    const hit = options[n] === correct;
    if(hit) scores[player]++;
    else button.className = 'wrong';
    buttons[options.indexOf(correct)].className = 'right';
    buttons.forEach(item => item.disabled = true);
    const last = i === questions.length-1;
    main.querySelector('[role=status]').innerHTML = `<p>${hit?'Rigtigt!':'Rigtigt svar: '+correct} · ${score()}</p>
      <button class="primary">${last?'Se resultat':'Næste spørgsmål'} ${icon('next')}</button>`;
    main.querySelector('progress').value = i+1;
    const next = main.querySelector('.primary');
    next.onclick = last ? finish : ask;
    next.focus();
  });
}
function finish(){
  const winner = scores[0] === scores[1] ? 'Uafgjort!' : 'Hold '+(scores[0]>scores[1]?1:2)+' vinder!';
  render(`<section class="panel">${crown}<h2>${teams?winner:score()}</h2>
    ${teams?score():'Året der gik 2026'}
    <details><summary>Gennemgå alle svar</summary>${questions.map((q,i)=>`<p>${teams?'Hold '+(1+i%2)+' · ':''}${q[1]}<br>
    ${historyAnswers[i]===q[2]?'✓ '+q[2]:'✗ '+historyAnswers[i]+' · Rigtigt svar: '+q[2]}</p>`).join('')}</details>
    <button class="primary">Spil igen</button><button class="exit">Til startsiden</button></section>`);
  main.querySelector('.primary').onclick = start;
  main.querySelector('.exit').onclick = home;
}
home();
