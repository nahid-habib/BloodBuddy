
import {
  db, requireLogin, collection, query, where, onSnapshot, addDoc, doc, updateDoc, Timestamp,
  formatDate, isEligible, nextEligibleDate, friendlyError,
} from "./common.js";

const eligibility = document.getElementById("eligibility");
const form = document.getElementById("donation-form");
const message = document.getElementById("message");
const dateInput = document.getElementById("date");
const list = document.getElementById("donation-list");

requireLogin((user, profile) => {
  if (!profile.isDonor) {
    eligibility.textContent = 'Turn on "I am a donor" in your profile to track donations.';
    form.hidden = true;
    return;
  }

  // the date picker: today by default, no future dates
  const today = new Date().toLocaleDateString("en-CA"); // gives YYYY-MM-DD
  dateInput.value = today;
  dateInput.max = today;

  showEligibility(profile);

  // list of past donations (live)
  const myDonations = query(collection(db, "donations"), where("donorId", "==", user.uid));
  onSnapshot(myDonations, (snapshot) => {
    const items = snapshot.docs.map((d) => d.data()).sort((a, b) => b.date.toMillis() - a.date.toMillis());
    list.innerHTML = items.length === 0 ? '<p class="muted">No donations logged yet.</p>' : "";
    for (const item of items) {
      const row = document.createElement("div");
      row.className = "card";
      row.textContent = formatDate(item.date.toDate());
      list.appendChild(row);
    }
  });

  // log a new donation
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    message.textContent = "";
    const date = new Date(dateInput.value + "T00:00:00");

    try {
      await addDoc(collection(db, "donations"), { donorId: user.uid, date });

      // only move lastDonationDate forward, never backwards
      const last = profile.lastDonationDate?.toDate();
      if (!last || date > last) {
        await updateDoc(doc(db, "users", user.uid), { lastDonationDate: date });
        profile.lastDonationDate = Timestamp.fromDate(date);
      }
      showEligibility(profile);
      message.textContent = "Donation logged.";
    } catch (error) {
      message.textContent = friendlyError(error);
    }
  });
});

function showEligibility(profile) {
  if (isEligible(profile)) {
    eligibility.textContent = "You are eligible to donate now.";
    return;
  }
  const next = nextEligibleDate(profile);
  const daysLeft = Math.ceil((next - new Date()) / (24 * 60 * 60 * 1000));
  eligibility.textContent = `Next eligible: ${formatDate(next)} (${daysLeft} days left)`;
}
