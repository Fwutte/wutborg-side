// Public calculator. Only the owner has the private key for reading a request.
const origin = "https://wutborg.dk";
const formUrl = origin + "/nyboligenergi.dk/prisberegner/";
const inbox = origin + "/nyboligenergi.dk/forespoergsel/";
const rates = new Map([["50", 700], ["100", 800], ["150", 890], ["200", 970]]);
const finishes = new Map([["silikone", "1,5 mm. indfarvet silikone slutpuds"], ["glat", "Indfarvet glatpuds"]]);
const encoder = new TextEncoder();
const encode = value => btoa(String.fromCharCode(...new Uint8Array(value)));

function reply(body, status = 200) {
  return Response.json(body, { status, headers: {
    "Cache-Control":"private, no-store", "X-Robots-Tag":"noindex", "Referrer-Policy":"no-referrer",
    "X-Content-Type-Options":"nosniff"
  }});
}

function parse(data) {
  if (!data || data.website || !rates.has(data.mm) || !finishes.has(data.finish)) return null;
  if (!["fullName","phone","email","area"].every(field => typeof data[field] === "string")) return null;
  const fullName = data.fullName.trim();
  const phone = data.phone.replace(/[\s().-]/g, "");
  const email = data.email.trim();
  if (fullName.length<2 || fullName.length>100 || !/\p{L}/u.test(fullName) || /[\p{C}<>]/u.test(fullName)) return null;
  if (data.phone.length>24 || !/^\+?\d{8,15}$/.test(phone)) return null;
  if (email.length>200 || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email) || /\p{C}/u.test(email)) return null;
  if (!/^\d{1,6}(?:\.\d{1,2})?$/.test(data.area)) return null;
  const area = Number(data.area);
  if (area<0.01 || area>100000) return null;
  const rate = rates.get(data.mm);
  const cents = Math.round(area * 100) * rate;
  const quote = { area, rate, total:cents/100, gross:Math.round(cents*1.25)/100 };
  return { fullName, phone, email, mm:data.mm, finish:finishes.get(data.finish), quote };
}

async function sign(secret, value) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name:"HMAC",hash:"SHA-256" },false,["sign"]);
  return encode(await crypto.subtle.sign("HMAC",key,encoder.encode(value)));
}

async function seal(pub, message, id) {
  const algo = { name:"ECDH", namedCurve:"P-256" };
  const recipient = await crypto.subtle.importKey("jwk",pub,algo,false,[]);
  const pair = await crypto.subtle.generateKey(algo,true,["deriveKey"]);
  const key = await crypto.subtle.deriveKey({name:"ECDH",public:recipient},pair.privateKey,{name:"AES-GCM",length:256},false,["encrypt"]);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const body = await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:encoder.encode(id)}, key, encoder.encode(JSON.stringify(message)));
  return JSON.stringify({ephemeral:encode(await crypto.subtle.exportKey("raw",pair.publicKey)), iv:encode(iv), body:encode(body)});
}

async function reserve(db, secret, ip, now) {
  // Fixed ten-minute windows. No IP, email or telephone number in the database.
  const window = Math.floor(now/600);
  const bucket = await sign(secret, "limit:"+window+":"+ip);
  const results = await db.batch([
    db.prepare("DELETE FROM be_quote_limits WHERE expires <= ?").bind(now),
    db.prepare("DELETE FROM be_quote_messages WHERE expires <= ?").bind(now),
    db.prepare("INSERT INTO be_quote_limits (bucket, attempts, expires) VALUES (?,1,?) ON CONFLICT(bucket) DO UPDATE SET attempts=attempts+1 WHERE attempts<5")
      .bind(bucket, (window+1)*600)
  ]);
  return results[2].meta.changes===1;
}

// Exact allowlist of fields. Never pass customer values or caller headers to the mail provider.
async function notify(to, id, test, db) {
  const subject = test ? "Test af prisberegner – Boligenergi" : "Ny prisforespørgsel – Boligenergi";
  const link = inbox + "#" + id;
  const fields = {
    _subject:subject, _captcha:"false", _template:"table", _url:formUrl,
    Besked: test ? "Test med fiktive data. Åbn linket med din personlige nøgle for at bekræfte modtagelsen." :
      "Der er kommet en ny forespørgsel om facadeisolering. Åbn linket på Wutborg med din personlige nøgle inden 30 dage.",
    Link:link
  };
  const response = await fetch("https://formsubmit.co/ajax/"+to, {
    method:"POST", redirect:"manual", signal:AbortSignal.timeout(55000),
    headers:{"Content-Type":"application/json","Accept":"application/json","Origin":origin,"Referer":formUrl},
    body:JSON.stringify(fields)
  });
  if(response.status>=300 && response.status<400) return "redirect-"+response.status;
  const result = await response.json().catch(()=>null);
  if ([408,504,524].includes(response.status)) return "timeout";
  if (response.status===429) {
    const now = Math.floor(Date.now()/1000);
    const retry = response.headers.get("Retry-After") || "";
    const delay = /^\d+$/.test(retry) ? Number(retry) : Math.ceil(Date.parse(retry)/1000)-now;
    const daily = /per day|daily|24 hours/i.test(result?.message || "");
    const until = now + (Number.isSafeInteger(delay) && delay>0 ? delay : daily ? 86400 : 600);
    await db.prepare("INSERT INTO be_quote_limits (bucket, attempts, expires) VALUES ('provider',1,?) ON CONFLICT(bucket) DO UPDATE SET expires=max(expires,excluded.expires)").bind(until).run();
    return "limited";
  }
  if (/activat|confirm your email|verify your email/i.test(result?.message || "")) return "activation";
  if (response.ok && (result?.success===true || result?.success==="true")) return "accepted";
  return (result ? "rejected-" : "failed-")+response.status;
}

