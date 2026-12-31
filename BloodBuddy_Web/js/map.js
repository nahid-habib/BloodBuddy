
import {
  db, requireLogin, collection, query, where, onSnapshot,
  fillSelect, BLOOD_GROUPS, esc, donorGroupsFor, distanceKm, hasLocation, getMyLocation, isEligible,
} from "./common.js";

const bloodGroup = document.getElementById("blood-group");
const radius = document.getElementById("radius");
const showDonors = document.getElementById("show-donors");
const showRequests = document.getElementById("show-requests");
const message = document.getElementById("message");
const nearList = document.getElementById("near-list");

fillSelect(bloodGroup, BLOOD_GROUPS, "Any");

// the map starts over Bangladesh until we know where the user is
const map = L.map("map").setView([23.8, 90.4], 7);
L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 19,
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
}).addTo(map);
const markers = L.layerGroup().addTo(map);

requireLogin((user, profile) => {
  let me = hasLocation(profile) ? { lat: profile.lat, lng: profile.lng } : null;
  let donors = [];
  let requests = [];
  let firstFit = true;

  // ---- data (live) -------------------------------------------------
  onSnapshot(
    query(collection(db, "users"), where("isDonor", "==", true), where("isAvailable", "==", true)),
    (snapshot) => {
      donors = snapshot.docs.map((d) => ({ uid: d.id, ...d.data() })).filter((d) => d.uid !== user.uid && hasLocation(d));
      draw();
    },
    () => { message.textContent = "Could not load donors."; }
  );
  onSnapshot(
    query(collection(db, "requests"), where("status", "==", "open")),
    (snapshot) => {
      requests = snapshot.docs.map((d) => ({ id: d.id, ...d.data() })).filter(hasLocation);
      draw();
    },
    () => { message.textContent = "Could not load requests."; }
  );

  // ---- "use my current location" (only for this visit, not saved) ----
  document.getElementById("locate").addEventListener("click", async () => {
    message.textContent = "Finding you...";
    try {
      me = await getMyLocation(3);
      message.textContent = "";
      firstFit = true;
      draw();
    } catch (error) {
      message.textContent = error.message;
    }
  });

  for (const control of [bloodGroup, radius, showDonors, showRequests]) {
    control.addEventListener("change", () => { firstFit = true; draw(); });
  }

  // ---- drawing -------------------------------------------------------
  function draw() {
    markers.clearLayers();
    nearList.innerHTML = "";
    const points = []; // everything shown, for fitting the map

    const km = (item) => (me ? distanceKm(me.lat, me.lng, item.lat, item.lng) : null);
    const maxKm = Number(radius.value);
    const inRange = (item) => !me || !maxKm || km(item) <= maxKm;
    const wanted = bloodGroup.value;

    const rows = [];

    if (showDonors.checked) {
      const allowed = wanted ? donorGroupsFor(wanted) : null; // compatible groups
      for (const donor of donors) {
        if (allowed && !allowed.includes(donor.bloodGroup)) continue;
        if (!inRange(donor)) continue;
        rows.push({ kind: "donor", item: donor, km: km(donor) });
      }
    }
    if (showRequests.checked) {
      for (const request of requests) {
        if (wanted && request.bloodGroup !== wanted) continue;
        if (!inRange(request)) continue;
        rows.push({ kind: "request", item: request, km: km(request) });
      }
    }
    rows.sort((a, b) => (a.km ?? 0) - (b.km ?? 0));

    for (const row of rows) {
      const { item } = row;
      const color = row.kind === "donor" ? "#1565c0" : "#c62828";
      const distance = row.km === null ? "" : ` - ${row.km.toFixed(1)} km away`;
      const text = row.kind === "donor"
        ? `<b>${esc(item.name)}</b> (${esc(item.bloodGroup)})<br>${esc(item.district)} - ${isEligible(item) ? "Ready to donate" : "Not eligible yet"}${distance}<br><a href="tel:${esc(item.phone)}">Call ${esc(item.phone)}</a>`
        : `<b>${esc(item.hospital)}</b><br>Needs ${esc(item.bloodGroup)} - ${Number(item.units)} unit(s) - ${esc(item.urgency)}${distance}<br><a href="tel:${esc(item.phone)}">Call ${esc(item.phone)}</a>`;

      L.circleMarker([item.lat, item.lng], { radius: 9, color, fillColor: color, fillOpacity: 0.8 })
        .bindPopup(text)
        .addTo(markers);
      points.push([item.lat, item.lng]);

      const card = document.createElement("div");
      card.className = "card";
      card.innerHTML = `<span class="badge" style="background:${color}">${esc(item.bloodGroup)}</span>
        <strong>${esc(row.kind === "donor" ? item.name : item.hospital)}</strong>
        <span class="tag">${row.kind === "donor" ? "Donor" : "Request"}</span>
        <p class="muted">${esc(item.district)}${distance}</p>
        <a class="btn light" href="tel:${esc(item.phone)}">Call</a>`;
      nearList.appendChild(card);
    }

    if (me) {
      L.circleMarker([me.lat, me.lng], { radius: 8, color: "#1b6e3c", fillColor: "#1b6e3c", fillOpacity: 1 })
        .bindPopup("You are here (approximate)")
        .addTo(markers);
      points.push([me.lat, me.lng]);
    }

    if (rows.length === 0) {
      nearList.innerHTML = '<p class="muted">Nothing to show on the map with these filters.</p>';
    }
    if (firstFit && points.length > 0) {
      map.fitBounds(points, { padding: [30, 30], maxZoom: 13 });
      if (rows.length > 0) firstFit = false; // keep fitting until real data has arrived
    }
  }

  draw();
});
