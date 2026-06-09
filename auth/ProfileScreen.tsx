// auth/ProfileScreen.tsx
import React, { useState, useEffect } from 'react';
import {
  StyleSheet, View, Text, TouchableOpacity, ScrollView,
  Alert, TextInput, StatusBar, Image, ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { readAsStringAsync } from 'expo-file-system';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { auth, db } from '../config/firebase';

type User = {
  name: string;
  email: string;
  namaToko?: string;
  alamat?: string;
  telepon?: string;
};

type Props = {
  user: User;
  onLogout: () => void;
  activeTab: string;
  onChange: (tab: string) => void;
};

export default function ProfileScreen({ user, onLogout, activeTab, onChange }: Props) {
  const [isEditing, setIsEditing] = useState(false);
  const [namaToko, setNamaToko] = useState('');
  const [alamat, setAlamat] = useState('');
  const [telepon, setTelepon] = useState('');
  const [image, setImage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;

    try {
      const storeSnap = await getDoc(doc(db, 'stores', uid));
      if (storeSnap.exists()) {
        const data = storeSnap.data();
        setNamaToko(data.namaToko || '');
        setAlamat(data.alamat || '');
        setTelepon(data.telepon || '');
        // fotoUrl di Firestore sudah base64, langsung pakai
        if (data.fotoUrl) setImage(data.fotoUrl);
      }
    } catch (error) {
      console.error('Gagal memuat profil:', error);
    } finally {
      setLoading(false);
    }
  };

  const saveProfile = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;

    setSaving(true);
    try {
      await updateDoc(doc(db, 'stores', uid), {
        namaToko,
        alamat,
        telepon,
      });
      setIsEditing(false);
      Alert.alert('Berhasil', 'Profil disimpan');
    } catch (error) {
      console.error('Gagal simpan:', error);
      Alert.alert('Error', 'Gagal menyimpan profil.');
    } finally {
      setSaving(false);
    }
  };

  const pickImage = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;

    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Izin diperlukan', 'Izinkan akses galeri untuk memilih foto.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.3, // compress supaya base64 tidak terlalu besar
      allowsEditing: true,
      aspect: [1, 1],
    });

    if (!result.canceled) {
      const uri = result.assets[0].uri;

      try {
        // Convert ke Base64
        const base64 = await readAsStringAsync(uri, {
          encoding: 'base64' as any,
        });

        const base64Uri = `data:image/jpeg;base64,${base64}`;

        // Cek ukuran — Firestore max 1MB per dokumen
        const sizeKB = base64.length / 1024;
        if (sizeKB > 800) {
          Alert.alert('Foto terlalu besar', 'Pilih foto yang lebih kecil (maks ~800KB).');
          return;
        }

        setImage(base64Uri);

        // Simpan base64 ke Firestore field fotoUrl
        await updateDoc(doc(db, 'stores', uid), {
          fotoUrl: base64Uri,
        });

        Alert.alert('Berhasil', 'Foto profil diperbarui.');
      } catch (error) {
        console.error('Gagal upload foto:', error);
        Alert.alert('Error', 'Gagal menyimpan foto.');
      }
    }
  };

  const initials = user.name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  if (loading) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color="#5b5fc7" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#312e81" />

      {/* HEADER NAVBAR BIRU */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => onChange('home')}>
          <Ionicons name="arrow-back" size={22} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Profil Saya</Text>
        <TouchableOpacity style={styles.editIconBtn} onPress={() => setIsEditing(!isEditing)}>
          <Ionicons name="create-outline" size={22} color="#fff" />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>

        {/* AVATAR + IDENTITY */}
        <View style={styles.profileTop}>
          <TouchableOpacity onPress={pickImage} style={styles.avatarWrapper}>
            {image ? (
              <Image source={{ uri: image }} style={styles.avatar as any} />
            ) : (
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{initials}</Text>
              </View>
            )}
          </TouchableOpacity>
          <Text style={styles.nameText}>{user.name}</Text>
          <Text style={styles.emailText}>{user.email}</Text>
          {namaToko ? (
            <View style={styles.tokoChip}>
              <Ionicons name="storefront-outline" size={13} color="#5b5fc7" />
              <Text style={styles.tokoChipText}>{namaToko}</Text>
            </View>
          ) : null}
        </View>

        {/* INFO CARD */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Informasi Akun</Text>

          <InfoRow icon="person-outline" label="Nama" value={user.name} />
          <InfoRow icon="mail-outline" label="Email" value={user.email} />

          {isEditing ? (
            <>
              <View style={styles.editField}>
                <View style={styles.editFieldIconWrap}>
                  <Ionicons name="storefront-outline" size={18} color="#5b5fc7" />
                </View>
                <TextInput value={namaToko} onChangeText={setNamaToko} placeholder="Nama Toko" placeholderTextColor="#aaa" style={styles.editInput} />
              </View>
              <View style={styles.editField}>
                <View style={styles.editFieldIconWrap}>
                  <Ionicons name="location-outline" size={18} color="#5b5fc7" />
                </View>
                <TextInput value={alamat} onChangeText={setAlamat} placeholder="Alamat" placeholderTextColor="#aaa" style={styles.editInput} />
              </View>
              <View style={styles.editField}>
                <View style={styles.editFieldIconWrap}>
                  <Ionicons name="call-outline" size={18} color="#5b5fc7" />
                </View>
                <TextInput value={telepon} onChangeText={setTelepon} placeholder="Telepon" placeholderTextColor="#aaa" keyboardType="phone-pad" style={styles.editInput} />
              </View>
              <View style={styles.editActions}>
                <TouchableOpacity style={styles.cancelBtn} onPress={() => setIsEditing(false)}>
                  <Text style={styles.cancelBtnText}>Batal</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.saveBtn, saving && { opacity: 0.7 }]} onPress={saveProfile} disabled={saving}>
                  <Text style={styles.saveBtnText}>{saving ? 'Menyimpan...' : 'Simpan'}</Text>
                </TouchableOpacity>
              </View>
            </>
          ) : (
            <>
              <InfoRow icon="storefront-outline" label="Nama Toko" value={namaToko} />
              <InfoRow icon="location-outline" label="Alamat" value={alamat} />
              <InfoRow icon="call-outline" label="Telepon" value={telepon} />
            </>
          )}
        </View>

        {/* LOGOUT */}
        <TouchableOpacity style={styles.logoutBtn} onPress={onLogout}>
          <Ionicons name="exit-outline" size={20} color="#e53935" />
          <Text style={styles.logoutText}>Keluar dari Akun</Text>
        </TouchableOpacity>

      </ScrollView>

      {/* BOTTOM NAV */}
      <View style={styles.bottomNav}>
        <NavItem label="Home" icon="home" active={activeTab === 'home'} onPress={() => onChange('home')} />
        <NavItem label="Produk" icon="cube" active={activeTab === 'produk'} onPress={() => onChange('produk')} />
        <NavItem label="Profil" icon="person" active={activeTab === 'profil'} onPress={() => onChange('profil')} />
        <TouchableOpacity onPress={onLogout} style={{ alignItems: 'center' }}>
          <Ionicons name="log-out-outline" size={24} color="#e53935" />
          <Text style={styles.navLabel}>Keluar</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

