// ----- Init Firebase -----
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import {
  getAuth, signInAnonymously, onAuthStateChanged,
  GoogleAuthProvider, signInWithPopup
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import {
  getFirestore, collection, addDoc, serverTimestamp,
  query, orderBy, onSnapshot, doc, deleteDoc
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyBj2pTOw4aHDs59Ry-J7TLDfFQSNNPEKLE",
  authDomain: "malia-30.firebaseapp.com",
  projectId: "malia-30",
  storageBucket: "malia-30.firebasestorage.app",
  messagingSenderId: "467777755590",
  appId: "1:467777755590:web:b9fee74b0b0b39afbc3ac7"
};

// ========= MAP WIRING =========
import * as L from "https://unpkg.com/leaflet@1.9.4/dist/leaflet-src.esm.js";
import { getDoc, setDoc, onSnapshot as onDocSnapshot } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";



const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// Everyone signs in anonymously by default (enables posting)
signInAnonymously(auth).catch(console.error);

// Optional admin sign-in helper in console:
//   g() to sign in with Google; o() to sign out
window.g = async () => { await signInWithPopup(auth, new GoogleAuthProvider()); };
window.o = async () => { (await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js")).signOut(auth); };

// ----- Guestbook wiring -----
const postsRef = collection(db, "posts");
const q = query(postsRef, orderBy("createdAt", "desc"));

const ul = document.getElementById("posts");
const form = document.getElementById("postForm");
const nameEl = document.getElementById("name");
const msgEl = document.getElementById("message");
const hintEl = document.getElementById("postHint");

let currentUserEmail = null;
onAuthStateChanged(auth, (u) => { currentUserEmail = u?.email || null; });

// Render posts live
onSnapshot(q, (snap) => {
  ul.innerHTML = "";
  snap.forEach((d) => {
    const p = d.data();
    const li = document.createElement("li");
    li.style.cssText = "background:#0b0b44;padding:8px;border:2px outset #66f;border-radius:4px;";

    const who = (p.name || "Guest").toString().slice(0, 40);
    const msg = (p.message || "").toString().slice(0, 300);

    // textContent prevents HTML injection
    const head = document.createElement("div");
    head.style.fontWeight = "bold";
    head.textContent = who;

    const body = document.createElement("div");
    body.style.whiteSpace = "pre-wrap";
    body.textContent = msg;

    li.appendChild(head);
    li.appendChild(body);

    // Show a tiny delete button if you're admin (rules enforce server-side)
    if (currentUserEmail) {
      const del = document.createElement("button");
      del.textContent = "Delete";
      del.className = "ie-toolbtn";
      del.style.marginTop = "6px";
      del.addEventListener("click", async () => {
        try { await deleteDoc(doc(db, "posts", d.id)); }
        catch (e) { alert("Delete failed (not admin or error)."); console.error(e); }
      });
      li.appendChild(del);
    }

    ul.appendChild(li);
  });
});

// Client-side light spam guard (per-device throttle)
function tooSoon() {
  const now = Date.now();
  const last = Number(localStorage.getItem("guestbook_last") || 0);
  if (now - last < 15_000) return true; // 15s
  localStorage.setItem("guestbook_last", String(now));
  return false;
}

// Handle submit
form?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const name = nameEl.value.trim().slice(0, 40);
  const message = msgEl.value.trim().slice(0, 300);
  if (!message) return;

  if (tooSoon()) {
    hintEl.textContent = "Easy tiger 😅 — try again in a few seconds.";
    return;
  }

  try {
    // createdAt == request.time (enforced by rules)
    await addDoc(postsRef, { name, message, createdAt: serverTimestamp() });
    form.reset();
    hintEl.textContent = "Posted! 💌";
  } catch (err) {
    console.error(err);
    hintEl.textContent = "Post failed — are you online?";
  }
});


// Elements
const mapEl = document.getElementById("mapEl");
const signInBtn = document.getElementById("signInBtn");
const movePinBtn = document.getElementById("movePinBtn");
const useLocationBtn = document.getElementById("useLocationBtn");

const pinRef = doc(db, "map", "pin"); // { lat, lng }

let map, marker;

// Show admin controls when you're signed in (non-anon)
onAuthStateChanged(auth, (u) => {
  const isAdmin = !!u && !u.isAnonymous;
  movePinBtn.hidden = !isAdmin;
  useLocationBtn.hidden = !isAdmin;
});

// One-tap Google sign-in for admin
signInBtn?.addEventListener("click", async () => {
  try {
    await signInWithPopup(auth, new GoogleAuthProvider());
  } catch (e) {
    console.error(e);
    alert("Sign-in failed.");
  }
});

// Init Leaflet map
async function initMap() {
  if (!mapEl) return;
  // Default center: Denver
const fallback = { lat: 39.7538, lng: -105.0093 };

  try {
    const snap = await getDoc(pinRef);
    const start = snap.exists() ? snap.data() : fallback;

    map = L.map("mapEl").setView([start.lat, start.lng], 15);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap",
    }).addTo(map);

    marker = L.marker([start.lat, start.lng], { draggable: false }).addTo(map);

    // Live updates: when Firestore pin changes, move marker (unless we're dragging)
    onDocSnapshot(pinRef, (s) => {
      const d = s.data();
      if (!d) return;
      if (!marker.dragging.enabled()) {
        marker.setLatLng([d.lat, d.lng]);
      }
    });
  } catch (e) {
    console.error("Map init error:", e);
  }
}
initMap();

// Toggle drag/save
movePinBtn?.addEventListener("click", async () => {
  if (!marker) return;
  if (!marker.dragging.enabled()) {
    marker.dragging.enable();
    movePinBtn.textContent = "💾 Save Pin";
  } else {
    const { lat, lng } = marker.getLatLng();
    try {
      await setDoc(pinRef, { lat, lng });
      marker.dragging.disable();
      movePinBtn.textContent = "🖱 Move Pin";
    } catch (e) {
      console.error(e);
      alert("Could not save pin (check rules/sign-in).");
    }
  }
});

// Use browser geolocation (works on https and on localhost)
useLocationBtn?.addEventListener("click", () => {
  if (!navigator.geolocation) return alert("Geolocation not supported.");
  navigator.geolocation.getCurrentPosition(async (pos) => {
    const lat = pos.coords.latitude;
    const lng = pos.coords.longitude;
    if (marker) {
      marker.setLatLng([lat, lng]);
      map?.setView([lat, lng], 17);
    }
    try {
      await setDoc(pinRef, { lat, lng });
    } catch (e) {
      console.error(e);
      alert("Could not save pin (check rules/sign-in).");
    }
  }, (err) => {
    alert("Location error: " + err.message);
  }, { enableHighAccuracy: true, timeout: 10000 });
});