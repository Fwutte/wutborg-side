# Wutborg.dk

[GitHub main](https://github.com/Fwutte/wutborg-side/tree/main) er det fælles udgangspunkt for Wutborg. En ændring på GitHub udgiver ikke automatisk noget på wutborg.dk. Cloudflare skal have én samlet pakke med både den offentlige hjemmeside og det beskyttede administrationssystem.

## Start en opgave

Kør `git status` og `git fetch origin main`. Bevar igangværende ændringer. I en ren arbejdskopi på main kan du hente seneste version med `git merge --ff-only origin/main`. Start nye grene fra den opdaterede main. Integrer ændringer uden at overskrive andres arbejde.

| Del | Placering |
| --- | --- |
| Forside, spil og Madplan | `index.html`, spillets HTML-fil, `js/`, `css/`, `assets/`, `madplan/` |
| Boligenergi | `boligenergi/`, `boligenergi.dk/` og de lokale film i `boligenergi/videos/` |
| Nyt design og prisberegner | `nyboligenergi/`, `nyboligenergi.dk/`, `functions/nyboligenergi.dk/` |
| Webadresser og sikkerhedsregler | `_redirects` og `_headers` |
| Udgivelse og adgangskontrol | [Udgivelsesvejledning](scripts/private-preview/README.md) |
| Separate forsøg | [Kart 16](previews/kart-16/) ligger uden for udgivelsespakken |

## Klargør et nyt miljø

Brug Node 24.22 eller nyere, Python 3.11+ og Git. Til udgivelse skal du også have adgang til det private GitHub-projekt `Fwutte/oenskelandet-private`. Hent det i en separat mappe ved siden af dette projekt. Angiv den absolutte sti i `OENSKELANDET_SOURCE`, hvis standardstien afviger. Giv miljøet `CLOUDFLARE_API_TOKEN` som hemmelighed. Kør `npm run deploy:setup` i dette projekt ved første brug og efter relevante ændringer i pakkelåsene.

Kundeoplysninger, private nøgler, login og hemmeligheder som `BOLIGENERGI_QUOTE` skal holdes ude af Git. Bevar Cloudflares eksisterende indstillinger, D1 og R2. Onlineindholdet i D1 er gældende. Kopiér aldrig private kilder, databaseudtræk eller lokale startdata ind i den offentlige side.

## Udgiv en godkendt ændring

1. Tilføj de relevante filer med `git add` og gennemgå `git diff --cached`. Kun filer i Git kommer med i byggeprocessen. Gem ændringen med et commit.
2. Kør relevante tests og `npm run deploy:check`. Kontrollen afprøver den samlede pakke og adgangen til Cloudflare uden at udgive noget. `npm run test:boligenergi` kan også køres lokalt uden Cloudflare.
3. Få de godkendte ændringer ind på GitHubs main. Opdater arbejdskopien til samme commit. Hvis andre har ændret main, skal ændringerne samles og kontrolleres igen.
4. Kør `npm run deploy` fra den rene, opdaterede arbejdskopi ved godkendt udgivelse. Gennemgå slutkontrollen og afprøv de ændrede sider på wutborg.dk.

Hold automatisk produktionsudgivelse fra GitHub slået fra. En direkte upload af projektmappen kan fjerne det beskyttede CMS og dets forbindelser til databasen. Ved gendannelse skal hele pakken bygges og kontrolleres igen. Mærket `wutborg-live-40764d97` gemmer den offentlige kildekode fra sammenlægningen uden private data.
