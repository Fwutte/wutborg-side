const encoder = new TextEncoder();
const encode = value => btoa(String.fromCharCode(...new Uint8Array(value)));

export async function seal(pub, message, id) {
  const algo = { name:"ECDH", namedCurve:"P-256" };
  const recipient = await crypto.subtle.importKey("jwk",pub,algo,false,[]);
  const pair = await crypto.subtle.generateKey(algo,true,["deriveKey"]);
  const key = await crypto.subtle.deriveKey({name:"ECDH",public:recipient},pair.privateKey,{name:"AES-GCM",length:256},false,["encrypt"]);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const body = await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:encoder.encode(id)}, key, encoder.encode(JSON.stringify(message)));
  return JSON.stringify({ephemeral:encode(await crypto.subtle.exportKey("raw",pair.publicKey)), iv:encode(iv), body:encode(body)});
}

// Use the UTC anniversary. A leap-day request expires on the last day of February.
export function quoteExpiry(received) {
  const end = new Date(received * 1000);
  const month = end.getUTCMonth();
  end.setUTCFullYear(end.getUTCFullYear() + 1);
  if (end.getUTCMonth() !== month) end.setUTCDate(0);
  return end.getTime() / 1000;
}

// The private key stays with the owner. Never commit a plaintext lead to storage.
export async function archiveQuote(db, pub, details, now, id = crypto.randomUUID(), activation = false) {
  const message = {...details, created:new Date(now*1000).toISOString()};
  const encrypted = JSON.parse(await seal(pub, message, id));
  // The D1 console can sort by time even when the retention period changes.
  const payload = JSON.stringify({...encrypted, received:now, activation});
  const expires = activation ? now + 30*86400 : quoteExpiry(now);
  const result = await db.prepare("INSERT INTO be_quote_messages (id,payload,expires) VALUES (?,?,?)")
    .bind(id,payload,expires).run();
  if (result.meta.changes !== 1) throw new Error("Cannot save price request");
  return {id, message, expires};
}

export function archiveInfo(id, expires) {
  const expiry = new Intl.DateTimeFormat("da-DK", {
    timeZone:"Europe/Copenhagen", dateStyle:"long", timeStyle:"short"
  }).format(expires*1000);
  return {
    reference:"BE-"+id.slice(0,8).toUpperCase(),
    url:"https://wutborg.dk/nyboligenergi.dk/forespoergsel/#"+id,
    expiry
  };
}
