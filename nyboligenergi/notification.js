"use strict";

// Only called when the owner explicitly selected browser delivery. Never pass a form
// or a quote object to Web3Forms. The link needs the owner's separate private key.
async function sendQuoteNotification(accessKey, messageId, test=false) {
  if (!/^[\w-]{16,160}$/.test(accessKey) || !/^[0-9a-f-]{36}$/.test(messageId)) {
    return {delivery:"check-key"};
  }
  const subject = test ? "Test af prisberegner – Boligenergi" : "Ny prisforespørgsel – Boligenergi";
  const instructions = test
    ? "Test med fiktive data. Åbn linket med din personlige nøglefil for at aktivere prisberegneren."
    : "Der er kommet en ny forespørgsel om facadeisolering. Åbn linket på Wutborg med din personlige nøglefil inden 30 dage.";
  const message = instructions+"\n\nhttps://wutborg.dk/nyboligenergi.dk/forespoergsel/#"+messageId;
  try {
    const response=await fetch("https://api.web3forms.com/submit", {
      method:"POST", credentials:"omit", redirect:"error", referrerPolicy:"origin",
      headers:{"Content-Type":"application/json","Accept":"application/json"},
      signal:AbortSignal.timeout(45000),
      body:JSON.stringify({access_key:accessKey, from_name:"Boligenergi", subject, message})
    });
    if (response.status===429) {
      const now=Math.ceil(Date.now()/1000);
      const header=response.headers.get("Retry-After") || "";
      const delay=/^\d+$/.test(header) ? Number(header) : Math.ceil(Date.parse(header)/1000)-now;
      return {delivery:"limited",retry:now+(Number.isSafeInteger(delay) && delay>0 ? delay : 600)};
    }
    const result=await response.json().catch(()=>null);
    if (response.ok && result?.success===true) return {delivery:"accepted"};
    if ([400,401,403,422].includes(response.status)) return {delivery:"check-key"};
    return {delivery:"failed"};
  } catch {
    return {delivery:"unconfirmed"};
  }
}
