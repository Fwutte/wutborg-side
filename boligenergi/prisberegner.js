"use strict";

(() => {
  const form = document.getElementById("beregner");
  const { mm, finish, area, fullName, phone, email } = form.elements;
  const contact = form.querySelector("#kontaktfelter");
  const send = form.querySelector('[type="submit"]');
  const status = form.querySelector(".quote-status");
  const output = form.querySelector("output");
  const amount = output.querySelector(".price-inner");
  const amountNet = output.querySelector(".price-net");
  const controls = [mm, finish, area, fullName, phone, email];
  const limited = "Der er sendt flere forespørgsler på kort tid. Prøv igen senere, eller ring på 40 93 53 00.";
  let retryAfter = 0;
  let sending = false;

  function update() {
    if (sending) return;
    contact.hidden = ![mm, finish, area].every(field => field.validity.valid);
    fullName.setCustomValidity(fullName.value.trim().length >= 2 && /\p{L}/u.test(fullName.value)
      && !/[<>\p{C}\p{Zl}\p{Zp}]/u.test(fullName.value) ? "" : "Skriv dit navn.");
    phone.setCustomValidity(/^\+?\d{8,15}$/.test(phone.value.replace(/[\s().-]/g, ""))
      ? "" : "Skriv et telefonnummer med mindst otte cifre.");
    email.setCustomValidity(/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email.value)
      ? "" : "Skriv en gyldig e-mailadresse.");
    amount.textContent = "";
    amountNet.textContent = "";
    output.hidden = true;
    output.classList.remove("has-value");
    status.textContent = "";
    send.disabled = contact.hidden;
  }

  form.addEventListener("input", update);
  form.addEventListener("change", update);
  window.addEventListener("pageshow", update);
  update();

  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (sending || send.disabled || contact.hidden || !form.reportValidity()) return;
    if (Date.now() < retryAfter) {
      status.textContent = limited;
      return;
    }
    const data = Object.fromEntries(new FormData(form));
    data.area = String(area.valueAsNumber);
    data.supportsMail = typeof sendQuoteNotification === "function";
    sending = true;
    send.disabled = true;
    controls.forEach(field => field.disabled = true);
    status.textContent = "Sender din forespørgsel …";
    try {
      const response = await fetch("/nyboligenergi.dk/prisforespoergsel", {
        method: "POST", headers: { "Content-Type": "application/json" },
        credentials: "omit", redirect: "error", signal: AbortSignal.timeout(70000),
        body: JSON.stringify(data)
      });
      if (response.status === 429) {
        status.textContent = limited;
        return;
      }
      if (response.status === 400) {
        status.textContent = "Kontrollér dine oplysninger og prøv igen.";
        return;
      }
      if (!response.ok) throw new Error();
      const request = await response.json();
      const quote = request.notification ? request.quote : request;
      if (!Number.isFinite(quote.gross) || !Number.isFinite(quote.total) || quote.total <= 0 || quote.gross < quote.total) throw new Error();
      // The same Wutborg endpoint supports server delivery and browser delivery.
      if (request.notification) {
        const { accessKey, id, text } = request.notification;
        const result = await sendQuoteNotification(accessKey, id, text);
        if (result.retry) {
          retryAfter = result.retry * 1000;
          status.textContent = limited;
          return;
        }
        if (result.delivery !== "accepted") throw new Error();
      }
      status.textContent = "";
      const format = value => value.toLocaleString("da-DK", { maximumFractionDigits: 2 }) + " kr.";
      amount.textContent = format(quote.gross);
      amountNet.textContent = format(quote.total) + " ekskl. moms";
      output.classList.add("has-value");
      output.hidden = false;
      output.focus({ preventScroll: true });
      output.scrollIntoView({ block: "nearest" });
    } catch {
      status.textContent = "Vi kunne ikke bekræfte din forespørgsel. Prøv igen om lidt, eller ring på 40 93 53 00.";
    } finally {
      sending = false;
      controls.forEach(field => field.disabled = false);
      send.disabled = !output.hidden;
    }
  });
})();