async function handle({request, env}) {
  const url = new URL(request.url);
  const now = Math.floor(Date.now()/1000);
  const db = env.DB;
  if (url.origin !== origin || request.method!=="POST" || request.headers.get("Origin")!==origin) return reply({},403);
  if (request.headers.get("Content-Type")?.split(";")[0]!=="application/json") return reply({},415);
  if (Number(request.headers.get("Content-Length"))>4096) return reply({},413);
  const body = await request.text();
  if (body.length>4096) return reply({},413);
  let data;
  try { data=JSON.parse(body); } catch { return reply({},400); }
  if (!env.BOLIGENERGI_QUOTE || !db) return reply({},503);
  const {to, pub, admin} = JSON.parse(env.BOLIGENERGI_QUOTE);
  if (!to || !pub || !admin) return reply({},503);

  if (data?.mode==="read" || data?.mode==="confirm") {
    if (!/^[0-9a-f-]{36}$/.test(data.id)) return reply({},400);
    const row = await db.prepare("SELECT payload FROM be_quote_messages WHERE id=? AND expires>?").bind(data.id,now).first();
    if (!row) return reply({},404);
    if (data.mode==="read") return reply(JSON.parse(row.payload));
    // The test receipt is only available after decrypting the synthetic test.
    if (data.receipt!==await sign(admin,"test:"+data.id)) return reply({},403);
    await db.prepare("UPDATE be_quote_settings SET ready=1 WHERE id=1").run();
    return reply({ready:true});
  }
  const settings=await db.prepare("SELECT ready, (SELECT expires FROM be_quote_limits WHERE bucket='provider') AS retry FROM be_quote_settings WHERE id=1").first();
  const ready=settings?.ready===1;
  const retry=settings?.retry>now ? settings.retry : 0;
  if (data?.mode==="status") return reply({ready:ready && !retry,retry});
  if (retry) return data?.mode==="test" && request.headers.get("X-Quote-Setup")===admin
     ? reply({delivery:"limited",retry}) : reply({},503);
  // An owner can request the test again after clicking FormSubmit's activation link.
  // Only the private key can recover this short-lived challenge. Bind to the setup view.
  const minute=Math.floor(now/60);
  if (!ready && data?.mode==="challenge") {
    const challenge=await sign(admin,"resend:"+minute);
    return reply(JSON.parse(await seal(pub,{challenge},"test")));
  }
  let test = data?.mode==="test" && request.headers.get("X-Quote-Setup")===admin;
  if (!ready && data?.mode==="resend" && typeof data.receipt==="string") {
    test = data.receipt===await sign(admin,"resend:"+minute) || data.receipt===await sign(admin,"resend:"+(minute-1));
    if (test && !await reserve(db,admin,"resend",now)) return reply({},429);
  }
  if (data?.mode && !test) return reply({},403);
  const details=parse(test ? {
    fullName:"Test af prisberegner",email:"test@example.com",phone:"00000000",
    mm:"100",finish:"silikone",area:"100"
  }:data);
  if (!details) return reply({},400);
  if (!test) {
    if (!ready) return reply({},503);
    if (!await reserve(db,admin,request.headers.get("CF-Connecting-IP") || "unknown",now)) return reply({},429);
  }
  const id=crypto.randomUUID();
  const message={...details,created:new Date().toISOString()};
  if (test) message.receipt=await sign(admin,"test:"+id);
  const payload=await seal(pub,message,id);
  await db.prepare("INSERT INTO be_quote_messages (id,payload,expires) VALUES (?,?,?)").bind(id,payload,now+30*86400).run();
  let delivery;
  try { delivery=await notify(to,id,test,db); } catch (error) {
    delivery=["TimeoutError","AbortError"].includes(error.name) ? "timeout" : "unconfirmed";
  }
  if (delivery==="limited") {
    await db.prepare("DELETE FROM be_quote_messages WHERE id=?").bind(id).run();
    if (test) {
      const limit=await db.prepare("SELECT expires FROM be_quote_limits WHERE bucket='provider'").first();
      return reply({delivery,retry:limit.expires});
    }
    return reply({},503);
  }
  if (test) return reply({delivery});
  if (delivery!=="accepted") return reply({},502);
  return reply(details.quote);
}

export async function onRequest(context) {
  try { return await handle(context); } catch { return reply({},503); }
}
