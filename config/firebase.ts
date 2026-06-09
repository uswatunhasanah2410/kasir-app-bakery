// config/firebase.ts
import { initializeApp } from 'firebase/app';
// @ts-ignore
import { getReactNativePersistence, initializeAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import AsyncStorage from '@react-native-async-storage/async-storage';

const firebaseConfig = {
  apiKey: "AIzaSyDjmVEcE1wtwPqg_KRv5RrlAgCI5dgISZ8",
  authDomain: "kasir-c9b3b.firebaseapp.com",
  projectId: "kasir-c9b3b",
  storageBucket: "kasir-c9b3b.firebasestorage.app",
  messagingSenderId: "400193069652",
  appId: "1:400193069652:android:dd94cf9672b637619843c1"
};

const app = initializeApp(firebaseConfig);

export const auth = initializeAuth(app, {
  persistence: getReactNativePersistence(AsyncStorage)
});

export const db = getFirestore(app);
export const storage = getStorage(app);