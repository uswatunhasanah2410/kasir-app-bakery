// RegisterScreen.tsx — Velvet Crumbs Patisserie ✦
import React, { useState } from 'react';
import {
  StyleSheet, Text, View, TextInput, TouchableOpacity,
  Platform, ScrollView, Alert, KeyboardAvoidingView,
  ActivityIndicator, StatusBar,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { handleRegistration } from './RegisterHandler';
import { C, R } from './theme';

type Props = {
  onRegisterSuccess: () => void;
  onBackToLogin: () => void;
};

export default function RegisterScreen({ onRegisterSuccess, onBackToLogin }: Props) {
  const [name,     setName]     = useState('');
  const [email,    setEmail]    = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [focused,  setFocused]  = useState<string | null>(null);
  const [loading,  setLoading]  = useState(false);

  const handleSubmit = async () => {
    if (!name.trim() || !email.trim() || !password.trim()) {
      Alert.alert('Perhatian', 'Semua field wajib diisi');
      return;
    }
    setLoading(true);
    const result = await handleRegistration({ name, email, password });
    setLoading(false);
    if (result.success) onRegisterSuccess();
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
        <Text style={s.heroTagline}>Mulai Perjalanan{'\n'}Bisnis Anda 🌸</Text>
      </View>

      {/* ── FORM CARD ─────────────────────────────────────── */}
      <View style={s.card}>
        <View style={s.cardNotch} />
        <Text style={s.cardTitle}>Buat Akun Baru</Text>
        <Text style={s.cardSub}>Isi data diri untuk memulai</Text>

        <Text style={s.label}>NAMA LENGKAP</Text>
        <View style={[s.inputRow, focused === 'name' && s.inputFocus]}>
          <View style={s.inputIcon}><Ionicons name="person-outline" size={18} color={C.burg} /></View>
          <TextInput
            style={s.input} placeholder="Nama lengkap Anda"
            value={name} onChangeText={setName} autoCapitalize="words"
            placeholderTextColor={C.textMuted}
            onFocus={() => setFocused('name')} onBlur={() => setFocused(null)}
            editable={!loading}
          />
        </View>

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
            style={[s.input, { flex: 1 }]} placeholder="Min. 8 karakter"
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

        <View style={s.noticeBox}>
          <Ionicons name="shield-checkmark-outline" size={16} color={C.burg} />
          <Text style={s.noticeTxt}>Pastikan data yang Anda masukkan sudah benar dan valid.</Text>
        </View>

        <TouchableOpacity style={[s.btnGold, loading && s.btnOff]} onPress={handleSubmit} disabled={loading} activeOpacity={0.85}>
          {loading ? <ActivityIndicator color={C.burgDeep} /> : <Text style={s.btnGoldText}>Daftar Sekarang</Text>}
        </TouchableOpacity>

        <View style={s.footerRow}>
          <Text style={s.footerTxt}>Sudah punya akun? </Text>
          <TouchableOpacity onPress={onBackToLogin} disabled={loading}>
            <Text style={s.link}>Masuk</Text>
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
  root:   { flex: 1, backgroundColor: C.burgDeep },
  scroll: { flexGrow: 1 },

  hero: {
    backgroundColor: C.burgDeep,
    paddingTop: 60, paddingHorizontal: 28, paddingBottom: 28,
    overflow: 'hidden',
  },
  heroDecor1: {
    position: 'absolute', width: 200, height: 200, borderRadius: 100,
    backgroundColor: C.glassLight, top: -70, right: -50,
  },
  heroDecor2: {
    position: 'absolute', width: 100, height: 100, borderRadius: 50,
    backgroundColor: 'rgba(201,151,58,0.10)', bottom: 0, left: 20,
  },
  brandBlock: { marginBottom: 24 },
  brandScript: { fontSize: 30, fontWeight: '800', fontStyle: 'italic', color: C.white, letterSpacing: -0.5 },
  brandSub:    { fontSize: 10, color: 'rgba(255,255,255,0.5)', letterSpacing: 4, marginTop: 2 },
  heroTagline: { fontWeight: '800', fontSize: 22, color: C.white, lineHeight: 30, marginBottom: 8 },

  card: {
    backgroundColor: C.white,
    borderTopLeftRadius: R.xl + 4, borderTopRightRadius: R.xl + 4,
    paddingTop: 36, paddingHorizontal: 26, paddingBottom: 48,
    marginTop: -4, flex: 1,
  },
  cardNotch: { width: 44, height: 5, borderRadius: 3, backgroundColor: C.border, alignSelf: 'center', marginBottom: 24 },
  cardTitle:  { fontSize: 24, fontWeight: '800', color: C.textDark, marginBottom: 4 },
  cardSub:    { fontSize: 13, color: C.textMuted, marginBottom: 26 },

  label: { fontSize: 11, fontWeight: '700', color: C.burg, letterSpacing: 1, marginBottom: 7 },
  inputRow: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: C.burgLight, borderRadius: R.md,
    borderWidth: 1.5, borderColor: 'transparent', marginBottom: 18,
  },
  inputFocus: { borderColor: C.burg, backgroundColor: C.white },
  inputIcon:  { paddingLeft: 14, paddingRight: 8 },
  input:      { flex: 1, paddingVertical: 14, paddingRight: 10, fontSize: 15, color: C.textDark },
  eyeBtn:     { padding: 12 },

  noticeBox: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 8,
    backgroundColor: C.burgLight, borderRadius: R.sm + 2,
    padding: 12, marginBottom: 20,
  },
  noticeTxt: { flex: 1, fontSize: 12, color: C.burg, lineHeight: 18 },

  btnGold: {
    backgroundColor: C.gold, borderRadius: R.md,
    paddingVertical: 16, alignItems: 'center', marginTop: 4,
    shadowColor: C.gold, shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35, shadowRadius: 14, elevation: 7,
  },
  btnOff:     { opacity: 0.6, shadowOpacity: 0, elevation: 0 },
  btnGoldText:{ color: C.burgDeep, fontSize: 16, fontWeight: '800' },

  footerRow: { flexDirection: 'row', justifyContent: 'center', marginTop: 22 },
  footerTxt: { color: C.textMuted, fontSize: 13 },
  link:      { color: C.burg, fontWeight: '700', fontSize: 13 },
});
