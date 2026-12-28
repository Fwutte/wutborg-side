# Wutborg.dk

[GitHub main](https://github.com/Fwutte/wutborg-side/tree/main) er det fælles udgangspunkt for Wutborg. En ændring på GitHub udgiver ikke automatisk noget på wutborg.dk. Cloudflare får en pakke med de aktive sider og deres API’er. Ønskelandet og begge udgaver af Boligenergi er sat på pause.

## Start en opgave

Kør `git status` og `git fetch origin main`. Bevar igangværende ændringer. I en ren arbejdskopi på main kan du hente seneste version med `git merge --ff-only origin/main`. Start nye grene fra den opdaterede main. Integrer ændringer uden at overskrive andres arbejde.

| Del | Placering |
| --- | --- |
| Forside, spil og Madplan | `index.html`, spillets HTML-fil, `js/`, `css/`, `assets/`, `madplan/` |
| Boligenergi (sat på pause) | `boligenergi/`, `boligenergi.dk/` og de lokale film i `boligenergi/videos/` |
| Ny Boligenergi og prisberegner (sat på pause) | `nyboligenergi/`, `nyboligenergi.dk/`, `functions/nyboligenergi.dk/` |
| Webadresser og sikkerhedsregler | `_redirects` og `_headers` |
| Udgivelse og adgangskontrol | [Byg den aktive side](scripts/private-preview/active-site.mjs) og [kontrollér udgivelsen](scripts/private-preview/verify.mjs) |
| Separate forsøg | [Kart 16](previews/kart-16/) ligger uden for udgivelsespakken |

## Klargør et nyt miljø

Brug Node 24.22 eller nyere, Python 3.11+ og Git. Kør `npm ci --ignore-scripts`. Giv miljøet `CLOUDFLARE_API_TOKEN` som hemmelighed. Kør `npm run deploy:setup` i dette projekt ved første brug og efter relevante ændringer i pakkelåsene.

Kundeoplysninger, private nøgler, login og hemmeligheder som `BOLIGENERGI_QUOTE` skal holdes ude af Git. Bevar Cloudflares eksisterende indstillinger, D1 og R2. Onlineindholdet i D1 er gældende. Kopiér aldrig private kilder, databaseudtræk eller lokale startdata ind i den offentlige side.

## Udgiv en godkendt ændring

1. Tilføj de relevante filer med `git add` og gennemgå `git diff --cached`. Kun filer i Git kommer med i byggeprocessen. Gem ændringen med et commit.
2. Kør `npm run validate`, `node scripts/dash.test.mjs`, `node scripts/private-preview/active-site.test.mjs` og `npm run deploy:check`. Sidste trin kontrollerer pakken og adgangen til Cloudflare uden at udgive noget.
3. Få de godkendte ændringer ind på GitHubs main. Opdater arbejdskopien til samme commit. Hvis andre har ændret main, skal ændringerne samles og kontrolleres igen.
4. Kør `npm run deploy` fra den rene, opdaterede arbejdskopi ved godkendt udgivelse. Gennemgå slutkontrollen og afprøv de ændrede sider på wutborg.dk.

Hold automatisk produktionsudgivelse fra GitHub slået fra. Upload aldrig hele projektmappen.

## Projekter på pause

Kilderne er bevaret. Under udgivelsen udelader vi begge demoer, tilbudsformularen og Ønskelandets indhold og administration. Kun kopierne af `_headers` og `_redirects` i udgivelsespakken filtreres. De deaktiverede adresser svarer med 404 i Pages. Cloudflare Access beskytter stadig Ønskelandet og kan vise login først.

[Sidste samlede version](https://github.com/Fwutte/wutborg-side/tree/68754af3af64a7686789fd4ebed4f5e5f6d855a0) og [den tidligere vejledning](scripts/private-preview/README.md) dokumenterer den gamle pakke. Ved genaktivering skal kun det valgte projekt føjes til den nyeste udgave. Bevar adgangskontrol, D1 og R2. Genskab aldrig data fra testfiler. Det ældre mærke `wutborg-live-40764d97` gemmer den offentlige kildekode fra sammenlægningen uden private data.
