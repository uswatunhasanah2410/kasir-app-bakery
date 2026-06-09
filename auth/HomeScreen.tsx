// HomeScreen.tsx — Velvet Crumbs Patisserie ✦
import React, { useState, useEffect } from "react";
import {
  StyleSheet, View, Text, TouchableOpacity,
  ScrollView, Alert, StatusBar, ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { doc, getDoc, collection, query, where, getDocs } from "firebase/firestore";
import { auth, db } from "../config/firebase";
import ProductScreen        from "./ProductScreen";
import TransactionScreen    from "./TransactionScreen";
import ProfileScreen        from "./ProfileScreen";
import RiwayatScreen        from "./RiwayatScreen";
import CatatKasScreen       from "./CatatKasScreen";
import AbsensiScreen        from "./AbsensiScreen";
import RegisterOperatorScreen from "./RegisterOperatorScreen";
import { UserRole }         from "./RegisterHandler";
import { C, R, formatRupiah } from "./theme";

type Props = { user: any; onLogout: () => void; ownerPassword?: string; };
type ActiveTab = "home"|"transaksi"|"produk"|"riwayat"|"profil"|"kas"|"absensi"|"operator";

export default function HomeScreen({ user, onLogout, ownerPassword = '' }: Props) {
  const [activeTab,   setActiveTab]   = useState<ActiveTab>("home");
  const [userData,    setUserData]    = useState(user);
  const [storeLoaded, setStoreLoaded] = useState(false);
  const [kasData, setKasData] = useState({
    saldoHariIni: 0, totalSemuaWaktu: 0,
    penjualanHariIni: 0, kasMasuk: 0, kasKeluar: 0,
  });

  const role: UserRole = userData?.role ?? 'owner';
  const isOwner = role === 'owner';

  const loadUser = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    try {
      const userSnap = await getDoc(doc(db, "users", uid));
      if (!userSnap.exists()) return;
      const userDoc = userSnap.data();
      const storeUid = userDoc.role === 'kasir' && userDoc.ownerId ? userDoc.ownerId : uid;
      setUserData((prev: any) => ({ ...prev, role: userDoc.role ?? 'owner', ownerId: userDoc.ownerId ?? null }));
      const storeSnap = await getDoc(doc(db, "stores", storeUid));
      if (storeSnap.exists()) {
        const sd = storeSnap.data();
        setUserData((prev: any) => ({ ...prev, namaToko: sd.namaToko, alamat: sd.alamat, telepon: sd.telepon, storeUid }));
      }
    } catch (e) { console.error(e); }
    finally { setStoreLoaded(true); }
  };

  const loadKasData = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    try {
      const today = new Date().toDateString();
      const userSnap = await getDoc(doc(db, "users", uid));
      const userDoc  = userSnap.exists() ? userSnap.data() : null;
      const role     = userDoc?.role ?? 'owner';
      const ownerId  = userDoc?.ownerId ?? null;

      // ── Owner: query semua transaksi toko (uid == ownerUid) ────────────────
      // ── Kasir: query hanya transaksi yang dia buat (kasirUid == uid) ───────
      let txSnap;
      if (role === 'kasir') {
        // Kasir lihat saldo transaksi miliknya sendiri berdasarkan kasirUid
        txSnap = await getDocs(query(
          collection(db, "transactions"),
          where("kasirUid", "==", uid)   // ← filter by kasirUid bukan uid toko
        ));
      } else {
        // Owner lihat semua transaksi toko
        txSnap = await getDocs(query(
          collection(db, "transactions"),
          where("uid", "==", uid)
        ));
      }

      let saldoHariIni = 0, totalSemuaWaktu = 0, penjualanHariIni = 0;
      txSnap.docs.forEach(d => {
        const tx = d.data();
        totalSemuaWaktu += tx.total || 0;
        const txDate = tx.createdAt?.toDate ? tx.createdAt.toDate().toDateString() : null;
        if (txDate === today) { saldoHariIni += tx.total || 0; penjualanHariIni += 1; }
      });

      // Kas masuk/keluar hanya relevan untuk owner
      let kasMasuk = 0, kasKeluar = 0;
      if (role === 'owner') {
        try {
          const kasSnap = await getDocs(query(collection(db, "kas"), where("uid", "==", uid)));
          kasSnap.docs.forEach(d => {
            const k = d.data();
            const kDate = k.createdAt?.toDate ? k.createdAt.toDate().toDateString() : null;
            if (kDate === today) {
              if (k.tipe === "masuk")  kasMasuk  += k.nominal || 0;
              if (k.tipe === "keluar") kasKeluar += k.nominal || 0;
            }
          });
        } catch (_) {}
      }

      setKasData({ saldoHariIni, totalSemuaWaktu, penjualanHariIni, kasMasuk, kasKeluar });
    } catch (e) { console.error(e); }
  };

  useEffect(() => { loadUser(); loadKasData(); }, []);
  useEffect(() => { if (activeTab === "home") { loadUser(); loadKasData(); } }, [activeTab]);

  // ── Tab renders ─────────────────────────────────────────────────────────
  if (activeTab === "transaksi") {
    if (!storeLoaded) return (
      <View style={{ flex:1, justifyContent:'center', alignItems:'center', backgroundColor: C.cream }}>
        <ActivityIndicator size="large" color={C.burg} />
      </View>
    );
    return <TransactionScreen onBack={() => setActiveTab("home")} namaToko={userData.namaToko} kasirName={userData.name} ownerId={userData.ownerId ?? null} />;
  }
  if (activeTab === "produk") {
    if (!isOwner) { Alert.alert("Akses Ditolak", "Fitur ini hanya untuk pemilik toko."); setActiveTab("home"); return null; }
    return <ProductScreen onBack={() => setActiveTab("home")} />;
  }
  if (activeTab === "riwayat") return <RiwayatScreen onBack={() => setActiveTab("home")} ownerId={userData.ownerId ?? null} />;
  if (activeTab === "profil")  return <ProfileScreen user={userData} onLogout={onLogout} activeTab={activeTab} onChange={(t) => setActiveTab(t as ActiveTab)} />;
  if (activeTab === "kas") {
    if (!isOwner) { Alert.alert("Akses Ditolak", "Fitur ini hanya untuk pemilik toko."); setActiveTab("home"); return null; }
    return <CatatKasScreen onBack={() => setActiveTab("home")} isOwner={isOwner} />;
  }
  if (activeTab === "absensi") return <AbsensiScreen onBack={() => setActiveTab("home")} ownerId={userData.ownerId ?? null} />;
  if (activeTab === "operator") {
    if (!isOwner) { Alert.alert("Akses Ditolak","Fitur ini hanya untuk pemilik toko."); setActiveTab("home"); return null; }
    return <RegisterOperatorScreen onBack={() => setActiveTab("home")} ownerId={auth.currentUser?.uid ?? ''} ownerEmail={userData.email ?? ''} ownerPassword={ownerPassword} />;
  }

  // ── HOME ────────────────────────────────────────────────────────────────
  const hours = new Date().getHours();
  const greeting = hours < 11 ? "Selamat Pagi" : hours < 15 ? "Selamat Siang" : hours < 18 ? "Selamat Sore" : "Selamat Malam";
  const greetEmoji = hours < 11 ? "☀️" : hours < 15 ? "🌤️" : hours < 18 ? "👋" : "🌙";
  const dateStr = new Date().toLocaleDateString("id-ID", { day:"numeric", month:"long", year:"numeric" });
  const totalSaldo = kasData.saldoHariIni + kasData.kasMasuk - kasData.kasKeluar;

  const MENUS = [
    { tab:"transaksi", icon:"cart",       label:"Transaksi",    color: C.burg,    bg: C.burgLight },
    ...(isOwner ? [
      { tab:"produk",   icon:"cube-outline",  label:"Produk",   color: C.gold,   bg: C.goldLight },
      { tab:"kas",      icon:"cash-outline",  label:"Catat Kas",color: C.burg,   bg: C.burgLight },
      { tab:"operator", icon:"people-outline",label:"Kasir",    color: C.gold,   bg: C.goldLight },
    ] : []),
    { tab:"absensi", icon:"finger-print", label:"Absensi",      color: C.burg,    bg: C.burgLight },
    { tab:"riwayat", icon:"time-outline", label:"Riwayat",      color: C.gold,    bg: C.goldLight },
    { tab:"profil",  icon:"person-outline",label:"Profil",      color: C.burg,    bg: C.burgLight },
  ];

  return (
    <View style={s.root}>
      <StatusBar barStyle="light-content" backgroundColor={C.burgDeep} />
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>

        {/* ══ HEADER ══ */}
        <View style={s.header}>
          <View style={s.hDecor1} /><View style={s.hDecor2} />

          <View style={s.headerTop}>
            <View style={{ flex: 1 }}>
              <Text style={s.greetSmall}>{greeting} {greetEmoji}</Text>
              <Text style={s.greetName}>{userData.name}</Text>
              <View style={s.roleRow}>
                <View style={[s.roleBadge, isOwner ? s.badgeOwner : s.badgeKasir]}>
                  <Ionicons name={isOwner ? "shield-checkmark-outline" : "person-outline"} size={11} color={isOwner ? C.gold : "#5eead4"} />
                  <Text style={[s.roleText, { color: isOwner ? C.gold : "#5eead4" }]}>{isOwner ? "Pemilik Toko" : "Kasir"}</Text>
                </View>
                {userData.namaToko ? (
                  <View style={s.tokoRow}>
                    <Ionicons name="storefront-outline" size={12} color="rgba(255,255,255,0.6)" />
                    <Text style={s.tokoText}>{userData.namaToko}</Text>
                  </View>
                ) : null}
              </View>
            </View>
            <TouchableOpacity style={s.notifBtn} onPress={() => setActiveTab("profil")}>
              <Ionicons name="person-outline" size={20} color={C.white} />
            </TouchableOpacity>
          </View>

          {/* Date bar */}
          <View style={s.datePill}>
            <Ionicons name="calendar-outline" size={13} color="rgba(255,255,255,0.7)" />
            <Text style={s.dateText}>{dateStr}</Text>
            <View style={s.activeDot} />
          </View>

          {/* ── KAS CARD ── */}
          <View style={s.kasCard}>
            <View style={s.kasCardTop}>
              <View style={{ flex: 1 }}>
                {/* Label berbeda: owner lihat saldo toko, kasir lihat kontribusi sendiri */}
                <Text style={s.kasLabel}>
                  {isOwner ? "Saldo Kas Toko Hari Ini" : "Penjualan Saya Hari Ini"}
                </Text>
                <Text style={s.kasAmount}>{formatRupiah(isOwner ? totalSaldo : kasData.saldoHariIni)}</Text>
                <Text style={s.kasSubLine}>
                  {isOwner
                    ? `Omset: ${formatRupiah(kasData.saldoHariIni)}`
                    : `Total semua waktu: ${formatRupiah(kasData.totalSemuaWaktu)}`}
                </Text>
              </View>
              {isOwner && (
                <TouchableOpacity style={s.kasQuickBtn} onPress={() => setActiveTab("kas")}>
                  <Ionicons name="add" size={14} color={C.burgDeep} />
                  <Text style={s.kasQuickText}>Catat</Text>
                </TouchableOpacity>
              )}
            </View>

            <View style={s.kasDivider} />

            <View style={s.kasStats}>
              <View style={s.kasStatItem}>
                <View style={[s.statDot, { backgroundColor: "#4ade80" }]} />
                <Text style={s.statLabel}>Transaksi</Text>
                <Text style={s.statVal}>{kasData.penjualanHariIni}x</Text>
              </View>
              <View style={s.kasStatDiv} />
              <View style={s.kasStatItem}>
                <View style={[s.statDot, { backgroundColor: C.gold }]} />
                {/* Owner: total omset toko | Kasir: total penjualan pribadi */}
                <Text style={s.statLabel}>{isOwner ? "Total Omset" : "Omset Saya"}</Text>
                <Text style={s.statVal}>{kasData.totalSemuaWaktu > 0 ? formatRupiah(kasData.totalSemuaWaktu) : "Rp 0"}</Text>
              </View>
              {isOwner && (<>
                <View style={s.kasStatDiv} />
                <View style={s.kasStatItem}>
                  <View style={[s.statDot, { backgroundColor: "#f87171" }]} />
                  <Text style={s.statLabel}>Kas Keluar</Text>
                  <Text style={[s.statVal, { color: "#f87171" }]}>-{formatRupiah(kasData.kasKeluar)}</Text>
                </View>
              </>)}
            </View>
          </View>
        </View>

        {/* ══ BODY ══ */}
        <View style={s.body}>

          {/* Absen Banner */}
          <TouchableOpacity style={s.absenBanner} onPress={() => setActiveTab("absensi")} activeOpacity={0.85}>
            <View style={s.absenIconWrap}><Ionicons name="finger-print" size={26} color={C.gold} /></View>
            <View style={{ flex: 1 }}>
              <Text style={s.absenTitle}>Belum Absen Hari Ini</Text>
              <Text style={s.absenSub}>Tap untuk mencatat kehadiran</Text>
            </View>
            <View style={s.absenBtn}>
              <Text style={s.absenBtnText}>Absen</Text>
              <Ionicons name="chevron-forward" size={14} color={C.white} />
            </View>
          </TouchableOpacity>

          {/* Menu Grid */}
          <Text style={s.sectionTitle}>Menu Utama</Text>
          <View style={s.menuGrid}>
            {MENUS.map((m) => (
              <TouchableOpacity key={m.tab} style={s.menuCard} onPress={() => setActiveTab(m.tab as ActiveTab)} activeOpacity={0.75}>
                <View style={[s.menuIconWrap, { backgroundColor: m.bg }]}>
                  <Ionicons name={m.icon as any} size={24} color={m.color} />
                </View>
                <Text style={s.menuLabel}>{m.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </ScrollView>

      {/* ── BOTTOM NAV ── */}
      <View style={s.bottomNav}>
        {([
          { tab:"home",      icon:"home",    label:"Beranda"   },
          { tab:"transaksi", icon:"receipt", label:"Kasir"     },
          ...(isOwner ? [{ tab:"produk", icon:"cube", label:"Produk" }] : []),
          { tab:"profil",    icon:"person",  label:"Profil"    },
        ] as {tab:string;icon:string;label:string}[]).map(item => (
          <TouchableOpacity key={item.tab} style={s.navItem} onPress={() => setActiveTab(item.tab as ActiveTab)}>
            <Ionicons
              name={(activeTab === item.tab ? item.icon : `${item.icon}-outline`) as any}
              size={22}
              color={activeTab === item.tab ? C.burg : C.textMuted}
            />
            <Text style={[s.navLabel, { color: activeTab === item.tab ? C.burg : C.textMuted, fontWeight: activeTab === item.tab ? '700' : '500' }]}>
              {item.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root:   { flex: 1, backgroundColor: C.cream },
  scroll: { paddingBottom: 100 },

  // HEADER
  header: {
    backgroundColor: C.burgDeep,
    paddingTop: 52, paddingHorizontal: 20, paddingBottom: 24,
    overflow: "hidden",
  },
  hDecor1: { position:"absolute", width:220, height:220, borderRadius:110, backgroundColor: C.glassLight, top:-70, right:-60 },
  hDecor2: { position:"absolute", width:120, height:120, borderRadius:60, backgroundColor:"rgba(201,151,58,0.1)", bottom:-30, left:-20 },

  headerTop: { flexDirection:"row", justifyContent:"space-between", alignItems:"flex-start", marginBottom:16 },
  greetSmall:{ color:"rgba(255,255,255,0.65)", fontSize:13, marginBottom:2 },
  greetName: { color:C.white, fontSize:22, fontWeight:"800", letterSpacing:-0.3 },
  roleRow:   { flexDirection:"row", alignItems:"center", flexWrap:"wrap", gap:8, marginTop:6 },
  roleBadge: { flexDirection:"row", alignItems:"center", gap:4, paddingHorizontal:8, paddingVertical:3, borderRadius:R.full },
  badgeOwner:{ backgroundColor:"rgba(201,151,58,0.2)" },
  badgeKasir:{ backgroundColor:"rgba(20,184,166,0.2)" },
  roleText:  { fontSize:11, fontWeight:"700" },
  tokoRow:   { flexDirection:"row", alignItems:"center", gap:4 },
  tokoText:  { color:"rgba(255,255,255,0.7)", fontSize:12 },
  notifBtn:  { width:40, height:40, borderRadius:R.full, backgroundColor: C.glassLight, alignItems:"center", justifyContent:"center" },

  datePill: { flexDirection:"row", alignItems:"center", gap:8, backgroundColor: C.glassLight, borderRadius:R.sm+2, paddingVertical:9, paddingHorizontal:14, marginBottom:14 },
  dateText:  { color:C.white, fontSize:13, fontWeight:"600", flex:1 },
  activeDot: { width:7, height:7, borderRadius:4, backgroundColor:"#4ade80" },

  // KAS CARD
  kasCard: { backgroundColor: C.glassLight, borderRadius:R.lg, padding:16, borderWidth:1, borderColor: C.glassBorder },
  kasCardTop: { flexDirection:"row", alignItems:"flex-start", marginBottom:14 },
  kasLabel:   { color:"rgba(255,255,255,0.65)", fontSize:12, marginBottom:4 },
  kasAmount:  { color:C.white, fontSize:26, fontWeight:"800" },
  kasSubLine: { color:"rgba(255,255,255,0.5)", fontSize:11, marginTop:3 },
  kasQuickBtn:{ flexDirection:"row", alignItems:"center", gap:4, backgroundColor: C.gold, paddingHorizontal:12, paddingVertical:8, borderRadius:R.sm+2 },
  kasQuickText:{ color:C.burgDeep, fontWeight:"700", fontSize:12 },
  kasDivider: { height:1, backgroundColor:"rgba(255,255,255,0.12)", marginBottom:12 },
  kasStats:   { flexDirection:"row", justifyContent:"space-around" },
  kasStatItem:{ alignItems:"center", flex:1 },
  kasStatDiv: { width:1, backgroundColor:"rgba(255,255,255,0.12)" },
  statDot:    { width:7, height:7, borderRadius:4, marginBottom:4 },
  statLabel:  { color:"rgba(255,255,255,0.6)", fontSize:10, marginBottom:2, textAlign:"center" },
  statVal:    { color:C.white, fontWeight:"700", fontSize:12, textAlign:"center" },

  // BODY
  body: { paddingHorizontal:16, paddingTop:20 },

  absenBanner: {
    flexDirection:"row", alignItems:"center", gap:12,
    backgroundColor:C.white, borderRadius:R.lg, padding:14, marginBottom:22,
    borderWidth:1, borderColor: C.border,
    shadowColor: C.burg, shadowOffset:{width:0,height:3}, shadowOpacity:0.1, shadowRadius:8, elevation:4,
  },
  absenIconWrap: { width:48, height:48, borderRadius:R.md, backgroundColor: C.goldLight, alignItems:"center", justifyContent:"center" },
  absenTitle:    { fontWeight:"700", fontSize:14, color: C.textDark },
  absenSub:      { color: C.textMuted, fontSize:12, marginTop:2 },
  absenBtn:      { flexDirection:"row", alignItems:"center", gap:4, backgroundColor: C.burg, paddingHorizontal:12, paddingVertical:8, borderRadius:R.sm+2 },
  absenBtnText:  { color:C.white, fontWeight:"700", fontSize:12 },

  sectionTitle: { fontSize:17, fontWeight:"800", color: C.textDark, marginBottom:14 },

  menuGrid: { flexDirection:"row", flexWrap:"wrap", gap:10 },
  menuCard: {
    backgroundColor:C.white, borderRadius:R.md,
    paddingVertical:16, paddingHorizontal:8,
    alignItems:"center", width:"30%", flexGrow:1,
    borderWidth:1, borderColor: C.border,
    shadowColor: C.burg, shadowOffset:{width:0,height:2}, shadowOpacity:0.07, shadowRadius:6, elevation:2,
  },
  menuIconWrap: { width:52, height:52, borderRadius:R.md, alignItems:"center", justifyContent:"center", marginBottom:9 },
  menuLabel:    { fontSize:12, fontWeight:"600", color: C.textDark, textAlign:"center" },

  // BOTTOM NAV
  bottomNav: {
    flexDirection:"row", backgroundColor:C.white,
    borderTopWidth:1, borderTopColor: C.border,
    paddingVertical:10, paddingBottom:18,
    position:"absolute", bottom:0, width:"100%",
    shadowColor:"#000", shadowOffset:{width:0,height:-2}, shadowOpacity:0.05, shadowRadius:8, elevation:10,
  },
  navItem:  { flex:1, alignItems:"center", gap:2 },
  navLabel: { fontSize:10, marginTop:2 },
});