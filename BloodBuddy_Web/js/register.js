
import {
  auth, db, createUserWithEmailAndPassword, doc, setDoc,
  fillSelect, BLOOD_GROUPS, DISTRICTS, friendlyError,
} from "./common.js";

const form = document.getElementById("register-form");
const message = document.getElementById("message");
const button = form.querySelector("button");
const value = (id) => document.getElementById(id).value.trim();

fillSelect(document.getElementById("blood-group"), BLOOD_GROUPS, "Select");
fillSelect(document.getElementById("district"), DISTRICTS, "Select");

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  message.textContent = "";

  if (document.getElementById("password").value !== document.getElementById("confirm").value) {
    message.textContent = "Passwords do not match.";
    return;
  }

  button.disabled = true;
  let credential = null;
  try {
    // 1) create the login
    credential = await createUserWithEmailAndPassword(auth, value("email"), document.getElementById("password").value);

    // 2) save the profile; the document id is the user's uid
    await setDoc(doc(db, "users", credential.user.uid), {
      name: value("name"),
      phone: value("phone"),
      bloodGroup: value("blood-group"),
      district: value("district"),
      isDonor: value("role") === "donor",
      isAvailable: true,
      lastDonationDate: null,
    });

    location.href = "home.html";
  } catch (error) {
    // do not leave a login without a profile behind
    if (credential) await credential.user.delete().catch(() => {});
    message.textContent = friendlyError(error);
    button.disabled = false;
  }
});
