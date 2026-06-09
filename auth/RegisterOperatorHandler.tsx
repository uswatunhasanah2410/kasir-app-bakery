// auth/RegisterOperatorHandler.tsx
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
} from 'firebase/auth';
import {
  doc, setDoc, collection, getDocs, query, where, serverTimestamp,
} from 'firebase/firestore';
import { Alert } from 'react-native';
import { auth, db } from '../config/firebase';

// ─── Types ────────────────────────────────────────────────────────────────────

export type OperatorData = {
  uid: string;
  name: string;
  email: string;
  role: 'kasir';
  ownerId: string;
  isProfileComplete: true;
  isActive: boolean;
  createdAt: any;
};

type RegisterOperatorInput = {
  name: string;
  email: string;
  password: string;
  ownerId: string;
  ownerEmail: string;
  ownerPassword: string;
};

type RegisterOperatorResult = {
  success: boolean;
  message?: string;
  operator?: OperatorData;
};

// ─── Flag global untuk blokir onAuthStateChanged saat registrasi kasir ───────
// Ini mencegah App.tsx mengupdate currentUser ke kasir baru saat
// createUserWithEmailAndPassword otomatis login sebagai kasir
let _isRegisteringOperator = false;

export const isRegisteringOperator = () => _isRegisteringOperator;

// ─── Register Operator/Kasir ──────────────────────────────────────────────────

export const registerOperator = async (
  input: RegisterOperatorInput
): Promise<RegisterOperatorResult> => {
  const { name, email, password, ownerId, ownerEmail, ownerPassword } = input;

  // ── Validasi ────────────────────────────────────────────────────────────────
  if (!name.trim()) {
    Alert.alert('Perhatian', 'Nama kasir wajib diisi');
    return { success: false, message: 'Nama wajib diisi' };
  }
  if (!email.trim()) {
    Alert.alert('Perhatian', 'Email kasir wajib diisi');
    return { success: false, message: 'Email wajib diisi' };
  }
  if (password.length < 6) {
    Alert.alert('Perhatian', 'Password minimal 6 karakter');
    return { success: false, message: 'Password terlalu pendek' };
  }
  if (!ownerId) {
    Alert.alert('Error', 'Sesi tidak ditemukan. Silakan login ulang.');
    return { success: false, message: 'ownerId tidak ada' };
  }
  if (!ownerPassword) {
    Alert.alert('Error', 'Password owner diperlukan. Silakan logout dan login ulang.');
    return { success: false, message: 'ownerPassword kosong' };
  }

  // ── SET FLAG: blokir onAuthStateChanged ─────────────────────────────────────
  _isRegisteringOperator = true;

  try {
    // 1. Buat akun kasir — ini otomatis LOGIN sebagai kasir
    const kasirCredential = await createUserWithEmailAndPassword(
      auth,
      email.trim().toLowerCase(),
      password
    );
    const kasirUid = kasirCredential.user.uid;

    // 2. Simpan data kasir ke Firestore
    const operatorData: OperatorData = {
      uid:               kasirUid,
      name:              name.trim(),
      email:             email.trim().toLowerCase(),
      role:              'kasir',
      ownerId,
      isProfileComplete: true,
      isActive:          true,
      createdAt:         serverTimestamp(),
    };
    await setDoc(doc(db, 'users', kasirUid), operatorData);

    // 3. Re-login sebagai owner — onAuthStateChanged TIDAK akan proses
    //    karena _isRegisteringOperator masih true
    await signInWithEmailAndPassword(auth, ownerEmail, ownerPassword);

    return { success: true, operator: operatorData };

  } catch (error: any) {
    // Pastikan owner tetap re-login meski ada error
    try {
      await signInWithEmailAndPassword(auth, ownerEmail, ownerPassword);
    } catch (_) {}

    let message = 'Gagal mendaftarkan kasir. Coba lagi.';
    if (error.code === 'auth/email-already-in-use') {
      message = 'Email sudah terdaftar. Gunakan email lain.';
    } else if (error.code === 'auth/invalid-email') {
      message = 'Format email tidak valid.';
    } else if (error.code === 'auth/weak-password') {
      message = 'Password terlalu lemah. Minimal 6 karakter.';
    } else if (error.code === 'auth/wrong-password' || error.code === 'auth/invalid-credential') {
      message = 'Password owner salah. Silakan logout dan login ulang.';
    }

    Alert.alert('Gagal', message);
    return { success: false, message };

  } finally {
    // ── RESET FLAG setelah selesai ─────────────────────────────────────────────
    _isRegisteringOperator = false;
  }
};

// ─── Ambil semua kasir milik owner ───────────────────────────────────────────

export const getOperatorsByOwner = async (ownerId: string): Promise<OperatorData[]> => {
  try {
    const snap = await getDocs(
      query(
        collection(db, 'users'),
        where('ownerId', '==', ownerId),
        where('role', '==', 'kasir')
      )
    );
    return snap.docs.map(d => d.data() as OperatorData);
  } catch (e) {
    console.error('Gagal load operator:', e);
    return [];
  }
};

// ─── Toggle aktif/nonaktif kasir ─────────────────────────────────────────────

export const toggleOperatorStatus = async (
  kasirUid: string,
  isActive: boolean
): Promise<boolean> => {
  try {
    await setDoc(doc(db, 'users', kasirUid), { isActive }, { merge: true });
    return true;
  } catch (e) {
    console.error('Gagal update status kasir:', e);
    return false;
  }
};