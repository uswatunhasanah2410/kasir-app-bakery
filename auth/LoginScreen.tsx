// LoginScreen.tsx — Velvet Crumbs Patisserie ✦
import React, { useState } from 'react';
import {
  StyleSheet, Text, View, TextInput, TouchableOpacity,
  Platform, ScrollView, KeyboardAvoidingView,
  ActivityIndicator, Alert, StatusBar,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { C, R } from './theme';

type Props = {
  onLogin: (email: string, password: string) => Promise<{ success: boolean; message?: string }>;
  switchToRegister: () => void;
};

export default function LoginScreen({ onLogin, switchToRegister }: Props) {
  const [email,    setEmail]    = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [focused,  setFocused]  = useState<string | null>(null);
  const [loading,  setLoading]  = useState(false);

  const handleSubmit = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert('Perhatian', 'Email dan password wajib diisi');
      return;
    }
    setLoading(true);
    const result = await onLogin(email.trim(), password.trim());
    setLoading(false);
    if (!result.success && result.message) Alert.alert('Login Gagal', result.message);
  };

  const content = (
    <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="always" showsVerticalScrollIndicator={false}>
      <StatusBar barStyle="light-content" backgroundColor={C.burgDeep} />

      {/* ── HERO ─────────────────────────────────────────── */}
      <View style={s.hero}>
        <View style={s.heroDecor1} />
        <View style={s.heroDecor2} />
        <View style={s.brandBlock}>
          <Text style={s.brandScript}>Velvet Crumbs</Text>
          <Text style={s.brandSub}>P A T I S S E R I E</Text>
        </View>
        <Text style={s.cakeIcon}>🎂</Text>
        <Text style={s.heroTagline}>Selamat Datang{'\n'}Kembali</Text>
      </View>

      {/* ── FORM CARD ─────────────────────────────────────── */}
      <View style={s.card}>
        <View style={s.cardNotch} />
        <Text style={s.cardTitle}>Masuk ke Akun</Text>
        <Text style={s.cardSub}>Kelola toko kue Anda dengan mudah</Text>

        <Text style={s.label}>EMAIL</Text>
        <View style={[s.inputRow, focused === 'email' && s.inputFocus]}>
          <View style={s.inputIcon}><Ionicons name="mail-outline" size={18} color={C.burg} /></View>
          <TextInput
            style={s.input} placeholder="email@contoh.com"
            value={email} onChangeText={setEmail}
            keyboardType="email-address" autoCapitalize="none"
            placeholderTextColor={C.textMuted}
            onFocus={() => setFocused('email')} onBlur={() => setFocused(null)}
            editable={!loading}
          />
        </View>

        <Text style={s.label}>PASSWORD</Text>
        <View style={[s.inputRow, focused === 'password' && s.inputFocus]}>
          <View style={s.inputIcon}><Ionicons name="lock-closed-outline" size={18} color={C.burg} /></View>
          <TextInput
            style={[s.input, { flex: 1 }]} placeholder="••••••••"
            value={password} onChangeText={setPassword}
            secureTextEntry={!showPass} autoCapitalize="none"
            placeholderTextColor={C.textMuted}
            onFocus={() => setFocused('password')} onBlur={() => setFocused(null)}
            editable={!loading}
          />
          <TouchableOpacity onPress={() => setShowPass(v => !v)} style={s.eyeBtn}>
            <Ionicons name={showPass ? 'eye-off-outline' : 'eye-outline'} size={18} color={C.textMuted} />
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={[s.btnPrimary, loading && s.btnOff]} onPress={handleSubmit} disabled={loading} activeOpacity={0.85}>
          {loading ? <ActivityIndicator color={C.white} /> : <Text style={s.btnText}>Masuk</Text>}
        </TouchableOpacity>

        <View style={s.divRow}><View style={s.divLine} /><Text style={s.divText}>atau</Text><View style={s.divLine} /></View>

        <View style={s.footerRow}>
          <Text style={s.footerTxt}>Belum punya akun? </Text>
          <TouchableOpacity onPress={switchToRegister} disabled={loading}>
            <Text style={s.link}>Daftar Sekarang</Text>
          </TouchableOpacity>
        </View>
      </View>
    </ScrollView>
  );

  return Platform.OS === 'ios'
    ? <KeyboardAvoidingView behavior="padding" style={s.root}>{content}</KeyboardAvoidingView>
    : <View style={s.root}>{content}</View>;
}

