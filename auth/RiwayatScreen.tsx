// RiwayatScreen.tsx — Velvet Crumbs Patisserie ✦
import React, { useState, useEffect } from 'react';
import {
  StyleSheet, Text, View, TouchableOpacity, ScrollView,
  ActivityIndicator, Modal, StatusBar, Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { collection, query, where, getDocs, orderBy } from 'firebase/firestore';
import { auth, db } from '../config/firebase';
import { C, R, formatRupiah } from './theme';

type TransactionItem = { productId: string; name: string; price: number; qty: number; };
type Transaction = {
  id: string; noNota: string; tanggal: string; jam: string;
  namaToko: string; kasir: string; items: TransactionItem[];
  subtotal: number; diskon: number; total: number; bayar: number; kembalian: number; createdAt: any;
};
type Props = { onBack: () => void; ownerId?: string | null; };

export default function RiwayatScreen({ onBack, ownerId = null }: Props) {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading,  setLoading]   = useState(true);
  const [selected, setSelected]  = useState<Transaction | null>(null);
  const [filterPeriod, setFilterPeriod] = useState<'semua'|'hari'|'minggu'|'bulan'>('semua');

  useEffect(() => { loadTransactions(); }, []);

  const loadTransactions = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    try {
      const queryUid = ownerId ?? uid;
      const q = query(collection(db, 'transactions'), where('uid', '==', queryUid), orderBy('createdAt', 'desc'));
      const snap = await getDocs(q);
      setTransactions(snap.docs.map(d => ({ id: d.id, ...d.data() } as Transaction)));
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const filterTransactions = () => {
    if (filterPeriod === 'semua') return transactions;
    const now = new Date();
    return transactions.filter(tx => {
      if (!tx.createdAt?.toDate) return false;
      const d = tx.createdAt.toDate();
      if (filterPeriod === 'hari')   return d.toDateString() === now.toDateString();
      if (filterPeriod === 'minggu') { const diff = (now.getTime() - d.getTime()) / 86400000; return diff < 7; }
      if (filterPeriod === 'bulan')  return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
      return true;
    });
  };

  const filtered   = filterTransactions();
  const totalOmset = filtered.reduce((s, t) => s + t.total, 0);
  const totalTx    = filtered.length;

  const FILTERS: { key: typeof filterPeriod; label: string }[] = [
    { key:'semua', label:'Semua' }, { key:'hari', label:'Hari Ini' },
    { key:'minggu', label:'Minggu Ini' }, { key:'bulan', label:'Bulan Ini' },
  ];

  if (loading) return (
    <View style={[s.root, { justifyContent:'center', alignItems:'center' }]}>
      <ActivityIndicator size="large" color={C.burg} />
      <Text style={s.loadingText}>Memuat riwayat...</Text>
    </View>
  );

  return (
    <View style={s.root}>
      <StatusBar barStyle="light-content" backgroundColor={C.burgDeep} />

      {/* ── HEADER ── */}
      <View style={s.header}>
        <View style={s.hDecor1} /><View style={s.hDecor2} />
        <TouchableOpacity style={s.backBtn} onPress={onBack}>
          <Ionicons name="arrow-back" size={20} color={C.white} />
        </TouchableOpacity>
        <View style={s.headerCenter}>
          <Text style={s.headerEmoji}>📋</Text>
          <Text style={s.headerTitle}>Riwayat Transaksi</Text>
          <Text style={s.headerSub}>{totalTx} transaksi ditemukan</Text>
        </View>
        <View style={{ width: 40 }} />
      </View>

      {/* ── SUMMARY CARDS ── */}
      <View style={s.summaryRow}>
        <View style={s.summaryCard}>
          <View style={[s.summaryIconBox, { backgroundColor: C.burgLight }]}>
            <Ionicons name="receipt-outline" size={18} color={C.burg} />
          </View>
          <Text style={s.summaryValue}>{totalTx}</Text>
          <Text style={s.summaryLabel}>Transaksi</Text>
        </View>
        <View style={s.summaryCard}>
          <View style={[s.summaryIconBox, { backgroundColor: C.goldLight }]}>
            <Ionicons name="cash-outline" size={18} color={C.gold} />
          </View>
          <Text style={[s.summaryValue, { color: C.burg }]}>{formatRupiah(totalOmset)}</Text>
          <Text style={s.summaryLabel}>Total Omset</Text>
        </View>
      </View>

      {/* ── FILTER CHIPS ── */}
      <ScrollView horizontal style={s.filterScroll} contentContainerStyle={s.filterContent} showsHorizontalScrollIndicator={false}>
        {FILTERS.map(f => (
          <TouchableOpacity key={f.key} style={[s.filterChip, filterPeriod === f.key && s.filterChipActive]} onPress={() => setFilterPeriod(f.key)}>
            <Text style={[s.filterChipText, filterPeriod === f.key && s.filterChipTextActive]}>{f.label}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* ── LIST ── */}
      <ScrollView contentContainerStyle={s.listContent} showsVerticalScrollIndicator={false}>
        {filtered.length === 0 ? (
          <View style={s.emptyWrap}>
            <Text style={{ fontSize: 52, marginBottom: 12 }}>🧾</Text>
            <Text style={s.emptyTitle}>Belum ada transaksi</Text>
            <Text style={s.emptySub}>Transaksi yang selesai akan muncul di sini</Text>
          </View>
        ) : filtered.map((tx) => (
          <TouchableOpacity key={tx.id} style={s.txCard} onPress={() => setSelected(tx)} activeOpacity={0.8}>
            <View style={s.txAccent} />
            <View style={s.txBody}>
              <View style={s.txTop}>
                <View style={s.txIconWrap}>
                  <Ionicons name="receipt-outline" size={20} color={C.burg} />
                </View>
                <View style={s.txInfo}>
                  <Text style={s.txNota}>{tx.noNota}</Text>
                  <Text style={s.txTime}>{tx.tanggal} · {tx.jam}</Text>
                </View>
                <View style={s.txRight}>
                  <Text style={s.txTotal}>{formatRupiah(tx.total)}</Text>
                  <View style={s.txBadge}>
                    <Text style={s.txBadgeText}>{tx.items.length} item</Text>
                  </View>
                </View>
              </View>
              <View style={s.txItemsPreview}>
                <Ionicons name="cube-outline" size={13} color={C.textMuted} style={{ marginRight: 5 }} />
                <Text style={s.txItemsText} numberOfLines={1}>{tx.items.map(i => i.name).join(', ')}</Text>
              </View>
              <View style={s.txKasirRow}>
                <Ionicons name="person-outline" size={12} color={C.textMuted} />
                <Text style={s.txKasir}>{tx.kasir}</Text>
                {tx.diskon > 0 && (
                  <View style={s.diskonBadge}>
                    <Ionicons name="pricetag-outline" size={11} color={C.success} />
                    <Text style={s.diskonBadgeText}>-{formatRupiah(tx.diskon)}</Text>
                  </View>
                )}
              </View>
            </View>
          </TouchableOpacity>
        ))}
        <View style={{ height: 32 }} />
      </ScrollView>

      {/* ── DETAIL MODAL ── */}
      <Modal visible={!!selected} animationType="slide" transparent onRequestClose={() => setSelected(null)}>
        <View style={s.modalOverlay}>
          <View style={s.modalSheet}>
            <View style={s.modalHandle} />
            {selected && (
              <ScrollView showsVerticalScrollIndicator={false}>
                <View style={s.modalHeader}>
                  <View style={s.modalHeaderLeft}>
                    <View style={s.modalIconWrap}><Ionicons name="receipt-outline" size={22} color={C.burg} /></View>
                    <View>
                      <Text style={s.modalNota}>{selected.noNota}</Text>
                      <Text style={s.modalTime}>{selected.tanggal} · {selected.jam}</Text>
                    </View>
                  </View>
                  <TouchableOpacity style={s.modalCloseBtn} onPress={() => setSelected(null)}>
                    <Ionicons name="close" size={18} color={C.textMuted} />
                  </TouchableOpacity>
                </View>

                <View style={s.storeRow}>
                  <Ionicons name="storefront-outline" size={14} color={C.burg} />
                  <Text style={s.storeText}>{selected.namaToko}</Text>
                  <Text style={[s.storeText, { color: C.textMuted, fontWeight: '400' }]}>· Kasir: {selected.kasir}</Text>
                </View>

                <View style={s.modalDivider} />
                <Text style={s.sectionLabel}>ITEM PESANAN</Text>
                {selected.items.map((item, i) => (
                  <View key={i} style={s.itemRow}>
                    <View style={s.itemIconWrap}><Ionicons name="cube-outline" size={16} color={C.burg} /></View>
                    <View style={s.itemInfo}>
                      <Text style={s.itemName}>{item.name}</Text>
                      <Text style={s.itemDetail}>{formatRupiah(item.price)} × {item.qty}</Text>
                    </View>
                    <Text style={s.itemSubtotal}>{formatRupiah(item.price * item.qty)}</Text>
                  </View>
                ))}

                <View style={s.modalDivider} />
                <View style={s.summarySection}>
                  <View style={s.sumRow}><Text style={s.sumLabel}>Subtotal</Text><Text style={s.sumValue}>{formatRupiah(selected.subtotal)}</Text></View>
                  {selected.diskon > 0 && <View style={s.sumRow}><Text style={[s.sumLabel, { color: C.success }]}>Diskon</Text><Text style={[s.sumValue, { color: C.success }]}>-{formatRupiah(selected.diskon)}</Text></View>}
                  <View style={s.totalRow}>
                    <Text style={s.totalLabel}>TOTAL</Text>
                    <Text style={s.totalValue}>{formatRupiah(selected.total)}</Text>
                  </View>
                  <View style={s.sumRow}><Text style={s.sumLabel}>Bayar</Text><Text style={s.sumValue}>{formatRupiah(selected.bayar)}</Text></View>
                  <View style={s.sumRow}><Text style={s.sumLabel}>Kembalian</Text><Text style={[s.sumValue, { color: C.success }]}>{formatRupiah(selected.kembalian)}</Text></View>
                </View>
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  root:        { flex: 1, backgroundColor: C.cream },
  loadingText: { marginTop: 12, fontSize: 14, color: C.textMuted },

  header: {
    backgroundColor: C.burgDeep,
    paddingTop: Platform.OS === 'ios' ? 56 : 42,
    paddingBottom: 24, paddingHorizontal: 20,
    flexDirection: 'row', alignItems: 'center', overflow: 'hidden',
  },
  hDecor1: { position:'absolute', width:200, height:200, borderRadius:100, backgroundColor: C.glassLight, top:-80, right:-50 },
  hDecor2: { position:'absolute', width:120, height:120, borderRadius:60, backgroundColor:'rgba(201,151,58,0.1)', bottom:-40, left:40 },
  backBtn: { width:40, height:40, borderRadius:R.md, backgroundColor: C.glassLight, alignItems:'center', justifyContent:'center' },
  headerCenter:{ flex:1, alignItems:'center' },
  headerEmoji: { fontSize:22, marginBottom:2 },
  headerTitle: { fontSize:20, fontWeight:'800', color:C.white, letterSpacing:-0.5 },
  headerSub:   { fontSize:12, color:'rgba(255,255,255,0.6)', marginTop:2 },

  summaryRow: { flexDirection:'row', marginHorizontal:16, marginTop:16, marginBottom:4, gap:10 },
  summaryCard: {
    flex:1, backgroundColor:C.white, borderRadius:R.md, padding:14, alignItems:'center',
    shadowColor: C.burg, shadowOffset:{width:0,height:2}, shadowOpacity:0.08, shadowRadius:8, elevation:3,
    borderWidth:1, borderColor: C.border,
  },
  summaryIconBox:{ width:36, height:36, borderRadius:R.sm+2, alignItems:'center', justifyContent:'center', marginBottom:6 },
  summaryValue:  { fontSize:16, fontWeight:'800', color: C.textDark, textAlign:'center' },
  summaryLabel:  { fontSize:11, color: C.textMuted, marginTop:2, fontWeight:'600', textAlign:'center' },

  filterScroll:  { flexShrink:0, marginTop:12 },
  filterContent: { paddingHorizontal:16, gap:8, flexDirection:'row', alignItems:'center', paddingBottom:4 },
  filterChip:    { paddingHorizontal:16, paddingVertical:9, borderRadius:R.full, borderWidth:1.5, borderColor: C.border, backgroundColor:C.white },
  filterChipActive:    { backgroundColor: C.burg, borderColor: C.burg },
  filterChipText:      { fontSize:13, fontWeight:'600', color: C.burg },
  filterChipTextActive:{ color:C.white },

  listContent: { paddingHorizontal:16, paddingTop:12 },
  emptyWrap:   { alignItems:'center', paddingTop:48 },
  emptyTitle:  { fontSize:17, fontWeight:'700', color: C.textDark, marginBottom:6 },
  emptySub:    { fontSize:13, color: C.textMuted, textAlign:'center' },

  txCard: {
    backgroundColor:C.white, borderRadius:R.md, marginBottom:10,
    flexDirection:'row', overflow:'hidden',
    shadowColor: C.burg, shadowOffset:{width:0,height:2}, shadowOpacity:0.08, shadowRadius:8, elevation:3,
    borderWidth:1, borderColor: C.border,
  },
  txAccent:      { width:5, backgroundColor: C.burg },
  txBody:        { flex:1, padding:14 },
  txTop:         { flexDirection:'row', alignItems:'center', marginBottom:8, gap:10 },
  txIconWrap:    { width:42, height:42, borderRadius:R.md, backgroundColor: C.burgLight, alignItems:'center', justifyContent:'center' },
  txInfo:        { flex:1 },
  txNota:        { fontSize:14, fontWeight:'800', color: C.textDark },
  txTime:        { fontSize:12, color: C.textMuted, marginTop:2 },
  txRight:       { alignItems:'flex-end' },
  txTotal:       { fontSize:15, fontWeight:'800', color: C.burg },
  txBadge:       { backgroundColor: C.burgLight, borderRadius:R.xs, paddingHorizontal:7, paddingVertical:3, marginTop:3 },
  txBadgeText:   { fontSize:11, color: C.burg, fontWeight:'700' },
  txItemsPreview:{ flexDirection:'row', alignItems:'center', marginBottom:6 },
  txItemsText:   { flex:1, fontSize:12, color: C.textMuted },
  txKasirRow:    { flexDirection:'row', alignItems:'center', gap:5 },
  txKasir:       { fontSize:12, color: C.textMuted, marginRight:4 },
  diskonBadge:   { flexDirection:'row', alignItems:'center', gap:3, backgroundColor: C.successBg, borderRadius:R.xs, paddingHorizontal:7, paddingVertical:2 },
  diskonBadgeText:{ fontSize:11, color: C.success, fontWeight:'600' },

  modalOverlay: { flex:1, backgroundColor: C.overlay, justifyContent:'flex-end' },
  modalSheet:   { backgroundColor:C.white, borderTopLeftRadius:R.xl, borderTopRightRadius:R.xl, padding:24, maxHeight:'88%', paddingBottom: Platform.OS === 'ios' ? 40 : 24 },
  modalHandle:  { width:44, height:5, borderRadius:3, backgroundColor: C.border, alignSelf:'center', marginBottom:20 },
  modalHeader:  { flexDirection:'row', alignItems:'center', marginBottom:12 },
  modalHeaderLeft:{ flex:1, flexDirection:'row', alignItems:'center', gap:12 },
  modalIconWrap:{ width:44, height:44, borderRadius:R.md, backgroundColor: C.burgLight, alignItems:'center', justifyContent:'center' },
  modalNota:    { fontSize:16, fontWeight:'800', color: C.textDark },
  modalTime:    { fontSize:12, color: C.textMuted, marginTop:2 },
  modalCloseBtn:{ width:36, height:36, borderRadius:R.sm, backgroundColor:'#f1f5f9', alignItems:'center', justifyContent:'center' },

  storeRow:   { flexDirection:'row', alignItems:'center', gap:6, marginBottom:12, flexWrap:'wrap' },
  storeText:  { fontSize:13, color: C.burg, fontWeight:'600' },
  modalDivider:{ height:1, backgroundColor: C.border, marginVertical:14 },
  sectionLabel:{ fontSize:12, fontWeight:'800', color: C.textMuted, marginBottom:10, letterSpacing:1 },

  itemRow:    { flexDirection:'row', alignItems:'center', marginBottom:12, gap:10 },
  itemIconWrap:{ width:36, height:36, borderRadius:R.sm, backgroundColor: C.burgLight, alignItems:'center', justifyContent:'center' },
  itemInfo:   { flex:1 },
  itemName:   { fontSize:14, fontWeight:'700', color: C.textDark },
  itemDetail: { fontSize:12, color: C.textMuted, marginTop:2 },
  itemSubtotal:{ fontSize:14, fontWeight:'800', color: C.burg, minWidth:80, textAlign:'right' },

  summarySection:{ backgroundColor: C.burgLighter, borderRadius:R.md, padding:16 },
  sumRow:    { flexDirection:'row', justifyContent:'space-between', marginBottom:8 },
  sumLabel:  { fontSize:14, color: C.textMuted },
  sumValue:  { fontSize:14, color: C.textDark, fontWeight:'600' },
  totalRow:  { flexDirection:'row', justifyContent:'space-between', borderTopWidth:1.5, borderTopColor: C.border, paddingTop:10, marginTop:4, marginBottom:10 },
  totalLabel:{ fontSize:14, fontWeight:'800', color: C.textDark, letterSpacing:1 },
  totalValue:{ fontSize:20, fontWeight:'900', color: C.burg },
});
