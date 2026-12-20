# Direkte mail fra Boligenergis prisberegnere

Denne version skifter begge formularer til Cloudflare Email Sending. Mailen sendes fra `pris@wutborg.dk` til den faste administrator i den eksisterende hemmelighed `BOLIGENERGI_QUOTE`. Browseren kan hverken vælge modtager, pris eller afsender. HTML og ren tekst indeholder kundeoplysninger. Logoet er vedhæftet i mailen, så det kan vises uden at hente billeder fra en ekstern server.

## Før skiftet

1. Kontrollér [domænets opsætning](https://developers.cloudflare.com/email-service/configuration/domains/) for Email Sending i Cloudflare. Bevar eksisterende indgående mail og DNS-poster. Deaktiver **Enable email preview** inden den første afsendelse. Nye afsenderdomæner har forhåndsvisning slået til som standard.
2. [Bekræft administratorens modtageradresse](https://developers.cloudflare.com/email-service/configuration/destination-addresses/) under Email Service. Kun verificerede modtagere kan bruges på gratisplanen.
3. Opret et særskilt token på Wutborgs konto med kun **Email Sending Edit**. Gem det som en krypteret **Secret** med navnet `BOLIGENERGI_MAIL_TOKEN` i **Workers & Pages → wutborg-side → Settings → Variables and Secrets → Production**. Bevar `BOLIGENERGI_QUOTE` og `DB`. Brug aldrig det almindelige udgivelsestoken til mail eller i klientkode.
4. Afprøv afsender og modtager med fiktive data. Kontrollér, at mailen når modtageren. Lav ingen automatisk videresendelse til en anden udbyder ved fejl.
5. Kør `npm run test:boligenergi` og `npm run deploy:check` i den samlede arbejdskopi. Disse tests sender ingen mail. Følg projektets sædvanlige procedure i README ved godkendt udgivelse. Udgivelsen stopper ved manglende hemmeligheder. Kontrollen kan ikke afgøre, om tokenet har den rette tilladelse eller om Email preview er slået fra.
6. Bekræft begge formularer efter skiftet. Kontrollér mailens felter, knapper og beløb med en godkendt test. Deaktiver den gamle formular hos Web3Forms, når skiftet er bekræftet. Gennemgå historiske data og adgangsnøgler særskilt.

## Databehandling

Cloudflare behandler forespørgslen og kan stå for kø, genforsøg og leveringslog. Microsoft modtager mailen i administratorens postkasse. En accepteret eller kølagt mail giver en pris på skærmen. Levering til indbakken er ikke garanteret.

Der oprettes ingen nye rækker med kundeoplysninger. D1 gemmer en pseudonymiseret tæller mod misbrug i timinutters intervaller. Tidligere krypterede kopier kan åbnes fra deres gamle maillinks med den eksisterende nøglefil, indtil de udløber. Udløbne kopier ryddes ved næste gyldige forespørgsel. Opbevaring hos tidligere leverandører og i indbakken påvirkes ikke af kodeændringen.
