import { initializeApp } from 'firebase/app';
import { getAnalytics, isSupported as isAnalyticsSupported, logEvent } from 'firebase/analytics';
import { getAuth, signInAnonymously } from 'firebase/auth';
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  getDocs,
  query,
  orderBy,
  limit
} from 'firebase/firestore';

export const firebaseConfig = {
  apiKey: 'AIzaSyB02L2Uhg7pgttOp6qtJr1c9C066mcltXQ',
  authDomain: 'chaosverse-c1e7f.firebaseapp.com',
  projectId: 'chaosverse-c1e7f',
  storageBucket: 'chaosverse-c1e7f.firebasestorage.app',
  messagingSenderId: '59895676525',
  appId: '1:59895676525:web:7837b83cf09b0a0eeac964',
  measurementId: 'G-J8TNCZ30L7'
};

export const ADMOB_CONFIG = {
  packageName: 'com.chaosverse.game',
  appId: 'ca-app-pub-3286584236618316~3398661166',
  bannerId: 'ca-app-pub-3286584236618316/1709727863',
  rewardedInterstitialId: 'ca-app-pub-3286584236618316/4279838852',
  nativeAdvancedId: 'ca-app-pub-3286584236618316/7891992835',
  rewardedId: 'ca-app-pub-3286584236618316/5209777143'
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);
let analytics = null;

export const firebaseStatus = {
  projectId: firebaseConfig.projectId,
  analyticsReady: false,
  authUid: null,
  firestoreReady: false
};

export async function initFirebaseServices() {
  try {
    if (await isAnalyticsSupported()) {
      analytics = getAnalytics(app);
      firebaseStatus.analyticsReady = true;
      logEvent(analytics, 'app_open', { platform: 'web', package_name: ADMOB_CONFIG.packageName });
    }
  } catch {
    // Analytics blocked or offline
  }

  try {
    const cred = await signInAnonymously(auth);
    firebaseStatus.authUid = cred.user?.uid || null;
  } catch {
    // Anonymous auth not enabled or offline
  }
}

export function trackEvent(name, params = {}) {
  if (!analytics) return;
  try {
    logEvent(analytics, name, params);
  } catch {
    // ignore
  }
}

export async function syncPlayerScore(player) {
  const id = firebaseStatus.authUid || 'taj_king_local';
  try {
    await setDoc(
      doc(db, 'leaderboard', id),
      {
        displayName: player.displayName,
        level: player.level,
        trophies: player.trophies,
        character: player.currentCharacter,
        updatedAt: Date.now()
      },
      { merge: true }
    );
    firebaseStatus.firestoreReady = true;
    return true;
  } catch {
    return false;
  }
}

export async function fetchRemoteLeaderboard() {
  try {
    const q = query(collection(db, 'leaderboard'), orderBy('trophies', 'desc'), limit(10));
    const snap = await getDocs(q);
    const rows = [];
    snap.forEach((d) => rows.push({ id: d.id, ...d.data() }));
    firebaseStatus.firestoreReady = true;
    return rows;
  } catch {
    return null;
  }
}
