import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { generateKeyPairSync } from "node:crypto";
import { onRequest } from "../functions/nyboligenergi.dk/prisforespoergsel.js";

import { archiveQuote, quoteExpiry } from "../functions/nyboligenergi.dk/_archive.js";

const origin="https://wutborg.dk";
const keys=generateKeyPairSync("ec",{namedCurve:"prime256v1"});
const pub=keys.publicKey.export({format:"jwk"});
const owner=keys.privateKey.export({format:"jwk"});
const db=new DatabaseSync(":memory:");
db.exec(readFileSync(new URL("./nyboligenergi-quotes.sql",import.meta.url),"utf8"));
const DB={
  prepare(sql){
    const query=db.prepare(sql);
    return {
      first:()=>query.get(),
      run:()=>({meta:query.run()}),
      bind:(...values)=>({first:()=>query.get(...values),run:()=>({meta:query.run(...values)})})
    };
  },
  batch:queries=>queries.map(q=>q.run())
};
for(const [start,expiry] of [
  ["2026-12-20","2027-12-20"], ["2027-03-01","2028-03-01"],
  ["2028-02-29","2029-02-28"], ["2028-02-28","2029-02-28"]
]) {
  const stamp=day=>Date.parse(day+"T14:15:16Z")/1000;
  assert.equal(quoteExpiry(stamp(start)),stamp(expiry));
}
const received=Math.floor(Date.now()/1000);
const previousId=crypto.randomUUID();
const originalExpiry=received+30*86400;
db.prepare("INSERT INTO be_quote_messages VALUES (?,?,?)").run(previousId,"{}",originalExpiry);
const sample=await archiveQuote(DB,pub,{fullName:"Fiktiv test"},received);
const getExpiry=id=>db.prepare("SELECT expires FROM be_quote_messages WHERE id=?").get(id).expires;
assert.equal(getExpiry(sample.id),quoteExpiry(received));
assert.equal(getExpiry(previousId),originalExpiry);
db.exec("DELETE FROM be_quote_messages");
const calculator=readFileSync(new URL("../boligenergi.dk/prisberegner/index.html",import.meta.url),"utf8");
assert.ok(calculator.includes('<p class="quote-info">Tryk på OK for at se dit vejledende prisoverslag.</p>'));
assert.ok(calculator.includes('href="/boligenergi.dk/cookies-og-persondatapolitik/"'));
for (const path of ["nyboligenergi.dk/prisberegner",
  "boligenergi.dk/cookies-og-persondatapolitik","nyboligenergi.dk/privatliv"]) {
  const html=readFileSync(new URL("../"+path+"/index.html",import.meta.url),"utf8");
  assert.match(html,/12 måneder/);
}
const admin=crypto.randomUUID();
const to="Frederik.wutborg@live.dk";
const logo=readFileSync(new URL("../boligenergi/media/2023/08/logo-boligenergi.png",import.meta.url));
const env={DB,BOLIGENERGI_QUOTE:JSON.stringify({to,admin,pub}),ASSETS:{
  fetch:async url=>{
    assert.equal(url,origin+"/boligenergi/media/2023/08/logo-boligenergi.png");
    return new Response(logo,{headers:{"Content-Type":"image/png"}});
  }
}};
const mail=[];
let result={delivered:[to.toLowerCase()]};
globalThis.fetch=async (url,options)=>{
  assert.equal(url,"https://api.cloudflare.com/client/v4/accounts/98a6d302d1e0fdbc93ac71aeb0d6606c/email/sending/send");
  assert.equal(options.headers.Authorization,"Bearer "+env.BOLIGENERGI_MAIL_TOKEN);
  assert.equal(options.redirect,"manual");
  mail.push(JSON.parse(options.body));
  if (result==="timeout") throw new DOMException("Test timeout","TimeoutError");
  if (typeof result==="number") return new Response("",{status:result});
  return Response.json({success:true,result});
};
async function submit(data,extra={},status=200) {
  const request=new Request(origin+"/nyboligenergi.dk/prisforespoergsel", {
    method:"POST",headers:{"Content-Type":"application/json",Origin:origin,"CF-Connecting-IP":"192.0.2.1",...extra},
    body:JSON.stringify(data)
  });
  const result=await onRequest({request,env});
  assert.equal(result.status,status);
  assert.match(result.headers.get("Cache-Control"),/no-store/);
  const json=await result.json();
  if(status!==200) assert.deepEqual(json,{});
  return json;
}
const lead={fullName:"Prøve Eksemplar",email:"sample@example.org",phone:"+45 00000000",area:"100.25",mm:"150",finish:"glat"};
assert.equal((await submit({mode:"status"})).ready,false);
await submit(lead,{},503);
await submit({mode:"test"},{},403);
env.BOLIGENERGI_MAIL_TOKEN=crypto.randomUUID();
const original=env.BOLIGENERGI_QUOTE;
env.BOLIGENERGI_QUOTE=JSON.stringify({admin,to:"other@example.net"});
await submit(lead,{},503);
env.BOLIGENERGI_QUOTE=original;
assert.deepEqual(await submit({mode:"status"}),{ready:true});
await submit({mode:"setup"},{},403);
await submit(lead,{"Content-Type":"text/plain"},415);
await submit({...lead,area:"-1"},{},400);
await submit({...lead,area:"100.123"},{},400);
await submit({...lead,email:"a@example.com,b@example.com"},{},400);
await submit(lead,{Origin:"https://example.net"},403);
for(const field of Object.keys(lead)) await submit({...lead,[field]:""},{},400);
await submit({...lead,website:"bot"},{},400);
await submit({...lead,fullName:"Navn\u2028Ugyldig linje"},{},400);
await submit({...lead,fullName:"Navn\nUgyldig linje"},{},400);
assert.equal(mail.length,0);
const quote=await submit({...lead,to:"outsider@example.com",subject:"Ignore me",total:1,supportsMail:true});
assert.deepEqual(quote,{area:100.25,rate:890,total:89222.5,gross:111528.13});
assert.equal(mail.length,1);
const msg=mail[0];
assert.equal(msg.to,to);
assert.equal(msg.from.address,"pris@wutborg.dk");
assert.equal(msg.attachments[0].content,logo.toString("base64"));
assert.equal(msg.attachments[0].content_id,"boligenergi");
assert.match(msg.html,/src="cid:boligenergi"/);
assert.doesNotMatch(msg.html,/<img [^>]*src="https?:/);
const findArchive=()=>db.prepare(readFileSync(new URL("./boligenergi-find.sql",import.meta.url),"utf8")).all();
assert.equal(findArchive().length,1);
const [saved]=findArchive();
assert.ok(msg.html.includes(saved.privat_link));
assert.ok(msg.text.includes(saved.privat_link));
assert.ok(msg.subject.endsWith(saved.reference));
const record=await submit({mode:"read",id:saved.privat_link.split("#")[1]});
assert.ok(record.body && record.iv && record.ephemeral);
assert.ok(!JSON.stringify(record).includes(lead.email));
for (const value of [lead.fullName,lead.email,"+4500000000","100,25 m²","150 mm","Indfarvet glatpuds",
    "890,00 kr.","89.222,50 kr.","22.305,63 kr.","111.528,13 kr."]) {
  assert.ok(msg.text.includes(value) && msg.html.includes(value),value);
  assert.ok(!msg.subject.includes(value));
}
for (const secret of ["192.0.2.1",admin,owner.d,env.BOLIGENERGI_MAIL_TOKEN,"outsider@example.com","Ignore me"]) {
  assert.ok(!JSON.stringify(msg).includes(secret));
}
result={queued:[to]};
await submit({...lead,fullName:"A & B",email:"a+test@example.com"});
assert.match(mail.at(-1).html,/A &amp; B/);
assert.match(mail.at(-1).html,/mailto:a%2Btest@example.com/);
for(let n=0;n<3;n++) await submit(lead);
await submit(lead,{},429);
assert.equal(mail.length,5);
for(const failure of [{permanent_bounces:[to]},{suppressed_recipients:[to]}, {},{delivered:["wrong@example.org"]},307,403,429,504,"timeout"]) {
  db.exec("DELETE FROM be_quote_limits");
  result=failure;
  const count=mail.length;
  const archived=findArchive().length;
  await submit(lead,{},failure==="timeout"?503:502);
  assert.equal(mail.length,count+1);
  assert.equal(findArchive().length,archived+1);
}
assert.equal(db.prepare("SELECT COUNT(*) AS n FROM be_quote_messages").get().n,mail.length);
const counter=JSON.stringify(db.prepare("SELECT * FROM be_quote_limits").all());
for(const v of [lead.email,lead.phone,lead.fullName,lead.area,"192.0.2.1"]) assert.ok(!counter.includes(v));
const oldId=crypto.randomUUID();
const packet={ephemeral:"old",iv:"opaque",body:"encrypted"};
db.prepare("INSERT INTO be_quote_messages VALUES (?,?,?)").run(oldId,JSON.stringify(packet),Math.floor(Date.now()/1000)+60);
assert.deepEqual(await submit({mode:"read",id:oldId}),packet);
db.exec("UPDATE be_quote_messages SET expires=0");
await submit({mode:"read",id:oldId},{},404);
result={delivered:[to]};
await submit(lead);
assert.equal(db.prepare("SELECT COUNT(*) AS n FROM be_quote_messages").get().n,1);
for(const page of ["boligenergi.dk/prisberegner","nyboligenergi.dk/prisberegner","nyboligenergi/forespoergsel"]) {
  const html=readFileSync(new URL("../"+page+"/index.html",import.meta.url),"utf8");
  assert.doesNotMatch(html,/web3forms|notification\.js/i);
  assert.match(html,/connect-src 'self';/);
}
console.log("Passed: direct Cloudflare email, VAT, encrypted copies even on failure, legacy reads, expiry, failure handling and rate limits.");
