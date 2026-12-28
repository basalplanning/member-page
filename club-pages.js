// Shared by join.html and approve.html: talking to the club, signing in
// with Google, and copy buttons. Nothing is stored in the browser: a sign-in
// is forgotten when the page closes.
"use strict";

const CLUB = "https://vnkmkcnrvgvetktulhdz.supabase.co/functions/v1/club";

// Another site could show these pages in a frame and trick someone into
// pressing a button, so they refuse to run inside one.
if (window.top !== window.self) {
  document.body.textContent = "Open this page in its own tab.";
  throw new Error("framed");
}

const $ = (id) => document.getElementById(id);
let googleToken = null;

// Shows one section of the page and hides the others.
function show(id) {
  for (const s of document.querySelectorAll("main > section")) s.hidden = s.id !== id;
  window.scrollTo(0, 0);
}

// Every answer comes back as { status, ...body }. Status 0: no connection.
async function club(method, path, body) {
  const headers = {};
  if (body !== undefined) headers["content-type"] = "application/json";
  if (googleToken) headers.authorization = "Bearer " + googleToken;
  try {
    const r = await fetch(CLUB + path, {
      method, headers, body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { ...(await r.json()), status: r.status };
  } catch {
    return { status: 0, error: "The club couldn’t be reached. Check your connection and try again." };
  }
}

// Draws Google's own button in `box` and calls `done` after a sign-in.
async function googleButton(box, done) {
  const config = await club("GET", "/join/config");
  if (!config.google_client_id) {
    box.textContent = config.error || "Sign-in isn’t ready yet. Please try again later.";
    return;
  }
  for (let i = 0; !window.google?.accounts?.id; i++) {
    if (i === 100) {
      box.textContent = "Google’s sign-in button didn’t load. Turn off any ad blocker for this page, then reload it.";
      return;
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  google.accounts.id.initialize({
    client_id: config.google_client_id,
    callback: (r) => { googleToken = r.credential; done(); },
  });
  box.textContent = "";
  google.accounts.id.renderButton(box, { theme: "outline", size: "large", text: "continue_with" });
}

async function copyText(button, text) {
  const label = button.dataset.label || (button.dataset.label = button.textContent);
  try {
    await navigator.clipboard.writeText(text);
    button.textContent = "Copied";
  } catch {
    button.textContent = "Select the text and copy it";
  }
  setTimeout(() => { button.textContent = label; }, 2500);
}

// <button data-copy="id"> copies the text of the element with that id.
document.addEventListener("click", (e) => {
  const b = e.target.closest("button[data-copy]");
  if (b) copyText(b, $(b.dataset.copy).textContent);
});

const day = (s) => new Date(s.length === 10 ? s + "T12:00:00" : s)
  .toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" });
