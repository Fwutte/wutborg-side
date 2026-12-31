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
const transfer = get("transfer");
const progress = get("progress");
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
  send.hidden = busy || !count;
  send.textContent = "Upload " + count + (count === 1 ? " billede" : " billeder");
  choose.disabled = send.disabled = busy;
  for (const button of list.querySelectorAll("button")) button.disabled = busy;
  if (!busy) status.textContent = saved ? (count ? "" : "Tak! ") + saved + (saved === 1 ? " billede er gemt." : " billeder er gemt.") : "";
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
  transfer.hidden = true;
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

// Fetch does not expose upload progress. XHR reports bytes handed to the network.
function upload(item, onProgress) {
  return new Promise(resolve => {
    const xhr = new XMLHttpRequest();
    let idleTimer;
    // Allow slow uploads to continue while they are still making progress.
    function resetTimer() {
      clearTimeout(idleTimer);
      idleTimer = setTimeout(() => xhr.abort(), 180000);
    }
    function finish(code) {
      clearTimeout(idleTimer);
      resolve(code);
    }
    try {
      xhr.open("POST", "/bryllup/upload");
      xhr.setRequestHeader("X-Upload-Id", item.id);
      xhr.setRequestHeader("X-Photo-Name", encodeURIComponent(item.uploader));
      xhr.upload.onprogress = event => {
        resetTimer();
        onProgress(Math.min(event.loaded, item.file.size));
      };
      xhr.upload.onload = () => {
        resetTimer();
        onProgress(item.file.size);
      };
      xhr.onloadend = () => finish(xhr.status);
      resetTimer();
      xhr.send(item.file);
    } catch {
      finish(0);
    }
  });
}

form.onsubmit = async event => {
  event.preventDefault();
  if (busy || !queue.size) return;
  const batch = [...queue.values()];
  const total = batch.reduce((sum, item) => sum + item.file.size, 0);
  let sent = 0;
  let completed = 0;
  let next = 0;
  let stopped = false;

  function displayProgress() {
    // Reserve completion for the storage acknowledgement, even after the last byte.
    const done = completed === batch.length;
    const percent = done ? 100 : Math.min(99, Math.floor(100 * sent / total));
    progress.value = percent;
    get("percent").textContent = percent + " %";
    get("phase").textContent = done ? "Gemt" : sent === total ? "Gemmer …" : "Sender billeder …";
    const text = completed + " af " + batch.length + " gemt · Hold siden åben";
    if (!done && status.textContent !== text) status.textContent = text;
  }

  async function worker() {
    while (!stopped && next < batch.length) {
      const item = batch[next++];
      item.state.className = "";
      item.state.textContent = "Sender …";
      let loaded = 0;
      const code = await upload(item, bytes => {
        sent += bytes - loaded;
        loaded = bytes;
        item.state.textContent = bytes === item.file.size ? "Gemmer …" :
          Math.floor(100 * bytes / item.file.size) + " %";
        displayProgress();
      });
      if (code === 204) {
        sent += item.file.size - loaded;
        completed++;
        saved++;
        addName(item.uploader);
        remove(item);
        displayProgress();
        continue;
      }

      // Keep the original file and ID for retries. Let the other in-flight upload finish.
      sent -= loaded;
      item.state.className = "failed";
      item.state.textContent = code === 415 ? "Ukendt format" : "Ikke gemt";
      if (stopped) return;
      stopped = code !== 415;
      error.textContent = ({
        415: "Vælg JPEG, PNG, WebP, HEIC, HEIF eller AVIF.",
        422: "Tjek navnet, og brug højst 60 tegn.",
        403: "Åbn uploadsiden igen, og prøv forfra."
      })[code] || "Upload blev afbrudt. Tjek forbindelsen, og prøv igen.";
      displayProgress();
    }
  }

  error.textContent = "";
  busy = true;
  update();
  transfer.hidden = false;
  displayProgress();
  transfer.scrollIntoView({ block: "nearest" });
  await Promise.all([worker(), worker()]);
  busy = false;
  transfer.hidden = completed !== batch.length;
  update();
};
