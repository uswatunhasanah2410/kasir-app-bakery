// auth/CatatKasScreen.tsx
import { C, R } from './theme';
import React, { useState, useEffect } from 'react';
import {
  StyleSheet, Text, View, TouchableOpacity, ScrollView,
  TextInput, Modal, Alert, ActivityIndicator,
  StatusBar, Platform, KeyboardAvoidingView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  collection, query, where, getDocs, addDoc,
  orderBy, serverTimestamp,
} from 'firebase/firestore';
import { auth, db } from '../config/firebase';

// ─── Types ────────────────────────────────────────────────────────────────────

type KasEntry = {
  id: string;
  tipe: 'masuk' | 'keluar';
  nominal: number;
  keterangan: string;
  createdAt: any;
};

type Props = {
  onBack: () => void;
  isOwner?: boolean;
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

const formatRupiah = (n: number) => 'Rp ' + n.toLocaleString('id-ID');

const formatDate = (ts: any): string => {
  if (!ts) return '-';
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleDateString('id-ID', {
    day: '2-digit', month: 'short', year: 'numeric',
  }) + ' · ' + d.toLocaleTimeString('id-ID', {
    hour: '2-digit', minute: '2-digit',
  });
};

// ─── Constants ────────────────────────────────────────────────────────────────

// themed via C from theme.ts
// themed

// ─── Main Component ───────────────────────────────────────────────────────────

export default function CatatKasScreen({ onBack, isOwner = true }: Props) {

  if (!isOwner) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: C.cream }}>
        <Text style={{ fontSize: 48, marginBottom: 16 }}>🔒</Text>
        <Text style={{ fontSize: 16, fontWeight: '700', color: '#64748b' }}>Akses Ditolak</Text>
        <Text style={{ fontSize: 13, color: '#94a3b8', marginTop: 6 }}>Halaman ini hanya untuk pemilik toko</Text>
        <TouchableOpacity onPress={onBack} style={{ marginTop: 24, backgroundColor: '#4338ca' , paddingHorizontal: 24, paddingVertical: 12, borderRadius: 12 }}>
          <Text style={{ color: '#fff', fontWeight: '700' }}>Kembali</Text>
        </TouchableOpacity>
      </View>
    );
  }
  const [entries, setEntries]           = useState<KasEntry[]>([]);
  const [loading, setLoading]           = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [tipe, setTipe]                 = useState<'masuk' | 'keluar'>('masuk');
  const [nominal, setNominal]           = useState('');
  const [keterangan, setKeterangan]     = useState('');
  const [saving, setSaving]             = useState(false);
  const [filterTipe, setFilterTipe]     = useState<'semua' | 'masuk' | 'keluar'>('semua');
  const [focusedField, setFocusedField] = useState<string | null>(null);

  useEffect(() => { loadKas(); }, []);

  // ── Load dari Firestore ───────────────────────────────────────────────────
  const loadKas = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    try {
      const q = query(
        collection(db, 'kas'),
        where('uid', '==', uid),
        orderBy('createdAt', 'desc')
      );
      const snap = await getDocs(q);
      setEntries(snap.docs.map(d => ({ id: d.id, ...d.data() } as KasEntry)));
    } catch (e) {
      console.error('Gagal load kas:', e);
    } finally {
      setLoading(false);
    }
  };

  // ── Simpan entri baru ─────────────────────────────────────────────────────
  const handleSave = async () => {
    if (!nominal.trim() || isNaN(Number(nominal)) || Number(nominal) <= 0) {
      Alert.alert('Perhatian', 'Nominal harus diisi dan lebih dari 0');
      return;
    }
    if (!keterangan.trim()) {
      Alert.alert('Perhatian', 'Keterangan wajib diisi');
      return;
    }

    const uid = auth.currentUser?.uid;
    if (!uid) return;

    setSaving(true);
    try {
      const docRef = await addDoc(collection(db, 'kas'), {
        uid,
        tipe,
        nominal: Number(nominal),
        keterangan: keterangan.trim(),
        createdAt: serverTimestamp(),
      });

      // Tambah ke local state langsung tanpa reload
      setEntries(prev => [{
        id: docRef.id,
        tipe,
        nominal: Number(nominal),
        keterangan: keterangan.trim(),
        createdAt: { toDate: () => new Date() },
      }, ...prev]);

      Alert.alert('✅ Berhasil', `Kas ${tipe} berhasil dicatat`);
      setModalVisible(false);
      setNominal('');
      setKeterangan('');
    } catch (e) {
      console.error('Gagal simpan kas:', e);
      Alert.alert('Error', 'Gagal menyimpan. Coba lagi.');
    } finally {
      setSaving(false);
    }
  };

  // ── Summary Calculations ──────────────────────────────────────────────────
  const today       = new Date().toDateString();
  const todayMasuk  = entries
    .filter(e => e.tipe === 'masuk' && e.createdAt?.toDate?.()?.toDateString() === today)
    .reduce((s, e) => s + e.nominal, 0);
  const todayKeluar = entries
    .filter(e => e.tipe === 'keluar' && e.createdAt?.toDate?.()?.toDateString() === today)
    .reduce((s, e) => s + e.nominal, 0);
  const totalMasuk  = entries.filter(e => e.tipe === 'masuk').reduce((s, e) => s + e.nominal, 0);
  const totalKeluar = entries.filter(e => e.tipe === 'keluar').reduce((s, e) => s + e.nominal, 0);
  const saldo       = totalMasuk - totalKeluar;

  const filtered = filterTipe === 'semua'
    ? entries
    : entries.filter(e => e.tipe === filterTipe);

  // ── Loading State ─────────────────────────────────────────────────────────
  if (loading) {
    return (
      <View style={styles.loadingWrap}>
        <Text style={{ fontSize: 48, marginBottom: 16 }}>💰</Text>
        <ActivityIndicator size="large" color={C.burg} />
        <Text style={styles.loadingText}>Memuat data kas...</Text>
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
          <Text style={styles.headerEmoji}>💰</Text>
          <Text style={styles.headerTitle}>Catat Kas</Text>
          <Text style={styles.headerSub}>Kelola pemasukan & pengeluaran</Text>
        </View>

        <TouchableOpacity style={styles.addBtn} onPress={() => setModalVisible(true)}>
          <Ionicons name="add" size={24} color="#fff" />
        </TouchableOpacity>
      </View>

      {/* ══ SALDO CARD ══ */}
      <View style={styles.saldoCard}>
        <View style={styles.saldoTop}>
          <View>
            <Text style={styles.saldoLabel}>Saldo Kas Keseluruhan</Text>
            <Text style={[styles.saldoAmount, { color: saldo >= 0 ? '#fff' : '#fca5a5' }]}>
              {formatRupiah(saldo)}
            </Text>
          </View>
          <View style={styles.saldoBadge}>
            <Ionicons
              name={saldo >= 0 ? 'trending-up' : 'trending-down'}
              size={20}
              color={saldo >= 0 ? '#4ade80' : '#f87171'}
            />
          </View>
        </View>

        <View style={styles.saldoDivider} />

        <View style={styles.saldoStats}>
          <View style={styles.saldoStatItem}>
            <View style={[styles.saldoStatDot, { backgroundColor: '#4ade80' }]} />
            <Text style={styles.saldoStatLabel}>Masuk Hari Ini</Text>
            <Text style={styles.saldoStatValue}>{formatRupiah(todayMasuk)}</Text>
          </View>
          <View style={styles.saldoStatDivider} />
          <View style={styles.saldoStatItem}>
            <View style={[styles.saldoStatDot, { backgroundColor: '#f87171' }]} />
            <Text style={styles.saldoStatLabel}>Keluar Hari Ini</Text>
            <Text style={styles.saldoStatValue}>{formatRupiah(todayKeluar)}</Text>
          </View>
        </View>
      </View>

      {/* ══ SUMMARY ROW ══ */}
      <View style={styles.summaryRow}>
        <View style={[styles.summaryCard, { borderLeftColor: '#22c55e' }]}>
          <View style={styles.summaryCardTop}>
            <View style={[styles.summaryIconBox, { backgroundColor: C.burgLight }]}>
              <Ionicons name="arrow-down-circle" size={20} color="#22c55e" />
            </View>
            <Text style={styles.summaryCardLabel}>Total Masuk</Text>
          </View>
          <Text style={[styles.summaryCardValue, { color: '#16a34a' }]}>
            {formatRupiah(totalMasuk)}
          </Text>
        </View>
        <View style={[styles.summaryCard, { borderLeftColor: '#ef4444' }]}>
          <View style={styles.summaryCardTop}>
            <View style={[styles.summaryIconBox, { backgroundColor: '#fef2f2' }]}>
              <Ionicons name="arrow-up-circle" size={20} color="#ef4444" />
            </View>
            <Text style={styles.summaryCardLabel}>Total Keluar</Text>
          </View>
          <Text style={[styles.summaryCardValue, { color: '#dc2626' }]}>
            {formatRupiah(totalKeluar)}
          </Text>
        </View>
      </View>

      {/* ══ FILTER ══ */}
      <View style={styles.filterRow}>
        {(['semua', 'masuk', 'keluar'] as const).map(f => {
          const labels = { semua: '📋 Semua', masuk: '💚 Masuk', keluar: '🔴 Keluar' };
          const active = filterTipe === f;
          return (
            <TouchableOpacity
              key={f}
              style={[styles.filterChip, active && styles.filterChipActive]}
              onPress={() => setFilterTipe(f)}
            >
              <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                {labels[f]}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* ══ LIST ══ */}
      <ScrollView
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      >
        {filtered.length === 0 ? (
          <View style={styles.emptyWrap}>
            <Text style={{ fontSize: 60, marginBottom: 12 }}>📭</Text>
            <Text style={styles.emptyTitle}>Belum ada catatan kas</Text>
            <Text style={styles.emptySub}>Tap tombol + untuk mulai mencatat</Text>
            <TouchableOpacity
              style={styles.emptyAddBtn}
              onPress={() => setModalVisible(true)}
            >
              <Ionicons name="add" size={18} color="#fff" />
              <Text style={styles.emptyAddBtnText}>Catat Kas Baru</Text>
            </TouchableOpacity>
          </View>
        ) : (
          filtered.map(entry => (
            <View key={entry.id} style={styles.entryCard}>
              <View style={[
                styles.entryAccent,
                { backgroundColor: entry.tipe === 'masuk' ? '#22c55e' : '#ef4444' },
              ]} />
              <View style={styles.entryBody}>
                <View style={styles.entryTop}>
                  <View style={[
                    styles.entryIconWrap,
                    { backgroundColor: entry.tipe === 'masuk' ? '#f0fdf4' : '#fef2f2' },
                  ]}>
                    <Ionicons
                      name={entry.tipe === 'masuk' ? 'arrow-down-circle' : 'arrow-up-circle'}
                      size={22}
                      color={entry.tipe === 'masuk' ? '#22c55e' : '#ef4444'}
                    />
                  </View>
                  <View style={styles.entryInfo}>
                    <Text style={styles.entryKeterangan} numberOfLines={1}>
                      {entry.keterangan}
                    </Text>
                    <Text style={styles.entryTime}>{formatDate(entry.createdAt)}</Text>
                  </View>
                  <View style={styles.entryRight}>
                    <Text style={[
                      styles.entryNominal,
                      { color: entry.tipe === 'masuk' ? '#16a34a' : '#dc2626' },
                    ]}>
                      {entry.tipe === 'masuk' ? '+' : '-'}{formatRupiah(entry.nominal)}
                    </Text>
                    <View style={[
                      styles.entryTipeBadge,
                      { backgroundColor: entry.tipe === 'masuk' ? '#f0fdf4' : '#fef2f2' },
                    ]}>
                      <Text style={[
                        styles.entryTipeBadgeText,
                        { color: entry.tipe === 'masuk' ? '#16a34a' : '#dc2626' },
                      ]}>
                        {entry.tipe === 'masuk' ? 'Masuk' : 'Keluar'}
                      </Text>
                    </View>
                  </View>
                </View>
              </View>
            </View>
          ))
        )}
        <View style={{ height: 100 }} />
      </ScrollView>

      {/* ══ FAB ══ */}
      <TouchableOpacity
        style={styles.fab}
        onPress={() => setModalVisible(true)}
        activeOpacity={0.85}
      >
        <Ionicons name="add" size={28} color="#fff" />
      </TouchableOpacity>

      {/* ══ MODAL CATAT KAS ══ */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity style={{ flex: 1 }} onPress={() => setModalVisible(false)} />
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          >
            <View style={styles.modalSheet}>
              <View style={styles.modalHandle} />

              {/* Modal Header */}
              <View style={styles.modalHeader}>
                <View style={styles.modalHeaderLeft}>
                  <View style={styles.modalIconWrap}>
                    <Text style={{ fontSize: 22 }}>💰</Text>
                  </View>
                  <Text style={styles.modalTitle}>Catat Kas</Text>
                </View>
                <TouchableOpacity
                  style={styles.modalCloseBtn}
                  onPress={() => setModalVisible(false)}
                >
                  <Ionicons name="close" size={20} color="#64748b" />
                </TouchableOpacity>
              </View>

              {/* Tipe Toggle */}
              <Text style={styles.fieldLabel}>Jenis Transaksi</Text>
              <View style={styles.tipeToggle}>
                <TouchableOpacity
                  style={[styles.tipeBtn, tipe === 'masuk' && styles.tipeBtnMasukActive]}
                  onPress={() => setTipe('masuk')}
                >
                  <Ionicons
                    name="arrow-down-circle"
                    size={18}
                    color={tipe === 'masuk' ? '#fff' : '#22c55e'}
                  />
                  <Text style={[
                    styles.tipeBtnText,
                    tipe === 'masuk' && { color: '#fff' },
                  ]}>
                    Kas Masuk
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.tipeBtn, tipe === 'keluar' && styles.tipeBtnKeluarActive]}
                  onPress={() => setTipe('keluar')}
                >
                  <Ionicons
                    name="arrow-up-circle"
                    size={18}
                    color={tipe === 'keluar' ? '#fff' : '#ef4444'}
                  />
                  <Text style={[
                    styles.tipeBtnText,
                    tipe === 'keluar' && { color: '#fff' },
                  ]}>
                    Kas Keluar
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Nominal */}
              <Text style={styles.fieldLabel}>Nominal (Rp)</Text>
              <View style={[
                styles.inputWrap,
                focusedField === 'nominal' && styles.inputWrapFocused,
                tipe === 'masuk'
                  ? { borderColor: focusedField === 'nominal' ? '#22c55e' : '#bbf7d0' }
                  : { borderColor: focusedField === 'nominal' ? '#ef4444' : '#fecaca' },
              ]}>
                <Text style={[
                  styles.inputPrefix,
                  { color: tipe === 'masuk' ? '#16a34a' : '#dc2626' },
                ]}>
                  Rp
                </Text>
                <TextInput
                  style={styles.inputText}
                  placeholder="0"
                  placeholderTextColor="#94a3b8"
                  keyboardType="numeric"
                  value={nominal}
                  onChangeText={v => setNominal(v.replace(/[^0-9]/g, ''))}
                  onFocus={() => setFocusedField('nominal')}
                  onBlur={() => setFocusedField(null)}
                />
              </View>

              {/* Quick amounts */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={{ marginBottom: 16 }}
                contentContainerStyle={{ gap: 8 }}
              >
                {[10000, 20000, 50000, 100000, 200000, 500000].map(amt => (
                  <TouchableOpacity
                    key={amt}
                    style={[
                      styles.quickBtn,
                      nominal === String(amt) && {
                        backgroundColor: tipe === 'masuk' ? '#22c55e' : '#ef4444',
                        borderColor: tipe === 'masuk' ? '#22c55e' : '#ef4444',
                      },
                    ]}
                    onPress={() => setNominal(String(amt))}
                  >
                    <Text style={[
                      styles.quickBtnText,
                      nominal === String(amt) && { color: '#fff' },
                    ]}>
                      {formatRupiah(amt)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              {/* Keterangan */}
              <Text style={styles.fieldLabel}>Keterangan</Text>
              <View style={[
                styles.inputWrap,
                focusedField === 'ket' && styles.inputWrapFocused,
              ]}>
                <TextInput
                  style={[styles.inputText, { flex: 1 }]}
                  placeholder="Contoh: Pembelian bahan baku, dll"
                  placeholderTextColor="#94a3b8"
                  value={keterangan}
                  onChangeText={setKeterangan}
                  onFocus={() => setFocusedField('ket')}
                  onBlur={() => setFocusedField(null)}
                />
              </View>

              {/* Tombol Simpan */}
              <TouchableOpacity
                style={[
                  styles.btnSimpan,
                  { backgroundColor: tipe === 'masuk' ? '#22c55e' : '#ef4444' },
                  saving && { opacity: 0.7 },
                ]}
                onPress={handleSave}
                disabled={saving}
              >
                <Ionicons
                  name={tipe === 'masuk' ? 'arrow-down-circle' : 'arrow-up-circle'}
                  size={20}
                  color="#fff"
                  style={{ marginRight: 8 }}
                />
                <Text style={styles.btnSimpanText}>
                  {saving ? 'Menyimpan...' : `Catat Kas ${tipe === 'masuk' ? 'Masuk' : 'Keluar'}`}
                </Text>
              </TouchableOpacity>

              <View style={{ height: Platform.OS === 'ios' ? 20 : 8 }} />
            </View>
          </KeyboardAvoidingView>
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
    backgroundColor: 'rgba(34,197,94,0.18)', top: -80, right: -50,
  },
  headerCircle2: {
    position: 'absolute', width: 120, height: 120, borderRadius: 60,
    backgroundColor: 'rgba(34,197,94,0.12)', bottom: -40, left: 40,
  },
  backBtn: {
    width: 40, height: 40, borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center', justifyContent: 'center',
  },
  headerCenter: { flex: 1, alignItems: 'center' },
  headerEmoji:  { fontSize: 22, marginBottom: 2 },
  headerTitle:  { fontSize: 20, fontWeight: '800', color: '#fff', letterSpacing: -0.5 },
  headerSub:    { fontSize: 12, color: '#bbf7d0', marginTop: 2 },
  addBtn: {
    width: 40, height: 40, borderRadius: 12,
    backgroundColor: C.burg, alignItems: 'center', justifyContent: 'center',
  },

  // Saldo Card
  saldoCard: {
    margin: 16, marginBottom: 8,
    backgroundColor: C.burgDeep, borderRadius: 20, padding: 20,
    shadowColor: '#15803d', shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25, shadowRadius: 16, elevation: 8,
  },
  saldoTop:         { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 },
  saldoLabel:       { color: '#bbf7d0', fontSize: 13, marginBottom: 4 },
  saldoAmount:      { fontSize: 28, fontWeight: '900', color: '#fff' },
  saldoBadge: {
    width: 44, height: 44, borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center', justifyContent: 'center',
  },
  saldoDivider:     { height: 1, backgroundColor: 'rgba(255,255,255,0.12)', marginBottom: 16 },
  saldoStats:       { flexDirection: 'row' },
  saldoStatItem:    { flex: 1, alignItems: 'center' },
  saldoStatDivider: { width: 1, backgroundColor: 'rgba(255,255,255,0.12)' },
  saldoStatDot:     { width: 8, height: 8, borderRadius: 4, marginBottom: 4 },
  saldoStatLabel:   { color: '#bbf7d0', fontSize: 11, marginBottom: 2, textAlign: 'center' },
  saldoStatValue:   { color: '#fff', fontWeight: '700', fontSize: 13, textAlign: 'center' },

  // Summary Row
  summaryRow: { flexDirection: 'row', marginHorizontal: 16, marginBottom: 12, gap: 10 },
  summaryCard: {
    flex: 1, backgroundColor: '#fff', borderRadius: 16, padding: 14,
    borderLeftWidth: 4,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06, shadowRadius: 6, elevation: 2,
  },
  summaryCardTop:   { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  summaryIconBox:   { width: 32, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  summaryCardLabel: { fontSize: 12, color: '#64748b', fontWeight: '600' },
  summaryCardValue: { fontSize: 16, fontWeight: '800' },

  // Filter
  filterRow: { flexDirection: 'row', marginHorizontal: 16, marginBottom: 12, gap: 8 },
  filterChip: {
    flex: 1, paddingVertical: 9, borderRadius: 12,
    borderWidth: 1.5, borderColor: '#bbf7d0',
    backgroundColor: '#fff', alignItems: 'center',
  },
  filterChipActive:     { backgroundColor: C.burgDeep, borderColor: '#15803d' },
  filterChipText:       { fontSize: 12, fontWeight: '700', color: '#15803d' },
  filterChipTextActive: { color: '#fff' },

  // List
  listContent: { paddingHorizontal: 16 },

  emptyWrap:  { alignItems: 'center', paddingTop: 60 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: '#1e293b', marginTop: 4 },
  emptySub:   { fontSize: 14, color: '#64748b', marginTop: 6, textAlign: 'center' },
  emptyAddBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: C.burg, borderRadius: 14,
    paddingHorizontal: 20, paddingVertical: 12, marginTop: 24,
  },
  emptyAddBtnText: { fontSize: 15, fontWeight: '700', color: '#fff' },

  // Entry Card
  entryCard: {
    backgroundColor: '#fff', borderRadius: 18, marginBottom: 10,
    flexDirection: 'row', overflow: 'hidden',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06, shadowRadius: 6, elevation: 2,
    borderWidth: 1, borderColor: '#f0fdf4',
  },
  entryAccent:     { width: 5 },
  entryBody:       { flex: 1, padding: 14 },
  entryTop:        { flexDirection: 'row', alignItems: 'center', gap: 10 },
  entryIconWrap: {
    width: 42, height: 42, borderRadius: 12,
    alignItems: 'center', justifyContent: 'center',
  },
  entryInfo:           { flex: 1 },
  entryKeterangan:     { fontSize: 14, fontWeight: '700', color: '#0f172a' },
  entryTime:           { fontSize: 12, color: '#94a3b8', marginTop: 2 },
  entryRight:          { alignItems: 'flex-end' },
  entryNominal:        { fontSize: 15, fontWeight: '800' },
  entryTipeBadge:      { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3, marginTop: 3 },
  entryTipeBadgeText:  { fontSize: 11, fontWeight: '700' },

  // FAB
  fab: {
    position: 'absolute', bottom: 28, right: 24,
    width: 60, height: 60, borderRadius: 20,
    backgroundColor: C.burg, alignItems: 'center', justifyContent: 'center',
    shadowColor: '#15803d', shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.45, shadowRadius: 16, elevation: 12,
  },

  // Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalSheet: {
    backgroundColor: '#fff', borderTopLeftRadius: 28, borderTopRightRadius: 28,
    padding: 24, paddingBottom: Platform.OS === 'ios' ? 36 : 24,
  },
  modalHandle: {
    width: 44, height: 5, borderRadius: 3,
    backgroundColor: '#dcfce7', alignSelf: 'center', marginBottom: 20,
  },
  modalHeader:     { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  modalHeaderLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  modalIconWrap: {
    width: 44, height: 44, borderRadius: 12,
    backgroundColor: C.burgLight, alignItems: 'center', justifyContent: 'center',
  },
  modalTitle:    { fontSize: 20, fontWeight: '800', color: '#0f172a' },
  modalCloseBtn: {
    width: 36, height: 36, borderRadius: 10,
    backgroundColor: C.cream, alignItems: 'center', justifyContent: 'center',
  },

  fieldLabel: { fontSize: 13, fontWeight: '700', color: '#374151', marginBottom: 8 },

  tipeToggle: { flexDirection: 'row', gap: 10, marginBottom: 20 },
  tipeBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, paddingVertical: 13, borderRadius: 14,
    borderWidth: 1.5, borderColor: '#e2e8f0', backgroundColor: '#f8fafc',
  },
  tipeBtnMasukActive:  { backgroundColor: '#22c55e', borderColor: '#22c55e' },
  tipeBtnKeluarActive: { backgroundColor: '#ef4444', borderColor: '#ef4444' },
  tipeBtnText: { fontSize: 14, fontWeight: '700', color: '#374151' },

  inputWrap: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#f8fafc', borderRadius: 14,
    borderWidth: 1.5, borderColor: '#e2e8f0',
    paddingHorizontal: 14, marginBottom: 12,
  },
  inputWrapFocused: { backgroundColor: '#fff' },
  inputPrefix:      { fontSize: 16, fontWeight: '700', marginRight: 8 },
  inputText:        { fontSize: 18, fontWeight: '700', color: '#1e293b', paddingVertical: 14 },

  quickBtn: {
    paddingHorizontal: 14, paddingVertical: 9, borderRadius: 10,
    borderWidth: 1.5, borderColor: '#e2e8f0', backgroundColor: '#fff',
  },
  quickBtnText: { fontSize: 13, fontWeight: '600', color: '#374151' },

  btnSimpan: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    borderRadius: 16, paddingVertical: 16, marginTop: 8,
    shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.3,
    shadowRadius: 12, elevation: 6,
  },
  btnSimpanText: { fontSize: 16, fontWeight: '700', color: '#fff' },
});