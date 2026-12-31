const get = id => document.getElementById(id);
const dialog = document.querySelector("dialog");
const grid = get("grid");
const message = get("message");
const pageSize = 12;
const date = new Intl.DateTimeFormat("da-DK", {
  day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Copenhagen"
});
const links = new Map();
let album = [];
const folders = new Map();
let photos = [];
let page = 0;
let current = 0;
let controller;

async function request(query, signal) {
  const response = await fetch("/bryllup/album-data" + query, {
    signal, cache: "no-store", redirect: "error", credentials: "omit"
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
  get("byline").textContent = file.uploader || "Uden navn";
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
  get("caption").textContent = (index + 1) + " / " + photos.length;
  dialog.querySelector(".steps").hidden = grid.childElementCount === 1;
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
    button.title = "Modtaget " + timestamp(file);
    button.append(frame);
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

function quantity(count) {
  return count + (count === 1 ? " billede" : " billeder");
}

function groupPhotos() {
  folders.clear();
  get("folders").replaceChildren();
  for (const file of album) {
    const name = file.uploader || "";
    const key = name.toLocaleLowerCase("da-DK");
    if (!folders.has(key)) folders.set(key, { name: name || "Uden navn", files: [] });
    folders.get(key).files.push(file);
  }
  const sorted = [...folders].sort((a,b) => a[0].localeCompare(b[0], "da-DK"));
  for (const [key, folder] of sorted) {
    const link = get("folder").content.firstElementChild.cloneNode(true);
    link.href = "#mappe=" + encodeURIComponent(key);
    link.querySelector("strong").textContent = folder.name;
    link.querySelector("small").textContent = quantity(folder.files.length);
    link.setAttribute("aria-label", "Vis billeder fra " + folder.name);
    get("folders").append(link);
  }
}

function renderView() {
  dialog.close();
  const key = new URLSearchParams(location.hash.slice(1)).get("mappe");
  const folder = folders.get(key);
  const showing = Boolean(folder) || location.hash === "#alle";
  get("overview").hidden = showing || !album.length;
  get("opened").hidden = !showing;
  photos = folder ? folder.files : album;
  message.textContent = photos.length ? quantity(photos.length) : "Der er ingen billeder endnu.";
  if (!showing) {
    clearPage();
    document.querySelector("nav").hidden = true;
    return;
  }
  get("folderName").textContent = folder ? folder.name : "Alle billeder";
  draw(0);
}

window.addEventListener("hashchange", () => {
  renderView();
  window.scrollTo(0, 0);
});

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
    album = items.sort((a,b) => Date.parse(b.uploaded) - Date.parse(a.uploaded));
    groupPhotos();
    renderView();
  } catch {
    message.textContent = "Albummet kunne ikke hentes. Prøv igen om lidt.";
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
refresh();
