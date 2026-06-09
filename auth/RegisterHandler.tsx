// auth/RegisterHandler.tsx
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { doc, setDoc, getDoc, serverTimestamp } from 'firebase/firestore';
import { Alert } from 'react-native';
import { auth, db } from '../config/firebase';

// ─── Types ────────────────────────────────────────────────────────────────────

export type UserRole = 'owner' | 'kasir';

export type UserData = {
  uid: string;
  name: string;
  email: string;
  role: UserRole;
  ownerId: string | null;   // null jika role = owner, berisi UID owner jika role = kasir
  isProfileComplete: boolean;
  createdAt: any;
};

type RegisterData = {
  name: string;
  email: string;
  password: string;
};

type RegisterResult = {
  success: boolean;
  message?: string;
  uid?: string;
};

// ─── Register Owner (flow normal dari RegisterScreen) ─────────────────────────

export const handleRegistration = async (
  data: RegisterData
): Promise<RegisterResult> => {
  const { name, email, password } = data;

  if (!name.trim() || !email.trim() || !password.trim()) {
    Alert.alert('Perhatian', 'Nama lengkap, email, dan password wajib diisi');
    return { success: false, message: 'Field wajib tidak lengkap' };
  }

  if (password.length < 6) {
    Alert.alert('Perhatian', 'Password minimal 6 karakter');
    return { success: false, message: 'Password terlalu pendek' };
  }

  try {
    // 1. Buat akun di Firebase Auth
    const userCredential = await createUserWithEmailAndPassword(
      auth,
      email.trim().toLowerCase(),
      password
    );

    const uid = userCredential.user.uid;

    // 2. Simpan data user ke Firestore dengan role 'owner'
    const userData: UserData = {
      uid,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      role: 'owner',       // ← registrasi normal = pemilik toko
      ownerId: null,       // owner tidak punya ownerId
      isProfileComplete: false,
      createdAt: serverTimestamp(),
    };

    await setDoc(doc(db, 'users', uid), userData);

    Alert.alert(
      'Pendaftaran Berhasil',
      'Akun berhasil dibuat! Silakan lengkapi profil toko Anda.',
      [{ text: 'OK' }]
    );

    return { success: true, message: 'Pendaftaran berhasil', uid };

  } catch (error: any) {
    let message = 'Pendaftaran gagal. Coba lagi nanti.';

    if (error.code === 'auth/email-already-in-use') {
      message = 'Email sudah terdaftar. Gunakan email lain atau masuk.';
    } else if (error.code === 'auth/invalid-email') {
      message = 'Format email tidak valid.';
    } else if (error.code === 'auth/weak-password') {
      message = 'Password terlalu lemah. Minimal 6 karakter.';
    }

    Alert.alert('Gagal', message);
    return { success: false, message };
  }
};

// ─── Cek profil & ambil data user lengkap dari Firestore ─────────────────────

export const checkProfileStatus = async (uid: string): Promise<boolean> => {
  const snap = await getDoc(doc(db, 'users', uid));
  return snap.exists() ? snap.data()?.isProfileComplete === true : false;
};

export const getUserData = async (uid: string): Promise<UserData | null> => {
  const snap = await getDoc(doc(db, 'users', uid));
  if (!snap.exists()) return null;
  return snap.data() as UserData;
};
