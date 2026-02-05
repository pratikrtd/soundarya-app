// Use modular Firebase imports for Firebase v9+
// Fix: Use a more resilient import style for Firebase initializeApp
import * as firebaseApp from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { initializeFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

const firebaseConfig = {
  apiKey: process.env.API_KEY,
  authDomain: "store-12869.firebaseapp.com",
  databaseURL: "https://store-12869-default-rtdb.firebaseio.com",
  projectId: "store-12869",
  storageBucket: "store-12869.firebasestorage.app",
  messagingSenderId: "1078538222642",
  appId: "1:1078538222642:web:938e9e8ffc8a3d2657502b",
  measurementId: "G-433DTVLHE7"
};

// Initialize Firebase with the modular SDK initializeApp function
const app = firebaseApp.initializeApp(firebaseConfig);

// Improved Firestore initialization for restricted environments
// forceLongPolling: true is sometimes needed if experimentalAutoDetect fails
export const db = initializeFirestore(app, {
  experimentalAutoDetectLongPolling: true,
});

export const auth = getAuth(app);
export const storage = getStorage(app);
export const APP_ID = "soundarya-fullstack-v16";
