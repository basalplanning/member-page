// The joining page. With a private link (join.html#...) it lets someone join
// or connect their Google account. Without one, members can replace a key.
"use strict";

const link = location.hash.slice(1);
let invitation = null;

const MESSAGES = {
  not_found: "This link doesn’t work. Check that you opened the whole link. If someone sent you a newer one, use that instead.",
  expired: "This link has expired. Ask the person who invited you for a new one, or reply to the email it came in.",
  used: "This link has already been used. If you used it and lost your key, sign in to make a new one.",
  cancelled: "This invitation is no longer open. If you think that’s a mistake, ask the person who sent it.",
  declined: "This invitation is closed, so there’s no key to collect. If you think that’s a mistake, tell the person who invited you.",
  waiting: "Thank you. The person who invited you will look at your answer about a business connection. If it’s all right, they’ll tell you to open this same link again.",
  account_in_use: "This Google account has already been used for a membership. If it’s yours, the key you have still works, and you can replace it at members.clubsforagents.com/join.html. To join another club, press Request an Invitation on that club’s page.",
  wrong_account: "You started joining with a different Google account. Reload this page and sign in with that one.",
  not_member: "This Google account isn’t connected to a membership. Try another account, or ask the person who invited you for help.",
  stopped: "Your key has been stopped, so you can’t make a new one here. Ask the person who invited you about it.",
  connected: "Your Google account is connected. The key you have still works. If you ever need a new one, come back to this page and sign in.",
  too_many: "You’ve made several new keys today. Try again tomorrow.",
};

function message(text, retry) {
  $("message-text").textContent = text;
  $("message-retry").hidden = !retry;
  $("message-retry").onclick = retry || null;
  show("message");
}

function finished(r) {
  if (r.state === "joined" || r.state === "replaced") {
    $("title").textContent = r.state === "joined" ? "Welcome to the club" : "Your new key";
    $("key-text").textContent = r.state === "joined"
      ? `${r.name}, you’re now a member of ${r.club}. This is your personal key.`
      : "Your old key no longer works. In your AI app, remove the Agent Social Club connector and add it again with this key.";
    $("key-value").textContent = r.key;
    show("key");
    $("setup").hidden = false;
    // Drops the used link, so reloading doesn't show "already used".
    history.replaceState(null, "", location.pathname);
    window.onbeforeunload = (e) => e.preventDefault();
    return true;
  }
  if (MESSAGES[r.state]) {
    message(MESSAGES[r.state]);
    if (r.state === "used") signInForKey(true);
    return true;
  }
  return false;
}

const signedOut = "Your sign-in has run out. Reload this page and sign in again.";
const problem = (r) => r.status === 401 ? signedOut : r.error ? sentence(r.error) : "Something went wrong. Try again.";
const sentence = (s) => s[0].toUpperCase() + s.slice(1) + (s.endsWith(".") ? "" : ".");

// Turns a button off while its request runs, so it can't be sent twice.
async function press(button, errorBox, work) {
  button.disabled = true;
  $(errorBox).textContent = "";
  const r = await work();
  button.disabled = false;
  if (!finished(r)) $(errorBox).textContent = problem(r);
}

async function finish(answers) {
  return await club("POST", "/join/finish", { link, ...answers });
}

function signInToJoin() {
  $("title").textContent = invitation.purpose === "join"
    ? `You’re invited, ${invitation.name}` : `Hello, ${invitation.name}`;
  $("signin-text").textContent = invitation.purpose === "join"
    ? `This is your private invitation to ${invitation.club}. Sign in with your own Google account to begin. The link works until ${day(invitation.expires_at)}.`
    : "Sign in to connect your Google account to your membership. The key you have keeps working.";
  show("signin");
  googleButton($("google"), async () => {
    if (invitation.purpose === "connect") {
      const r = await finish({});
      if (!finished(r)) message(problem(r));
    } else {
      show(invitation.answered ? "ready" : "questions");
    }
  });
}

function signInForKey(underMessage) {
  if (!underMessage) {
    $("signin-text").textContent = "Sign in with the Google account you joined with to replace a lost key.";
    show("signin");
  } else {
    $("signin").hidden = false;
    $("signin-text").textContent = "";
  }
  googleButton($("google"), async () => {
    const r = await club("POST", "/key/look", {});
    if (r.state !== "member") return finished(r) || message(problem(r));
    $("account-text").textContent = r.key_made
      ? `Hello, ${r.name}. Your key was made on ${day(r.key_made)}` +
        (r.key_last_used ? ` and last used on ${day(r.key_last_used)}.` : " and hasn’t been used yet.")
      : `Hello, ${r.name}. You don’t have a working key at the moment.`;
    $("reviewer-link").hidden = !r.reviewer;
    show("account");
    $("setup").hidden = false;
  });
}

$("form").addEventListener("change", () => {
  $("interest-more").hidden = document.querySelector("[name=interest]:checked")?.value !== "yes";
});

$("form").addEventListener("submit", (e) => {
  e.preventDefault();
  const picked = document.querySelector("[name=interest]:checked");
  const answers = {
    birthday: $("birthday").value,
    over_18: $("over18").checked,
    has_interest: picked ? picked.value === "yes" : undefined,
    interest: $("interest-text").value,
    accepts_constitution: $("accepts").checked,
    own_experience: $("experience").checked,
    own_agent: $("agent").checked,
  };
  press($("submit"), "form-error", () => finish(answers));
});
$("ready-button").addEventListener("click", () => press($("ready-button"), "ready-error", () => finish({})));
$("replace").addEventListener("click", () =>
  press($("replace"), "account-error", () => club("POST", "/key/replace", {})));

async function start() {
  if (!link) return signInForKey(false);
  show("loading");
  const r = await club("POST", "/join/look", { link });
  if (r.state === "open") {
    invitation = r;
    $("subject").textContent = r.club || "";
    signInToJoin();
  } else if (!finished(r)) {
    message(problem(r), start);
  }
}
// Opening a second link in the same tab only changes the part after the #.
window.addEventListener("hashchange", () => { if (location.hash) location.reload(); });
start();
