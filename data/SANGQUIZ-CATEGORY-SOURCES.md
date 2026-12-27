# Sangquiz: kategorier og årstal

## Standard og årtier

Standard bruger et fast udvalg af 50 danske og 50 internationale sange fra
hvert af de seks årtier fra 70’erne til 20’erne. Det giver 600 sange før filtre.
Spillet gemmer fortsat kategorien som `mixed`, så tidligere valg bevares.
Ved valg af et enkelt årti bruges hele årtiets pulje. Fra 70’erne til 20’erne
er det henholdsvis 220, 222, 221, 225, 220 og 100 sange. I 20’erne kan man vælge enten de 50 danske eller de 50 internationale sange.
De øvrige kategorier kræver fortsat mindst 100 sange før bogstavfilteret.

I `js/sangquiz-data.js` indeholder `standardPicks` sang-id'er for 1970–2019.
Udvalget prioriterer kendte singler, radiohits, festmusik og fællessange
i det eksisterende katalog. Udvalget er redaktionelt. Rækkefølgen i filen
har ingen betydning. Alle 100 sange i 20’erne får også mærket `standard-pick`.
Særudgaver og Rock beholder deres egne udvælgelsesregler.

20’erne bygger på 15 eksisterende internationale numre og 85 tilføjelser.
Til udvælgelsen er danske og globale top 50-placeringer i
[WorldWrappeds Spotify-datasæt](https://github.com/tuliobaars/WorldWrapped/blob/61dbed29ad17fe1894e9e2075ecc810fff37a6af/data-raw/spotify_dataset.parquet)
fra 18. oktober 2023 til 11. juni 2025 gennemgået med vægt på høje placeringer
over mange dage. Perioden dækker kun en del af årtiet. Udgivelsesåret følger
første udgivelse, også når hitlisten bruger en senere albumdato som for
Tobias Rahim og Andreas Odbjergs `Stor Mand` fra 2021.

## Kontrol af optagelser og links

Sammenligningen bruger oplysninger om udgivelser. En digital albumdato kan
tilhøre en genudgivelse. En anden version af samme sang kan også have sit
eget udgivelsesår. En afvigelse kræver derfor vurdering af indspilningen.

- [Danske diskografier](https://github.com/oli00tyran/social-graphs-project/tree/efef517c1ab157a19370b4050314f6219d6d285b/artist_songs)
  viser bl.a. TV-2 på `Beat` (1983), `Malaga` på `Helmig Herfra` (2006),
  `Olivia` på `Ingen Kan Love Dig I Morgen` (2013) og Andreas Odbjergs
  single `føler mig selv 100` (2019). PATINAs single `Flammer Rammer` fra
  2020 har en anden ISRC end indie-mixet fra 2019.
- [Historiske Spotify-data](https://github.com/gabminamedez/spotify-data/blob/a0efe5092b1dd9efcdad28451ebe209581d6390d/data.csv)
  indeholder både `Heart of Glass` fra 1978 og singleversionen fra 1979.
  [Streamingtal og udgivelsesdata](https://github.com/CarlosAldanaCh/Most-Streamed-Spotify-Songs-2024/blob/5e2e7579c05cc0d144193058b10b944721621938/data/songs_2024.csv)
  supplerer de nyere titler.
- [EurovisionAPI](https://github.com/EurovisionAPI/dataset/tree/e56411125d4b91dc61f08dfb8d3c8a9fc91a6ad5/data/senior)
  giver deltager, titel og konkurrenceår. `Voilà` deltog i 2021 og var udgivet i 2020.

De oprindelige MusicBrainz-oplysninger er bevaret i importfilen.
`reviewedRecordings` anvender rettelser efter import og før inddeling i
årtier. Ved ændret titel eller kunstner kan en række beholde sit gamle id,
så gemte spil kan finde sangen.

`node scripts/sangquiz-special.test.cjs` kontrollerer samtlige sanglinks,
overensstemmelse mellem id og adresse, søgetekst, gentagne titlers årstal
på tværs af puljer og de seks årtiers fordeling. De 30 direkte Spotify-id'er
er sammenholdt med den gemte kontrol fra september 2026. Aktuel afspilning
og søgeresultater er ikke bekræftet. En søgeadresses format siger kun,
hvilken titel og kunstner der søges efter.

## Udvidelse september 2026

Hvert årti fra 1970 til 2019 har 110 danske og 110 internationale sange.
Der er tilføjet 572 forskellige sange fra de eksisterende kunstneres kataloger,
herunder albumnumre. Et kunstnervalg tilbydes kun, hvis puljen har mindst 100
brugbare sange før bogstavfilteret. Bogstaver er et ekstra filter og kan give
færre end 100 sange. Specialkategorierne spilles derfor indtil videre blandet.

`sangquiz-expansion-sources.json` dokumenterer hver tilføjet sang med kunstner-ID,
første udgivelsesdato og links til indspilning og officiel udgivelse hos
[MusicBrainz](https://musicbrainz.org/doc/Recording). Importen kræver en officiel
album-, single- eller EP-udgivelse tæt på indspilningens første udgivelsesår.
Kompilationer, liveudgivelser, interviews, videoer og remixes frasorteres.
Kunstnere med samme navn adskilles med MusicBrainz-ID.

`node scripts/expand-sangquiz-catalog.cjs` kan genskabe udvidelsen. Netværkscache
ligger i systemets midlertidige mappe; gennemgå ændringer i kildedokumentationen
ved en ny import. `node scripts/verify-sangquiz-expansion.cjs` kontrollerer de
valgte titler igen uden årtibegrænsning, så en senere udgivelse ikke skjuler et
tidligere originalår. Kør importen igen efter kontrollen og gentag kontrollen
for eventuelle erstatningssange, indtil alle poster har `yearChecked: true`.
`npm run validate` kontrollerer minimum 100 sange i alle ti
årti/kunstner-puljer, identiteter, kildehenvisninger og filteradfærd.

## Linkkontrol september 2026

`node scripts/audit-sangquiz-links.cjs` skriver `sangquiz-link-audit.json` med
kategorital, kontroltidspunkt og resultat for hvert link. Alle 30 eksisterende
direkte Spotify-links blev kontrolleret mod Spotifys offentlige embed-metadata:
korrekt titel, kunstner og offentlig afspilningsstatus. Ingen fejl blev fundet.

Resten er Spotify-søgelinks. Deres format og søgetekst kontrolleres, men en
søgeadresse beviser ikke, at en bestemt indspilning kan afspilles. Afspilning kan
desuden afhænge af konto og land. Der er derfor ikke opfundet direkte track-ID'er
eller markeret søgelinks som afspilningsverificerede.

Spillets manuelle linkkontrol må kun udelukke et eksisterende Spotify-track ved
HTTP 404/410. Netværksfejl, ratebegrænsning og midlertidige serverfejl skal lade
sangen blive i puljen.

## Udvælgelse

Udvidelsen fra juli 2026 prioriterer sange med bred genkendelighed i Danmark:

- internationale radio-, hitliste-, fest- og fællessangsklassikere
- enkelte særligt kendte danske hits
- en blanding af pop, rock, soul, dance og hiphop

Udvælgelsen er krydstjekket mod Official Charts' årtioversigter og lister over
store hits. Kataloget har en sikkerhedsmargin over kravet på 100 sange i hver
hovedkategori.

## Regel for årstal

Quizzen bruger året for indspilningens første dokumenterede offentlige
udgivelse. En albumudgivelse tæller derfor, selv om sangen først blev et
singlehit året efter. En tidligere regional udgivelse tæller også.

Eksempler:

- Stealers Wheel – `Stuck in the Middle with You`: 1972 (album før singlehit)
- Blue Swede – `Hooked on a Feeling`: 1973 (svensk udgivelse før USA-hittet)
- The Three Degrees – `When Will I See You Again`: 1973 (album før singlehit)
- John Paul Young – `Love Is in the Air`: 1977 (international udgivelse)
- The Bangles – `Eternal Flame`: 1988 (album før singlehit)
- Backstreet Boys – `Everybody (Backstreet's Back)`: 1997
- Sixpence None the Richer – `Kiss Me`: 1997 (album før singlehit)
- Lukas Graham – `7 Years`: 2015 (dansk udgivelse før internationalt hit)
- D-A-D – `Laugh 'n' 1/2`: 1991, rettet fra 1989 efter bandets
  [officielle albumdiskografi](https://d-a-d.com/music/riskin-it-all/).
- Lorde – `Royals` udkom i 2012 på [The Love Club EP](https://github.com/aropixel/forkstify-catalog/blob/317fcbce25dd06250191fd0a7e9cd51e3ec995a7/discography/lorde.toml#L24).
  EP’en kunne [hentes gratis i november 2012](https://github.com/alaym3/musician-network-analysis/blob/642d6093aad526e04c026fc6a1663a52d4eaa775/Wikipages/Lorde.txt#L56) før det kommercielle salg i 2013.
- Sia – soloversionen af `Cheap Thrills` udkom [17. december 2015](https://github.com/dariusturcu22/hittiguess/blob/1bce949d3b11c246a281d67e1428b2aa40ac4c2c/ai/benchmark/captures/musicbrainz/sia-cheap-thrills.json).
  Udgaven med Sean Paul er fra 2016 og skal udelukkes fra den automatiske søgning.

## Kontrolkilder

- MusicBrainz `first-release-date`, gennemgået med
  `scripts/audit-sangquiz-years.cjs`
- Official Charts' årtihistorik og historiske hitlister
- Apple Music/Spotify-udgivelsesdata og officielle kunstnersider ved
  tvetydige album-/singleår

Målrettet kontrol af de nye sange:

```powershell
$env:SANGQUIZ_AUDIT_TAG = "catalog-expansion"
$env:SANGQUIZ_AUDIT_BATCH_SIZE = "1"
node scripts/audit-sangquiz-years.cjs
```
