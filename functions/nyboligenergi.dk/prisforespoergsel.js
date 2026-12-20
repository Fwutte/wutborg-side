import { sendMail } from "./_mail.js";
import { archiveInfo, archiveQuote, seal } from "./_archive.js";
// Public calculator. Only the owner has the private key for reading a request.
const origin = "https://wutborg.dk";
const formUrl = origin + "/nyboligenergi.dk/prisberegner/";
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
  if (fullName.length<2 || fullName.length>100 || !/\p{L}/u.test(fullName) || /[\p{C}\p{Zl}\p{Zp}<>]/u.test(fullName)) return null;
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

// The Web3Forms access key is encrypted separately from the owner's messages.
async function providerKey(admin, testId, input, decrypt=false) {
  const decode = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const secret = decode(await sign(admin,"web3forms:encryption:v1"));
  const key = await crypto.subtle.importKey("raw",secret,"AES-GCM",false,["encrypt","decrypt"]);
  const packet = decrypt ? JSON.parse(input) : null;
  const iv = decrypt ? decode(packet.iv) : crypto.getRandomValues(new Uint8Array(12));
  const algo = {name:"AES-GCM",iv,additionalData:encoder.encode(testId)};
  if (decrypt) return new TextDecoder().decode(await crypto.subtle.decrypt(algo,key,decode(packet.body)));
  const body = await crypto.subtle.encrypt(algo,key,encoder.encode(input));
  return JSON.stringify({iv:encode(iv),body:encode(body)});
}

// Use the same validated values and VAT rounding as the encrypted copy and calculator.
// Never serialize the raw request, private setup receipt or mail credentials into the text.
function mailText({fullName, email, phone, created, mm, finish, quote}, id, test, expires) {
  const {reference,expiry,url}=archiveInfo(id,expires);
  const sent=new Date(created).toLocaleString("da-DK",{
    timeZone:"Europe/Copenhagen",dateStyle:"long",timeStyle:"short"
  });
  const currency=new Intl.NumberFormat("da-DK",{minimumFractionDigits:2,maximumFractionDigits:2});
  const amount=value=>currency.format(value)+" kr.";
  const area=quote.area.toLocaleString("da-DK",{maximumFractionDigits:2});
  const vat=(Math.round(quote.gross*100)-Math.round(quote.total*100))/100;
  return [
    test ? "TEST · Fiktiv prisforespørgsel" : "BOLIGENERGI   /   "+reference,
    "Modtaget "+sent+" dansk tid",
    "",
    fullName,
    "Telefon    "+phone,
    "E-mail    "+email,
    "",
    "FACADEISOLERING",
    "────────────────────────",
    area+" m²   ·   "+mm+" mm isolering",
    finish,
    "",
    "VEJLEDENDE PRIS",
    "────────────────────────",
    "Pr. m² ekskl. moms    "+amount(quote.rate),
    "Ekskl. moms    "+amount(quote.total),
    "Moms (25 %)    "+amount(vat),
    "",
    "I alt inkl. moms    "+amount(quote.gross),
    "",
    "────────────────────────",
    test ? "Åbn linket med din nøglefil for at aktivere prisberegneren." :
      "Åbn den krypterede kopi med din nøglefil inden "+expiry+" dansk tid.",
    url
  ].join("\n");
}

