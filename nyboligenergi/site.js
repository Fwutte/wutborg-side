"use strict";

const select = selector => document.querySelector(selector);
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const menu = select(".menu");
const nav = select("#nav");
const services = select("#services");

function toggleMenu(show) {
  nav.classList.toggle("active", show);
  menu.setAttribute("aria-expanded", String(show));
  menu.setAttribute("aria-label", show ? "Luk menu" : "Menu");
  if (show) services.querySelector("summary").focus();
  else services.open = false;
}
menu.addEventListener("click", () => toggleMenu(!nav.classList.contains("active")));
document.addEventListener("click", event => {
  if (!event.target.closest("#services")) services.open = false;
  if (!event.target.closest("#nav,.menu")) toggleMenu(false);
});
document.addEventListener("keydown", event => {
  if (event.key !== "Escape") return;
  if (services.open) {
    services.open = false;
    services.querySelector("summary").focus();
  } else if (nav.classList.contains("active")) {
    toggleMenu(false);
    menu.focus();
  }
});
matchMedia("(max-width:1020px)").addEventListener("change", () => toggleMenu(false));
document.addEventListener("focusin", event => {
  if (!event.target.closest("#services")) services.open = false;
  if (!event.target.closest("#nav,.menu")) toggleMenu(false);
});

function onSwipe(el, change) {
  let start;
  el.addEventListener("touchstart", event => {
    start = event.touches.length === 1 ? event.touches[0] : null;
  }, {passive:true});
  el.addEventListener("touchend", event => {
    if (!start) return;
    const touch = event.changedTouches[0];
    const x = touch.clientX - start.clientX;
    if (Math.abs(x)>55 && Math.abs(x)>1.5*Math.abs(touch.clientY-start.clientY)) change(x<0 ? 1 : -1);
    start = null;
  });
}
if (select(".hero")) {
  let active = 0;
  const slides = [...document.querySelectorAll(".slide")];
  const change = step => {
    active = (active + step + slides.length) % slides.length;
    slides.forEach((slide, i) => {slide.hidden = i !== active;});
    select(".counter span").textContent = String(active+1).padStart(2, "0");
    select(".counter i").style.setProperty("--offset", active*100 + "%");
  };
  document.querySelectorAll(".controls button").forEach((button, i) => {
    button.addEventListener("click", () => change(i===0 ? -1 : 1));
  });
  onSwipe(select(".hero"), change);
  const range = select(".comparison input");
  range.addEventListener("input", () => {
    range.parentElement.style.setProperty("--pos", range.value + "%");
  });

  // Preserve exactly one visible service photograph, even without exclusive details support.
  const items = [...document.querySelectorAll(".service")];
  for (const item of items) {
    item.querySelector("summary").addEventListener("click", event => {
      event.preventDefault();
      for (const other of items) other.open = other === item;
      if (matchMedia("(max-width:760px)").matches) {
        select(".service-list").scrollIntoView({block:"start"});
      }
    });
  }

  const clip = select(".film-band video");
  const motion = select(".motion");
  let enabled = !reducedMotion.matches;
  let visible = false;
  const syncMotion = () => {
    if (visible && enabled) clip.play().catch(() => { enabled=false; syncMotion(); });
    else clip.pause();
    motion.setAttribute("aria-label", enabled ? "Sæt baggrundsfilm på pause" : "Afspil baggrundsfilm");
    motion.textContent = enabled ? "Ⅱ" : "▶";
  };
  motion.addEventListener("click", () => { enabled = !enabled; syncMotion(); });
  reducedMotion.addEventListener("change", () => { enabled = !reducedMotion.matches; syncMotion(); });
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; syncMotion(); }).observe(clip);
}

const viewer = select("#viewer");
const screenArea = select(".screen");
const galleryNav = select(".viewer-nav");
let collection = [];
let index = 0;
function advance(step) {
  if (!collection.length) return;
  index = (index + step + collection.length) % collection.length;
  const a = collection[index];
  const image = new Image();
  image.src = a.href;
  image.alt = a.querySelector("img").alt || "";
  const caption = a.parentElement.querySelector("figcaption")?.textContent || image.alt;
  galleryNav.querySelector("span").textContent = [caption, (index+1) + " / " + collection.length].filter(Boolean).join("  ·  ");
  screenArea.replaceChildren(image);
}
document.querySelectorAll(".zoom").forEach(a => {
  a.addEventListener("click", event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    const group = a.closest(".case,.gallery");
    collection = group ? [...group.querySelectorAll(".zoom")] : [a];
    index = collection.indexOf(a);
    advance(0);
    galleryNav.hidden = collection.length<2;
    viewer.showModal();
  });
});
select(".prev").onclick = () => advance(-1);
select(".next").onclick = () => advance(1);
select(".dismiss").onclick = () => viewer.close();
viewer.addEventListener("click", event => { if (event.target === viewer) viewer.close(); });
viewer.addEventListener("close", () => {
  collection = [];
  screenArea.querySelector("video")?.pause();
  screenArea.replaceChildren();
});
viewer.addEventListener("keydown", event => {
  if (event.key==="ArrowLeft") advance(-1);
  if (event.key==="ArrowRight") advance(1);
});
onSwipe(screenArea, advance);
for (const button of document.querySelectorAll("[data-film]")) {
  button.onclick = () => {
    const video = document.createElement("video");
    video.controls = true;
    video.playsInline = true;
    video.src = button.dataset.film;
    video.setAttribute("aria-label",button.textContent);
    screenArea.replaceChildren(video);
    galleryNav.hidden = true;
    viewer.showModal();
    video.play().catch(() => {});
  };
}
const town = select("#town");
if (town) {
  const filter = () => {
    for (const project of document.querySelectorAll(".case")) {
      project.hidden = town.value!=="" && project.dataset.group!==town.value;
    }
  };
  town.addEventListener("change", filter);
  filter();
}

