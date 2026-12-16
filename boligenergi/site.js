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

const presentation = document.querySelector(".wp-block-video video");
function hideUnavailableVideo() {
  presentation.closest(".wp-block-column").hidden = true;
}
if (presentation.error) hideUnavailableVideo();
else presentation.addEventListener("error", hideUnavailableVideo, { once: true });
