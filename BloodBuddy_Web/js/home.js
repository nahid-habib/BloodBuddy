
import {
  db, requireLogin, collection, query, where, onSnapshot, doc, updateDoc, arrayUnion,
  esc, formatDate, isEligible, canDonateTo, renderResponders, friendlyError,
} from "./common.js";

const list = document.getElementById("request-list");
const matchWrap = document.getElementById("match-wrap");
const matchOnly = document.getElementById("match-only");

requireLogin((user, profile) => {
  // ITEM 3: only donors get the "my blood group can donate to" filter
  matchWrap.hidden = !profile.isDonor;

  let requests = [];
  const draw = () => {
    const shown = requests.filter(
      (r) => !(profile.isDonor && matchOnly.checked) || r.requesterId === user.uid || canDonateTo(profile.bloodGroup, r.bloodGroup)
    );
    list.innerHTML = "";
    if (shown.length === 0) {
      list.innerHTML = '<p class="muted">No open requests right now.</p>';
      return;
    }
    for (const request of shown) list.appendChild(buildCard(request, user, profile));
  };

  matchOnly.addEventListener("change", draw);

  const openRequests = query(collection(db, "requests"), where("status", "==", "open"));
  onSnapshot(
    openRequests,
    (snapshot) => {
      requests = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      // newest first (sorted here so Firestore needs no extra index)
      requests.sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
      draw();
    },
    () => { list.textContent = "Could not load requests."; }
  );
});

function buildCard(r, user, profile) {
  const responders = r.responderIds || [];
  const isOwner = r.requesterId === user.uid;
  const hasResponded = responders.includes(user.uid);
  const compatible = profile.isDonor && canDonateTo(profile.bloodGroup, r.bloodGroup);
  const canRespond = compatible && isEligible(profile);

  const card = document.createElement("div");
  card.className = "card";
  card.innerHTML = `
    <span class="badge">${esc(r.bloodGroup)}</span>
    <strong>${esc(r.hospital)}</strong>
    ${compatible && !isOwner ? '<span class="tag">You can donate</span>' : ""}
    <p>${esc(r.district)} - ${Number(r.units)} unit(s) - <b>${esc(r.urgency)}</b></p>
    <p class="muted">By ${esc(r.requesterName)}${r.createdAt ? " on " + formatDate(r.createdAt.toDate()) : ""}</p>
    <p class="muted">${responders.length} donor(s) ready to help</p>
    <div class="actions">
      <a class="btn light" href="tel:${esc(r.phone)}">Call</a>
    </div>
    <div class="responders"></div>`;

  const actions = card.querySelector(".actions");
  const requestRef = doc(db, "requests", r.id);

  if (isOwner) {
    actions.appendChild(makeButton("Mark fulfilled", () => updateDoc(requestRef, { status: "fulfilled" })));
    // ITEM 8: the owner sees who is ready to help
    renderResponders(card.querySelector(".responders"), responders);
  } else if (canRespond) {
    const respond = makeButton(
      hasResponded ? "Responded" : "I can donate",
      () => updateDoc(requestRef, { responderIds: arrayUnion(user.uid) })
    );
    respond.disabled = hasResponded;
    actions.appendChild(respond);
  }
  return card;
}

// A button that runs an async action and shows an error if it fails.
function makeButton(text, action) {
  const button = document.createElement("button");
  button.textContent = text;
  button.addEventListener("click", async () => {
    button.disabled = true;
    try {
      await action(); // the live list refreshes automatically afterwards
    } catch (error) {
      alert(friendlyError(error));
      button.disabled = false;
    }
  });
  return button;
}
