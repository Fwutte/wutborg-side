const get = id => document.getElementById(id);
const dialog = document.querySelector("dialog");
const grid = get("grid");
const message = get("message");
const pageSize = 12;
const date = new Intl.DateTimeFormat("da-DK", {
  day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Copenhagen"
});
const links = new Map();
let photos = [];
let page = 0;
let current = 0;
let controller;

function accessHeaders() {
  const link = new URLSearchParams(location.hash.slice(1)).get("album");
  return link ? { "X-Album-Link": link } : {};
}

async function request(query, signal) {
  const response = await fetch("/bryllup/album" + query, {
    signal, cache: "no-store", redirect: "error", headers: accessHeaders()
  });
  if (!response.ok) throw new Error(String(response.status));
  return response;
}

function clearPage() {
  controller?.abort();
  for (const url of links.values()) URL.revokeObjectURL(url);
  links.clear();
  grid.replaceChildren();
  get("large").removeAttribute("src");
  get("download").removeAttribute("href");
}

function timestamp(file) {
  return date.format(new Date(file.uploaded));
}

function show(index) {
  if (!links.has(index)) return;
  current = index;
  const file = photos[index];
  const large = get("large");
  large.hidden = false;
  get("fallback").hidden = true;
  large.onerror = () => {
    large.hidden = true;
    get("fallback").hidden = false;
  };
  large.src = links.get(index);
  get("download").href = large.src;
  get("download").download = file.key;
  get("caption").textContent = timestamp(file) + " · " + (file.size / 1000000).toLocaleString("da-DK", {maximumFractionDigits:2}) + " MB";
  get("back").disabled = !links.has(index - 1);
  get("forward").disabled = !links.has(index + 1);
  if (!dialog.open) dialog.showModal();
}

function draw(nextPage) {
  clearPage();
  controller = new AbortController();
  const { signal } = controller;
  page = nextPage;
  const count = Math.ceil(photos.length / pageSize);
  document.querySelector("nav").hidden = count <= 1;
  get("page").textContent = (page + 1) + " / " + count;
  get("prev").disabled = page === 0;
  get("next").disabled = page + 1 >= count;
  const start = page * pageSize;
  const jobs = photos.slice(start, start + pageSize).map((file, offset) => {
    const index = start + offset;
    const button = document.createElement("button");
    button.className = "tile";
    button.disabled = true;
    const frame = document.createElement("span");
    frame.textContent = "Henter …";
    const time = document.createElement("time");
    time.dateTime = file.uploaded;
    time.textContent = timestamp(file);
    button.append(frame, time);
    grid.append(button);

    async function load() {
      button.disabled = true;
      frame.textContent = "Henter …";
      try {
        const response = await request("?file=" + encodeURIComponent(file.key), signal);
        const blob = await response.blob();
        if (signal.aborted) return;
        const url = URL.createObjectURL(blob);
        links.set(index, url);
        const img = new Image();
        img.alt = "Vis billede " + (index + 1);
        img.onerror = () => { frame.textContent = file.key.split(".").pop().toUpperCase() + " · Åbn fil"; };
        img.src = url;
        frame.replaceChildren(img);
        button.onclick = () => show(index);
        if (dialog.open) {
          get("back").disabled = !links.has(current - 1);
          get("forward").disabled = !links.has(current + 1);
        }
      } catch {
        if (signal.aborted) return;
        frame.textContent = "Prøv igen";
        button.onclick = load;
      }
      button.disabled = false;
    }
    return load;
  });
  async function worker() {
    while (jobs.length && !signal.aborted) await jobs.shift()();
  }
  worker();
  worker();
}

async function refresh() {
  get("refresh").disabled = true;
  message.textContent = "Henter billeder …";
  try {
    let cursor = "";
    const items = [];
    do {
      const response = await request("?cursor=" + encodeURIComponent(cursor));
      const data = await response.json();
      items.push(...data.photos);
      cursor = data.cursor;
    } while (cursor);
    photos = items.sort((a,b) => Date.parse(b.uploaded) - Date.parse(a.uploaded));
    message.textContent = photos.length === 0 ? "Der er ingen billeder endnu." :
      photos.length === 1 ? "1 billede" : photos.length + " billeder · Nyeste først";
    draw(0);
  } catch (error) {
    message.textContent = error.message === "401" ? "Åbn dit private link for at se albummet." :
      "Albummet kunne ikke hentes. Prøv igen om lidt.";
  } finally {
    get("refresh").disabled = false;
  }
}

get("refresh").onclick = refresh;
get("prev").onclick = () => { draw(page - 1); window.scrollTo(0,0); };
get("next").onclick = () => { draw(page + 1); window.scrollTo(0,0); };
get("close").onclick = () => dialog.close();
get("back").onclick = () => show(current - 1);
get("forward").onclick = () => show(current + 1);
dialog.onkeydown = event => {
  if (event.key === "ArrowLeft") show(current - 1);
  if (event.key === "ArrowRight") show(current + 1);
};
window.addEventListener("hashchange", () => location.reload());
refresh();
