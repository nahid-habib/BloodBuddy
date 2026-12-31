
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getAuth, onAuthStateChanged, signOut,
  createUserWithEmailAndPassword, signInWithEmailAndPassword, sendPasswordResetEmail,
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  getFirestore, doc, getDoc, setDoc, addDoc, updateDoc, deleteDoc, collection,
  query, where, onSnapshot, arrayUnion, Timestamp,
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";


const firebaseConfig = {
  apiKey: "AIzaSyAoBCsw-vkbt59muJKnWEAS_PMC4rlYTpo",
  authDomain: "bloodbuddy-f3d1c.firebaseapp.com",
  projectId: "bloodbuddy-f3d1c",
  storageBucket: "bloodbuddy-f3d1c.firebasestorage.app",
  messagingSenderId: "829867788367",
  appId: "1:829867788367:web:b0ee147af8dc96a3c4423a",
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);


export {
  onAuthStateChanged, signOut, createUserWithEmailAndPassword, signInWithEmailAndPassword, sendPasswordResetEmail,
  doc, getDoc, setDoc, addDoc, updateDoc, deleteDoc, collection, query, where, onSnapshot, arrayUnion, Timestamp,
};


export const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
export const DISTRICTS = [
  "Dhaka", "Gazipur", "Narayanganj", "Chattogram", "Rajshahi",
  "Khulna", "Barishal", "Sylhet", "Rangpur", "Mymensingh",
];

const CAN_GIVE_TO = {
  "O-": ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"],
  "O+": ["O+", "A+", "B+", "AB+"],
  "A-": ["A-", "A+", "AB-", "AB+"],
  "A+": ["A+", "AB+"],
  "B-": ["B-", "B+", "AB-", "AB+"],
  "B+": ["B+", "AB+"],
  "AB-": ["AB-", "AB+"],
  "AB+": ["AB+"],
};
export const canDonateTo = (donorGroup, patientGroup) => (CAN_GIVE_TO[donorGroup] || []).includes(patientGroup);

export const donorGroupsFor = (patientGroup) => BLOOD_GROUPS.filter((g) => canDonateTo(g, patientGroup));

export const URGENCY_LEVELS = ["Normal", "Urgent", "Critical"];
export const GAP_DAYS = 120; 


export function requireLogin(onReady) {
  const logoutButton = document.getElementById("logout-btn");
  if (logoutButton) logoutButton.addEventListener("click", () => signOut(auth));

  onAuthStateChanged(auth, async (user) => {
    if (!user) {
      location.href = "index.html";
      return;
    }
    const snapshot = await getDoc(doc(db, "users", user.uid));
    if (!snapshot.exists()) {
      await signOut(auth); // account without a profile: start again
      return;
    }
    onReady(user, snapshot.data());
  });
}


export function fillSelect(select, items, firstLabel) {
  select.innerHTML = "";
  if (firstLabel !== undefined) select.add(new Option(firstLabel, ""));
  for (const item of items) select.add(new Option(item, item));
}


export function esc(text) {
  const map = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return String(text ?? "").replace(/[&<>"']/g, (char) => map[char]);
}

export function formatDate(date) {
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}


export function nextEligibleDate(profile) {
  const last = profile.lastDonationDate?.toDate();
  return last ? new Date(last.getTime() + GAP_DAYS * 24 * 60 * 60 * 1000) : null;
}

export function isEligible(profile) {
  const next = nextEligibleDate(profile);
  return !next || next <= new Date();
}


export function getMyLocation(decimals = 2) {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("This browser cannot share a location."));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const f = 10 ** decimals;
        resolve({
          lat: Math.round(position.coords.latitude * f) / f,
          lng: Math.round(position.coords.longitude * f) / f,
        });
      },
      (error) => reject(new Error(
        error.code === 1
          ? "Location permission was denied. Allow it in the browser address bar and try again."
          : "Could not get your location. Try again."
      )),
      { timeout: 10000 }
    );
  });
}


export function distanceKm(lat1, lng1, lat2, lng2) {
  const rad = (deg) => (deg * Math.PI) / 180;
  const a = Math.sin(rad(lat2 - lat1) / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lng2 - lng1) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(a));
}

export const hasLocation = (item) => typeof item?.lat === "number" && typeof item?.lng === "number";


const responderCache = new Map();

export async function renderResponders(container, uids) {
  if (uids.length === 0) {
    container.innerHTML = '<p class="muted">No donors have responded yet.</p>';
    return;
  }
  container.innerHTML = '<p class="muted">Loading donors...</p>';
  try {
    const people = await Promise.all(uids.map(async (uid) => {
      if (!responderCache.has(uid)) {
        const snapshot = await getDoc(doc(db, "users", uid));
        responderCache.set(uid, snapshot.exists() ? snapshot.data() : null);
      }
      return responderCache.get(uid);
    }));
    container.innerHTML = "";
    for (const person of people.filter(Boolean)) {
      const row = document.createElement("div");
      row.className = "responder";
      row.innerHTML = `
        <span><span class="badge">${esc(person.bloodGroup)}</span><strong>${esc(person.name)}</strong>
        <span class="muted"> ${esc(person.district)}</span></span>
        <a class="btn light" href="tel:${esc(person.phone)}">Call ${esc(person.phone)}</a>`;
      container.appendChild(row);
    }
  } catch (error) {
    container.textContent = "Could not load the donors.";
  }
}


export function friendlyError(error) {
  const messages = {
    "auth/invalid-email": "That email address looks invalid.",
    "auth/invalid-credential": "Incorrect email or password.",
    "auth/user-not-found": "Incorrect email or password.",
    "auth/wrong-password": "Incorrect email or password.",
    "auth/email-already-in-use": "An account already exists for this email.",
    "auth/weak-password": "Password must be at least 6 characters.",
    "auth/network-request-failed": "No internet connection.",
    "auth/missing-email": "Type your email address first.",
    "auth/too-many-requests": "Too many attempts. Please wait a moment.",
    "permission-denied": "You do not have permission to do that. Publish the Firestore rules.",
    "auth/operation-not-allowed": "Email/Password sign-in is not enabled in Firebase (Authentication, Sign-in method).",
    "auth/invalid-api-key": "The apiKey in js/common.js is wrong or still a placeholder.",
    "auth/api-key-not-valid.-please-pass-a-valid-api-key.": "The apiKey in js/common.js is wrong.",
    "unavailable": "Cannot reach Firestore. Create the Firestore database in the Firebase console.",
    "not-found": "Firestore database not found. Create it in the Firebase console.",
  };
  console.error(error); 
  return messages[error?.code] || "Something went wrong (" + (error?.code || error?.message || "unknown") + ").";
}
