// Server only. No tracking, remote images, personal data in the subject, or browser credentials.
const endpoint = "https://api.cloudflare.com/client/v4/accounts/98a6d302d1e0fdbc93ac71aeb0d6606c/email/sending/send";
const logoPath = "https://wutborg.dk/boligenergi/media/2023/08/logo-boligenergi.png";
const currency = new Intl.NumberFormat("da-DK", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const money = value => currency.format(value) + " kr.";
const escape = text => String(text).replaceAll("&", "&amp;").replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");

export function buildMail(to, details, logo, archive) {
  const { fullName, phone, email, mm, finish, quote } = details;
  const time = new Intl.DateTimeFormat("da-DK", {
    dateStyle: "long", timeStyle: "short", timeZone: "Europe/Copenhagen"
  }).format(new Date(details.created));
  const vat = (Math.round(quote.gross * 100) - Math.round(quote.total * 100)) / 100;
  const rows = [
    ["Navn", fullName], ["Telefon", phone], ["E-mail", email],
    ["Facadeareal", quote.area.toLocaleString("da-DK") + " m²"],
    ["Facadeisolering", mm + " mm"], ["Slutpuds", finish],
    ["Pris pr. m² ekskl. moms", money(quote.rate)],
    ["I alt ekskl. moms", money(quote.total)], ["Moms (25 %)", money(vat)],
    ["I alt inkl. moms", money(quote.gross)]
  ];
  const subject = "TEST · Boligenergi · Prisforespørgsel · " + archive.reference;
  const text = ["Boligenergi", subject, time, "", ...rows.map(([k,v]) => k + " · " + v), "", "Krypteret kopi til "+archive.expiry, archive.url].join("\n");
  const table = list => list.map(([k,v]) =>
    `<tr><th align="left" style="padding:9px 10px 9px 0;border-bottom:1px solid #e8dfd9;font-weight:400;color:#574f49;width:42%">${k}</th><td align="right" style="padding:9px 0;border-bottom:1px solid #e8dfd9;overflow-wrap:anywhere;word-break:break-word">${escape(v)}</td></tr>`).join("");
  const button = (label,url) => `<a href="${escape(url)}" style="display:inline-block;background:#9b3319;color:white;font-size:15px;font-weight:bold;padding:11px 15px;margin:6px 6px 0 0;text-decoration:none;border-radius:4px">${label}</a>`;
  const html = `<!doctype html><html lang="da"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
<body style="margin:0;background:#f6f2ee;color:#292522;font:16px/1.45 Arial,sans-serif">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" style="padding:16px 8px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#fff;border-top:5px solid #9b3319"><tr><td style="padding:24px 20px" align="left">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr>
<td><img src="cid:boligenergi" alt="Boligenergi" width="138" style="display:block"></td>
<td align="right" style="font-size:13px;font-weight:bold;color:#9b3319">${archive.reference}</td>
</tr></table>
<h1 style="font-size:23px;line-height:1.2;margin:24px 0 4px">Test af prisberegneren</h1>
<p style="color:#635b55;font-size:14px;margin:0 0 18px">Facadeisolering · ${time}</p>
<table width="100%" cellspacing="0" cellpadding="0" style="font-size:15px;table-layout:fixed">${table(rows.slice(0,3))}</table>
<p style="margin:10px 0 24px">${button("Ring til kunden","tel:"+phone)}${button("Skriv til kunden","mailto:"+encodeURIComponent(email).replace("%40","@"))}</p>
<h2 style="font-size:18px;margin:0">Vejledende prisoverslag</h2>
<table width="100%" cellspacing="0" cellpadding="0" style="font-size:15px;table-layout:fixed">${table(rows.slice(3,-1))}</table>
<div style="padding:16px;background:#f9eee9;color:#7a2915;text-align:right;font-size:14px">I alt inkl. moms<br><strong style="font-size:24px">${money(quote.gross)}</strong></div>
<p style="margin:22px 0 0;color:#635b55;font-size:13px;line-height:1.55">
<a href="${escape(archive.url)}" style="color:#922f17;font-weight:bold">Åbn krypteret kopi</a><br>Brug din nøglefil inden ${archive.expiry} dansk tid.</p>
</td></tr></table></td></tr></table></body></html>`;
  return {
    from: {address:"pris@wutborg.dk", name:"Boligenergi"}, to, subject, text, html,
    attachments: [{filename:"boligenergi.png", type:"image/png", disposition:"inline",
      content_id:"boligenergi", content:btoa(String.fromCharCode(...new Uint8Array(logo)))}]
  };
}

export async function sendMail(env, to, details, archive) {
  let reason='assets';
  try {
  const image = await env.ASSETS.fetch(logoPath);
  if (!image.ok || !image.headers.get("content-type")?.startsWith("image/png")) return false;
  const logo = await image.arrayBuffer();
  if (!logo.byteLength || logo.byteLength > 32768) return false;
  reason='layout';
  const body=JSON.stringify(buildMail(to, details, logo, archive));
  reason='connection';
  const response = await fetch(endpoint, {
    method:"POST", redirect:"manual", signal:AbortSignal.timeout(45000),
    headers:{"Content-Type":"application/json", Authorization:"Bearer " + env.BOLIGENERGI_MAIL_TOKEN},
    body
  });
  reason='response';
  const data = await response.json().catch(()=>({}));
  const includes = list => Array.isArray(list) && list.some(address => typeof address==="string" && address.toLowerCase()===to.toLowerCase());
  return {status:response.status, success:data.success===true, codes:(data.errors||[]).map(e=>Number(e.code)),
    delivered:includes(data.result?.delivered), queued:includes(data.result?.queued),
    rejected:includes(data.result?.permanent_bounces) || includes(data.result?.suppressed_recipients)};
  } catch { return {reason}; }
}
