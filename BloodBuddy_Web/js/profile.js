
import {
  db, requireLogin, doc, updateDoc,
  fillSelect, BLOOD_GROUPS, DISTRICTS, formatDate, friendlyError, getMyLocation, hasLocation,
} from "./common.js";

const form = document.getElementById("profile-form");
const message = document.getElementById("message");
const button = form.querySelector("button");
const isDonor = document.getElementById("is-donor");
const isAvailable = document.getElementById("is-available");
const value = (id) => document.getElementById(id).value.trim();

fillSelect(document.getElementById("blood-group"), BLOOD_GROUPS);
fillSelect(document.getElementById("district"), DISTRICTS);

requireLogin((user, profile) => {
  // 1) show the saved profile in the form
  document.getElementById("name").value = profile.name;
  document.getElementById("phone").value = profile.phone;
  document.getElementById("blood-group").value = profile.bloodGroup;
  document.getElementById("district").value = profile.district;
  isDonor.checked = profile.isDonor;
  isAvailable.checked = profile.isAvailable;
  document.getElementById("last-donation").textContent =
    profile.lastDonationDate ? formatDate(profile.lastDonationDate.toDate()) : "not recorded yet";

  // only donors can be "available"
  const syncAvailability = () => { isAvailable.disabled = !isDonor.checked; };
  isDonor.addEventListener("change", syncAvailability);
  syncAvailability();

  // 2) save changes (lastDonationDate is NOT touched here)
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    message.textContent = "";
    button.disabled = true;

    try {
      await updateDoc(doc(db, "users", user.uid), {
        name: value("name"),
        phone: value("phone"),
        bloodGroup: value("blood-group"),
        district: value("district"),
        isDonor: isDonor.checked,
        isAvailable: isAvailable.checked,
      });
      message.textContent = "Profile saved.";
    } catch (error) {
      message.textContent = friendlyError(error);
    }
    button.disabled = false;
  });

  setupLocation(user, profile);
});

// ITEM 13: optional approximate location for the map page
function setupLocation(user, profile) {
  const status = document.getElementById("location-status");
  const note = document.getElementById("location-message");
  const shareButton = document.getElementById("share-btn");
  const removeButton = document.getElementById("remove-btn");

  const show = () => {
    status.textContent = hasLocation(profile)
      ? `Shared (about ${profile.lat}, ${profile.lng}).`
      : "Not shared.";
    removeButton.hidden = !hasLocation(profile);
  };
  show();

  shareButton.addEventListener("click", async () => {
    note.textContent = "";
    shareButton.disabled = true;
    try {
      const place = await getMyLocation(2); // 2 decimals = about 1 km
      await updateDoc(doc(db, "users", user.uid), { lat: place.lat, lng: place.lng });
      profile.lat = place.lat;
      profile.lng = place.lng;
      note.textContent = "Location saved.";
    } catch (error) {
      note.textContent = error.code ? friendlyError(error) : error.message;
    }
    show();
    shareButton.disabled = false;
  });

  removeButton.addEventListener("click", async () => {
    note.textContent = "";
    try {
      await updateDoc(doc(db, "users", user.uid), { lat: null, lng: null });
      profile.lat = null;
      profile.lng = null;
      note.textContent = "Location removed.";
    } catch (error) {
      note.textContent = friendlyError(error);
    }
    show();
  });
}
