import { C, R } from './theme';
// auth/AbsensiScreen.tsx
import React, { useState, useEffect } from 'react';
import {
  StyleSheet, Text, View, TouchableOpacity, ScrollView,
  ActivityIndicator, Modal, Alert, StatusBar, Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  collection, query, where, getDocs, addDoc,
  orderBy, serverTimestamp, Timestamp,
} from 'firebase/firestore';
import { auth, db } from '../config/firebase';

// ─── Types ────────────────────────────────────────────────────────────────────

type StatusAbsen = 'hadir' | 'telat' | 'izin' | 'alpa';

type AbsenEntry = {
  id: string;
  uid: string;
  tanggal: string;       // 'YYYY-MM-DD'
  jamMasuk: string;      // 'HH:mm'
  jamKeluar: string;     // 'HH:mm' | ''
  status: StatusAbsen;
  keterangan: string;
  createdAt: any;
};

type Props = {
  onBack: () => void;
  ownerId?: string | null;
};

// ─── Constants ────────────────────────────────────────────────────────────────

const TEAL_DARK = '#0f4c3a';
const TEAL      = '#0d9266';
const TEAL_MID  = '#10b981';

const JAM_MASUK_BATAS = 9; // lewat jam 9 = telat

// ─── Helpers ──────────────────────────────────────────────────────────────────

const padZero = (n: number) => String(n).padStart(2, '0');

const getNow = () => {
  const now = new Date();
  return {
    tanggal: `${now.getFullYear()}-${padZero(now.getMonth() + 1)}-${padZero(now.getDate())}`,
    jam: `${padZero(now.getHours())}:${padZero(now.getMinutes())}`,
    hours: now.getHours(),
  };
};

const formatTanggal = (str: string) => {
  if (!str) return '-';
  const [y, m, d] = str.split('-');
  const months = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agt','Sep','Okt','Nov','Des'];
  return `${d} ${months[parseInt(m) - 1]} ${y}`;
};

const formatDate = (ts: any): string => {
  if (!ts) return '-';
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleDateString('id-ID', {
    day: '2-digit', month: 'short', year: 'numeric',
  });
};

const statusConfig: Record<StatusAbsen, { label: string; color: string; bg: string; icon: string }> = {
  hadir:  { label: 'Hadir',  color: '#16a34a', bg: '#f0fdf4', icon: 'checkmark-circle' },
  telat:  { label: 'Telat',  color: '#d97706', bg: '#fffbeb', icon: 'time' },
  izin:   { label: 'Izin',   color: '#2563eb', bg: '#eff6ff', icon: 'document-text' },
  alpa:   { label: 'Alpa',   color: '#dc2626', bg: '#fef2f2', icon: 'close-circle' },
};

// ─── Main Component ───────────────────────────────────────────────────────────

