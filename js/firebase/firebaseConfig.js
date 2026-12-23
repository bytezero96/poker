
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyBr62qlBQigq1FpIvyDa9TOiWccWgnt4Y0",
  authDomain: "royal-flush-pokerx.firebaseapp.com",
  projectId: "royal-flush-pokerx",
  storageBucket: "royal-flush-pokerx.firebasestorage.app",
  messagingSenderId: "972860295303",
  appId: "1:972860295303:web:1cab331bea9d22a2025022"
};

// Inicialização do Firebase
const app = initializeApp(firebaseConfig);

// Serviços
const auth = getAuth(app);
const db = getFirestore(app);

export { app, auth, db };
