const get = id => document.getElementById(id);
const form = document.querySelector("form");
const list = document.querySelector("ul");
const choose = get("choose");
const photos = get("photos");
const send = get("send");
const uploader = get("uploader");
const credit = get("credit");
const status = get("status");
const error = get("error");
const queue = new Map();
let busy = false;
let saved = 0;

// Previously printed QR codes may include an obsolete fragment.
if (location.hash.startsWith("#kode=")) history.replaceState(null, "", location.pathname + location.search);

async function checkAvailability() {
  const message = get("availability");
  try {
    const response = await fetch("/bryllup/upload", {
      method: "OPTIONS", cache: "no-store", signal: AbortSignal.timeout(10000)
    });
    if (response.status === 204) {
      form.hidden = false;
      return;
    }
  } catch {
    // Stay closed until we can confirm storage is configured.
  }
  message.hidden = false;
  message.textContent = "Der er lukket for upload lige nu. Gem dine billeder, og prøv igen senere.";
}
checkAvailability();

function update() {
  const count = queue.size;
  choose.classList.toggle("selected", !!count);
  choose.querySelector("span").textContent = count || saved ? "Vælg flere billeder" : "Vælg billeder";
  send.hidden = !count;
  send.textContent = busy ? "Sender …" : "Upload " + count + (count === 1 ? " billede" : " billeder");
  choose.disabled = send.disabled = busy;
  for (const button of list.querySelectorAll("button")) button.disabled = busy;
  status.textContent = busy ? "Hold siden åben. " + count + " tilbage." :
    saved ? (count ? "" : "Tak! ") + saved + (saved === 1 ? " billede er gemt." : " billeder er gemt.") : "";
}

function remove(item) {
  URL.revokeObjectURL(item.url);
  item.row.remove();
  queue.delete(item.file);
  update();
}

const names = new Map();
let selectedName = "";

function addName(name) {
  const key = name.toLocaleLowerCase("da-DK");
  if (!name || names.has(key)) return;
  names.set(key, name);
  get("names").append(new Option(name, name));
}

async function loadNames() {
  let cursor = "";
  do {
    const response = await fetch("/bryllup/album-data?cursor=" + encodeURIComponent(cursor), {
      cache: "no-store", credentials: "omit"
    });
    if (!response.ok) return;
    const data = await response.json();
    for (const file of data.photos) addName(file.uploader || "");
    cursor = data.cursor;
  } while (cursor);
}

function updateName() {
  uploader.setCustomValidity("");
  get("confirmName").disabled = !uploader.value.trim();
}

choose.onclick = () => {
  uploader.value = selectedName;
  updateName();
  credit.showModal();
  uploader.focus();
  uploader.select();
  // Suggestions must never delay opening the form or block manual entry.
  loadNames().catch(() => {});
};
get("cancel").onclick = () => credit.close();
uploader.oninput = updateName;
get("nameForm").onsubmit = event => {
  event.preventDefault();
  const name = uploader.value.normalize("NFC").trim().replace(/\s+/g, " ");
  if (!name || name.length > 60 || /[\p{Cc}\p{Bidi_Control}]/u.test(name)) {
    uploader.setCustomValidity("Skriv dit navn eller kaldenavn.");
    uploader.reportValidity();
    return;
  }
  selectedName = name;
  credit.close();
  // Open the native picker synchronously within the user's OK action on mobile.
  photos.click();
};
photos.onchange = () => {
  error.textContent = "";
  for (const file of photos.files) {
    if (!file.size || file.size > 25_000_000) {
      error.textContent = "Tomme filer og billeder over 25 MB blev sprunget over.";
      continue;
    }
    const row = document.createElement("li");
    const img = document.createElement("img");
    img.alt = "";
    img.loading = "lazy";
    img.onerror = () => img.remove(); // Some browsers can upload HEIC but cannot display it.
    const name = document.createElement("span");
    name.textContent = selectedName + " · " + file.name;
    name.title = file.name;
    const state = document.createElement("strong");
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = "×";
    button.setAttribute("aria-label", "Fjern " + file.name);
    const item = { file, row, state, uploader: selectedName, id: crypto.randomUUID(), url: URL.createObjectURL(file) };
    img.src = item.url;
    button.onclick = () => remove(item);
    row.append(img, name, state, button);
    list.append(row);
    queue.set(file, item);
  }
  photos.value = "";
  update();
};

form.onsubmit = async event => {
  event.preventDefault();
  if (busy || !queue.size) return;
  error.textContent = "";
  busy = true;
  update();
  for (const item of queue.values()) {
    item.state.className = "";
    item.state.textContent = "Sender …";
    let response;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 180000);
    try {
      response = await fetch("/bryllup/upload", {
        method: "POST", body: item.file, signal: controller.signal, redirect: "error",
        headers: {
          "X-Upload-Id": item.id,
          "X-Photo-Name": encodeURIComponent(item.uploader)
        }
      });
    } catch {
      // Keep the file and upload ID for a retry, even after a timeout.
    } finally {
      clearTimeout(timer);
    }
    if (response?.status === 204) {
      addName(item.uploader);
      saved++;
      remove(item);
      continue;
    }
    item.state.className = "failed";
    item.state.textContent = "Ikke gemt";
    if (response?.status === 415) {
      item.state.textContent = "Ukendt format";
      error.textContent = "Vælg JPEG, PNG, WebP, HEIC, HEIF eller AVIF.";
      continue;
    }
    if (response?.status === 422) {
      error.textContent = "Tjek navnet, og brug højst 60 tegn.";
      break;
    }
    if (response?.status === 403) {
      error.textContent = "Åbn uploadsiden igen, og prøv forfra.";
    } else {
      error.textContent = "Upload blev afbrudt. Tjek forbindelsen, og prøv igen.";
    }
    break;
  }
  busy = false;
  update();
};
