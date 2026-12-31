# Bryllupsbilleder

Gæstesiden er `/bryllup/billeder`. Den korte adresse `/bryllup-billeder` viderestiller hertil. Albummet på `/bryllup/album` er offentligt. `/admin` og `/bryllup-album` viderestiller hertil. Alle med adressen kan sende billeder uden kode.

## Før åbning

1. Opret efter godkendelse en separat, privat Cloudflare R2-bucket. Hold r2.dev og offentlige domæner slået fra. Brug ingen af de eksisterende projekters lagre.
2. Tilknyt den til Pages-projektet wutborg-side i produktion som `WEDDING_PHOTOS`. Bevar alle andre bindinger.
3. Følg projektets godkendte udgivelsesproces i README. Udgivelsesscriptet henter de eksisterende Pages-indstillinger. Bekræft bindingen efter udgivelse.
4. QR-koden skal pege på `https://wutborg.dk/bryllup/billeder`. Gamle trykte QR-koder virker stadig. Siden fjerner det tidligere kodefragment.
5. Test fra en iPhone og en Android før tryk. Send et par prøver og kontrollér originalfilerne i R2. Test også på mobildata. Overvej en hastighedsgrænse i Cloudflare for POST til /bryllup/upload og husk, at flere gæster kan have samme IP på feststedets wi-fi.

## Efter festen

Hent billederne fra Cloudflare-dashboardet under R2 Object Storage med en konto, der har adgang til lageret. De har tilfældige navne og kan indeholde EXIF, herunder GPS. Kontrollér filerne før åbning og tag en separat sikkerhedskopi. Filkontrollen på serveren tjekker størrelse og filsignatur, men afkoder ikke billederne. Sæt produktionsvariablen `WEDDING_UPLOADS_CLOSED` til `true` og udgiv igen for at lukke upload. Kontrollér at gamle links ikke længere kan uploade. Dette sletter ingen billeder. Der er ingen automatisk sletning eller samlet lagergrænse i koden.

## Test

Kør `node scripts/bryllup.test.mjs` og `node scripts/private-preview/active-site.test.mjs`. Brug kun en lokal R2-binding under udvikling.

## Skrivebeskyttet album

Alle med adressen `/bryllup/album` kan se og hente originalfiler uden login, også eventuelle GPS-oplysninger. Gæstesiden oplyser om dette inden upload. Behold selve R2-lageret privat. Albummet accepterer kun GET og bruger kun list og get i bryllupslageret. Billedformater uden browserunderstøttelse kan hentes som originaler.

## Mapper efter navn

Efter “Vælg billeder” vælger eller skriver gæsten et navn til det offentlige album. “OK” åbner billedvælgeren. Navnet gælder kun for de billeder, der vælges i den omgang. Navnet gemmes i R2 som billedets metadatafelt `uploader`. Filnavne og originaler ændres ikke. Albummet samler ens navne på tværs af uploads uden at skelne mellem store og små bogstaver. To personer med samme navn kan bruge forskellige initialer. Billeder uden navn vises i “Uden navn”. “Vis alle billeder” åbner den samlede oversigt.