const s = StyleSheet.create({
  root:  { flex: 1, backgroundColor: C.burgDeep },
  scroll: { flexGrow: 1 },

  // HERO
  hero: {
    backgroundColor: C.burgDeep,
    paddingTop: 60, paddingHorizontal: 28, paddingBottom: 24,
    overflow: 'hidden',
  },
  heroDecor1: {
    position: 'absolute', width: 220, height: 220, borderRadius: 110,
    backgroundColor: C.glassLight, top: -80, right: -60,
  },
  heroDecor2: {
    position: 'absolute', width: 130, height: 130, borderRadius: 65,
    backgroundColor: 'rgba(201,151,58,0.12)', bottom: -20, left: -30,
  },
  brandBlock: { marginBottom: 20 },
  brandScript: {
    fontSize: 30, fontWeight: '800', fontStyle: 'italic',
    color: C.white, letterSpacing: -0.5,
  },
  brandSub: {
    fontSize: 10, color: 'rgba(255,255,255,0.5)',
    letterSpacing: 4, marginTop: 2,
  },
  cakeIcon: {
    fontSize: 56, textAlign: 'center', marginBottom: 10,
  },
  heroTagline: {
    fontWeight: '800', fontSize: 24, color: C.white,
    textAlign: 'center', lineHeight: 32, marginBottom: 20,
  },

  // CARD
  card: {
    backgroundColor: C.white,
    borderTopLeftRadius: R.xl + 4, borderTopRightRadius: R.xl + 4,
    paddingTop: 36, paddingHorizontal: 26, paddingBottom: 48,
    marginTop: -4, flex: 1,
  },
  cardNotch: {
    width: 44, height: 5, borderRadius: 3,
    backgroundColor: C.border, alignSelf: 'center', marginBottom: 24,
  },
  cardTitle: { fontSize: 24, fontWeight: '800', color: C.textDark, marginBottom: 4 },
  cardSub:   { fontSize: 13, color: C.textMuted, marginBottom: 26 },

  // INPUTS
  label: {
    fontSize: 11, fontWeight: '700', color: C.burg,
    letterSpacing: 1, marginBottom: 7,
  },
  inputRow: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: C.burgLight, borderRadius: R.md,
    borderWidth: 1.5, borderColor: 'transparent', marginBottom: 18,
  },
  inputFocus: { borderColor: C.burg, backgroundColor: C.white },
  inputIcon: { paddingLeft: 14, paddingRight: 8 },
  input: {
    flex: 1, paddingVertical: 14, paddingRight: 10,
    fontSize: 15, color: C.textDark,
  },
  eyeBtn: { padding: 12 },

  // BUTTON
  btnPrimary: {
    backgroundColor: C.burg, borderRadius: R.md,
    paddingVertical: 16, alignItems: 'center', marginTop: 4,
    shadowColor: C.burg, shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.32, shadowRadius: 14, elevation: 7,
  },
  btnOff:  { opacity: 0.6, shadowOpacity: 0, elevation: 0 },
  btnText: { color: C.white, fontSize: 16, fontWeight: '700', letterSpacing: 0.3 },

  // DIVIDER & FOOTER
  divRow:  { flexDirection: 'row', alignItems: 'center', marginVertical: 22, gap: 12 },
  divLine: { flex: 1, height: 1, backgroundColor: C.border },
  divText: { fontSize: 12, color: C.textMuted },
  footerRow: { flexDirection: 'row', justifyContent: 'center' },
  footerTxt: { color: C.textMuted, fontSize: 13 },
  link:      { color: C.burg, fontWeight: '700', fontSize: 13 },
});
