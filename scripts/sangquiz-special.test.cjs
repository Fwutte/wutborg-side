const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.resolve(__dirname, "..");
const context = { window: {} };
const html = fs.readFileSync(path.join(root, "sangquiz.html"), "utf8");
const gameSource = fs.readFileSync(path.join(root, "js/sangquiz.js"), "utf8");
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(root, "js/sangquiz-data.js"), "utf8"), context);
vm.runInContext(fs.readFileSync(path.join(root, "js/sangquiz-special-data.js"), "utf8"), context);

const songs = context.window.SANGQUIZ_SONGS;
const ids = songs.map((song) => song.id);
const editions = ["christmas", "eurovision", "screen"];

assert.equal(ids.length, new Set(ids).size, "Alle sang-id'er skal være unikke");

for (const edition of editions) {
  const pool = songs.filter((song) => song.edition === edition);
  assert(pool.length >= 100 && pool.length <= 300, `${edition} skal have 100-300 sange`);
  assert(pool.some((song) => song.category === "danish"), `${edition} skal indeholde danske sange`);
  assert(pool.some((song) => song.category === "international"), `${edition} skal indeholde internationale sange`);
  assert(pool.every((song) => Number.isInteger(song.year)), `${edition} skal have hele årstal`);
}

const standard = songs.filter((song) => song.edition === "standard");
assert(standard.length > 0, "Standardpuljen skal stadig findes");
assert(standard.every((song) => !editions.includes(song.edition)), "Specialsange må ikke være i standardpuljen");
assert(standard.every((song) => Number.isInteger(song.year)), "Alle standardsange skal have hele årstal");
assert(songs.every((song) => song.year >= 1930 && song.year <= 2026), "Alle årstal skal ligge i et realistisk interval");

const decades = ["70s", "80s", "90s", "00s", "10s", "20s"];
const newCategories = [...decades, "rock"];
for (const category of newCategories) {
  const pool = standard.filter((song) => song.tags.includes(category));
  assert(pool.length >= 100, `${category} skal have mindst 100 standardsange`);
}

const categoryExpansion = standard.filter((song) => song.tags.includes("catalog-expansion"));
assert.equal(categoryExpansion.length, 120, "Kategoriudvidelsen skal indeholde 120 bredt kendte sange");
assert(
  categoryExpansion.every((song) => song.spotifyUrl.startsWith("https://open.spotify.com/search/")),
  "Nye kategorisange skal have robuste Spotify-søgelinks",
);
assert(
  categoryExpansion.every((song) => song.tags.includes(`${String(song.year).slice(2, 3)}0s`)),
  "Nye kategorisange skal ligge i kategorien for deres første udgivelsesår",
);
assert(html.includes("sangquiz-data.js?v=fakta-2"), "Siden skal cache-bryde det udvidede sangkatalog");
assert(html.includes("sangquiz-special-data.js?v=fakta-2"), "Særudgaver skal opdateres i browseren");
assert(html.includes("sangquiz.js?v=fakta-2"), "Siden skal cache-bryde sangquiz-scriptet");
assert(!gameSource.includes('count.className = "category-count"'), "Kategorikort må ikke vise sangantal");

const carpark32 = songs.find((song) => song.title === "32" && song.artist.startsWith("Carpark North"));
assert(carpark32, "Carpark Norths 32 skal findes");
assert.equal(carpark32.year, 2013, "Carpark Norths 32 udkom som single i 2013");
assert(carpark32.artist.includes("Stine Bramsen"), "Stine Bramsen skal krediteres på 32");

