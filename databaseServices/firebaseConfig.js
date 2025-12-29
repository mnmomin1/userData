import { initializeApp, getApps } from "firebase/app";
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyDnd1kYC8bk-I11MqzOLp25Dh9HC9mt8v8",
  authDomain: "userdata-b13c0.firebaseapp.com",
  projectId: "userdata-b13c0",
  storageBucket: "userdata-b13c0.firebasestorage.app",
  messagingSenderId: "89439234468",
  appId: "1:89439234468:web:ee0ca8761aae7423d27931"
};

// Initialize Firebase
const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
const db = getFirestore(app);

export { app, db };