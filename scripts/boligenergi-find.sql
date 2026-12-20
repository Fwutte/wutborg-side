-- Kør kun i Cloudflares private D1-konsol for databasen madplan.
-- Linket viser én forespørgsel og kræver den oprindelige nøglefil.
SELECT
  'BE-' || upper(substr(id, 1, 8)) AS reference,
  datetime(coalesce(json_extract(payload, '$.received'), expires - 2592000), 'unixepoch') AS modtaget_utc,
  datetime(expires, 'unixepoch') AS udloeb_utc,
  'https://wutborg.dk/nyboligenergi.dk/forespoergsel/#' || id AS privat_link
FROM be_quote_messages
WHERE expires > unixepoch()
  AND coalesce(json_extract(payload, '$.activation'), 0) = 0
  AND NOT EXISTS (SELECT 1 FROM be_quote_web3forms w WHERE w.test_id = be_quote_messages.id)
ORDER BY modtaget_utc DESC;
