

import {
  db, requireLogin, collection, query, where, onSnapshot,
  fillSelect, BLOOD_GROUPS, DISTRICTS, esc, formatDate, isEligible, nextEligibleDate, donorGroupsFor,
} from "./common.js";

const bloodGroup = document.getElementById("blood-group");
const compatible = document.getElementById("compatible");
const district = document.getElementById("district");
const list = document.getElementById("donor-list");

fillSelect(bloodGroup, BLOOD_GROUPS, "Any");
fillSelect(district, DISTRICTS, "Any");

requireLogin((user) => {
  let stopListening = null;
  let donorsFromDatabase = [];

  // Draw the list using the current dropdowns (no new database request needed).
  function draw() {
    const wanted = bloodGroup.value;
    const allowed = !wanted ? null : compatible.checked ? donorGroupsFor(wanted) : [wanted];

    const donors = donorsFromDatabase
      .filter((d) => d.uid !== user.uid) // do not show myself
      .filter((d) => !allowed || allowed.includes(d.bloodGroup))
      .sort((a, b) =>
        // exact match first, then donors who are ready to give, then the rest
        (Number(b.bloodGroup === wanted) - Number(a.bloodGroup === wanted)) ||
        (Number(isEligible(b)) - Number(isEligible(a)))
      );

    list.innerHTML = donors.length === 0 ? '<p class="muted">No donors found.</p>' : "";
    for (const donor of donors) list.appendChild(buildCard(donor, wanted));
  }

  // Ask the database only for available donors (+ the district if chosen).
  function search() {
    if (stopListening) stopListening(); // stop the previous search
    const filters = [where("isDonor", "==", true), where("isAvailable", "==", true)];
    if (district.value) filters.push(where("district", "==", district.value));

    stopListening = onSnapshot(
      query(collection(db, "users"), ...filters),
      (snapshot) => {
        donorsFromDatabase = snapshot.docs.map((d) => ({ uid: d.id, ...d.data() }));
        draw();
      },
      () => { list.textContent = "Could not load donors."; }
    );
  }

  district.addEventListener("change", search);
  bloodGroup.addEventListener("change", draw);
  compatible.addEventListener("change", draw);
  search();
});

function buildCard(donor, wanted) {
  const status = isEligible(donor)
    ? "Ready to donate"
    : "Eligible from " + formatDate(nextEligibleDate(donor));
  const match = !wanted ? "" :
    donor.bloodGroup === wanted ? '<span class="tag exact">Exact match</span>' : '<span class="tag">Compatible</span>';

  const card = document.createElement("div");
  card.className = "card";
  card.innerHTML = `
    <span class="badge">${esc(donor.bloodGroup)}</span>
    <strong>${esc(donor.name)}</strong>${match}
    <p>${esc(donor.district)} - ${status}</p>
    <a class="btn" href="tel:${esc(donor.phone)}">Call</a>`;
  return card;
}
