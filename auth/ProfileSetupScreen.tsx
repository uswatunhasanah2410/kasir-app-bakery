// ProfileSetupScreen.tsx — Velvet Crumbs Patisserie ✦
import React, { useState, useEffect } from 'react';
import {
  StyleSheet, Text, View, TextInput, TouchableOpacity,
  KeyboardAvoidingView, Platform, ScrollView, Alert,
  Animated, ActivityIndicator, StatusBar,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../config/firebase';
import { C, R } from './theme';

type User = { name: string; email: string; role?: 'owner' | 'kasir' };
type Props = {
  user: User;
  onComplete: (updates: { namaToko?: string; alamat?: string; telepon?: string }) => void;
  onLogout: () => void;
};

export default function ProfileSetupScreen({ user, onComplete, onLogout }: Props) {
  const [namaToko, setNamaToko] = useState('');
  const [alamat,   setAlamat]   = useState('');
  const [telepon,  setTelepon]  = useState('');
  const [focused,  setFocused]  = useState<string | null>(null);
  const [loading,  setLoading]  = useState(false);
  const [btnScale] = useState(new Animated.Value(1));

  useEffect(() => { if (user.role === 'kasir') onComplete({}); }, []);
  if (user.role === 'kasir') return null;

  const animPress = () => Animated.sequence([
    Animated.timing(btnScale, { toValue: 0.97, duration: 90, useNativeDriver: true }),
    Animated.timing(btnScale, { toValue: 1,    duration: 90, useNativeDriver: true }),
  ]).start();

  const handleSubmit = async () => {
    if (!namaToko.trim()) { Alert.alert('Perhatian', 'Nama toko wajib diisi'); return; }
    const uid = auth.currentUser?.uid;
    if (!uid) { Alert.alert('Error', 'Sesi tidak ditemukan. Silakan login ulang.'); return; }
    setLoading(true);
    try {
      await setDoc(doc(db, 'stores', uid), {
        uid, namaToko: namaToko.trim(),
        alamat: alamat.trim() || '', telepon: telepon.trim() || '',
        fotoUrl: '', updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'users', uid), { isProfileComplete: true }, { merge: true });
      onComplete({ namaToko: namaToko.trim(), alamat: alamat.trim() || undefined, telepon: telepon.trim() || undefined });
    } catch (e: any) {
      Alert.alert('Gagal Menyimpan', `${e.code}\n${e.message}`);
    } finally { setLoading(false); }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={s.root}>
      <StatusBar barStyle="light-content" backgroundColor={C.burgDeep} />
      <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>

        {/* ── HEADER ── */}
        <View style={s.header}>
          <View style={s.hDecor1} /><View style={s.hDecor2} />
          <View style={s.iconBox}><Text style={s.iconEmoji}>🏪</Text></View>
          <Text style={s.hTitle}>Lengkapi Profil Toko</Text>
          <Text style={s.hSub}>Halo, <Text style={s.hName}>{user.name}</Text>!{'\n'}Isi detail toko untuk mulai berjualan.</Text>
        </View>

        {/* ── CARD ── */}
        <View style={s.card}>
          <View style={s.cardNotch} />

          {/* Nama Toko */}
          <Text style={s.label}>NAMA TOKO / USAHA <Text style={s.req}>*</Text></Text>
          <View style={[s.inputRow, focused === 'nama' && s.inputFocus]}>
            <View style={s.iIcon}><Ionicons name="storefront-outline" size={18} color={C.burg} /></View>
            <TextInput style={s.input} placeholder="Contoh: Velvet Crumbs Bakery"
              value={namaToko} onChangeText={setNamaToko} autoCapitalize="words"
              placeholderTextColor={C.textMuted}
              onFocus={() => setFocused('nama')} onBlur={() => setFocused(null)} editable={!loading} />
          </View>

          {/* Alamat */}
          <Text style={s.label}>ALAMAT <Text style={s.opt}>(opsional)</Text></Text>
          <View style={[s.inputRowMulti, focused === 'alamat' && s.inputFocus]}>
            <View style={[s.iIcon, { paddingTop: 2 }]}><Ionicons name="location-outline" size={18} color={C.burg} /></View>
            <TextInput style={[s.input, s.textarea]} placeholder="Jl. Contoh No. 1, Kota..."
              value={alamat} onChangeText={setAlamat} multiline numberOfLines={3}
              placeholderTextColor={C.textMuted} textAlignVertical="top"
              onFocus={() => setFocused('alamat')} onBlur={() => setFocused(null)} editable={!loading} />
          </View>

          {/* Telepon */}
          <Text style={s.label}>NO. TELEPON / WHATSAPP <Text style={s.opt}>(opsional)</Text></Text>
          <View style={[s.inputRow, focused === 'telp' && s.inputFocus]}>
            <View style={s.iIcon}><Ionicons name="phone-portrait-outline" size={18} color={C.burg} /></View>
            <TextInput style={s.input} placeholder="08xxxxxxxxxx"
              value={telepon} onChangeText={setTelepon} keyboardType="phone-pad"
              placeholderTextColor={C.textMuted}
              onFocus={() => setFocused('telp')} onBlur={() => setFocused(null)} editable={!loading} />
          </View>

          {/* Submit */}
          <Animated.View style={{ transform: [{ scale: btnScale }] }}>
            <TouchableOpacity style={[s.btnPrimary, loading && s.btnOff]}
              onPress={() => { animPress(); handleSubmit(); }} activeOpacity={0.85} disabled={loading}>
              {loading
                ? <ActivityIndicator color={C.white} />
                : <><Ionicons name="checkmark-circle-outline" size={20} color={C.white} style={{ marginRight: 8 }} /><Text style={s.btnText}>Simpan & Mulai Berjualan</Text></>}
            </TouchableOpacity>
          </Animated.View>

          <View style={s.divRow}><View style={s.divLine} /><Text style={s.divTxt}>atau</Text><View style={s.divLine} /></View>

          <TouchableOpacity style={s.btnDanger} onPress={onLogout} disabled={loading}>
            <Ionicons name="log-out-outline" size={16} color={C.danger} style={{ marginRight: 6 }} />
            <Text style={s.btnDangerText}>Keluar dari Akun</Text>
          </TouchableOpacity>

          <Text style={s.footNote}>Data toko dapat diubah kapan saja melalui menu Profil</Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  root:   { flex: 1, backgroundColor: C.burgDeep },
  scroll: { flexGrow: 1, paddingBottom: 32 },

  header: {
    backgroundColor: C.burgDeep,
    paddingTop: 60, paddingHorizontal: 28, paddingBottom: 28,
    alignItems: 'center', overflow: 'hidden',
  },
  hDecor1: { position: 'absolute', width: 200, height: 200, borderRadius: 100, backgroundColor: C.glassLight, top: -70, right: -50 },
  hDecor2: { position: 'absolute', width: 120, height: 120, borderRadius: 60, backgroundColor: 'rgba(201,151,58,0.1)', bottom: 0, left: -20 },
  iconBox: {
    width: 72, height: 72, borderRadius: 20,
    backgroundColor: C.glassLight, borderWidth: 1, borderColor: C.glassBorder,
    alignItems: 'center', justifyContent: 'center', marginBottom: 14,
  },
  iconEmoji: { fontSize: 34 },
  hTitle: { fontSize: 20, fontWeight: '800', color: C.white, marginBottom: 8, textAlign: 'center' },
  hSub:   { fontSize: 13, color: 'rgba(255,255,255,0.65)', textAlign: 'center', lineHeight: 20 },
  hName:  { color: C.gold, fontWeight: '700' },

  card: {
    backgroundColor: C.white,
    borderTopLeftRadius: R.xl + 4, borderTopRightRadius: R.xl + 4,
    paddingTop: 36, paddingHorizontal: 24, paddingBottom: 40,
    marginTop: -4, flex: 1,
  },
  cardNotch: { width: 44, height: 5, borderRadius: 3, backgroundColor: C.border, alignSelf: 'center', marginBottom: 28 },

  label: { fontSize: 11, fontWeight: '700', color: C.burg, letterSpacing: 0.8, marginBottom: 7 },
  req:   { color: C.danger },
  opt:   { color: C.textMuted, fontWeight: '400', fontSize: 11, letterSpacing: 0 },

  inputRow: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: C.burgLight, borderRadius: R.md,
    borderWidth: 1.5, borderColor: 'transparent', marginBottom: 18,
  },
  inputRowMulti: {
    flexDirection: 'row', alignItems: 'flex-start',
    backgroundColor: C.burgLight, borderRadius: R.md,
    borderWidth: 1.5, borderColor: 'transparent', marginBottom: 18,
    paddingVertical: 4,
  },
  inputFocus: { borderColor: C.burg, backgroundColor: C.white },
  iIcon:  { paddingLeft: 14, paddingRight: 8 },
  input:  { flex: 1, paddingVertical: 14, paddingRight: 12, fontSize: 15, color: C.textDark },
  textarea: { height: 80, paddingTop: 12, paddingBottom: 12 },

  btnPrimary: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    backgroundColor: C.burg, borderRadius: R.md, paddingVertical: 16, marginTop: 4,
    shadowColor: C.burg, shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.3, shadowRadius: 14, elevation: 7,
  },
  btnOff:  { opacity: 0.6, shadowOpacity: 0, elevation: 0 },
  btnText: { color: C.white, fontSize: 15, fontWeight: '700' },

  divRow:  { flexDirection: 'row', alignItems: 'center', marginVertical: 22, gap: 12 },
  divLine: { flex: 1, height: 1, backgroundColor: C.border },
  divTxt:  { fontSize: 12, color: C.textMuted },

  btnDanger: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    backgroundColor: C.dangerBg, borderWidth: 1.5, borderColor: C.dangerBorder,
    borderRadius: R.md, paddingVertical: 13,
  },
  btnDangerText: { color: C.danger, fontSize: 14, fontWeight: '600' },
  footNote:      { textAlign: 'center', fontSize: 11, color: C.textMuted, marginTop: 18, lineHeight: 16 },
});
