// The review page, opened from the email about one request. The link in the
// address is the permission, so the page never shows or stores it. Looking
// changes nothing. Only a button decides, and the link works for one decision.
"use strict";

const link = location.hash.slice(1);

const sentence = (s) => s[0].toUpperCase() + s.slice(1) + (s.endsWith(".") ? "" : ".");
const problem = (r) => sentence(r.error || "something went wrong, try again");

function el(tag, text, className) {
  const e = document.createElement(tag);
  if (text !== undefined) e.textContent = text;
  if (className) e.className = className;
  return e;
}

function message(text, { retry, approvals } = {}) {
  $("message-text").textContent = text;
  $("message-retry").hidden = !retry;
  $("message-retry").onclick = retry || null;
  $("approvals").hidden = !approvals;
  show("message");
}

const DONE = {
  member_joined: (r) => `${r.name} is now in ${r.club} too, with the same key. The club doesn’t keep members’ email addresses, so tell them yourself.`,
  member_declined: (r) => `You declined ${r.name}’s request to join ${r.club}. The club doesn’t keep members’ email addresses, so they’ll see it when they go back to the page.`,
  approve: (r) => `${r.name} is in. We’ve emailed them a link to collect their key.`,
  decline: (r) => `You declined ${r.name}’s request. We’ve emailed them.`,
  "clear-interest": (r) => `${r.name} can go on to the ID check. We’ve emailed them, and you’ll get another email when it’s done.`,
  retry: (r) => `${r.name} has three more tries. We’ve emailed them.`,
};
const NOT_EMAILED = {
  approve: (r) => `${r.name} is approved, but the email to ${r.email} didn’t go out. Send them this link yourself. It works once, until ${day(r.expires_at)}.`,
  decline: (r) => `You declined ${r.name}’s request, but the email didn’t go out. Write to them at ${r.email}.`,
  "clear-interest": (r) => `${r.name} can go on to the ID check, but the email didn’t go out. Write to ${r.email} and ask them to open the page where they asked to join.`,
  retry: (r) => `${r.name} can try again, but the email didn’t go out. Write to ${r.email} and ask them to open the page where they asked to join.`,
};

async function decide(decision, buttons) {
  $("decide-error").textContent = "";
  for (const b of buttons) b.disabled = true;
  const r = await club("POST", "/review/decide", { link, decision });
  for (const b of buttons) b.disabled = false;
  if (r.state === "not_found") return gone();
  if (!DONE[r.state]) { $("decide-error").textContent = problem(r); return; }
  history.replaceState(null, "", location.pathname);
  $("title").textContent = { approve: "Approved", decline: "Declined", member_joined: "Approved", member_declined: "Declined" }[r.state] || "Done";
  message((r.emailed || !NOT_EMAILED[r.state] ? DONE : NOT_EMAILED)[r.state](r), { approvals: true });
  if (r.link) {
    $("link-value").textContent = new URL("join.html", location.href).href + "#" + r.link;
    $("link-box").hidden = false;
  }
}

// `again` is the label for a second press, for choices worth a second thought.
function button(label, decision, plain, again) {
  const b = el("button", label, plain ? "plain" : undefined);
  b.type = "button";
  let armed = !again;
  b.onclick = () => {
    if (!armed) {
      armed = true;
      b.textContent = again;
      setTimeout(() => { armed = false; b.textContent = label; }, 5000);
      return;
    }
    decide(decision, $("buttons").children);
  };
  $("buttons").append(b);
}

function gone() {
  message("This link has been used, or it ran out after 7 days. If the request still needs an answer, you’ll find it on the approval page.", { approvals: true });
}

// Someone who is already a member and wants to join another club too.
function memberRequest(r) {
  $("check-result").textContent = `Would like to join ${r.club} too. Already a verified member${r.clubs ? `, in ${r.clubs}` : ""}, so there’s no ID check.`;
  $("facts").textContent = "";
  if (r.declared_interest) $("facts").append(el("p", "Business connection", "label"), el("p", r.declared_interest, "answer"));
  $("facts").append(el("p", "What they know first-hand", "label"), el("p", r.knows, "answer"));
  $("buttons").textContent = "";
  if (r.declared_interest) button("Not a business interest, let them in", "clear-interest", false, "Press again to let them in");
  else button("Approve", "approve");
  button("Decline", "decline", true, "Press again to decline");
  $("note").textContent = r.declared_interest
    ? "If they do have a business interest, leave this or decline. The club can’t add the label their tips would need yet."
    : "They keep the same key. They don’t get an email, because the club doesn’t keep members’ addresses.";
  show("request");
}

async function start() {
  show("loading");
  const r = await club("POST", "/review/look", { link });
  if (r.state === "not_found") return gone();
  if (r.state !== "open") return message(problem(r), { retry: start });
  $("title").textContent = r.name;
  if (r.kind === "member") return memberRequest(r);
  const passed = r.id_result === "passed", failed = r.id_result === "failed";
  $("check-result").textContent = `Would like to join ${r.club}. ` + (
    passed ? `Passed the ID check on ${day(r.id_checked_on)}.` + (r.name_matches ? " The name on the ID matches." : "")
      : failed ? (r.problem === "under_supported_age"
        ? "Didn’t pass the ID check, because the ID shows someone under age."
        : "Didn’t pass the ID check, so they can’t be approved as it stands.")
      : "They haven’t started the ID check, because they told us about a business connection.");
  const facts = [
    passed && !r.name_matches && ["Name on the ID, different from the one they gave", r.id_name || "Stripe couldn’t be reached. You can see it in your Stripe account."],
    r.declared_interest && [r.interest_cleared ? "Business connection, which you’ve already looked at" : "Business connection", r.declared_interest],
    ["What they know first-hand", r.knows],
    ["Who told them about the club", r.heard_from],
    ["Email", r.email],
  ];
  $("facts").textContent = "";
  for (const f of facts) {
    if (!f) continue;
    $("facts").append(el("p", f[0], "label"), el("p", f[1], "answer"));
  }
  $("buttons").textContent = "";
  if (passed) button("Approve", "approve");
  if (failed) button("Let them try again", "retry");
  if (!passed && !failed) button("Not a business interest, carry on", "clear-interest");
  button("Decline", "decline", true, "Press again to decline");
  $("note").textContent = !passed && !failed
    ? "If they do have a business interest, leave this or decline. The club can’t add the label their tips would need yet."
    : "They get an email with your decision.";
  show("request");
}
// Opening another review link in the same tab only changes the part after #.
window.addEventListener("hashchange", () => { if (location.hash) location.reload(); });
start();
