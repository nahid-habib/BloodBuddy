// ITEM 5 (My requests) + ITEM 8 (who responded): my-requests.html
import {
  db, requireLogin, collection, query, where, onSnapshot, doc, updateDoc, deleteDoc,
  esc, formatDate, renderResponders, friendlyError,
} from "./common.js";

const list = document.getElementById("my-list");

requireLogin((user) => {
  // only my own requests (open and fulfilled)
  const mine = query(collection(db, "requests"), where("requesterId", "==", user.uid));
  onSnapshot(
    mine,
    (snapshot) => {
      const requests = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      requests.sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
      list.innerHTML = requests.length === 0 ? '<p class="muted">You have not posted any request yet.</p>' : "";
      for (const request of requests) list.appendChild(buildCard(request));
    },
    () => { list.textContent = "Could not load your requests."; }
  );
});

function buildCard(r) {
  const responders = r.responderIds || [];
  const isOpen = r.status === "open";
  const ref = doc(db, "requests", r.id);

  const card = document.createElement("div");
  card.className = "card";
  card.innerHTML = `
    <span class="badge">${esc(r.bloodGroup)}</span>
    <strong>${esc(r.hospital)}</strong>
    <span class="tag ${isOpen ? "exact" : ""}">${isOpen ? "Open" : "Fulfilled"}</span>
    <p>${esc(r.district)} - ${Number(r.units)} unit(s) - <b>${esc(r.urgency)}</b></p>
    <p class="muted">${r.createdAt ? "Posted " + formatDate(r.createdAt.toDate()) : ""} - ${responders.length} donor(s) responded</p>
    <div class="responders"></div>
    <div class="actions"></div>`;

  renderResponders(card.querySelector(".responders"), responders);

  const actions = card.querySelector(".actions");
  if (isOpen) {
    actions.appendChild(makeButton("Mark fulfilled", false, () => updateDoc(ref, { status: "fulfilled" })));
  }
  actions.appendChild(makeButton("Delete", true, () => deleteDoc(ref)));
  return card;
}

// Delete asks "are you sure?" first (a second click within 4 seconds confirms).
function makeButton(text, isDelete, action) {
  const button = document.createElement("button");
  button.textContent = text;
  if (isDelete) button.className = "danger";

  let armed = false;
  button.addEventListener("click", async () => {
    if (isDelete && !armed) {
      armed = true;
      button.textContent = "Click again to delete";
      setTimeout(() => { armed = false; button.textContent = text; }, 4000);
      return;
    }
    button.disabled = true;
    try {
      await action(); // the live list refreshes by itself
    } catch (error) {
      alert(friendlyError(error));
      button.disabled = false;
    }
  });
  return button;
}
