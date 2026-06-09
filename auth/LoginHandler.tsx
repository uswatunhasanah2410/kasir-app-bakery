// auth/LoginHandler.tsx
import { signInWithEmailAndPassword } from 'firebase/auth';
import { auth } from '../config/firebase';

type LoginResult = {
  success: boolean;
  message?: string;
  uid?: string;
};

export const handleLogin = async (
  email: string,
  password: string
): Promise<LoginResult> => {
  try {
    const userCredential = await signInWithEmailAndPassword(
      auth,
      email.trim().toLowerCase(),
      password
    );
    return { success: true, uid: userCredential.user.uid };
  } catch (error: any) {
    let message = 'Login gagal. Coba lagi nanti.';

    switch (error.code) {
      case 'auth/user-not-found':
      case 'auth/invalid-credential':
      case 'auth/wrong-password':
        message = 'Email atau password salah.';
        break;
      case 'auth/invalid-email':
        message = 'Format email tidak valid.';
        break;
      case 'auth/user-disabled':
        message = 'Akun ini telah dinonaktifkan.';
        break;
      case 'auth/too-many-requests':
        message = 'Terlalu banyak percobaan. Coba lagi beberapa saat nanti.';
        break;
      case 'auth/network-request-failed':
        message = 'Tidak ada koneksi internet. Periksa jaringan Anda.';
        break;
    }

    return { success: false, message };
  }
};