function InfoRow({ icon, label, value }: { icon: string; label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <View style={styles.infoIconWrap}>
        <Ionicons name={icon as any} size={18} color="#5b5fc7" />
      </View>
      <View style={styles.infoTextWrap}>
        <Text style={styles.infoLabel}>{label}</Text>
        <Text style={styles.infoValue}>{value || '-'}</Text>
      </View>
    </View>
  );
}

function NavItem({ label, icon, active, onPress }: any) {
  return (
    <TouchableOpacity onPress={onPress} style={{ alignItems: 'center' }}>
      <Ionicons name={active ? icon : `${icon}-outline`} size={24} color={active ? '#5b5fc7' : '#94a3b8'} />
      <Text style={[styles.navLabel, { color: active ? '#5b5fc7' : '#94a3b8' }]}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f0f2ff' },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingTop: 52, paddingBottom: 28,
    backgroundColor: '#312e81', borderBottomLeftRadius: 28, borderBottomRightRadius: 28,
  },
  backBtn: { width: 36, height: 36, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 17, fontWeight: '700', color: '#fff', letterSpacing: 0.3 },
  editIconBtn: { width: 36, height: 36, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },
  scroll: { paddingHorizontal: 20, paddingBottom: 100 },
  profileTop: { alignItems: 'center', marginBottom: 24, marginTop: 8 },
  avatarWrapper: { marginBottom: 14 },
  avatar: { width: 90, height: 90, borderRadius: 45, backgroundColor: '#5b5fc7', justifyContent: 'center', alignItems: 'center', shadowColor: '#5b5fc7', shadowOpacity: 0.35, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 8 },
  avatarText: { color: '#fff', fontSize: 32, fontWeight: '700', letterSpacing: 1 },
  nameText: { fontSize: 20, fontWeight: '800', color: '#1a1a2e', textAlign: 'center', letterSpacing: 0.3 },
  emailText: { fontSize: 13, color: '#94a3b8', marginTop: 4, textAlign: 'center' },
  tokoChip: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#eef0ff', borderRadius: 20, paddingHorizontal: 12, paddingVertical: 5, marginTop: 10, gap: 5 },
  tokoChipText: { color: '#5b5fc7', fontSize: 12, fontWeight: '600', marginLeft: 4 },
  card: { backgroundColor: '#fff', borderRadius: 20, padding: 20, marginBottom: 16, shadowColor: '#a5b4fc', shadowOpacity: 0.12, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#1a1a2e', marginBottom: 16 },
  infoRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 14 },
  infoIconWrap: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#eef0ff', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  infoTextWrap: { flex: 1, justifyContent: 'center' },
  infoLabel: { fontSize: 11, color: '#94a3b8', marginBottom: 2, textTransform: 'uppercase', letterSpacing: 0.5, fontWeight: '600' },
  infoValue: { fontSize: 14, color: '#1a1a2e', fontWeight: '600' },
  editField: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#e8eaff', borderRadius: 12, marginBottom: 10, backgroundColor: '#fafafe', paddingLeft: 10 },
  editFieldIconWrap: { paddingRight: 8 },
  editInput: { flex: 1, paddingVertical: 12, paddingRight: 12, fontSize: 14, color: '#1a1a2e' },
  editActions: { flexDirection: 'row', gap: 10, marginTop: 6 },
  cancelBtn: { flex: 1, paddingVertical: 12, borderRadius: 12, borderWidth: 1, borderColor: '#e2e8f0', alignItems: 'center' },
  cancelBtnText: { color: '#64748b', fontWeight: '600', fontSize: 14 },
  saveBtn: { flex: 1, paddingVertical: 12, borderRadius: 12, backgroundColor: '#5b5fc7', alignItems: 'center' },
  saveBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  logoutBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: '#fff5f5', borderWidth: 1, borderColor: '#fecaca', borderRadius: 16, paddingVertical: 16, marginBottom: 12 },
  logoutText: { color: '#e53935', fontWeight: '700', fontSize: 15, marginLeft: 6 },
  bottomNav: { flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center', paddingVertical: 10, paddingBottom: 20, backgroundColor: '#fff', position: 'absolute', bottom: 0, width: '100%', borderTopWidth: 1, borderTopColor: '#f1f5f9', shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 10, elevation: 10 },
  navLabel: { fontSize: 11, marginTop: 2, fontWeight: '500' },
});