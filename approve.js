// The approval page. The club checks on every request that the person signed
// in is a platform reviewer. This page holds no secrets and no names itself.
"use strict";

const CHECKED = { known: "Known to you", id_check: "Passed the ID check" };

function el(tag, text, className) {
  const e = document.createElement(tag);
  if (text !== undefined) e.textContent = text;
  if (className) e.className = className;
  return e;
}

function problem(r) {
  if (r.status === 401) return "Your sign-in has run out. Reload this page and sign in again.";
  const s = r.error || "something went wrong, try again";
  return s[0].toUpperCase() + s.slice(1) + (s.endsWith(".") ? "" : ".");
}

function showLink(text, r) {
  $("link-text").textContent = `${text} Send this link only to them. It works once, until ${day(r.expires_at)}, and it’s shown only here.`;
  $("link-value").textContent = new URL("join.html", location.href).href + "#" + r.link;
  $("link-box").hidden = false;
  $("link-box").scrollIntoView({ block: "center" });
}

// A button for one person. Ones that can't be undone ask for a second press.
function action(label, path, after, confirmLabel) {
  const b = el("button", label, "plain small");
  b.type = "button";
  let armed = !confirmLabel;
  b.onclick = async () => {
    if (!armed) {
      armed = true;
      b.textContent = confirmLabel;
      setTimeout(() => { armed = false; b.textContent = label; }, 5000);
      return;
    }
    b.disabled = true;
    const r = await club("POST", path, {});
    await load();
    if (r.status >= 400 || r.status === 0) $("list-error").textContent = problem(r);
    else if (after) after(r);
  };
  return b;
}

function person(name, lines, buttons) {
  const d = el("div", undefined, "person");
  const p = el("p");
  p.append(el("strong", name));
  d.append(p);
  for (const l of lines) if (l) d.append(el("p", l));
  const row = el("div", undefined, "actions");
  row.append(...buttons.filter(Boolean));
  if (row.children.length) d.append(row);
  return d;
}

function list(title, items, note) {
  if (!items.length) return;
  $("lists").append(el("h2", title));
  if (note) $("lists").append(el("p", note, "quiet"));
  $("lists").append(...items);
}

const checkedHow = (i) => i.purpose === "connect" ? "Link to connect their Google account"
  : `${i.club}. ${CHECKED[i.check_method]}${i.id_checked_on ? " on " + day(i.id_checked_on) : ""}.`;

function memberRow(m) {
  const key = m.key_stopped_at ? `Key stopped on ${day(m.key_stopped_at)}.`
    : !m.has_key ? "No key at the moment."
    : m.last_used_at ? `Agent connected. Last used on ${day(m.last_used_at)}.`
    : "Has a key, not used yet.";
  const id = `/admin/members/${m.id}`;
  return person(m.name + (m.reviewer ? " (reviewer)" : ""), [
    `${m.clubs || "No club"}. Joined ${day(m.joined_on)}.`,
    key,
    m.google_connected ? "" : "Google isn’t connected, so they can’t replace a lost key themselves.",
  ], [
    m.key_stopped_at ? action("Allow a new key", id + "/allow-key")
      : action("Stop their key", id + "/stop-key", null, "Press again to stop it"),
    action(m.google_connected ? "Connect a different Google account" : "Make a Google link", id + "/connect-link",
      (r) => showLink(`This connects ${m.name}’s Google account.`, r)),
    m.is_test && action("Remove test member", id + "/remove-test", null, "Press again to remove"),
  ]);
}

async function load() {
  const r = await club("GET", "/admin/people");
  if (r.status === 403) {
    $("signin-text").textContent = "This Google account isn’t a reviewer’s. Reload the page to try another one.";
    $("google").hidden = true;
    return show("signin");
  }
  if (r.status !== 200) {
    if ($("people").hidden) $("signin-text").textContent = problem(r);
    else $("list-error").textContent = problem(r);
    return;
  }
  if ($("people").hidden) show("people");
  $("list-error").textContent = "";
  if (!$("club").options.length) {
    for (const c of r.clubs) $("club").append(new Option(c.is_test ? c.name + " (for trying things out)" : c.name, c.slug));
  }
  $("lists").textContent = "";
  const inState = (...s) => r.invitations.filter((i) => s.includes(i.state));

  list("Needs a second look", inState("waiting").map((i) =>
    person(i.name, [checkedHow(i), `They wrote: “${i.declared_interest}”`], [
      action("Not a business interest, let them in", `/admin/invitations/${i.id}/clear-interest`,
        () => { $("list-error").textContent = ""; }, "Press again to let them in"),
      action("Decline", `/admin/invitations/${i.id}/decline`, null, "Press again to decline"),
    ])),
    "If they do have a business interest, leave them here or decline. The club can’t add the label their tips would need yet. If you let someone in, tell them to open the same link again within 7 days.");

  list("Approved, not joined yet", inState("open", "expired").map((i) =>
    person(i.name, [checkedHow(i),
      i.interest_cleared_at ? "You’ve had your second look. They need to open the same link again." : "",
      i.state === "expired" ? `Link expired on ${day(i.expires_at)}.` : `Link works until ${day(i.expires_at)}.`], [
      action("Make a new link", `/admin/invitations/${i.id}/new-link`,
        (n) => showLink(`This is ${i.name}’s new link. The old one no longer works.`, n)),
      action("Cancel", `/admin/invitations/${i.id}/cancel`, null, "Press again to cancel"),
    ])));

  list("Members", r.members.filter((m) => !m.is_test).map(memberRow));
  list("Test members", r.members.filter((m) => m.is_test).map(memberRow));

  list("Closed in the last 30 days", inState("declined", "cancelled").map((i) =>
    person(i.name, [i.state === "cancelled" ? `Cancelled on ${day(i.closed_at)}.`
      : `Declined on ${day(i.closed_at)}${i.decline_reason === "under 18" ? ". Under 18" : ""}.`], [])));
}

$("form").addEventListener("change", () => {
  $("id-date").hidden = document.querySelector("[name=checked]:checked")?.value !== "id_check";
});

$("form").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("approve").disabled = true;
  $("form-error").textContent = "";
  $("link-box").hidden = true;
  const name = $("name").value.trim();
  const r = await club("POST", "/admin/invitations", {
    name, club: $("club").value,
    checked: document.querySelector("[name=checked]:checked")?.value,
    id_checked_on: $("id-checked-on").value,
  });
  $("approve").disabled = false;
  if (r.status !== 201) { $("form-error").textContent = problem(r); return; }
  const club_ = $("club").value;
  $("form").reset();
  $("club").value = club_;
  $("id-date").hidden = true;
  await load();
  showLink(`${name} is approved.`, r);
});

$("refresh").addEventListener("click", load);
googleButton($("google"), load);
