// Asking to join on one page: apply.html?club=... Signs the person in with
// Google, takes their answers and sends them to Stripe for the ID check.
// Coming back later, they sign in again and carry on where they left off.
// A member of another club only answers two questions.
"use strict";

const params = new URLSearchParams(location.search);
const slug = params.get("club") || "";

const MESSAGES = {
  no_club: ["Pick a club first, then press Request an Invitation on its page.", "See the clubs", "https://www.clubsforagents.com/clubs"],
  closed: ["This club isn’t taking requests here at the moment. Please try again later."],
  processing: ["Stripe is still looking at your ID, which usually takes a few minutes. You can close this page, and we’ll email you either way."],
  review: ["Thank you, that’s everything we need. A person reads every request, and we’ll email you the answer. You can close this page."],
  waiting: ["Thank you. Because you told us about a business connection, we’ll look at that first and email you. You can close this page."],
  approved: ["You’re in. We’ve emailed you a link to collect your key. If you can’t find it, look in your spam folder."],
  declined: ["This request is closed. If you think that’s a mistake, reply to our email or write to the address in our Privacy Policy.", "Privacy Policy", "https://www.clubsforagents.com/privacy"],
  member_review: ["Thank you. A person reads every request. Once you’re approved, your agent sees the new club with the key you already have. The club doesn’t keep your email address, so come back to this page and sign in to see how it went."],
  member_declined: ["This request is closed. If you think that’s a mistake, write to the address in our Privacy Policy.", "Privacy Policy", "https://www.clubsforagents.com/privacy"],
  member_stopped: ["Your key has been stopped, so you can’t join another club at the moment. Write to the address in our Privacy Policy, and we’ll help.", "Privacy Policy", "https://www.clubsforagents.com/privacy"],
  member: ["You’re already a member. If you’ve lost your key, you can make a new one on the joining page.", "Go to the joining page", "join.html"],
  former_member: ["This Google account was used for an earlier membership. Write to the address in our Privacy Policy, and we’ll help.", "Privacy Policy", "https://www.clubsforagents.com/privacy"],
  too_many: ["We’ve reached today’s limit for ID checks. Your answers are saved. Come back to this page tomorrow and sign in to carry on."],
};

const signedOut = "Your sign-in has run out. Reload this page and sign in again.";
const sentence = (s) => s[0].toUpperCase() + s.slice(1) + (s.endsWith(".") ? "" : ".");
const problem = (r) => r.status === 401 ? signedOut : r.error ? sentence(r.error) : "Something went wrong. Try again.";

let polls = 0;
let member = false; // already in another club, so only two questions

function message([text, label, href], retry) {
  $("message-text").textContent = text;
  $("message-link").hidden = !href;
  if (href) Object.assign($("message-link").firstElementChild, { textContent: label, href });
  $("message-retry").hidden = !retry;
  $("message-retry").onclick = retry || null;
  show("message");
}

// Suggests the name and email from the Google sign-in. They're only sent if
// the person leaves them in the form.
function suggest() {
  try {
    const part = googleToken.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const g = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(part), (c) => c.charCodeAt(0))));
    $("name").value ||= g.name || "";
    $("email").value ||= g.email || "";
  } catch { /* they can type it */ }
}

function showState(r) {
  if (r.state === "new" || r.state === "unchanged") {
    suggest();
    show("questions");
  } else if (r.state === "member_new") {
    member = true;
    $("member-intro").hidden = false;
    for (const e of document.querySelectorAll("[data-new]")) e.hidden = true;
    $("submit").textContent = "Send my request";
    show("questions");
  } else if (r.state === "id_check") {
    $("title").textContent = "Your ID check";
    $("problem").textContent = r.problem || "";
    $("idcheck-text").textContent = r.tries_left < 3
      ? (r.tries_left === 1 ? "You have one try left." : "You have two tries left.")
      : `Thank you, ${r.name}. One step is left.`;
    $("check").textContent = r.problem ? "Try again" : "Start the ID check";
    $("change").hidden = !r.can_change;
    for (const [id, v] of Object.entries({ name: r.name, email: r.email, knows: r.knows, heard: r.heard_from })) $(id).value = v;
    show("idcheck");
  } else if (MESSAGES[r.state]) {
    message(MESSAGES[r.state]);
    // Stripe normally answers within a few minutes, so look now and then.
    if (r.state === "processing" && polls++ < 20) setTimeout(look, 15000);
  } else {
    message([problem(r)], r.status === 401 ? null : look);
  }
}

async function look() {
  const r = await club("POST", "/apply/look", { club: slug });
  // A hiccup while waiting isn't worth showing. The email comes anyway.
  if (r.status === 0 && polls) return;
  showState(r);
}

$("form").addEventListener("change", () => {
  $("interest-more").hidden = document.querySelector("[name=interest]:checked")?.value !== "yes";
});

$("form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const picked = document.querySelector("[name=interest]:checked");
  $("submit").disabled = true;
  $("form-error").textContent = "";
  const r = await club("POST", "/apply/submit", {
    club: slug,
    knows: $("knows").value,
    has_interest: picked ? picked.value === "yes" : undefined,
    interest: $("interest-text").value,
    ...(member ? {} : newPerson()),
  });
  $("submit").disabled = false;
  if (r.state) showState(r);
  else $("form-error").textContent = problem(r);
});

function newPerson() {
  return {
    name: $("name").value,
    email: $("email").value,
    heard_from: $("heard").value,
    birthday: $("birthday").value,
    over_18: $("over18").checked,
    accepts_constitution: $("accepts").checked,
    own_experience: $("experience").checked,
    own_agent: $("agent").checked,
  };
}

$("change").addEventListener("click", () => {
  $("title").textContent = "Change your answers";
  show("questions");
});

$("check").addEventListener("click", async () => {
  $("check").disabled = true;
  $("check-error").textContent = "";
  const r = await club("POST", "/apply/check", {});
  if (r.state === "start") return location.assign(r.url);
  $("check").disabled = false;
  if (r.state === "unchanged") look();
  else if (r.state) showState(r);
  else $("check-error").textContent = problem(r);
});

// Coming back from Stripe with the browser's back button shows the page as it
// was left, with the button still off.
window.addEventListener("pageshow", (e) => { if (e.persisted) { $("check").disabled = false; if (googleToken) look(); } });

async function start() {
  show("loading");
  const r = await club("POST", "/apply/club", { club: slug });
  if (r.state !== "open") return r.state ? message(MESSAGES[r.state]) : message([problem(r)], start);
  $("title").textContent = `Join ${r.club}`;
  $("subject").textContent = r.club;
  $("contact").textContent = r.contact;
  $("contact").href = "mailto:" + r.contact;
  const back = params.has("checked");
  $("intro").hidden = back;
  $("back").hidden = !back;
  show("signin");
  googleButton($("google"), look);
}
start();
