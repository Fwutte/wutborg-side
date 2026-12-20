"use strict";

const id = location.hash.slice(1);
const statusLine = document.querySelector("#status");
const keyInput = document.querySelector("#key");
const details = document.querySelector("#details");
const unlock = document.querySelector("#unlock");
const rows = details.querySelector("dl");
const customer = document.querySelector("#customer");
const decode = s => Uint8Array.from(atob(s), c=>c.charCodeAt(0));
const number = new Intl.NumberFormat("da-DK",{maximumFractionDigits:2});
const money = v => number.format(v)+" kr.";
const algo = {name:"ECDH",namedCurve:"P-256"};

async function readArchive() {
  const result = await fetch("/nyboligenergi.dk/prisforespoergsel", {
    method:"POST", headers:{"Content-Type":"application/json"}, credentials:"omit",
    body:JSON.stringify({mode:"read",id}), redirect:"error", signal:AbortSignal.timeout(15000)
  });
  if (!result.ok) throw new Error("Request unavailable");
  return result.json();
}
function row(title,value,scheme) {
  const dt = document.createElement("dt");
  dt.textContent = title;
  const dd = document.createElement("dd");
  if (scheme) {
    const link = document.createElement("a");
    link.href=scheme+value;
    link.textContent=value;
    dd.append(link);
  } else dd.textContent=value;
  rows.append(dt,dd);
}
function lock() {
  rows.replaceChildren();
  customer.textContent="";
  statusLine.textContent="";
  keyInput.value="";
  details.hidden=true;
  unlock.hidden=false;
}
function display(data) {
  const {quote} = data;
  customer.textContent=data.fullName;
  row("Modtaget", new Date(data.created).toLocaleString("da-DK",{timeZone:"Europe/Copenhagen"}));
  row("E-mail",data.email,"mailto:");
  row("Telefon",data.phone,"tel:");
  row("Facadeisolering",data.mm+" mm");
  row("Slutpuds",data.finish);
  row("Areal",number.format(quote.area)+" m²");
  row("Pris pr. m² ekskl. moms",money(quote.rate));
  row("Pris ekskl. moms",money(quote.total));
  row("Pris inkl. moms",money(quote.gross));
  details.hidden=false;
  unlock.hidden=true;
}
if (!/^[0-9a-f-]{36}$/.test(id)) {
  unlock.hidden=true;
  statusLine.textContent="Brug hele linket i den oprindelige mail for at åbne en tidligere forespørgsel.";
}
let revision=0;
keyInput.addEventListener("change", async () => {
  const file=keyInput.files[0];
  if (!file) return;
  const session=++revision;
  keyInput.disabled=true;
  statusLine.textContent="Åbner …";
  let error="Forespørgslen er udløbet eller kan ikke hentes. Kontrollér linket, og prøv igen.";
  try {
    const packet=await readArchive();
    error="Nøglen passer ikke til denne forespørgsel. Vælg din originale nøglefil.";
    if (session!==revision) return;
    if(file.size>2048) throw new Error();
    const privateKey=await crypto.subtle.importKey("jwk",JSON.parse(await file.text()),algo,false,["deriveKey"]);
    const publicKey=await crypto.subtle.importKey("raw",decode(packet.ephemeral),algo,false,[]);
    const key=await crypto.subtle.deriveKey({name:"ECDH",public:publicKey},privateKey,{name:"AES-GCM",length:256},false,["decrypt"]);
    const decrypted=await crypto.subtle.decrypt(
      {name:"AES-GCM",iv:decode(packet.iv),additionalData:new TextEncoder().encode(id)},key,decode(packet.body));
    const data=JSON.parse(new TextDecoder().decode(decrypted));
    if (session!==revision) return;
    statusLine.textContent="";
    display(data);
  } catch {
    if(session===revision) statusLine.textContent=error;
  } finally {
    keyInput.disabled=false;
    keyInput.value="";
  }
});
document.querySelector("#lock").onclick=lock;
window.addEventListener("pagehide",()=>{revision++;lock();});
window.addEventListener("hashchange",()=>location.reload());