async function notify(accessKey, message, test, db, id) {
  const subject = test ? "Test af prisberegner – Boligenergi" : "Boligenergi · Prisforespørgsel · BE-"+id.slice(0,8).toUpperCase();
  const response = await fetch("https://api.web3forms.com/submit", {
    method:"POST", redirect:"manual", signal:AbortSignal.timeout(55000),
    headers:{"Content-Type":"application/json","Accept":"application/json","Origin":origin,"Referer":formUrl},
    body:JSON.stringify({access_key:accessKey, from_name:"Boligenergi", subject, message})
  });
  const result = await response.json().catch(()=>null);
  if ([408,504,524].includes(response.status)) return "timeout";
  if (response.status===429) {
    const now=Math.floor(Date.now()/1000);
    const retry=response.headers.get("Retry-After") || "";
    const delay=/^\d+$/.test(retry) ? Number(retry) : Math.ceil(Date.parse(retry)/1000)-now;
    const until=now+(Number.isSafeInteger(delay) && delay>0 ? delay : 600);
    await db.prepare("INSERT INTO be_quote_limits (bucket, attempts, expires) VALUES ('web3forms',1,?) ON CONFLICT(bucket) DO UPDATE SET expires=max(expires,excluded.expires)").bind(until).run();
    return "limited";
  }
  if (response.ok && result?.success===true) return "accepted";
  if ([400,401,403,422].includes(response.status)) return "check-key";
  return "failed";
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
  const {pub, admin} = JSON.parse(env.BOLIGENERGI_QUOTE);
  if (!pub || !admin) return reply({},503);

  // Single-use D1 permission, synthetic details and fixed destination only.
  if (data?.mode==="verifyCloudflare" && typeof data.permit==="string" && /^[a-f0-9]{64}$/.test(data.permit)) {
    const hash=await crypto.subtle.digest("SHA-256",encoder.encode(data.permit));
    const fingerprint=Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,"0")).join("");
    const used=await db.prepare("DELETE FROM be_quote_limits WHERE bucket=? AND expires>?")
      .bind("cf-verify:"+fingerprint,now).run();
    if (used.meta.changes!==1) return reply({},403);
    const {to}=JSON.parse(env.BOLIGENERGI_QUOTE);
    if (!env.BOLIGENERGI_MAIL_TOKEN || to?.toLowerCase()!=="frederik.wutborg@live.dk") return reply({reason:"configuration"},503);
    const details=parse({fullName:"TEST – Ingen opfølgning",phone:"00000000",email:"test@example.com",area:"150",mm:"100",finish:"glat"});
    const {id,message,expires}=await archiveQuote(db,pub,details,now,crypto.randomUUID(),true);
    try { return reply(await sendMail(env,to,message,archiveInfo(id,expires)) || {reason:"logo"}); }
    catch { return reply({reason:"transport"}); }
  }

  if (data?.mode==="read" || data?.mode==="confirm") {
    if (!/^[0-9a-f-]{36}$/.test(data.id)) return reply({},400);
    const row = await db.prepare("SELECT payload FROM be_quote_messages WHERE id=? AND expires>?").bind(data.id,now).first();
    if (!row) return reply({},404);
    if (data.mode==="read") return reply(JSON.parse(row.payload));
    // Only the latest test, opened with the owner's local key, can activate its own settings.
    if (data.receipt!==await sign(admin,"web3forms:test:"+data.id)) return reply({},403);
    const result=await db.prepare("UPDATE be_quote_web3forms SET confirmed=1 WHERE id=1 AND test_id=?").bind(data.id).run();
    if (result.meta.changes!==1) return reply({},409);
    return reply({ready:true});
  }
  const settings=await db.prepare("SELECT confirmed,test_id,wrapped FROM be_quote_web3forms WHERE id=1").first();
  const ready=settings?.confirmed===1;
  const limit=await db.prepare("SELECT expires FROM be_quote_limits WHERE bucket='web3forms'").first();
  const retry=limit?.expires>now ? limit.expires : 0;
  if (data?.mode==="status") return reply({ready:ready && !retry,retry});
  if (retry) return reply({},503);
  const minute=Math.floor(now/60);
  if (!ready && data?.mode==="challenge") {
    const challenge=await sign(admin,"web3forms:setup:"+minute);
    return reply(JSON.parse(await seal(pub,{challenge},"test")));
  }
  const test=data?.mode==="setup";
  if (test) {
    if (ready || typeof data.receipt!=="string" ||
        (data.receipt!==await sign(admin,"web3forms:setup:"+minute) &&
         data.receipt!==await sign(admin,"web3forms:setup:"+(minute-1)))) return reply({},403);
    if (typeof data.accessKey!=="string" || !/^[a-zA-Z0-9_-]{16,160}$/.test(data.accessKey)) return reply({delivery:"check-key"});
    if (!await reserve(db,admin,"web3forms:setup",now)) return reply({},429);
  } else if (data?.mode || data?.accessKey!==undefined || data?.channel!==undefined) return reply({},403);
  const details=parse(test ? {
    fullName:"Test af prisberegner",email:"test@example.com",phone:"00000000",
    mm:"100",finish:"silikone",area:"100"
  }:data);
  if (!details) return reply({},400);
  if (!test) {
    if (!ready) return reply({},503);
    if (!await reserve(db,admin,request.headers.get("CF-Connecting-IP") || "unknown",now)) return reply({},429);
  }
  // Only an authenticated setup can select browser delivery. Older configs default to server-only.
  const config=test ? (data.channel==="browser" ? "browser:" : "")+data.accessKey
    : await providerKey(admin,settings.test_id,settings.wrapped,true);
  const browser=config.startsWith("browser:");
  const accessKey=browser ? config.slice(8) : config;
  if (browser && !test && data.supportsMail!==true) return reply({},409);
  const id=crypto.randomUUID();
  if (test) details.receipt=await sign(admin,"web3forms:test:"+id);
  const {message,expires}=await archiveQuote(db,pub,details,now,id,test);
  const text=mailText(message,id,test,expires);
  let delivery;
  if (browser && !test) return reply({quote:details.quote,notification:{id,accessKey,text}});
  try { delivery=browser ? "browser" : await notify(accessKey,text,test,db,id); } catch (error) {
    delivery=["TimeoutError","AbortError"].includes(error.name) ? "timeout" : "unconfirmed";
  }
  if (delivery!=="accepted" && delivery!=="browser") {
    // Keep submitted requests available even if mail fails. Only discard failed activation tests.
    if (test) {
      await db.prepare("DELETE FROM be_quote_messages WHERE id=?").bind(id).run();
    }
    if (!test) return reply({},delivery==="limited" ? 503 : 502);
    if (delivery==="limited") {
      const row=await db.prepare("SELECT expires FROM be_quote_limits WHERE bucket='web3forms'").first();
      return reply({delivery,retry:row.expires});
    }
    return reply({delivery});
  }
  if (test) {
    const wrapped=await providerKey(admin,id,config);
    const result=await db.prepare("INSERT INTO be_quote_web3forms (id,test_id,wrapped,confirmed) VALUES (1,?,?,0) ON CONFLICT(id) DO UPDATE SET test_id=excluded.test_id,wrapped=excluded.wrapped WHERE confirmed=0").bind(id,wrapped).run();
    if (result.meta.changes!==1) return reply({},409);
    return reply(browser ? {delivery,id,text} : {delivery});
  }
  return reply(details.quote);
}

export async function onRequest(context) {
  try { return await handle(context); } catch { return reply({},503); }
}
