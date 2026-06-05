import { initializeApp, getApps, getApp } from 'firebase/app';

const firebaseConfig = {
  apiKey: 'AIzaSyDA1y0e8T63qgqLHaIhNiiIMFnBc1-0dhk',
  authDomain: 'aura-edu-score.firebaseapp.com',
  projectId: 'aura-edu-score',
  storageBucket: 'aura-edu-score.firebasestorage.app',
  messagingSenderId: '1008427608994',
  appId: '1:1008427608994:web:65648a0ed654ffd5fea0fb',
};

export const firebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig);
