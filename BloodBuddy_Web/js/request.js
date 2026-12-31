// Feature 4 (post a request): request.html
import {
  db, requireLogin, addDoc, collection,
  fillSelect, BLOOD_GROUPS, DISTRICTS, URGENCY_LEVELS, friendlyError, getMyLocation,
} from "./common.js";

const form = document.getElementById("request-form");
const message = document.getElementById("message");
const button = form.querySelector("button");
const shareLocation = document.getElementById("share-location");
const value = (id) => document.getElementById(id).value.trim();

fillSelect(document.getElementById("blood-group"), BLOOD_GROUPS, "Select");
fillSelect(document.getElementById("district"), DISTRICTS);
fillSelect(document.getElementById("urgency"), URGENCY_LEVELS);

requireLogin((user, profile) => {
  // pre-fill with the logged-in user's details
  document.getElementById("phone").value = profile.phone;
  document.getElementById("district").value = profile.district;

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    message.textContent = "";
    button.disabled = true;

    try {
      const request = {
        requesterId: user.uid,
        requesterName: profile.name,
        bloodGroup: value("blood-group"),
        hospital: value("hospital"),
        district: value("district"),
        phone: value("phone"),
        units: Number(value("units")),
        urgency: value("urgency"),
        status: "open",
        createdAt: new Date(),
        responderIds: [],
      };

      // ITEM 13: optional map point (3 decimals = about 100 m, it is a hospital)
      if (shareLocation.checked) {
        const place = await getMyLocation(3);
        request.lat = place.lat;
        request.lng = place.lng;
      }

      await addDoc(collection(db, "requests"), request);
      location.href = "home.html"; // the new request is now in the live feed
    } catch (error) {
      message.textContent = error.code ? friendlyError(error) : error.message;
      button.disabled = false;
    }
  });
});
