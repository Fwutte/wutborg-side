# Borgstorm · Det store felttog

Åbn `battle-gates.html` på en lokal webserver. Start slaget med knappen, vælg en port direkte på broen, eller brug A/D eller piletasterne. På en berøringsskærm kan man trække hæren. Der er 20 baner gennem fem riger. Vælg bane og sværhedsgrad under Baner. Spillet læser fortsat `wutborg.borgstorm.progress.v3` og understøtter import fra v2.

## Fra bro til borg

Hæren løber gennem talporte. Plus giver nye enheder, og gange forstærker alle grupper. Bueskytter giver bedre modangreb og pilesalver, skjolde mindsker tab, og kæmper gør ekstra skade. På broen er der møntspor, pigge og grupper på seks soldater. Du beholder mønterne ved sejr.

I de røde porte vælger man mellem et fældefelt og en fjendtlig hær. Flyt hæren væk fra det røde felt for at undvige. Skjoldmur (Q) beskytter mod angreb. Pilesalve (E) er tilgængelig mod fjendtlige hære og under belejringen. Efter den sidste port skal man bryde borgporten, besejre vagterne og overvinde borgherren.

## Teknik og kontrol

- `js/borgstorm/core.mjs` styrer simuleringen. Ruterne angiver rækkefølgen af portpar. Små bogstaver spejler portene. Mønter, pigge og soldater har positioner mellem portene. Test af sammenstød sker i deltrin på højst 1/60 sekund.
- `game.mjs` kobler spillet til input, dialoger, rekorder og lagring. `audio.mjs` bruger Web Audio og starter ved brugerinput.
- `bridge.mjs` tegner scenen med perspektiv på Canvas 2D. Op til 160 figurer repræsenterer hæren. Tælleren viser det nøjagtige antal. Ved reduceret bevægelse udelades bl.a. ganganimationer og partikeludbrud.
- `assets/borgstorm-3d/legion.webp` indeholder 12 animationsbilleder pr. figur fra fire modeller lavet til spillet i Blender. `title.webp`, `valley.webp`, `portrait.webp`, `realms.webp` og `keep.webp` er genereret til spillet. De tidligere Three.js-modeller indlæses ikke.
- Kør `npm run test:borgstorm` for simulerings- og fremgangstests. `npm run test:borgstorm-3d` kontrollerer syntaks, HTML, billedfiler og ældre modelfiler. Åbn `scripts/borgstorm.browser-test.html?autotest=1` for browserkontroller. Siden slår lagring og indsendelse af rekorder fra under testen.