const correctedYears = new Map([
  ["TV-2::Bag Duggede Ruder", 1983],
  ["TV-2::De Første Kærester På Månen", 2005],
  ["TV-2::Kom Lad Os Brokke Os", 1995],
  ["Thomas Helmig::Malaga", 2006],
  ["Dizzy Mizz Lizzy::11:07 PM", 1996],
  ["Rasmus Seebach::Olivia", 2013],
  ["Aqua::Turn Back Time", 1997],
  ["Blondie::Heart of Glass", 1978],
  ["Shakira feat. Wyclef Jean::Hips Don't Lie", 2006],
  ["Andreas Odbjerg::føler mig selv 100", 2019],
  ["The Minds Of 99::Under Din Sne", 2021],
  ["Gilli::Skarpt Lys", 2023],
  ["Laus Høybye::Krumme's Sang", 1991],
  ["Alphabeat::Heat Wave", 2009],
  ["Tina Dickow::Sacré Coeur", 2007],
  ["Britney Spears::Break the Ice", 2007],
  ["Carpark North::The Beasts", 2005],
  ["D-A-D::Laugh 'n' 1/2", 1991],
  ["Kim Larsen::This Is My Life", 1977],
  ["Lis Sørensen::Tæt På Ækvator", 1983],
  ["Lars H.U.G.::Mon De Kan Reparere Dig", 1987],
  ["Johnny Deluxe::Elskovspony", 2003],
  ["Infernal::Keen on Disco", 2004],
  ["Sebastian::Når Lyset Bryder Frem", 1972],
  ["The Raveonettes::Aly, Walk With Me", 2007],
  ["Junior Senior::Rhythm Bandits", 2002],
  ["Stealers Wheel::Stuck in the Middle with You", 1972],
  ["Blue Swede::Hooked on a Feeling", 1973],
  ["The Three Degrees::When Will I See You Again", 1973],
  ["John Paul Young::Love Is in the Air", 1977],
  ["The Bangles::Eternal Flame", 1988],
  ["Backstreet Boys::Everybody (Backstreet's Back)", 1997],
  ["Sixpence None the Richer::Kiss Me", 1997],
  ["Lukas Graham::7 Years", 2015],
  ["Barbara Pravi::Voilà", 2020],
  ["Sia::Cheap Thrills", 2015],
  ["Lorde::Royals", 2012],
]);
for (const [key, year] of correctedYears) {
  const [artist, title] = key.split("::");
  const song = songs.find((candidate) => candidate.artist === artist && candidate.title === title);
  assert(song, `${key} skal findes`);
  assert.equal(song.year, year, `${key} skal bruge første udgivelsesår`);
}

const yearsByRecording = new Map();
for (const song of songs) {
  assert(song.title.trim() && song.artist.trim(), song.id);
  const key = `${song.artist}::${song.title}`.normalize("NFC").toLowerCase();
  if (yearsByRecording.has(key)) assert.equal(song.year, yearsByRecording.get(key), key);
  yearsByRecording.set(key, song.year);
  assert(song.tags.includes(`${String(song.year)[2]}0s`), song.id);
  if (song.spotifyUri) {
    assert.match(song.spotifyUri, /^spotify:track:[A-Za-z0-9]{22}$/);
    assert.equal(song.spotifyUrl, "https://open.spotify.com/track/" + song.spotifyUri.split(":").pop(), song.id);
  } else {
    assert.equal(song.spotifyUrl, "https://open.spotify.com/search/" + encodeURIComponent(`${song.title} ${song.spotifyArtist || song.artist}`), song.id);
  }
}
const screen = songs.filter((song) => song.edition === "screen");
assert(screen.every((song) => song.sourceTitle), "Alle film/tv-sange skal have et værk at gætte");
assert(screen.every((song) => ["film", "tv-serie"].includes(song.sourceType)), "Alle værker skal have korrekt type");