const estimate = select("#estimate");
if (estimate) {
  const panel = select("#request-panel");
  const result = select("#quote-result");
  const send = estimate.querySelector('[type="submit"]');
  const status = estimate.querySelector(".request-status");
  const fields = [...estimate.querySelectorAll(".project-fields, .contact-fields")];
  const amount = new Intl.NumberFormat("da-DK", { maximumFractionDigits: 2 });
  const price = total => amount.format(total) + " kr.";
  const name = select("#full-name");
  const email = select("#customer-email");
  const phone = select("#customer-phone");

  function validate() {
    name.setCustomValidity(name.value.trim().length < 2 || !/\p{L}/u.test(name.value)
      ? "Skriv dit navn." : "");
    email.setCustomValidity(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value)
      ? "" : "Skriv en gyldig e-mailadresse.");
    phone.setCustomValidity(/^\+?\d{8,15}$/.test(phone.value.replace(/[\s().-]/g, ""))
      ? "" : "Skriv et telefonnummer med mindst otte cifre.");
  }

  function edit() {
    result.hidden = true;
    panel.hidden = false;
    send.disabled = false;
    status.textContent = "";
  }
  const pending = select("#pending");
  let retryAfter=0;
  fetch("/nyboligenergi.dk/prisforespoergsel", {
    method:"POST", headers:{"Content-Type":"application/json"}, credentials:"omit",
    body:JSON.stringify({mode:"status"}), redirect:"error", signal:AbortSignal.timeout(10000)
  }).then(response => response.ok && response.json()).then(data => {
    if (data.ready === true) {
      pending.hidden = true;
      edit();
    }
  }).catch(() => { /* Keep the telephone option visible. */ });
  estimate.addEventListener("input", () => { if (pending.hidden) { edit(); validate(); } });
  select("#edit-request").addEventListener("click", () => { edit(); select("#area").focus(); });
  estimate.addEventListener("submit", async event => {
    event.preventDefault();
    if (send.disabled) return;
    if (Date.now()<retryAfter) {
      status.textContent="Afsendelsen er midlertidigt begrænset. Prøv senere, eller ring på 40 93 53 00.";
      return;
    }
    validate();
    if (!estimate.reportValidity()) return;
    const data = Object.fromEntries(new FormData(estimate));
    send.disabled = true;
    fields.forEach(field => field.disabled = true);
    status.textContent = "Sender din forespørgsel …";
    const delay = setTimeout(() => {
      status.textContent = "Vi venter stadig på en bekræftelse. Lad siden stå åben et øjeblik.";
    }, 8000);
    try {
      const response = await fetch("/nyboligenergi.dk/prisforespoergsel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "omit",
        redirect: "error",
        body: JSON.stringify({...data,supportsMail:typeof sendQuoteNotification==="function"}),
        signal: AbortSignal.timeout(70000)
      });
      if (!response.ok) {
        if (response.status === 429) status.textContent = "Der er sendt flere forespørgsler på kort tid. Prøv igen senere, eller ring på 40 93 53 00.";
        else if (response.status === 400) status.textContent = "Kontrollér dine oplysninger og prøv igen.";
        else throw new Error();
        return;
      }
      const request = await response.json();
      if (request.notification) {
        const {accessKey,id,text}=request.notification;
        const result=await sendQuoteNotification(accessKey,id,text);
        if (result.retry) {
          retryAfter=result.retry*1000;
          status.textContent="Afsendelsen er midlertidigt begrænset. Prøv senere, eller ring på 40 93 53 00.";
          return;
        }
        if (result.delivery!=="accepted") throw new Error();
      }
      const quote = request.notification ? request.quote : request;
      if (![quote.total, quote.area, quote.rate, quote.gross].every(Number.isFinite)) throw new Error();
      select(".estimate output").textContent = price(quote.total);
      select(".breakdown span").textContent = amount.format(quote.area) + " m²";
      select(".breakdown span+span").textContent = price(quote.rate) + " / m²";
      select(".vat strong").textContent = price(quote.gross);
      status.textContent = "";
      panel.hidden = true;
      result.hidden = false;
      result.focus({preventScroll:true});
      result.scrollIntoView({block:"nearest"});
    } catch {
      status.textContent = "Vi kunne ikke bekræfte din forespørgsel. Prøv igen om lidt, eller ring til os på 40 93 53 00.";
    } finally {
      clearTimeout(delay);
      fields.forEach(field => field.disabled = false);
      send.disabled = !result.hidden;
    }
  });
}
