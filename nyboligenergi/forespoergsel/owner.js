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

async function api(mode, receipt) {
  const result = await fetch("/nyboligenergi.dk/prisforespoergsel", {
    method:"POST", headers:{"Content-Type":"application/json"}, credentials:"omit",
    body:JSON.stringify({mode,id,receipt}), redirect:"error", signal:AbortSignal.timeout(mode==="resend" ? 70000 : 15000)
  });
  if (mode==="resend" && result.status===429) return {delivery:"too-many"};
  if (mode==="resend" && result.status===503) {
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
  unlock.querySelector("p").textContent="Vælg din nøglefil for at sende en testmail. Hvis du først får en aktiveringsmail fra FormSubmit, skal du klikke på »Activate Form« og derefter vælge nøglefilen her igen. Filen bliver i din browser.";
} else if (!/^[0-9a-f-]{36}$/.test(id)) {
  unlock.hidden=true;
  statusLine.textContent="Brug hele linket i mailen, også delen efter #.";
}
let revision=0;
function limited(retry) {
  statusLine.textContent="FormSubmit har midlertidigt begrænset afsendelsen. Vælg nøglefilen igen efter "+new Date(retry*1000).toLocaleString("da-DK",{timeZone:"Europe/Copenhagen"})+" dansk tid.";
}
keyInput.addEventListener("change",async()=>{
  const file=keyInput.files[0];
  if (!file) return;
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
    if(file.size>2048) throw new Error();
    const privateKey=await crypto.subtle.importKey("jwk",JSON.parse(await file.text()),algo,false,["deriveKey"]);
    const publicKey=await crypto.subtle.importKey("raw",decode(packet.ephemeral),algo,false,[]);
    const key=await crypto.subtle.deriveKey({name:"ECDH",public:publicKey},privateKey,{name:"AES-GCM",length:256},false,["decrypt"]);
    const decrypted=await crypto.subtle.decrypt(
      {name:"AES-GCM",iv:decode(packet.iv),additionalData:new TextEncoder().encode(id)},key,decode(packet.body));
    const data=JSON.parse(new TextDecoder().decode(decrypted));
    if (session!==revision) return;
    if (id==="test") {
      statusLine.textContent="Nøglen er godkendt. Venter på svar fra FormSubmit. Det kan tage op til et minut.";
      error="Nøglen er godkendt. Forbindelsen til Wutborg blev afbrudt. Se efter mailen i din indbakke og i uønsket mail, før du sender en ny test.";
      const {delivery,retry}=await api("resend",data.challenge);
      if (session!==revision) return;
      if (retry) return limited(retry);
      if (delivery==="accepted") {
        statusLine.textContent="FormSubmit har modtaget testen. Åbn linket i testmailen med din nøglefil for at starte prisberegneren.";
      } else if (delivery==="activation") {
        statusLine.textContent="Tjek indbakken og uønsket mail. Klik på aktiveringslinket fra FormSubmit, og vælg derefter filen igen.";
      } else if (delivery==="timeout" || delivery==="unconfirmed") {
        statusLine.textContent="Nøglen er godkendt. FormSubmit har ikke bekræftet afsendelsen. Tjek indbakken og uønsket mail. Hvis mailen mangler, er aktiveringen stadig afventende.";
      } else if (delivery==="too-many") {
        statusLine.textContent="Der er foretaget flere forsøg på kort tid. Vent ti minutter, før du sender en ny test.";
      } else {
        statusLine.textContent="Nøglen er godkendt. FormSubmit afviste afsendelsen. Prisberegneren er fortsat lukket.";
      }
      return;
    }
    if(data.receipt) {
      error="Nøglen virker, men aktiveringen kunne ikke bekræftes. Prøv igen.";
      if (!(await api("confirm",data.receipt)).ready) throw new Error();
      if (session!==revision) return;
      statusLine.textContent="Mail og nøgle er bekræftet. Prisberegneren er aktiv. Oplysningerne nedenfor er testdata.";
    } else statusLine.textContent="";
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