// Exercise the actual game filters and saved-state migration without starting Spotify or the UI.
const storage = new Map();
context.localStorage = {
  getItem: (key) => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, value),
};
vm.runInContext(gameSource.replace('document.addEventListener("DOMContentLoaded", init);', `
  window.filterTest = {
    getSongPool, getArtistLetter, normalizeFilters, normalizeState, createGameState,
    getActiveSongPool, updateCategoryUi, validateManualSongLink, adjustTeamScore, els,
    slotLabel, isSelectableSlot, evaluatePlacement, remainingSongCount, drawNextSong,
    scoreSpotifyTrack, saveGameResult, playCurrentSong, cancelPendingPlayback, spotify,
    select(category, filters) { selectedCategory = category; selectedFilters = normalizeFilters(filters); },
    setState(value) { state = value; },
  };
`), context);
const filters = context.window.filterTest;
const timeline = [1970, 1973, 1973, 1982].map((year) => ({ year }));
const labels = Array.from({ length: timeline.length + 1 }, (_, index) => index)
  .filter(index => filters.isSelectableSlot(timeline, index))
  .map(index => filters.slotLabel(timeline, index));
assert.deepEqual(labels, ["Før 1970", "1970–1973", "1973–1982", "Efter 1982"]);
assert.equal(filters.slotLabel([], 0), "Første sang");
for (const index of [1, 3]) {
  assert(filters.evaluatePlacement(timeline, { year: 1973 }, index).correct, "Begge sider af samme årstal skal give point");
}

assert.match(html, /data-song-category="mixed"[^]*?Standard\s*<\/button>/);
assert(html.includes('data-song-category="20s"'));
assert.equal(html.split('<details class="filters">')[0].match(/data-song-origin=/g)?.length, 3,
  "Alle kunstnervalg skal være synlige med lukket bogstavfilter");
const picks = filters.getSongPool("mixed");
assert.equal(picks.length, 600);
assert(picks.every(song => song.edition === "standard"));
assert(picks.some(song => song.title === "Dancing Queen"));
assert(picks.some(song => song.title === "7 Years"));
assert(picks.some(song => song.title === "Stor Mand"));
assert(!picks.some(song => song.title === "Great King Rat"));
for (const decade of decades) {
  for (const origin of ["danish", "international"]) {
    const pool = filters.getSongPool(decade, { origin });
    const expected = standard.filter(song => song.category === origin && `${String(song.year)[2]}0s` === decade);
    assert.deepEqual(pool, expected, `${decade} skal bruge hele puljen med ${origin}`);
    assert(decade === "20s" ? pool.length === 50 : pool.length >= 110);
    const selected = picks.filter(song => song.category === origin && song.tags.includes(decade));
    assert.equal(selected.length, 50, `Standard skal have 50 sange med ${origin} fra ${decade}`);
    assert(selected.every(song => pool.includes(song) && `${String(song.year)[2]}0s` === decade));
    if (decade === "20s") {
      assert(pool.every(song => song.year >= 2020 && song.year < 2030));
    }
    assert(pool.every((song) => song.category === origin && song.tags.includes(decade)));
    const letterPool = filters.getSongPool(decade, { origin, letters: ["A", "B", "C"] });
    assert.deepEqual(Array.from(letterPool, (song) => song.id), Array.from(pool.filter((song) => /^[ABC]/i.test(song.artist)), (song) => song.id));
  }
}
for (const origin of ["danish", "international"]) {
  assert.equal(filters.getSongPool("mixed", { origin }).length, 300);
  assert.deepEqual(filters.getSongPool("mixed", { origin, letters: ["K"] }),
    picks.filter(song => song.category === origin && filters.getArtistLetter(song.artist) === "K"));
}
for (const edition of editions) {
  const pool = filters.getSongPool(edition, { origin: "danish", letters: ["B", "S"] });
  assert(pool.length > 0);
  assert(pool.every((song) => song.edition === edition && song.category === "danish" && /^[BS]/i.test(song.artist)));
}
for (const [artist, letter] of [["ABBA", "A"], ["a-ha", "A"], ["Édith Piaf", "E"], ["Ægir", "Æ"], ["Østkyst Hustlers", "Ø"], ["Åge", "Å"], ["A\u030age", "Å"], [" The Beatles", "T"], ["50 Cent", "0-9"]]) {
  assert.equal(filters.getArtistLetter(artist), letter);
}
assert.equal(JSON.stringify(filters.normalizeFilters({ origin: "invalid", letters: ["A", "A", "invalid"] })), JSON.stringify({ origin: "mixed", letters: ["A"] }));
assert.equal(filters.getSongPool("80s", { origin: "danish", letters: ["Q"] }).length, 0);
const brokenSong = filters.getSongPool("80s", { origin: "danish" })[0];
storage.set("wutborg.sangquiz.brokenLinks.v1", JSON.stringify([{ songId: brokenSong.id }]));
assert(!filters.getSongPool("80s", { origin: "danish" }).some((song) => song.id === brokenSong.id));
storage.clear();
filters.select("80s", { origin: "danish", letters: ["K"] });
const game = filters.createGameState(["Hold 1", "Hold 2"]);
filters.setState(filters.normalizeState(JSON.parse(JSON.stringify(game))));
filters.select("90s", { origin: "international", letters: ["A"] });
const restoredPool = filters.getActiveSongPool();
assert(restoredPool.length > 0);
assert(restoredPool.every((song) => song.category === "danish" && song.tags.includes("80s") && song.artist.startsWith("K")), "Et gemt spil skal bevare sine egne filtre");
// Only the host dialog may change points manually, even in a restored round.
const hostPanel = html.match(/<dialog id="host-panel".*?<\/dialog>/s)?.[0];
assert(hostPanel?.includes('id="score-adjustments"'), "Pointjustering skal ligge i værtspanelet");
const playing = filters.normalizeState(JSON.parse(JSON.stringify(game)));
filters.setState(playing);
filters.els.hostPanel = { open: false };
filters.adjustTeamScore(0, 1);
assert.equal(playing.teams[0].score, 0, "Point kan ikke ændres med lukket værtspanel");
filters.els.hostPanel.open = true;
playing.finished = true;
filters.adjustTeamScore(0, -1);
assert.equal(playing.teams[0].score, 0, "Point kan ikke ændres efter spillet er slut");

