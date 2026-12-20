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
const findArchive=()=>db.prepare(readFileSync(new URL("./boligenergi-find.sql",import.meta.url),"utf8")).all();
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
for (const path of ["boligenergi.dk/prisberegner","nyboligenergi.dk/prisberegner",
  "boligenergi.dk/cookies-og-persondatapolitik","nyboligenergi.dk/privatliv"]) {
  const html=readFileSync(new URL("../"+path+"/index.html",import.meta.url),"utf8");
  assert.match(html,/12 måneder/);
}
const admin=crypto.randomUUID();
const env={DB,BOLIGENERGI_QUOTE:JSON.stringify({to:"admin@example.com",admin,pub})};
const mail=[];
let accepted=true;
globalThis.fetch=async (url,options)=>{
  mail.push({url,options});
  return Response.json({success:accepted});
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
async function decrypt(packet,id,privateJwk=owner) {
  const algo={name:"ECDH",namedCurve:"P-256"};
  const privateKey=await crypto.subtle.importKey("jwk",privateJwk,algo,false,["deriveKey"]);
  const publicKey=await crypto.subtle.importKey("raw",Buffer.from(packet.ephemeral,"base64"),algo,false,[]);
  const key=await crypto.subtle.deriveKey({name:"ECDH",public:publicKey},privateKey,{name:"AES-GCM",length:256},false,["decrypt"]);
  const data=await crypto.subtle.decrypt({name:"AES-GCM",iv:Buffer.from(packet.iv,"base64"),additionalData:Buffer.from(id)},key,Buffer.from(packet.body,"base64"));
  return JSON.parse(new TextDecoder().decode(data));
}
function readId(){
  const {url,options}=mail.at(-1);
  assert.equal(url,"https://api.web3forms.com/submit");
  assert.equal(options.redirect,"manual");
  const fields=JSON.parse(options.body);
  assert.deepEqual(Object.keys(fields).sort(),["access_key","from_name","message","subject"]);
  assert.equal(fields.access_key,accessKey);
  const link=new URL(fields.message.split("\n").at(-1));
  assert.equal(link.origin+link.pathname,origin+"/nyboligenergi.dk/forespoergsel/");
  return link.hash.slice(1);
}
const accessKey=crypto.randomUUID();
const lead={fullName:"Prøve Eksemplar",email:"sample@example.org",phone:"+45 00000000",area:"100.25",mm:"150",finish:"glat"};
assert.equal((await submit({mode:"status"})).ready,false);
await submit(lead,{},503);
await submit({mode:"test"},{},403);
await submit({mode:"setup",accessKey,receipt:"invalid"},{},403);
assert.equal(mail.length,0);
const {challenge}=await decrypt(await submit({mode:"challenge"}),"test");
const setup={mode:"setup",receipt:challenge,accessKey};
assert.equal((await submit({...setup,accessKey:"bad"})).delivery,"check-key");
assert.equal((await submit(setup)).delivery,"accepted");
const oldId=readId();
const previous=await decrypt(await submit({mode:"read",id:oldId}),oldId);
assert.equal((await submit(setup)).delivery,"accepted");
assert.ok(!db.prepare("SELECT wrapped FROM be_quote_web3forms").get().wrapped.includes(accessKey));
await submit({mode:"confirm",id:oldId,receipt:previous.receipt},{},409);
await submit(lead,{},503);
const id=readId();
const packet=await submit({mode:"read",id});
const wrong=generateKeyPairSync("ec",{namedCurve:"prime256v1"}).privateKey.export({format:"jwk"});
await assert.rejects(decrypt(packet,id,wrong));
await assert.rejects(decrypt(packet,crypto.randomUUID()));
const test=await decrypt(packet,id);
assert.ok(!JSON.stringify(mail).includes(test.receipt));
assert.ok(JSON.parse(mail.at(-1).options.body).message.includes("TEST · Fiktiv prisforespørgsel"));
await submit({mode:"confirm",id,receipt:"forged"},{},403);
await submit({mode:"confirm",id,receipt:test.receipt});
assert.equal((await submit({mode:"status"})).ready,true);
await submit(setup,{},403);
await submit({...lead,accessKey:crypto.randomUUID()},{},403);
await submit({...lead,channel:"browser"},{},403);
await submit(lead,{Origin:"https://example.net"},403);
for(const field of Object.keys(lead)) await submit({...lead,[field]:""},{},400);
await submit({...lead,website:"bot"},{},400);
await submit({...lead,fullName:"Navn\u2028Ugyldig linje"},{},400);
await submit({...lead,fullName:"Navn\nUgyldig linje"},{},400);
assert.equal(mail.length,2);
assert.deepEqual(findArchive(),[]); // no activation tests in the lookup

const quote=await submit({...lead,supportsMail:true});
assert.deepEqual(quote,{area:100.25,rate:890,total:89222.5,gross:111528.13});
const leadId=readId();
const sealed=await submit({mode:"read",id:leadId});
const decoded=await decrypt(sealed,leadId);
assert.equal(decoded.email,lead.email);
assert.deepEqual(decoded.quote,quote);
function checkMessage(text,id) {
  for (const value of [lead.fullName, lead.email, "+4500000000", "100,25 m²", "150 mm",
       "Indfarvet glatpuds", "890,00 kr.", "89.222,50 kr.", "22.305,63 kr.", "111.528,13 kr."]) {
    assert.ok(text.includes(value),"Missing mail detail "+value);
  }
  assert.match(text,/Modtaget .+ dansk tid/);
  assert.ok(text.endsWith(origin+"/nyboligenergi.dk/forespoergsel/#"+id));
  for (const secret of ["192.0.2.1",admin,owner.d,accessKey,test.receipt]) assert.ok(!text.includes(secret));
}
const notice=JSON.parse(mail.at(-1).options.body);
checkMessage(notice.message,leadId);
const [saved]=findArchive();
assert.ok(notice.subject.endsWith(saved.reference));
assert.ok(notice.message.includes(saved.reference));
assert.equal(saved.privat_link,origin+"/nyboligenergi.dk/forespoergsel/#"+leadId);
assert.ok(!JSON.stringify(saved).includes(lead.email));
assert.ok(!JSON.stringify(saved).includes(lead.fullName));
for (const value of [lead.fullName,lead.email,"4500000000",lead.area,"192.0.2.1",admin,owner.d]) {
  assert.ok(!JSON.stringify([notice.subject,sealed]).includes(value));
}
accepted=false;
await submit(lead,{},502);
const failedId=readId();
assert.equal(findArchive().length,2);
assert.equal((await decrypt(await submit({mode:"read",id:failedId}),failedId)).phone,"+4500000000");
for(let n=0;n<3;n++) await submit(lead,{},502);
await submit(lead,{},429);
db.exec("UPDATE be_quote_messages SET expires=0");
await submit({mode:"read",id:leadId},{},404);
assert.deepEqual(findArchive(),[]);
db.exec("DELETE FROM be_quote_web3forms;DELETE FROM be_quote_limits");
for(const failure of [504,524,"TimeoutError","AbortError"]) {
  globalThis.fetch=async ()=>{
    if(typeof failure==="number") return new Response("",{status:failure});
    throw new DOMException("Test timeout",failure);
  };
  assert.equal((await submit(setup)).delivery,"timeout");
}
let attempts=0;
globalThis.fetch=async ()=>{
  attempts++;
  return Response.json({success:false},{status:429,headers:{"Retry-After":"120"}});
};
const limited=await submit(setup);
assert.equal(limited.delivery,"limited");
assert.ok(limited.retry>Math.floor(Date.now()/1000)+115);
assert.deepEqual(await submit({mode:"status"}),{ready:false,retry:limited.retry});
await submit(lead,{},503);
assert.equal(attempts,1);
// Browser mode is an explicit owner choice, never selected by an anonymous customer.
db.exec("DELETE FROM be_quote_limits");
const fresh=await decrypt(await submit({mode:"challenge"}),"test");
const browserSetup={mode:"setup",accessKey,receipt:fresh.challenge,channel:"browser"};
const pending=await submit(browserSetup);
assert.equal(pending.delivery,"browser");
assert.equal((await submit({mode:"status"})).ready,false);
await submit({...lead,supportsMail:true},{},503);
const verified=await decrypt(await submit({mode:"read",id:pending.id}),pending.id);
await submit({mode:"confirm",id:pending.id,receipt:verified.receipt});
await submit(lead,{},409);
const browserQuote=await submit({...lead,supportsMail:true});
assert.equal(browserQuote.notification.accessKey,accessKey);
assert.deepEqual(browserQuote.quote,quote);
assert.equal(attempts,1);
checkMessage(browserQuote.notification.text,browserQuote.notification.id);
assert.ok(!pending.text.includes(verified.receipt));
assert.ok(!db.prepare("SELECT wrapped FROM be_quote_web3forms").get().wrapped.includes(accessKey));
const browserId=browserQuote.notification.id;
assert.equal((await decrypt(await submit({mode:"read",id:browserId}),browserId)).email,lead.email);
console.log("Passed: activation, owner key, validation, pricing, encrypted storage, notification privacy, failed delivery, rate limits and expiry.");
