# Find en indsendt prisforespørgsel

Åbn linket nederst i Boligenergis mail. Vælg den personlige nøglefil på din egen enhed. Filen bruges lokalt til at åbne én krypteret forespørgsel. Opbevar en sikker reservekopi af nøglefilen separat, og del den aldrig i chat eller e-mail.

## Hvis mailen mangler

1. Log på [Cloudflare](https://dash.cloudflare.com/) med administratorens konto. Gå til **Storage & databases → D1 SQL database → madplan → Console**. Databasen deles med andre funktioner på Wutborg.
2. Kopiér den [skrivebeskyttede SQL-forespørgsel](boligenergi-find.sql) ind i konsollen, og vælg **Execute**.
3. Find tidspunktet i UTC eller referencen fra mailens emne. Tidspunkterne i Danmark er en time foran UTC om vinteren og to timer foran om sommeren.
4. Kopiér hele feltet **privat_link** ind i browseren, inklusive delen efter #. Vælg din nøglefil. Hold både link og nøgle private.

Opslaget viser referencer, tidspunkter og links. Der er ingen offentlig liste. Ingen kan genskabe kundens oplysninger fra den krypterede kopi, hvis nøglen går tabt.

Kun gyldige, indsendte forespørgsler, der er gemt på serveren, kan findes her. Et opslag beviser ikke, at mailen er leveret. Gentagne forsøg og tidligere tests kan optræde som flere rækker. Nye kopier kan åbnes i 12 måneder fra indsendelsen. Tidligere kopier beholder den oprindelige frist på 30 dage. Udløbne kopier ryddes ved næste gyldige forespørgsel. Fristen ændrer ikke allerede modtagne mails.