const resumed = filters.normalizeState({ ...game, phase: "reveal", selectedSlot: 0, bonusGuess: true });
assert.equal(resumed.bonusGuess, true, "Gem et afkrydset bonuspoint frem til pointtildeling");
filters.setState(resumed);
const beforeDraw = filters.remainingSongCount();
assert(filters.drawNextSong());
assert.equal(filters.remainingSongCount(), beforeDraw - 1, "Den aktuelle sang er allerede trukket");
assert.equal(resumed.bonusGuess, false, "Bonuspoint følger ikke med til næste hold");

const result = { ...game, finished: true, resultId: "test-result" };
filters.setState(result);
filters.els.resultSaveStatus = {};
const write = context.localStorage.setItem;
context.localStorage.setItem = () => { throw new Error("QuotaExceededError"); };
filters.saveGameResult();
assert.notEqual(result.resultSaveDecision, "saved");
assert.match(filters.els.resultSaveStatus.textContent, /ikke gemt/);
context.localStorage.setItem = write;

const legacy = filters.normalizeState({ started: true, songCategory: "danish", teams: [] });
assert.equal(legacy.songCategory, "mixed");
assert.equal(legacy.songFilters.origin, "danish");
assert.equal(filters.normalizeState({ songCategory: "80s" }).songFilters.origin, "mixed", "Gamle årtispil skal fortsat indeholde begge typer kunstnere");
Object.assign(filters.els, { categoryButtons: [], originButtons: [], letterButtons: [], startGameButton: {}, categoryStatus: {} });
filters.setState({ started: false });
filters.select("80s", { origin: "danish", letters: ["Q"] });
filters.updateCategoryUi();
assert.equal(filters.els.startGameButton.disabled, true);
assert.match(filters.els.categoryStatus.textContent, /Ingen sange/);
filters.select("80s", { origin: "danish", letters: [] });
filters.updateCategoryUi();
assert.equal(filters.els.startGameButton.disabled, false);
const originButtons = ["mixed", "danish", "international"].map((origin) => ({ dataset: { songOrigin: origin }, setAttribute() {} }));
filters.els.originButtons = originButtons;
for (const origin of ["mixed", "danish", "international"]) {
  filters.select("20s", { origin });
  filters.updateCategoryUi();
  assert(originButtons.every(button => !button.disabled));
  assert.equal(filters.els.startGameButton.disabled, false);
  assert.equal(filters.els.categoryStatus.textContent, origin === "mixed" ? "100 sange" : "50 sange");
}
filters.select("christmas", { origin: "mixed" });
filters.updateCategoryUi();
assert.equal(originButtons[0].disabled, false, "Julepuljen med 100 sange skal kunne vælges");
assert.equal(originButtons[1].disabled, true, "En dansk delpulje med under 100 sange må ikke kunne vælges");
assert.equal(originButtons[2].disabled, true, "En international delpulje med under 100 sange må ikke kunne vælges");
filters.select("70s", { origin: "danish" });
filters.updateCategoryUi();
assert(originButtons.every((button) => !button.disabled), "Alle tre kunstnervalg skal have mindst 100 sange i årtierne");

