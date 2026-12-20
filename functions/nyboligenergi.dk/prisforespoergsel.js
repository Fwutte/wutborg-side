import { archiveInfo, archiveQuote } from "./_archive.js";
import { sendMail } from "./_mail.js";

const origin = "https://wutborg.dk";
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
  if (email.length>200 || !/^[^\s@<>]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email) || /[\p{C}"(),;:\\[\]]/u.test(email)) return null;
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
  if (!db) return reply({},503);

  // Only an individual encrypted packet can be retrieved. No public index.
  if (data?.mode==="read") {
    if (typeof data.id!=="string" || !/^[0-9a-f-]{36}$/.test(data.id)) return reply({},400);
    const row=await db.prepare("SELECT payload FROM be_quote_messages WHERE id=? AND expires>?")
      .bind(data.id,now).first();
    return row ? reply(JSON.parse(row.payload)) : reply({},404);
  }

  const {admin,to,pub}=JSON.parse(env.BOLIGENERGI_QUOTE || "{}");
  const ready=Boolean(admin && pub && env.BOLIGENERGI_MAIL_TOKEN && env.ASSETS &&
    typeof to==="string" && to.toLowerCase()==="frederik.wutborg@live.dk");
  if (data?.mode==="status") return reply({ready});
  if (data?.mode!==undefined) return reply({},403);
  if (!ready) return reply({},503);
  const details=parse(data);
  if (!details) return reply({},400);
  if (!await reserve(db,admin,request.headers.get("CF-Connecting-IP") || "unknown",now)) return reply({},429);
  const {id, message, expires}=await archiveQuote(db,pub,details,now);
  if (!await sendMail(env,to,message,archiveInfo(id,expires))) return reply({},502);
  return reply(details.quote);
}

export async function onRequest(context) {
  try { return await handle(context); } catch { return reply({},503); }
}
