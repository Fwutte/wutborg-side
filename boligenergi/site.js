const menu = document.querySelector("#main-nav-mobile");
const openButton = document.querySelector("#menu-open");
const closeButton = document.querySelector("#menu-close");
const topLink = document.querySelector("#to-top");

function toggleMenu(open) {
  menu.inert = !open;
  menu.classList.toggle("is-toggled", open);
  openButton.classList.toggle("is-hidden", open);
  openButton.setAttribute("aria-expanded", String(open));
  for (const sibling of document.body.children) {
    if (sibling !== menu && sibling !== topLink) sibling.inert = open;
  }
  updateTopLink();
  (open ? closeButton : openButton).focus({ preventScroll: true });
}

openButton.addEventListener("click", () => toggleMenu(true));
closeButton.addEventListener("click", () => toggleMenu(false));
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && !menu.inert) toggleMenu(false);
});
window.addEventListener("resize", () => {
  if (!menu.inert && !openButton.getClientRects().length) toggleMenu(false);
});

function updateTopLink() {
  const scrolled = window.scrollY > 50;
  const visible = scrolled && menu.inert;
  topLink.inert = !visible;
  topLink.classList.toggle("is-visible", visible);
}
window.addEventListener("scroll", updateTopLink, { passive: true });
updateTopLink();

// Never leave empty image columns if the media host is unreachable.
for (const image of document.images) {
  function removeMissingImage() {
    const column = image.closest(".wp-block-column");
    (column || image.closest(".wd-card-image-wrapper") || image).hidden = true;
  }
  if (image.complete && !image.naturalWidth) removeMissingImage();
  else image.addEventListener("error", removeMissingImage, { once: true });
}

const video = document.querySelector(".hero-section-video");
if (video) {
  function showVideo() {
    video.closest(".hero-section").classList.add("playing");
  }
  video.addEventListener("playing", showVideo, { once: true });
  if (!video.paused && video.readyState >= 3) showVideo();
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  function updateVideo() {
    if (motion.matches) video.pause();
    else video.play().catch(() => {});
  }
  motion.addEventListener("change", updateVideo);
  updateVideo();
}

const calculator = document.querySelector("#beregner");
if (calculator) {
  // Prices per m² before VAT. Both finishes have the same price.
  const rates = new Map([
    ["50 mm facadeisolering", 700],
    ["100 mm facadeisolering", 800],
    ["150 mm facadeisolering", 890],
    ["200 mm facadeisolering", 970]
  ]);
  const price = calculator.querySelector("output");
  calculator.addEventListener("input", () => {
    price.textContent = "";
    price.classList.remove("has-value");
  });
  calculator.addEventListener("submit", event => {
    event.preventDefault();
    const rate = rates.get(calculator.elements.Facadeisolering.value);
    const area = calculator.elements.Antalkvadratmeter.valueAsNumber;
    if (!rate || !calculator.reportValidity() || !Number.isFinite(rate * area)) return;
    const label = document.createElement("span");
    label.className = "price-label";
    label.textContent = "Din pris ekskl. moms";
    const amount = document.createElement("span");
    amount.className = "price-inner";
    amount.textContent = (rate * area).toLocaleString("da-DK", { maximumFractionDigits: 2 }) + " kr.";
    price.replaceChildren(label, amount);
    price.classList.add("has-value");
    price.scrollIntoView({ block: "nearest" });
  });
}

for (const gallery of document.querySelectorAll(".wp-block-gallery")) {
  const links = [...gallery.querySelectorAll("a[href]")].filter(a => a.querySelector("img"));
  if (!links.length) continue;
  const dialog = document.createElement("dialog");
  dialog.className = "lightbox-dialog";
  dialog.setAttribute("aria-label", "Billedgalleri");
  dialog.innerHTML = '<img alt=""><button type="button" class="dialog-close" aria-label="Luk">×</button>' +
    '<button type="button" class="arrow arrow-prev" aria-label="Forrige billede">‹</button>' +
    '<button type="button" class="arrow arrow-next" aria-label="Næste billede">›</button>' +
    '<div class="dialog-alt"><p class="dialog-alt-p" aria-live="polite"></p></div>';
  document.body.append(dialog);
  const image = dialog.querySelector("img");
  let current;
  function show(index) {
    current = (index + links.length) % links.length;
    const source = links[current].querySelector("img");
    image.src = links[current].href;
    image.alt = source.title || source.alt;
    dialog.querySelector("p").textContent = [image.alt, (current + 1) + " / " + links.length].filter(Boolean).join(" · ");
  }
  for (const [index, link] of links.entries()) {
    link.addEventListener("click", event => {
      event.preventDefault();
      show(index);
      dialog.showModal();
    });
  }
  dialog.querySelector(".dialog-close").onclick = () => dialog.close();
  dialog.querySelector(".arrow-prev").onclick = () => show(current - 1);
  dialog.querySelector(".arrow-next").onclick = () => show(current + 1);
  dialog.addEventListener("click", event => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener("keydown", event => {
    if (event.key === "ArrowLeft") show(current - 1);
    if (event.key === "ArrowRight") show(current + 1);
  });
}