// A matching title must not be enough to play a cover by a different artist.
const yellow = { title: "Yellow", artist: "Coldplay" };
const track = (name, ...artists) => ({ name, artists: artists.map(name => ({ name })) });
// Keep saved IDs stable when correcting credits and distinguish alternate recordings.
for (const [id, artist, title, ...credits] of [
  ["kashmir-the-cynic", "Kashmir feat. David Bowie", "The Cynic (feat. David Bowie)", "Kashmir", "David Bowie"],
  ["lady-gaga-just-dance", "Lady Gaga feat. Colby O'Donis", "Just Dance", "Lady Gaga", "Colby O'Donis"],
  ["swedish-house-mafia-don-t-you-worry-child", "Swedish House Mafia feat. John Martin", "Don't You Worry Child", "Swedish House Mafia", "John Martin"],
  ["christmas-burhan-g-tinka", "Burhan G & Frida Brygmann", "Tinka", "Burhan G", "Frida Brygmann"],
  ["screen-burhan-g-tinka", "Burhan G & Frida Brygmann", "Tinka", "Burhan G", "Frida Brygmann"],
  ["screen-de-nattergale-st-vle-dance", "De Nattergale", "The Støvle Dance", "De Nattergale"],
  ["christmas-otto-brandenburg-s-ren-banjomus", "Otto Brandenburg & Spilopperne", "Søren Banjomus (with Spilopperne)", "Otto Brandenburg", "Spilopperne"],
  ["eurovision-trax-du-er-fuld-af-l-gn", "Lise Haavik & Trax", "Du Er Fuld Af Løgn", "Trax"],
]) {
  const song = songs.find(item => item.id === id);
  assert.equal(song?.artist, artist, id);
  assert(filters.scoreSpotifyTrack(song, track(title, ...credits)) >= 55, id);
  assert.equal(filters.scoreSpotifyTrack(song, track(title, "Cover Band")), 0, id);
}
const tinka = screen.find(song => song.title === "Tinka");
assert.equal(filters.scoreSpotifyTrack(tinka, track("Tinka (feat. Liive)", "Burhan G", "Liive")), 0);
const solo = picks.find(song => song.id === "sia-cheap-thrills");
assert.equal(filters.scoreSpotifyTrack(solo, track("Cheap Thrills", "Sia")), 100);
assert.equal(filters.scoreSpotifyTrack(solo, track("Cheap Thrills", "Sia", "Sean Paul")), 0);
assert.equal(filters.scoreSpotifyTrack(solo, track("Cheap Thrills (feat. Sean Paul)", "Sia")), 0);
assert.equal(filters.scoreSpotifyTrack(yellow, track("Yellow", "Kashmir")), 0);
assert.equal(filters.scoreSpotifyTrack(yellow, track("Yellow Submarine", "Coldplay")), 0);
assert(filters.scoreSpotifyTrack(yellow, track("Yellow - Remastered", "Coldplay")) >= 55);
for (const [title, name, artist] of [
  ["Silverflame", "Silverflame - 2010 Digital Remaster", "Dizzy Mizz Lizzy"],
  ["Jutlandia", "Jutlandia - 2011 - Remaster", "Kim Larsen"],
  ["Dreamer", "Dreamer - Remastret", "Kim Larsen"],
  ["I Gotta Feeling", "I Gotta Feeling", "Black Eyed Peas"],
]) {
  const song = standard.find(song => song.title === title);
  assert(filters.scoreSpotifyTrack(song, track(name, artist)) >= 55, name);
  assert.equal(filters.scoreSpotifyTrack(song, track(name, "Cover Band")), 0);
}
for (const suffix of [" - Demo", " - Live", " - Remix", " (Acoustic)", " - 2010 Digital Remaster (Karaoke)"]) {
  assert.equal(filters.scoreSpotifyTrack(yellow, track("Yellow" + suffix, "Coldplay")), 0);
}
const bond = screen.find(song => song.title === "Live and Let Die");
assert(filters.scoreSpotifyTrack(bond, track("Live And Let Die - Main Title", "Paul McCartney", "Wings")) >= 55);
assert.equal(filters.scoreSpotifyTrack(bond, track("Live And Let Die - Live", "Paul McCartney", "Wings")), 0);
const barbie = picks.find(song => song.title === "Dance The Night");
assert(filters.scoreSpotifyTrack(barbie, track("Dance The Night - From Barbie The Album", "Dua Lipa")) >= 55);
const duet = { title: "Shallow", artist: "Lady Gaga & Bradley Cooper" };
assert(filters.scoreSpotifyTrack(duet, track("Shallow", "Bradley Cooper", "Lady Gaga")) >= 55);
assert.equal(filters.scoreSpotifyTrack(duet, track("Shallow", "Lady Gaga")), 0);
assert(filters.scoreSpotifyTrack({ title: "Boing!", artist: "Nik & Jay" }, track("Boing (Radio Edit)", "Nik og Jay")) >= 55);
assert(filters.scoreSpotifyTrack({ title: "D-Law", artist: "D-A-D" }, track("D-Law - 2011 Remaster", "D.A.D.")) >= 55);
assert.equal(filters.scoreSpotifyTrack(yellow, track("Yellow (Karaoke)", "Coldplay")), 0);
const audit = JSON.parse(fs.readFileSync(path.join(root, "data/sangquiz-link-audit.json"), "utf8"));
for (const song of songs.filter(item => item.spotifyUri)) {
  const record = audit.results.find(item => item.status === "verified" && item.id === song.id && item.url === song.spotifyUrl);
  assert(record, `Direkte link mangler en dokumenteret kontrol: ${song.id}`);
  assert(filters.scoreSpotifyTrack(song, track(record.actualTitle, ...record.actualArtists)) >= 55, song.title);
}

