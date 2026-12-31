// Feature 1 (login) + forgot password: index.html
import {
  auth, onAuthStateChanged, signInWithEmailAndPassword, sendPasswordResetEmail, friendlyError,
} from "./common.js";

const form = document.getElementById("login-form");
const message = document.getElementById("message");
const button = form.querySelector("button");

// Already logged in? Go straight to the app.
onAuthStateChanged(auth, (user) => {
  if (user) location.href = "home.html";
});

form.addEventListener("submit", async (event) => {
  event.preventDefault(); // stop the browser from reloading the page
  message.className = "msg";
  message.textContent = "";
  button.disabled = true;

  try {
    await signInWithEmailAndPassword(
      auth,
      document.getElementById("email").value.trim(),
      document.getElementById("password").value
    );
    // onAuthStateChanged above now redirects to home.html
  } catch (error) {
    message.textContent = friendlyError(error);
    button.disabled = false;
  }
});

// ITEM 12: "Forgot password?" sends Firebase's reset email to the typed address
document.getElementById("forgot").addEventListener("click", async (event) => {
  event.preventDefault();
  const email = document.getElementById("email").value.trim();
  message.className = "msg";
  if (!email) {
    message.textContent = "Type your email address above first, then click Forgot password.";
    return;
  }
  try {
    await sendPasswordResetEmail(auth, email);
    message.className = "ok";
    message.textContent = "If this email has an account, a reset link was sent. Check your inbox and spam folder.";
  } catch (error) {
    message.textContent = friendlyError(error);
  }
});
