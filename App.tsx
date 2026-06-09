// App.tsx
import { StatusBar } from 'expo-status-bar';
import React, { useState, useEffect } from 'react';
import { StyleSheet, View, Platform, ActivityIndicator } from 'react-native';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from './config/firebase';

import LoginScreen        from './auth/LoginScreen';
import RegisterScreen     from './auth/RegisterScreen';
import ProfileSetupScreen from './auth/ProfileSetupScreen';
import HomeScreen         from './auth/HomeScreen';
import { handleLogin }    from './auth/LoginHandler';

// ← TAMBAH: import flag blocker dari RegisterOperatorHandler
import { isRegisteringOperator } from './auth/RegisterOperatorHandler';

// ─── Types ────────────────────────────────────────────────────────────────────

type UserData = {
  uid: string;
  name: string;
  email: string;
  role?: 'owner' | 'kasir';
  ownerId?: string | null;
  namaToko?: string;
  alamat?: string;
  telepon?: string;
  isProfileComplete?: boolean;
};

// ─── App ─────────────────────────────────────────────────────────────────────

export default function App() {
  const [isLoggedIn, setIsLoggedIn]       = useState(false);
  const [showRegister, setShowRegister]   = useState(false);
  const [currentUser, setCurrentUser]     = useState<UserData | null>(null);
  const [loading, setLoading]             = useState(true);
  const [ownerPassword, setOwnerPassword] = useState('');

  // ── Listener auth state ──────────────────────────────────────────────────────
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {

      // ← KUNCI FIX: jika sedang registrasi kasir, ABAIKAN trigger ini
      // Mencegah currentUser berubah jadi kasir saat createUserWithEmailAndPassword
      if (isRegisteringOperator()) {
        setLoading(false);
        return;
      }

      if (firebaseUser) {
        try {
          const userSnap = await getDoc(doc(db, 'users', firebaseUser.uid));

          if (userSnap.exists()) {
            const userData = userSnap.data() as UserData;
            const role     = userData.role    ?? 'owner';
            const ownerId  = userData.ownerId ?? null;

            // Kasir load data toko dari ownerId
            const storeUid  = role === 'kasir' && ownerId ? ownerId : firebaseUser.uid;
            const storeSnap = await getDoc(doc(db, 'stores', storeUid));
            const storeData = storeSnap.exists() ? storeSnap.data() : {};

            setCurrentUser({
              ...userData,
              ...storeData,
              uid:    firebaseUser.uid,
              email:  firebaseUser.email ?? userData.email,
              role,
              ownerId,
            });
            setIsLoggedIn(true);
          }
        } catch (e) {
          console.error('Auth error:', e);
        }
      } else {
        setCurrentUser(null);
        setIsLoggedIn(false);
      }
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  // ── Handler login ─────────────────────────────────────────────────────────────
  const onLogin = async (email: string, password: string) => {
    const result = await handleLogin(email, password);
    if (result.success) {
      setOwnerPassword(password);
    }
    return result;
  };

  // ── Handler logout ────────────────────────────────────────────────────────────
  const handleLogout = async () => {
    await signOut(auth);
    setOwnerPassword('');
    setCurrentUser(null);
    setIsLoggedIn(false);
  };

  // ── Handler profile setup selesai ────────────────────────────────────────────
  const handleProfileComplete = (updates: Partial<UserData>) => {
    setCurrentUser((prev) =>
      prev ? { ...prev, ...updates, isProfileComplete: true } : prev
    );
  };

  // ─── Render ──────────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color="#6366f1" />
      </View>
    );
  }

  if (!isLoggedIn) {
    return (
      <View style={styles.container}>
        {showRegister ? (
          <RegisterScreen
            onRegisterSuccess={() => setShowRegister(false)}
            onBackToLogin={() => setShowRegister(false)}
          />
        ) : (
          <LoginScreen
            onLogin={onLogin}
            switchToRegister={() => setShowRegister(true)}
          />
        )}
        {Platform.OS !== 'web' && <StatusBar style="dark" />}
      </View>
    );
  }

  // Kasir skip ProfileSetup
  const needsProfileSetup =
    currentUser?.role !== 'kasir' && !currentUser?.isProfileComplete;

  if (needsProfileSetup) {
    return (
      <ProfileSetupScreen
        user={currentUser!}
        onComplete={handleProfileComplete}
        onLogout={handleLogout}
      />
    );
  }

  return currentUser ? (
    <HomeScreen
      user={currentUser}
      onLogout={handleLogout}
      ownerPassword={ownerPassword}
    />
  ) : null;
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fc',
  },
});