const imports = JSON.parse(fs.readFileSync(path.join(root, "data/sangquiz-expansion-sources.json"), "utf8")).imports;
const expansion = standard.filter((song) => song.tags.includes("origin-expansion"));
assert.equal(expansion.length, imports.length, "Alle tilføjede sange skal have dokumentation");
assert(imports.every((song) => song.yearChecked), "Nye årstal skal være kontrolleret uden årtibegrænsning");
assert.equal(new Set(imports.map((song) => song.recordingUrl)).size, imports.length, "Samme indspilning må ikke tælle flere gange");
assert(imports.every((song) => song.recordingUrl.startsWith("https://musicbrainz.org/recording/") && song.releaseUrl.startsWith("https://musicbrainz.org/release/")), "Både indspilning og udgivelse skal være dokumenteret");
assert(imports.every((song) => !/\b(interview|commentary|behind the scenes|karaoke|dub|photo gallery|exclusive access)\b/i.test(song.title)), "Sangpuljer må ikke fyldes med interviews, remixes eller andet ekstramateriale");

console.log("Sangquiz filters: decades, origins, letters, empty pools and saved games passed");
console.log(`Sangquiz special editions: ${editions.map((edition) => `${edition}=${songs.filter((song) => song.edition === edition).length}`).join(", ")}`);
console.log(`Sangquiz new categories: ${newCategories.map((category) => `${category}=${standard.filter((song) => song.tags.includes(category)).length}`).join(", ")}`);

