# Borgstorm · Det store felttog

Åbn `battle-gates.html` på en lokal webserver. Kampagnekortet giver adgang til 20 baner, tre sværhedsgrader og opgraderinger. Spillet bevarer gemte data i `wutborg.borgstorm.progress.v3` og understøtter import fra v2.

Hæren marcherer selv. Brug A/D, piletaster, træk eller portknapperne. Portknapper fremskynder marchen. Den gyldne bonus giver fire ekstra soldater ved 73 % af strækningen. Du kan nå at skifte side bagefter. En undvigelse udløser et modangreb mod fjender. Bueskytter gør modangreb og pilesalver stærkere. Brug Q til skjoldmur og E til pilesalve.

`js/borgstorm/core.mjs` styrer simuleringen. `game.mjs` styrer input, dialoger og lagring. `bridge.mjs` tegner animerede tropper, porte og angreb i Canvas 2D. Op til 100 figurer repræsenterer hæren. Tælleren viser det præcise antal. De fem riger bruger hver sin farvebehandling af samme bro. De to nye WebP-illustrationer er genereret til spillet. Den tidligere Three.js-scene og karakterfiler indlæses ikke.

Kør `npm run test:borgstorm` for simuleringer, `npm run test:borgstorm-3d` for syntaks, HTML og ældre modelfiler og `scripts/borgstorm.browser-test.html?autotest=1` i browseren for integrationstests. Browserkontrollen slår lagring og indsendelse af rekorder fra.