export default function AbsensiScreen({ onBack, ownerId = null }: Props) {
  const [entries, setEntries]           = useState<AbsenEntry[]>([]);
  const [loading, setLoading]           = useState(true);
  const [saving, setSaving]             = useState(false);
  const [modalIzin, setModalIzin]       = useState(false);
  const [selectedEntry, setSelectedEntry] = useState<AbsenEntry | null>(null);
  const [filterPeriod, setFilterPeriod] = useState<'semua' | 'minggu' | 'bulan'>('semua');
  const [keteranganIzin, setKeteranganIzin] = useState('');

  const todayStr = getNow().tanggal;

  // Cek apakah sudah absen hari ini
  const todayEntry = entries.find(e => e.tanggal === todayStr);
  const sudahMasuk  = !!todayEntry;
  const sudahKeluar = sudahMasuk && !!todayEntry?.jamKeluar;

  useEffect(() => { loadAbsensi(); }, []);

  // ── Load dari Firestore ───────────────────────────────────────────────────
  const loadAbsensi = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    try {
      const q = query(
        collection(db, 'absensi'),
        where('uid', '==', uid),
        orderBy('createdAt', 'desc')
      );
      const snap = await getDocs(q);
      setEntries(snap.docs.map(d => ({ id: d.id, ...d.data() } as AbsenEntry)));
    } catch (e) {
      console.error('Gagal load absensi:', e);
    } finally {
      setLoading(false);
    }
  };

  // ── Absen Masuk ──────────────────────────────────────────────────────────
  const handleAbsenMasuk = async () => {
    if (sudahMasuk) return;
    const uid = auth.currentUser?.uid;
    if (!uid) return;

    const { tanggal, jam, hours } = getNow();
    const status: StatusAbsen = hours >= JAM_MASUK_BATAS ? 'telat' : 'hadir';

    Alert.alert(
      'Konfirmasi Absen Masuk',
      `Jam: ${jam}\nStatus: ${statusConfig[status].label}`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Absen Sekarang',
          onPress: async () => {
            setSaving(true);
            try {
              const docRef = await addDoc(collection(db, 'absensi'), {
                uid, tanggal, jamMasuk: jam, jamKeluar: '',
                status, keterangan: '', createdAt: serverTimestamp(),
                ownerId: ownerId ?? uid,
              });
              const newEntry: AbsenEntry = {
                id: docRef.id, uid, tanggal, jamMasuk: jam,
                jamKeluar: '', status, keterangan: '',
                createdAt: { toDate: () => new Date() },
              };
              setEntries(prev => [newEntry, ...prev]);
              Alert.alert('✅ Berhasil', `Absen masuk tercatat pukul ${jam}`);
            } catch (e) {
              Alert.alert('Error', 'Gagal menyimpan absensi');
            } finally {
              setSaving(false);
            }
          },
        },
      ]
    );
  };

  // ── Absen Keluar ─────────────────────────────────────────────────────────
  const handleAbsenKeluar = async () => {
    if (!sudahMasuk || sudahKeluar) return;
    const uid = auth.currentUser?.uid;
    if (!uid) return;

    const { jam } = getNow();

    Alert.alert(
      'Konfirmasi Absen Keluar',
      `Jam keluar: ${jam}`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Absen Keluar',
          onPress: async () => {
            setSaving(true);
            try {
              // Update local state langsung
              setEntries(prev =>
                prev.map(e =>
                  e.tanggal === todayStr ? { ...e, jamKeluar: jam } : e
                )
              );
              // Update di Firestore (update doc)
              const { doc, updateDoc } = await import('firebase/firestore');
              await updateDoc(doc(db, 'absensi', todayEntry!.id), { jamKeluar: jam });
              Alert.alert('✅ Berhasil', `Absen keluar tercatat pukul ${jam}`);
            } catch (e) {
              Alert.alert('Error', 'Gagal menyimpan absen keluar');
            } finally {
              setSaving(false);
            }
          },
        },
      ]
    );
  };

  // ── Izin ─────────────────────────────────────────────────────────────────
  const handleIzin = async () => {
    if (sudahMasuk) return;
    if (!keteranganIzin.trim()) {
      Alert.alert('Perhatian', 'Keterangan izin wajib diisi');
      return;
    }
    const uid = auth.currentUser?.uid;
    if (!uid) return;

    const { tanggal, jam } = getNow();

    setSaving(true);
    try {
      const docRef = await addDoc(collection(db, 'absensi'), {
        uid, tanggal, jamMasuk: jam, jamKeluar: '-',
        status: 'izin' as StatusAbsen,
        keterangan: keteranganIzin.trim(),
        createdAt: serverTimestamp(),
        ownerId: ownerId ?? uid,
      });
      const newEntry: AbsenEntry = {
        id: docRef.id, uid, tanggal, jamMasuk: jam,
        jamKeluar: '-', status: 'izin', keterangan: keteranganIzin.trim(),
        createdAt: { toDate: () => new Date() },
      };
      setEntries(prev => [newEntry, ...prev]);
      setModalIzin(false);
      setKeteranganIzin('');
      Alert.alert('✅ Berhasil', 'Izin hari ini telah dicatat');
    } catch (e) {
      Alert.alert('Error', 'Gagal menyimpan izin');
    } finally {
      setSaving(false);
    }
  };

  // ── Filter ────────────────────────────────────────────────────────────────
  const filtered = entries.filter(e => {
    if (filterPeriod === 'semua') return true;
    const now = new Date();
    const eDate = new Date(e.tanggal);
    if (filterPeriod === 'minggu') {
      const weekAgo = new Date(now);
      weekAgo.setDate(now.getDate() - 7);
      return eDate >= weekAgo;
    }
    if (filterPeriod === 'bulan') {
      return eDate.getMonth() === now.getMonth() &&
             eDate.getFullYear() === now.getFullYear();
    }
    return true;
  });

  // ── Summary ───────────────────────────────────────────────────────────────
  const totalHadir  = filtered.filter(e => e.status === 'hadir').length;
  const totalTelat  = filtered.filter(e => e.status === 'telat').length;
  const totalIzin   = filtered.filter(e => e.status === 'izin').length;
  const totalAlpa   = filtered.filter(e => e.status === 'alpa').length;
  const totalHari   = filtered.length;
  const pctHadir    = totalHari > 0 ? Math.round(((totalHadir + totalTelat) / totalHari) * 100) : 0;

  if (loading) {
    return (
      <View style={styles.loadingWrap}>
        <Text style={{ fontSize: 48, marginBottom: 16 }}>📋</Text>
        <ActivityIndicator size="large" color={C.burg} />
        <Text style={styles.loadingText}>Memuat data absensi...</Text>
      </View>
    );
  }

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor={C.burgDeep} />

      {/* ══ HEADER ══ */}
      <View style={styles.header}>
        <View style={styles.headerCircle1} />
        <View style={styles.headerCircle2} />

        <TouchableOpacity style={styles.backBtn} onPress={onBack}>
          <Ionicons name="arrow-back" size={20} color="#fff" />
        </TouchableOpacity>

        <View style={styles.headerCenter}>
          <Text style={styles.headerEmoji}>📋</Text>
          <Text style={styles.headerTitle}>Absensi</Text>
          <Text style={styles.headerSub}>{formatTanggal(todayStr)}</Text>
        </View>

        <View style={{ width: 40 }} />
      </View>

      {/* ══ ABSEN CARD HARI INI ══ */}
      <View style={styles.absenCard}>
        <View style={styles.absenCardHeader}>
          <Text style={styles.absenCardTitle}>Status Hari Ini</Text>
          {sudahMasuk && (
            <View style={[
              styles.statusBadge,
              { backgroundColor: statusConfig[todayEntry!.status].bg },
            ]}>
              <Ionicons
                name={statusConfig[todayEntry!.status].icon as any}
                size={13}
                color={statusConfig[todayEntry!.status].color}
              />
              <Text style={[
                styles.statusBadgeText,
                { color: statusConfig[todayEntry!.status].color },
              ]}>
                {statusConfig[todayEntry!.status].label}
              </Text>
            </View>
          )}
        </View>

        {/* Jam Masuk & Keluar */}
        <View style={styles.jamRow}>
          <View style={styles.jamItem}>
            <View style={[styles.jamIcon, { backgroundColor: C.burgLight }]}>
              <Ionicons name="log-in-outline" size={20} color="#16a34a" />
            </View>
            <Text style={styles.jamLabel}>Jam Masuk</Text>
            <Text style={styles.jamValue}>
              {sudahMasuk ? todayEntry!.jamMasuk : '--:--'}
            </Text>
          </View>

          <View style={styles.jamDivider} />

          <View style={styles.jamItem}>
            <View style={[styles.jamIcon, { backgroundColor: '#fef2f2' }]}>
              <Ionicons name="log-out-outline" size={20} color="#dc2626" />
            </View>
            <Text style={styles.jamLabel}>Jam Keluar</Text>
            <Text style={styles.jamValue}>
              {sudahKeluar ? todayEntry!.jamKeluar : '--:--'}
            </Text>
          </View>
        </View>

        {/* Tombol Aksi */}
        <View style={styles.btnRow}>
          {/* Absen Masuk */}
          <TouchableOpacity
            style={[
              styles.btnAbsen,
              { backgroundColor: sudahMasuk ? '#e2e8f0' : TEAL },
            ]}
            onPress={handleAbsenMasuk}
            disabled={sudahMasuk || saving}
          >
            <Ionicons
              name="finger-print"
              size={18}
              color={sudahMasuk ? '#94a3b8' : '#fff'}
            />
            <Text style={[
              styles.btnAbsenText,
              { color: sudahMasuk ? '#94a3b8' : '#fff' },
            ]}>
              {sudahMasuk ? 'Sudah Masuk' : 'Absen Masuk'}
            </Text>
          </TouchableOpacity>

          {/* Absen Keluar */}
          <TouchableOpacity
            style={[
              styles.btnAbsen,
              {
                backgroundColor: !sudahMasuk || sudahKeluar
                  ? '#e2e8f0'
                  : '#dc2626',
              },
            ]}
            onPress={handleAbsenKeluar}
            disabled={!sudahMasuk || sudahKeluar || saving}
          >
            <Ionicons
              name="exit-outline"
              size={18}
              color={!sudahMasuk || sudahKeluar ? '#94a3b8' : '#fff'}
            />
            <Text style={[
              styles.btnAbsenText,
              { color: !sudahMasuk || sudahKeluar ? '#94a3b8' : '#fff' },
            ]}>
              {sudahKeluar ? 'Sudah Keluar' : 'Absen Keluar'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Tombol Izin */}
        {!sudahMasuk && (
          <TouchableOpacity
            style={styles.btnIzin}
            onPress={() => setModalIzin(true)}
          >
            <Ionicons name="document-text-outline" size={16} color="#2563eb" />
            <Text style={styles.btnIzinText}>Ajukan Izin Hari Ini</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* ══ SUMMARY STATS ══ */}
      <View style={styles.summaryRow}>
        {[
          { label: 'Hadir',  value: totalHadir,  color: '#16a34a', bg: '#f0fdf4' },
          { label: 'Telat',  value: totalTelat,  color: '#d97706', bg: '#fffbeb' },
          { label: 'Izin',   value: totalIzin,   color: '#2563eb', bg: '#eff6ff' },
          { label: 'Alpa',   value: totalAlpa,   color: '#dc2626', bg: '#fef2f2' },
        ].map(s => (
          <View key={s.label} style={[styles.statCard, { backgroundColor: s.bg }]}>
            <Text style={[styles.statValue, { color: s.color }]}>{s.value}</Text>
            <Text style={[styles.statLabel, { color: s.color }]}>{s.label}</Text>
          </View>
        ))}
      </View>

      {/* Kehadiran % */}
      <View style={styles.progressCard}>
        <View style={styles.progressHeader}>
          <Text style={styles.progressTitle}>Tingkat Kehadiran</Text>
          <Text style={styles.progressPct}>{pctHadir}%</Text>
        </View>
        <View style={styles.progressBar}>
          <View style={[styles.progressFill, { width: `${pctHadir}%` }]} />
        </View>
        <Text style={styles.progressSub}>
          {totalHadir + totalTelat} dari {totalHari} hari hadir
        </Text>
      </View>

      {/* ══ FILTER ══ */}
      <View style={styles.filterRow}>
        {(['semua', 'minggu', 'bulan'] as const).map(f => {
          const labels = { semua: '📋 Semua', minggu: '📅 Minggu Ini', bulan: '🗓️ Bulan Ini' };
          const active = filterPeriod === f;
          return (
            <TouchableOpacity
              key={f}
              style={[styles.filterChip, active && styles.filterChipActive]}
              onPress={() => setFilterPeriod(f)}
            >
              <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                {labels[f]}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* ══ LIST ABSENSI ══ */}
      <ScrollView
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      >
        {filtered.length === 0 ? (
          <View style={styles.emptyWrap}>
            <Text style={{ fontSize: 56, marginBottom: 12 }}>📭</Text>
            <Text style={styles.emptyTitle}>Belum ada riwayat absensi</Text>
            <Text style={styles.emptySub}>Mulai absen sekarang untuk mencatat kehadiran</Text>
          </View>
        ) : (
          filtered.map(entry => {
            const cfg = statusConfig[entry.status];
            return (
              <TouchableOpacity
                key={entry.id}
                style={styles.entryCard}
                onPress={() => setSelectedEntry(entry)}
                activeOpacity={0.75}
              >
                <View style={[styles.entryAccent, { backgroundColor: cfg.color }]} />
                <View style={styles.entryBody}>
                  <View style={styles.entryTop}>
                    <View style={[styles.entryIconWrap, { backgroundColor: cfg.bg }]}>
                      <Ionicons name={cfg.icon as any} size={22} color={cfg.color} />
                    </View>
                    <View style={styles.entryInfo}>
                      <Text style={styles.entryTanggal}>{formatTanggal(entry.tanggal)}</Text>
                      <Text style={styles.entryJam}>
                        Masuk: {entry.jamMasuk || '-'} · Keluar: {entry.jamKeluar || '-'}
                      </Text>
                    </View>
                    <View style={[styles.entryBadge, { backgroundColor: cfg.bg }]}>
                      <Text style={[styles.entryBadgeText, { color: cfg.color }]}>
                        {cfg.label}
                      </Text>
                    </View>
                  </View>
                  {entry.keterangan ? (
                    <Text style={styles.entryKet} numberOfLines={1}>
                      📝 {entry.keterangan}
                    </Text>
                  ) : null}
                </View>
              </TouchableOpacity>
            );
          })
        )}
        <View style={{ height: 40 }} />
      </ScrollView>

      {/* ══ MODAL DETAIL ══ */}
      <Modal
        visible={!!selectedEntry}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedEntry(null)}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity style={{ flex: 1 }} onPress={() => setSelectedEntry(null)} />
          {selectedEntry && (
            <View style={styles.modalSheet}>
              <View style={styles.modalHandle} />
              <View style={styles.modalHeader}>
                <View style={[
                  styles.modalIconWrap,
                  { backgroundColor: statusConfig[selectedEntry.status].bg },
                ]}>
                  <Ionicons
                    name={statusConfig[selectedEntry.status].icon as any}
                    size={24}
                    color={statusConfig[selectedEntry.status].color}
                  />
                </View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={styles.modalTitle}>
                    {formatTanggal(selectedEntry.tanggal)}
                  </Text>
                  <Text style={[
                    styles.modalStatus,
                    { color: statusConfig[selectedEntry.status].color },
                  ]}>
                    {statusConfig[selectedEntry.status].label}
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.modalCloseBtn}
                  onPress={() => setSelectedEntry(null)}
                >
                  <Ionicons name="close" size={20} color="#64748b" />
                </TouchableOpacity>
              </View>

              <View style={styles.modalDivider} />

              <View style={styles.detailRow}>
                <View style={styles.detailItem}>
                  <Ionicons name="log-in-outline" size={18} color="#16a34a" />
                  <Text style={styles.detailLabel}>Jam Masuk</Text>
                  <Text style={styles.detailValue}>{selectedEntry.jamMasuk || '-'}</Text>
                </View>
                <View style={styles.detailDivider} />
                <View style={styles.detailItem}>
                  <Ionicons name="log-out-outline" size={18} color="#dc2626" />
                  <Text style={styles.detailLabel}>Jam Keluar</Text>
                  <Text style={styles.detailValue}>{selectedEntry.jamKeluar || '-'}</Text>
                </View>
              </View>

              {selectedEntry.keterangan ? (
                <View style={styles.ketBox}>
                  <Text style={styles.ketLabel}>Keterangan</Text>
                  <Text style={styles.ketText}>{selectedEntry.keterangan}</Text>
                </View>
              ) : null}

              <View style={{ height: Platform.OS === 'ios' ? 20 : 8 }} />
            </View>
          )}
        </View>
      </Modal>

      {/* ══ MODAL IZIN ══ */}
      <Modal
        visible={modalIzin}
        transparent
        animationType="slide"
        onRequestClose={() => setModalIzin(false)}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity style={{ flex: 1 }} onPress={() => setModalIzin(false)} />
          <View style={styles.modalSheet}>
            <View style={styles.modalHandle} />
            <View style={styles.modalHeader}>
              <View style={[styles.modalIconWrap, { backgroundColor: '#eff6ff' }]}>
                <Ionicons name="document-text" size={24} color="#2563eb" />
              </View>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={styles.modalTitle}>Ajukan Izin</Text>
                <Text style={styles.modalStatus}>{formatTanggal(todayStr)}</Text>
              </View>
              <TouchableOpacity
                style={styles.modalCloseBtn}
                onPress={() => setModalIzin(false)}
              >
                <Ionicons name="close" size={20} color="#64748b" />
              </TouchableOpacity>
            </View>

            <View style={styles.modalDivider} />

            <Text style={styles.fieldLabel}>Alasan / Keterangan Izin</Text>
            <View style={styles.inputWrap}>
              <Ionicons name="chatbox-outline" size={18} color="#94a3b8" style={{ marginRight: 8 }} />
              <View style={{ flex: 1 }}>
                {/* TextInput tidak diimport, gunakan placeholder text */}
                {React.createElement(require('react-native').TextInput, {
                  style: styles.textInput,
                  placeholder: 'Contoh: Sakit, keperluan keluarga, dll',
                  placeholderTextColor: '#94a3b8',
                  value: keteranganIzin,
                  onChangeText: setKeteranganIzin,
                  multiline: true,
                  numberOfLines: 3,
                })}
              </View>
            </View>

            <TouchableOpacity
              style={[styles.btnSimpan, saving && { opacity: 0.7 }]}
              onPress={handleIzin}
              disabled={saving}
            >
              <Ionicons name="checkmark-circle" size={20} color="#fff" style={{ marginRight: 8 }} />
              <Text style={styles.btnSimpanText}>
                {saving ? 'Menyimpan...' : 'Ajukan Izin'}
              </Text>
            </TouchableOpacity>

            <View style={{ height: Platform.OS === 'ios' ? 20 : 8 }} />
          </View>
        </View>
      </Modal>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root:        { flex: 1, backgroundColor: C.burgLight },
  loadingWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.burgLight },
  loadingText: { marginTop: 12, fontSize: 15, color: C.burg, fontWeight: '500' },

  // Header
  header: {
    backgroundColor: C.burgDeep,
    paddingTop: Platform.OS === 'ios' ? 56 : 42,
    paddingBottom: 26, paddingHorizontal: 20,
    flexDirection: 'row', alignItems: 'center',
    borderBottomLeftRadius: 28, borderBottomRightRadius: 28,
    overflow: 'hidden',
  },
  headerCircle1: {
    position: 'absolute', width: 200, height: 200, borderRadius: 100,
    backgroundColor: 'rgba(16,185,129,0.18)', top: -80, right: -50,
  },
  headerCircle2: {
    position: 'absolute', width: 120, height: 120, borderRadius: 60,
    backgroundColor: 'rgba(16,185,129,0.12)', bottom: -40, left: 40,
  },
  backBtn: {
    width: 40, height: 40, borderRadius: 12,
    backgroundColor: C.glassLight,
    alignItems: 'center', justifyContent: 'center',
  },
  headerCenter: { flex: 1, alignItems: 'center' },
  headerEmoji:  { fontSize: 22, marginBottom: 2 },
  headerTitle:  { fontSize: 20, fontWeight: '800', color: '#fff', letterSpacing: -0.5 },
  headerSub:    { fontSize: 12, color: '#a7f3d0', marginTop: 2 },

  // Absen Card
  absenCard: {
    margin: 16, marginBottom: 10,
    backgroundColor: '#fff', borderRadius: 20, padding: 18,
    shadowColor: TEAL_DARK, shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12, shadowRadius: 12, elevation: 5,
    borderWidth: 1, borderColor: '#d1fae5',
  },
  absenCardHeader: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', marginBottom: 16,
  },
  absenCardTitle: { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  statusBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4,
  },
  statusBadgeText: { fontSize: 12, fontWeight: '700' },

  jamRow: { flexDirection: 'row', marginBottom: 16 },
  jamItem: { flex: 1, alignItems: 'center' },
  jamDivider: { width: 1, backgroundColor: '#e2e8f0', marginHorizontal: 8 },
  jamIcon: {
    width: 44, height: 44, borderRadius: 14,
    alignItems: 'center', justifyContent: 'center', marginBottom: 6,
  },
  jamLabel: { fontSize: 11, color: '#64748b', marginBottom: 3 },
  jamValue: { fontSize: 22, fontWeight: '800', color: '#0f172a' },

  btnRow: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  btnAbsen: {
    flex: 1, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'center', gap: 7,
    paddingVertical: 13, borderRadius: 14,
  },
  btnAbsenText: { fontSize: 13, fontWeight: '700' },

  btnIzin: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 6, paddingVertical: 10, borderRadius: 12,
    backgroundColor: '#eff6ff', borderWidth: 1, borderColor: '#bfdbfe',
  },
  btnIzinText: { fontSize: 13, fontWeight: '600', color: '#2563eb' },

  // Summary
  summaryRow: {
    flexDirection: 'row', marginHorizontal: 16,
    marginBottom: 10, gap: 8,
  },
  statCard: {
    flex: 1, borderRadius: 14, padding: 12, alignItems: 'center',
  },
  statValue: { fontSize: 22, fontWeight: '900' },
  statLabel: { fontSize: 11, fontWeight: '600', marginTop: 2 },

  // Progress
  progressCard: {
    marginHorizontal: 16, marginBottom: 12,
    backgroundColor: '#fff', borderRadius: 16, padding: 16,
    borderWidth: 1, borderColor: '#d1fae5',
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05, shadowRadius: 4, elevation: 2,
  },
  progressHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  progressTitle:  { fontSize: 13, fontWeight: '600', color: '#374151' },
  progressPct:    { fontSize: 13, fontWeight: '800', color: TEAL },
  progressBar: {
    height: 8, backgroundColor: C.burgLight,
    borderRadius: 4, overflow: 'hidden', marginBottom: 6,
  },
  progressFill:   { height: '100%', backgroundColor: C.burg, borderRadius: 4 },
  progressSub:    { fontSize: 12, color: '#64748b' },

  // Filter
  filterRow: { flexDirection: 'row', marginHorizontal: 16, marginBottom: 10, gap: 8 },
  filterChip: {
    flex: 1, paddingVertical: 9, borderRadius: 12,
    borderWidth: 1.5, borderColor: C.border,
    backgroundColor: '#fff', alignItems: 'center',
  },
  filterChipActive:     { backgroundColor: C.burgDeep, borderColor: TEAL_DARK },
  filterChipText:       { fontSize: 11, fontWeight: '700', color: TEAL },
  filterChipTextActive: { color: '#fff' },

  // List
  listContent: { paddingHorizontal: 16 },
  emptyWrap:   { alignItems: 'center', paddingTop: 50 },
  emptyTitle:  { fontSize: 17, fontWeight: '700', color: '#1e293b', marginTop: 4 },
  emptySub:    { fontSize: 13, color: '#64748b', marginTop: 6, textAlign: 'center' },

  // Entry Card
  entryCard: {
    backgroundColor: '#fff', borderRadius: 18, marginBottom: 10,
    flexDirection: 'row', overflow: 'hidden',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05, shadowRadius: 6, elevation: 2,
    borderWidth: 1, borderColor: '#f0fdf4',
  },
  entryAccent:     { width: 5 },
  entryBody:       { flex: 1, padding: 14 },
  entryTop:        { flexDirection: 'row', alignItems: 'center', gap: 10 },
  entryIconWrap: {
    width: 42, height: 42, borderRadius: 12,
    alignItems: 'center', justifyContent: 'center',
  },
  entryInfo:       { flex: 1 },
  entryTanggal:    { fontSize: 14, fontWeight: '700', color: '#0f172a' },
  entryJam:        { fontSize: 12, color: '#64748b', marginTop: 2 },
  entryBadge: {
    borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4,
  },
  entryBadgeText:  { fontSize: 12, fontWeight: '700' },
  entryKet:        { fontSize: 12, color: '#64748b', marginTop: 8 },

  // Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalSheet: {
    backgroundColor: '#fff', borderTopLeftRadius: 28, borderTopRightRadius: 28,
    padding: 24, paddingBottom: Platform.OS === 'ios' ? 36 : 24,
  },
  modalHandle: {
    width: 44, height: 5, borderRadius: 3,
    backgroundColor: C.burgLight, alignSelf: 'center', marginBottom: 20,
  },
  modalHeader:  { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  modalIconWrap: {
    width: 48, height: 48, borderRadius: 14,
    alignItems: 'center', justifyContent: 'center',
  },
  modalTitle:    { fontSize: 17, fontWeight: '800', color: '#0f172a' },
  modalStatus:   { fontSize: 13, fontWeight: '600', marginTop: 2 },
  modalCloseBtn: {
    width: 36, height: 36, borderRadius: 10,
    backgroundColor: C.cream, alignItems: 'center', justifyContent: 'center',
  },
  modalDivider: { height: 1, backgroundColor: '#e2e8f0', marginBottom: 16 },

  detailRow:    { flexDirection: 'row', marginBottom: 16 },
  detailItem:   { flex: 1, alignItems: 'center', gap: 6 },
  detailDivider:{ width: 1, backgroundColor: '#e2e8f0' },
  detailLabel:  { fontSize: 12, color: '#64748b' },
  detailValue:  { fontSize: 24, fontWeight: '900', color: '#0f172a' },

  ketBox: {
    backgroundColor: '#f8fafc', borderRadius: 12,
    padding: 14, marginBottom: 8,
  },
  ketLabel: { fontSize: 12, color: '#64748b', marginBottom: 4, fontWeight: '600' },
  ketText:  { fontSize: 14, color: '#334155', lineHeight: 20 },

  fieldLabel: { fontSize: 13, fontWeight: '700', color: '#374151', marginBottom: 8 },
  inputWrap: {
    flexDirection: 'row', alignItems: 'flex-start',
    backgroundColor: '#f8fafc', borderRadius: 14,
    borderWidth: 1.5, borderColor: '#e2e8f0',
    paddingHorizontal: 14, paddingVertical: 12, marginBottom: 16,
  },
  textInput: {
    fontSize: 14, color: '#1e293b', minHeight: 70, textAlignVertical: 'top',
  },

  btnSimpan: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#2563eb', borderRadius: 16, paddingVertical: 15,
    shadowColor: '#2563eb', shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3, shadowRadius: 10, elevation: 6,
  },
  btnSimpanText: { fontSize: 16, fontWeight: '700', color: '#fff' },
});