(async () => {
  context.URL = URL;
  context.window.setTimeout = setTimeout;
  context.window.clearTimeout = clearTimeout;
  const directSong = songs.find((song) => song.spotifyUri);
  for (const status of [200, 401, 403, 404, 410, 429, 500, 503]) {
    context.fetch = async () => ({ status, ok: status === 200 });
    const check = await filters.validateManualSongLink(directSong);
    const missing = [404, 410].includes(status);
    assert.equal(check.valid, !missing, `HTTP ${status}: kun et manglende track må fjernes fra puljen`);
    assert.equal(check.checked, status === 200 || missing);
  }
  context.fetch = async () => { throw new Error("network offline"); };
  assert.equal((await filters.validateManualSongLink(directSong)).valid, true);
  // Delay the link check until the next team's turn. It must not skip the new track.
  context.AbortController = AbortController;
  const round = { ...game, currentSongId: directSong.id, songFilters: {}, songCategory: "mixed" };
  filters.setState(round);
  for (const id of ["spotifyLoginButton", "spotifyConnectButton", "spotifyForgetButton", "playHiddenButton", "pauseButton", "restartButton"]) {
    filters.els[id] = { setAttribute() {} };
  }
  let reply;
  context.fetch = () => new Promise(resolve => { reply = resolve; });
  const pending = filters.playCurrentSong();
  filters.cancelPendingPlayback();
  round.currentSongId = songs.find(song => song.id !== directSong.id).id;
  const nextId = round.currentSongId;
  reply({ status: 404, ok: false });
  await pending;
  assert.equal(round.currentSongId, nextId);
  assert.equal(round.usedSongIds.length, 0);
  // Exercise an entire Spotify request with a two-song deck and a saved timeline.
  context.document = { body: { dataset: {} } };
  storage.set("wutborg.sangquiz.spotify.token", JSON.stringify({ access_token: "mock", expires_at: Date.now() + 60000 }));
  const first = standard.find(song => !song.spotifyUri);
  const second = standard.find(song => song.id === "abba-dancing-queen");
  const recording = (song, id) => ({ ...track(song.title, song.artist), uri: "spotify:track:" + id, duration_ms: 200000 });
  const replyWith = (data, status = 200) => ({ status, ok: status < 300, json: async () => data });
  const noMatch = () => replyWith({ tracks: { items: [] } });
  function startRound() {
    Object.assign(filters.spotify, { ready: true, deviceId: "test", validatedUris: {}, manualFallbackSongId: "" });
    const turn = filters.createGameState(["Lotte", "Frederik"]);
    Object.assign(turn, {
      songCategory: "mixed", songFilters: {}, currentSongId: first.id, round: 5, activeTeamIndex: 1,
      usedSongIds: standard.filter(song => song !== first && song !== second).map(song => song.id),
      selectedSlot: 1, playbackPositions: { [first.id]: 12000 },
    });
    turn.teams[1].timeline.push({ title: "Eye of the Tiger", artist: "Survivor", year: 1982 });
    turn.teams[1].score = 3;
    filters.setState(turn);
    return turn;
  }

  const original = startRound();
  const best = recording(first, "best");
  const calls = [];
  context.fetch = async (url, options) => {
    calls.push(url);
    if (url.includes("/search?")) return replyWith({ tracks: { items: [
      { ...recording(first, "restricted"), is_playable: false },
      recording(first, "removed"), best,
    ] } });
    if (url.includes("/tracks/removed")) return replyWith({}, 404);
    if (url.includes("/tracks/best")) return replyWith(best);
    return replyWith({}, 204);
  };
  await filters.playCurrentSong();
  assert.equal(original.currentSongId, first.id);
  assert.equal(filters.spotify.validatedUris[first.id], best.uri);
  assert(!calls.some(url => url.includes("/tracks/restricted")));
  assert(calls.at(-1).includes("/player/play"));

  const swapped = startRound();
  const beforeTeams = JSON.stringify(swapped.teams);
  let playBody;
  context.fetch = async (url, options) => {
    if (url.includes("/search?")) return noMatch();
    if (url.includes("/tracks/")) return replyWith(recording(second, second.spotifyUri.split(":").pop()));
    playBody = JSON.parse(options.body);
    return replyWith({}, 204);
  };
  await filters.playCurrentSong();
  assert.equal(swapped.currentSongId, second.id);
  assert.equal(swapped.round, 5);
  assert.equal(swapped.activeTeamIndex, 1);
  assert.equal(swapped.selectedSlot, -1);
  assert.equal(JSON.stringify(swapped.teams), beforeTeams);
  assert(swapped.usedSongIds.includes(first.id));
  assert.equal(storage.has("wutborg.sangquiz.brokenLinks.v1"), false);
  assert.equal(JSON.parse(storage.get("wutborg.sangquiz.game.v1")).currentSongId, second.id);
  assert.deepEqual(playBody, { uris: [second.spotifyUri], position_ms: 0 });

  for (const status of [401, 403, 429, 503]) {
    const turn = startRound();
    context.fetch = async () => replyWith({}, status);
    await filters.playCurrentSong();
    assert.equal(turn.currentSongId, first.id, "HTTP " + status + " må ikke koste en sang");
    assert.equal(turn.selectedSlot, 1);
  }
  for (const status of [403, 404, 429, 503]) {
    const turn = startRound();
    filters.spotify.validatedUris[first.id] = best.uri;
    context.fetch = async () => replyWith({}, status);
    await filters.playCurrentSong();
    assert.equal(turn.currentSongId, first.id, "Afspillerfejl må ikke skifte sang");
  }
  const unavailable = startRound();
  filters.spotify.validatedUris[first.id] = best.uri;
  let attempts = 0;
  context.fetch = async url => {
    if (url.includes("/tracks/")) return replyWith(recording(second, second.spotifyUri.split(":").pop()));
    attempts++;
    return attempts === 1 ? replyWith({ error: { reason: "TRACK_NOT_PLAYABLE" } }, 403) : replyWith({}, 204);
  };
  await filters.playCurrentSong();
  assert.equal(attempts, 2);
  assert.equal(unavailable.currentSongId, second.id);
  assert.equal(unavailable.round, 5);

  const offline = startRound();
  context.fetch = async () => { throw new Error("offline"); };
  await filters.playCurrentSong();
  assert.equal(offline.currentSongId, first.id);

  const revealed = startRound();
  context.fetch = async () => { revealed.phase = "reveal"; return noMatch(); };
  await filters.playCurrentSong();
  assert.equal(revealed.currentSongId, first.id);
  assert.equal(revealed.phase, "reveal");

  const last = startRound();
  last.usedSongIds.push(second.id);
  context.fetch = async () => noMatch();
  await filters.playCurrentSong();
  assert.equal(last.currentSongId, first.id);
  assert(!last.finished);
  assert.equal(filters.spotify.manualFallbackSongId, first.id);

  const limited = startRound();
  limited.usedSongIds = [];
  context.fetch = async url => url.includes("/tracks/") ? replyWith({}, 404) : noMatch();
  await filters.playCurrentSong();
  assert.equal(limited.usedSongIds.length, 2);
  assert.equal(filters.spotify.manualFallbackSongId, limited.currentSongId);
  assert.equal(filters.els.playHiddenButton.disabled, false);
  console.log("Sangquiz Spotify: alternative versions, automatic replacement, turn preservation and retry limits passed");
  console.log("Sangquiz links: missing tracks are excluded; temporary Spotify errors and network failures are not");
})().catch((error) => { console.error(error); process.exitCode = 1; });
