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

const setup = document.querySelector("#setup");
const access = document.querySelector("#access");
const send = document.querySelector("#send-test");
const fileLabel = document.querySelector("#file-label");

async function api(mode, receipt, accessKey) {
  const result = await fetch("/nyboligenergi.dk/prisforespoergsel", {
    method:"POST", headers:{"Content-Type":"application/json"}, credentials:"omit",
    body:JSON.stringify({mode,id,receipt,accessKey}), redirect:"error", signal:AbortSignal.timeout(mode==="setup" ? 70000 : 15000)
  });
  if (mode==="setup" && result.status===429) return {delivery:"too-many"};
  if (mode==="setup" && result.status===503) {
    const status=await api("status");
    if (status.retry) return status;
  }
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
  access.value="";
  fileLabel.textContent="Vælg nøglefil";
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
if (id==="test") {
  unlock.querySelector("h2").textContent="Aktivér prisberegneren";
  unlock.querySelector("p").textContent="Når du modtager testen på din administratoradresse, skal du åbne linket i mailen og vælge din nøglefil igen.";
  setup.hidden=false;
  send.hidden=false;
} else if (!/^[0-9a-f-]{36}$/.test(id)) {
  unlock.hidden=true;
  statusLine.textContent="Brug hele linket i mailen, også delen efter #.";
}
let revision=0;
function limited(retry) {
  statusLine.textContent="Web3Forms har midlertidigt begrænset afsendelsen. Send en ny test efter "+new Date(retry*1000).toLocaleString("da-DK",{timeZone:"Europe/Copenhagen"})+" dansk tid.";
}
keyInput.addEventListener("change",()=>{
  if (id!=="test") return openRequest();
  fileLabel.textContent=keyInput.files.length ? "Fil valgt · Skift fil" : "Vælg nøglefil";
  statusLine.textContent="";
});
send.addEventListener("click",openRequest);
async function openRequest(){
  const file=keyInput.files[0];
  const accessKey=id==="test" ? access.value.trim() : undefined;
  if (id==="test" && !/^[a-zA-Z0-9_-]{16,160}$/.test(accessKey)) {
    statusLine.textContent="Indsæt formularens Access Key fra Web3Forms i det første felt.";
    access.focus();
    return;
  }
  if (!file) {
    statusLine.textContent="Vælg først din personlige nøglefil.";
    return;
  }
  access.disabled=true;
  send.disabled=true;
  const session=++revision;
  keyInput.disabled=true;
  statusLine.textContent=id==="test" ? "Kontrollerer din nøgle …" : "Åbner …";
  let error="Forespørgslen er udløbet eller kan ikke hentes. Kontrollér linket, og prøv igen.";
  try {
    if (id==="test") {
      const status=await api("status");
      if (status.retry) return limited(status.retry);
      if (status.ready) {
        statusLine.textContent="Prisberegneren er allerede aktiv.";
        unlock.hidden=true;
        return;
      }
    }
    const packet=await api(id==="test" ? "challenge" : "read");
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
    if (id==="test") {
      statusLine.textContent="Din nøglefil virker. Venter på svar fra Web3Forms …";
      error="Wutborg kunne ikke bekræfte afsendelsen. Kontrollér forbindelsen, og prøv igen.";
      const {delivery,retry}=await api("setup",data.challenge,accessKey);
      if (session!==revision) return;
      if (retry) return limited(retry);
      if (delivery==="accepted") {
        statusLine.textContent="Web3Forms har modtaget testen. Åbn linket i den nyeste testmail på din administratoradresse, og vælg nøglefilen igen. Tjek også uønsket mail.";
        access.value="";
        keyInput.value="";
        unlock.hidden=true;
      } else if (delivery==="check-key") {
        statusLine.textContent="Web3Forms afviste testen. Kontrollér din Access Key og formularens indstillinger hos Web3Forms.";
      } else if (delivery==="too-many") {
        statusLine.textContent="Vent ti minutter, før du sender en ny test.";
      } else {
        statusLine.textContent="Web3Forms kunne ikke bekræfte testen. Prisberegneren er stadig lukket. Prøv igen senere.";
      }
      return;
    }
    if(data.receipt) {
      error="Testen kan ikke aktivere beregneren. Brug linket i den nyeste testmail fra Web3Forms.";
      if (!(await api("confirm",data.receipt)).ready) throw new Error();
      if (session!==revision) return;
      statusLine.textContent="Mail og nøgle er bekræftet. Prisberegneren er aktiv. Oplysningerne nedenfor er testdata.";
    } else statusLine.textContent="";
    display(data);
  } catch {
    if(session===revision) statusLine.textContent=error;
  } finally {
    keyInput.disabled=false;
    send.disabled=false;
    access.disabled=false;
    if (id!=="test") keyInput.value="";
  }
}
document.querySelector("#lock").onclick=lock;
window.addEventListener("pagehide",()=>{revision++;lock();});
window.addEventListener("hashchange",()=>location.reload());
