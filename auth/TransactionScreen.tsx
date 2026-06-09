// auth/TransactionScreen.tsx
import { C } from './theme';
import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  StyleSheet, Text, View, TextInput, TouchableOpacity,
  ScrollView, Modal, Animated, Platform, KeyboardAvoidingView,
  Alert, FlatList, StatusBar, ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import {
  collection, query, where, getDocs, addDoc,
  doc, updateDoc, increment, serverTimestamp, orderBy,
} from "firebase/firestore";
import { auth, db } from "../config/firebase";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";

// ─── Types ────────────────────────────────────────────────────────────────────

type Product = {
  id: string;
  name: string;
  price: number;
  stock: number;
  category: string;
  description?: string;
};

type CartItem = {
  product: Product;
  qty: number;
};

type Receipt = {
  noNota: string;
  tanggal: string;
  jam: string;
  items: CartItem[];
  subtotal: number;
  diskon: number;
  total: number;
  bayar: number;
  kembalian: number;
  namaToko: string;
  kasir: string;
};

type Props = {
  onBack: () => void;
  namaToko?: string;
  kasirName?: string;
  ownerId?: string | null;
};

// ─── Kategori ─────────────────────────────────────────────────────────────────

type CategoryDef = {
  label: string;
  icon: string;
  color: string;
  bg: string;
  lightBg: string;
};

const CATEGORY_DEFS: CategoryDef[] = [
  { label: "Semua",   icon: "grid",  color: "#b45309", bg: "#b45309", lightBg: "#fef3c7" },
  { label: "Roti",    icon: "cafe",  color: "#92400e", bg: "#92400e", lightBg: "#fde68a" },
  { label: "Kue",     icon: "heart", color: "#be185d", bg: "#be185d", lightBg: "#fce7f3" },
  { label: "Pastri",  icon: "star",  color: "#b45309", bg: "#b45309", lightBg: "#fef9c3" },
  { label: "Minuman", icon: "wine",  color: "#0e7490", bg: "#0e7490", lightBg: "#e0f2fe" },
  { label: "Snack",   icon: "pizza", color: "#7c3aed", bg: "#7c3aed", lightBg: "#ede9fe" },
  { label: "Lainnya", icon: "apps",  color: "#64748b", bg: "#64748b", lightBg: "#f1f5f9" },
];

const getCategoryDef = (label: string): CategoryDef =>
  CATEGORY_DEFS.find((c) => c.label === label) ?? CATEGORY_DEFS[CATEGORY_DEFS.length - 1];

// ─── Helpers ──────────────────────────────────────────────────────────────────

const formatRupiah = (n: number) => "Rp " + n.toLocaleString("id-ID");
const generateNoNota = () => "BSH-" + Date.now().toString().slice(-8);

const getNow = () => {
  const d = new Date();
  const tanggal = d.toLocaleDateString("id-ID", { day: "2-digit", month: "long", year: "numeric" });
  const jam = d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  return { tanggal, jam };
};

const BROWN_DARK = "#312e81";
const BROWN      = "#92400e";
const HONEY      = "#d97706";

// ─── Komponen Utama ───────────────────────────────────────────────────────────

export default function TransactionScreen({
  onBack,
  namaToko = "Bakery Sweet Heart",
  kasirName = "Admin",
  ownerId = null,
}: Props) {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading]   = useState(true);

  const [cart, setCart]                     = useState<CartItem[]>([]);
  const [search, setSearch]                 = useState("");
  const [activeCategory, setActiveCategory] = useState("Semua");
  const [diskon, setDiskon]                 = useState("0");
  const [focusedField, setFocusedField]     = useState<string | null>(null);

  const [showCart, setShowCart]       = useState(false);
  const [showPayment, setShowPayment] = useState(false);
  const [showReceipt, setShowReceipt] = useState(false);
  const [receipt, setReceipt]         = useState<Receipt | null>(null);
  const [bayar, setBayar]             = useState("");
  const [focusBayar, setFocusBayar]   = useState(false);

  // ── FIX: guard double save ──────────────────────────────────────────────
  const isSaving = useRef(false);

  const payFade      = useRef(new Animated.Value(0)).current;
  const paySlide     = useRef(new Animated.Value(300)).current;
  const receiptFade  = useRef(new Animated.Value(0)).current;
  const receiptSlide = useRef(new Animated.Value(60)).current;
  const addBounceMap = useRef<Record<string, Animated.Value>>({}).current;

  // ── Load produk ──────────────────────────────────────────────────────────
  useEffect(() => {
    const load = async () => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      try {
        const queryUid = ownerId ?? uid;
        const q = query(
          collection(db, "products"),
          where("uid", "==", queryUid),
          orderBy("createdAt", "desc")
        );
        const snap = await getDocs(q);
        setProducts(snap.docs.map(d => ({ id: d.id, ...d.data() } as Product)));
      } catch (e) {
        console.error("[TransactionScreen] Gagal load:", e);
        Alert.alert("Error", "Gagal memuat produk.");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const subtotal  = cart.reduce((s, i) => s + i.product.price * i.qty, 0);
  const diskonAmt = Math.min(Number(diskon) || 0, subtotal);
  const total     = subtotal - diskonAmt;
  const totalQty  = cart.reduce((s, i) => s + i.qty, 0);

  const filtered = products.filter((p) => {
    const matchSearch = p.name.toLowerCase().includes(search.toLowerCase());
    const matchCat    = activeCategory === "Semua" || p.category === activeCategory;
    return matchSearch && matchCat;
  });

  const getBounce = (id: string) => {
    if (!addBounceMap[id]) addBounceMap[id] = new Animated.Value(1);
    return addBounceMap[id];
  };

  const animateAdd = (id: string) => {
    const b = getBounce(id);
    Animated.sequence([
      Animated.spring(b, { toValue: 1.28, useNativeDriver: true, tension: 400, friction: 5 }),
      Animated.spring(b, { toValue: 1,    useNativeDriver: true, tension: 300, friction: 7 }),
    ]).start();
  };

  const addToCart = useCallback((product: Product) => {
    animateAdd(product.id);
    setCart((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        if (existing.qty >= product.stock) {
          Alert.alert("Stok Terbatas", `Stok ${product.name} hanya ${product.stock}`);
          return prev;
        }
        return prev.map((i) => i.product.id === product.id ? { ...i, qty: i.qty + 1 } : i);
      }
      if (product.stock < 1) {
        Alert.alert("Stok Habis", `${product.name} sudah habis`);
        return prev;
      }
      return [...prev, { product, qty: 1 }];
    });
  }, []);

  const updateQty = (id: string, delta: number) => {
    setCart((prev) =>
      prev.map((i) => {
        if (i.product.id !== id) return i;
        const newQty = i.qty + delta;
        if (newQty < 1) return i;
        if (newQty > i.product.stock) {
          Alert.alert("Stok Terbatas", `Maksimal ${i.product.stock}`);
          return i;
        }
        return { ...i, qty: newQty };
      })
    );
  };

  const removeItem = (id: string) => setCart((prev) => prev.filter((i) => i.product.id !== id));

  const clearCart = () =>
    Alert.alert("Kosongkan Keranjang", "Hapus semua item?", [
      { text: "Batal", style: "cancel" },
      { text: "Hapus", style: "destructive", onPress: () => { setCart([]); setDiskon("0"); } },
    ]);

  const openPayment = () => {
    setBayar("");
    setShowPayment(true);
    payFade.setValue(0);
    paySlide.setValue(300);
    Animated.parallel([
      Animated.timing(payFade,  { toValue: 1, duration: 250, useNativeDriver: true }),
      Animated.spring(paySlide, { toValue: 0, tension: 80, friction: 10, useNativeDriver: true }),
    ]).start();
  };

  const closePayment = () => {
    Animated.parallel([
      Animated.timing(payFade,  { toValue: 0, duration: 200, useNativeDriver: true }),
      Animated.timing(paySlide, { toValue: 300, duration: 200, useNativeDriver: true }),
    ]).start(() => setShowPayment(false));
  };

  const processPayment = () => {
    const nominalBayar = Number(bayar.replace(/\D/g, ""));
    if (!nominalBayar || nominalBayar < total) {
      Alert.alert("Pembayaran Kurang", `Minimal bayar ${formatRupiah(total)}`);
      return;
    }
    const { tanggal, jam } = getNow();
    setReceipt({
      noNota: generateNoNota(),
      tanggal, jam,
      items: [...cart],
      subtotal, diskon: diskonAmt, total,
      bayar: nominalBayar,
      kembalian: nominalBayar - total,
      namaToko, kasir: kasirName,
    });
    closePayment();
    setTimeout(() => {
      setShowReceipt(true);
      receiptFade.setValue(0);
      receiptSlide.setValue(60);
      Animated.parallel([
        Animated.timing(receiptFade,  { toValue: 1, duration: 300, useNativeDriver: true }),
        Animated.spring(receiptSlide, { toValue: 0, tension: 70, friction: 9, useNativeDriver: true }),
      ]).start();
    }, 250);
  };

  // ── Cetak / Bagikan Nota ─────────────────────────────────────────────────
  const handleCetakNota = async () => {
    if (!receipt) return;
    const itemRows = receipt.items.map(i => `
      <tr>
        <td style="padding:6px 0;font-size:13px;">${i.product.name}</td>
        <td style="text-align:center;font-size:13px;">${i.qty}</td>
        <td style="text-align:right;font-size:13px;">Rp ${(i.product.price * i.qty).toLocaleString("id-ID")}</td>
      </tr>
    `).join("");

    const html = `
      <html><head><meta charset="utf-8"/>
      <style>
        body { font-family: Arial, sans-serif; padding: 24px; max-width: 320px; margin: 0 auto; }
        h2   { text-align: center; margin-bottom: 4px; font-size: 18px; }
        .sub { text-align: center; color: #888; font-size: 12px; margin-bottom: 16px; }
        .divider { border-top: 1px dashed #ccc; margin: 12px 0; }
        .meta { font-size: 12px; color: #555; margin-bottom: 4px; }
        table { width: 100%; border-collapse: collapse; }
        th    { font-size: 12px; color: #555; border-bottom: 1px solid #eee; padding-bottom: 6px; }
        th:nth-child(2), td:nth-child(2) { text-align: center; }
        th:nth-child(3), td:nth-child(3) { text-align: right;  }
        .total-box { background: #312e81; color: white; border-radius: 8px;
                     padding: 10px 14px; display: flex; justify-content: space-between; margin-top: 12px; }
        .pay-row  { display: flex; justify-content: space-between; font-size: 13px; margin-top: 6px; }
        .footer   { text-align: center; font-size: 11px; color: #aaa; margin-top: 20px; }
      </style></head>
      <body>
        <h2>🍞 ${receipt.namaToko}</h2>
        <p class="sub">Freshly Baked with Love 🧡</p>
        <div class="divider"></div>
        <p class="meta">📋 No. Nota  : <b>${receipt.noNota}</b></p>
        <p class="meta">👤 Kasir     : ${receipt.kasir}</p>
        <p class="meta">📅 Tanggal   : ${receipt.tanggal}</p>
        <p class="meta">🕐 Jam       : ${receipt.jam}</p>
        <div class="divider"></div>
        <table>
          <thead><tr>
            <th style="text-align:left;">Item</th><th>Qty</th><th>Harga</th>
          </tr></thead>
          <tbody>${itemRows}</tbody>
        </table>
        <div class="divider"></div>
        ${receipt.diskon > 0 ? `
        <div class="pay-row"><span>Subtotal</span><span>Rp ${receipt.subtotal.toLocaleString("id-ID")}</span></div>
        <div class="pay-row" style="color:green;"><span>Diskon</span><span>- Rp ${receipt.diskon.toLocaleString("id-ID")}</span></div>` : ""}
        <div class="total-box"><b>TOTAL</b><b>Rp ${receipt.total.toLocaleString("id-ID")}</b></div>
        <div class="pay-row" style="margin-top:10px;"><span>Tunai</span><span>Rp ${receipt.bayar.toLocaleString("id-ID")}</span></div>
        <div class="pay-row" style="font-weight:bold;font-size:15px;"><span>Kembalian</span><span>Rp ${receipt.kembalian.toLocaleString("id-ID")}</span></div>
        <div class="divider"></div>
        <p class="footer">Terima kasih sudah berbelanja!<br/>Produk tidak dapat dikembalikan setelah dibeli</p>
      </body></html>
    `;

    try {
      const { uri } = await Print.printToFileAsync({ html, base64: false });
      await Sharing.shareAsync(uri, {
        mimeType: "application/pdf",
        dialogTitle: `Nota ${receipt.noNota}`,
        UTI: "com.adobe.pdf",
      });
    } catch (e) {
      Alert.alert("Gagal", "Tidak dapat mencetak nota.");
      console.error("Cetak nota error:", e);
    }
  };

  // ── FIX: closeReceipt — tutup modal TANPA simpan ke Firestore ───────────
  const closeReceipt = () => {
    setCart([]);
    setDiskon("0");
    setBayar("");
    setShowReceipt(false);
    setShowCart(false);
  };

  // ── FIX: finishTransaction — simpan ke Firestore sekali, pakai guard ────
  const finishTransaction = async () => {
    if (isSaving.current) return; // cegah double save
    isSaving.current = true;

    const uid = auth.currentUser?.uid;
    if (!uid || !receipt) {
      isSaving.current = false;
      return;
    }

    const saveUid = ownerId ?? uid;

    try {
      await addDoc(collection(db, "transactions"), {
        uid:      saveUid,
        kasirUid: uid,
        noNota:   receipt.noNota,
        tanggal:  receipt.tanggal,
        jam:      receipt.jam,
        namaToko: receipt.namaToko,
        kasir:    receipt.kasir,
        items:    receipt.items.map(i => ({
          productId: i.product.id,
          name:      i.product.name,
          price:     i.product.price,
          qty:       i.qty,
        })),
        subtotal:  receipt.subtotal,
        diskon:    receipt.diskon,
        total:     receipt.total,
        bayar:     receipt.bayar,
        kembalian: receipt.kembalian,
        createdAt: serverTimestamp(),
      });

      await Promise.all(
        receipt.items.map(i =>
          updateDoc(doc(db, "products", i.product.id), {
            stock: increment(-i.qty),
          })
        )
      );

      setProducts(prev =>
        prev.map(p => {
          const sold = receipt.items.find(i => i.product.id === p.id);
          return sold ? { ...p, stock: p.stock - sold.qty } : p;
        })
      );

    } catch (e) {
      console.error("Gagal simpan transaksi:", e);
      Alert.alert("Error", "Gagal menyimpan transaksi.");
      isSaving.current = false;
      return;
    }

    isSaving.current = false;
    setCart([]);
    setDiskon("0");
    setBayar("");
    setShowReceipt(false);
    setShowCart(false);
    Alert.alert("🍞 Selesai!", "Transaksi berhasil disimpan!");
  };

  const quickAmounts = [
    ...new Set([
      total,
      Math.ceil(total / 10000) * 10000,
      Math.ceil(total / 50000) * 50000,
      Math.ceil(total / 100000) * 100000,
    ]),
  ].slice(0, 4);

  if (loading) {
    return (
      <View style={styles.loadingWrap}>
        <Text style={{ fontSize: 48, marginBottom: 16 }}>🍰</Text>
        <ActivityIndicator size="large" color={HONEY} />
        <Text style={styles.loadingText}>Memuat katalog produk...</Text>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor={C.burgDeep} />

      {/* ══ HEADER ══ */}
      <View style={styles.header}>
        <View style={styles.headerCircle1} />
        <View style={styles.headerCircle2} />
        <View style={styles.headerCircle3} />

        <TouchableOpacity style={styles.backBtn} onPress={onBack}>
          <Ionicons name="arrow-back" size={20} color="#fff" />
        </TouchableOpacity>

        <View style={styles.headerCenter}>
          <Text style={styles.headerEmoji}>🥐</Text>
          <Text style={styles.headerTitle}>Kasir</Text>
          <Text style={styles.headerSub}>{namaToko}</Text>
        </View>

        <TouchableOpacity style={styles.cartBtn} onPress={() => setShowCart(true)}>
          <Ionicons name="bag-handle-outline" size={22} color="#fff" />
          {totalQty > 0 && (
            <View style={styles.cartBadge}>
              <Text style={styles.cartBadgeText}>{totalQty > 99 ? "99+" : totalQty}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      {/* ══ STATS ROW ══ */}
      <View style={styles.statsRow}>
        <StatCard icon="cube" iconBg="#fef3c7" iconColor={HONEY} label="Produk" value={String(products.length)} />
        <StatCard
          icon="bag-handle"
          iconBg={totalQty > 0 ? "#fde68a" : "#f0fdf4"}
          iconColor={totalQty > 0 ? HONEY : "#22c55e"}
          label="Dipilih"
          value={String(totalQty)}
          valueColor={totalQty > 0 ? HONEY : undefined}
        />
        <StatCard
          icon="cash"
          iconBg={total > 0 ? "#fef3c7" : "#f8fafc"}
          iconColor={total > 0 ? BROWN : "#94a3b8"}
          label="Total (Rp)"
          value={total > 0 ? total.toLocaleString("id-ID") : "0"}
          valueColor={total > 0 ? BROWN : undefined}
          smallValue={total > 99999}
        />
      </View>

      {/* ══ SEARCH ══ */}
      <View style={styles.searchWrapper}>
        <View style={[styles.searchBar, focusedField === "search" && styles.searchFocused]}>
          <Ionicons name="search-outline" size={20} color="#d97706" style={{ marginRight: 10 }} />
          <TextInput
            style={styles.searchInput}
            placeholder="Cari kue, roti, pastri..."
            placeholderTextColor="#d9770688"
            value={search}
            onChangeText={setSearch}
            onFocus={() => setFocusedField("search")}
            onBlur={() => setFocusedField(null)}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch("")}>
              <Ionicons name="close-circle" size={18} color="#d97706" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* ══ CATEGORY CHIPS ══ */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.categoryScroll}
        contentContainerStyle={styles.categoryScrollContent}
      >
        {CATEGORY_DEFS.map((cat) => {
          const active = activeCategory === cat.label;
          const count  = cat.label === "Semua"
            ? products.length
            : products.filter((p) => p.category === cat.label).length;
          return (
            <TouchableOpacity
              key={cat.label}
              style={[styles.categoryChip, active && { backgroundColor: cat.bg, borderColor: cat.bg }]}
              onPress={() => setActiveCategory(cat.label)}
              activeOpacity={0.75}
            >
              <View style={[styles.categoryChipIcon, { backgroundColor: active ? "rgba(255,255,255,0.22)" : cat.lightBg }]}>
                <Ionicons name={cat.icon as any} size={14} color={active ? "#fff" : cat.color} />
              </View>
              <Text style={[styles.categoryChipLabel, active && styles.categoryChipLabelActive]}>
                {cat.label}
              </Text>
              <View style={[styles.categoryChipBadge, { backgroundColor: active ? "rgba(255,255,255,0.28)" : cat.lightBg }]}>
                <Text style={[styles.categoryChipBadgeText, { color: active ? "#fff" : cat.color }]}>{count}</Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* ══ PRODUCT LIST ══ */}
      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        numColumns={2}
        contentContainerStyle={styles.grid}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => {
          const def     = getCategoryDef(item.category);
          const inCart  = cart.find((c) => c.product.id === item.id);
          const bounce  = getBounce(item.id);
          const noStock = item.stock < 1;
          return (
            <TouchableOpacity
              style={[
                styles.productCard,
                inCart && { borderColor: def.color, borderWidth: 2 },
                noStock && styles.productCardDisabled,
              ]}
              onPress={() => !noStock && addToCart(item)}
              activeOpacity={noStock ? 1 : 0.75}
            >
              {inCart && (
                <View style={[styles.qtyBadge, { backgroundColor: def.color }]}>
                  <Text style={styles.qtyBadgeText}>{inCart.qty}</Text>
                </View>
              )}
              <View style={[styles.productIconBox, { backgroundColor: def.lightBg }]}>
                <Ionicons name={def.icon as any} size={28} color={def.color} />
              </View>
              <Text style={[styles.productName, noStock && { color: "#94a3b8" }]} numberOfLines={2}>
                {item.name}
              </Text>
              <Text style={[styles.productPrice, { color: noStock ? "#cbd5e1" : def.color }]}>
                {formatRupiah(item.price)}
              </Text>
              <View style={styles.productFooter}>
                <View style={styles.stockPill}>
                  <View style={[styles.stockDot, { backgroundColor: item.stock < 10 ? "#ef4444" : "#22c55e" }]} />
                  <Text style={[styles.stockText, item.stock < 10 && { color: "#ef4444" }]}>
                    {noStock ? "Habis" : `${item.stock}`}
                  </Text>
                </View>
                <Animated.View style={[
                  styles.addBtn,
                  { backgroundColor: noStock ? "#e2e8f0" : inCart ? def.color : def.lightBg },
                  { transform: [{ scale: bounce }] },
                ]}>
                  <Ionicons name={inCart ? "checkmark" : "add"} size={16} color={noStock ? "#94a3b8" : inCart ? "#fff" : def.color} />
                </Animated.View>
              </View>
            </TouchableOpacity>
          );
        }}
        ListEmptyComponent={
          <View style={styles.emptyWrap}>
            <Text style={{ fontSize: 64, marginBottom: 16 }}>🍞</Text>
            <Text style={styles.emptyTitle}>Belum ada produk</Text>
            <Text style={styles.emptySubtitle}>Tambahkan produk di menu Produk</Text>
          </View>
        }
      />

      {/* ══ STICKY BOTTOM ══ */}
      {cart.length > 0 && (
        <View style={styles.stickyBottom}>
          <TouchableOpacity style={styles.stickyCartBtn} onPress={() => setShowCart(true)} activeOpacity={0.88}>
            <View style={styles.stickyLeft}>
              <Text style={styles.stickyQtyLabel}>{totalQty} item dipilih 🍰</Text>
              <Text style={styles.stickyTotal}>{formatRupiah(total)}</Text>
            </View>
            <View style={styles.stickyRight}>
              <Text style={styles.stickyBayarText}>Bayar</Text>
              <Ionicons name="arrow-forward" size={16} color="#fff" />
            </View>
          </TouchableOpacity>
        </View>
      )}

      {/* ══ MODAL KERANJANG ══ */}
      <Modal visible={showCart} transparent animationType="slide" onRequestClose={() => setShowCart(false)}>
        <View style={styles.sheetOverlay}>
          <TouchableOpacity style={{ flex: 1 }} onPress={() => setShowCart(false)} />
          <View style={styles.cartSheet}>
            <View style={styles.sheetHandle} />
            <View style={styles.cartHeader}>
              <View style={styles.cartHeaderLeft}>
                <View style={styles.cartHeaderIcon}>
                  <Ionicons name="bag-handle" size={18} color={BROWN} />
                </View>
                <Text style={styles.cartTitle}>Keranjang 🛍️</Text>
              </View>
              <View style={styles.cartHeaderRight}>
                {cart.length > 0 && (
                  <TouchableOpacity style={styles.clearBtn} onPress={clearCart}>
                    <Ionicons name="trash-outline" size={15} color="#ef4444" />
                    <Text style={styles.clearBtnText}>Kosongkan</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity style={styles.sheetCloseBtn} onPress={() => setShowCart(false)}>
                  <Ionicons name="close" size={20} color="#64748b" />
                </TouchableOpacity>
              </View>
            </View>

            {cart.length === 0 ? (
              <View style={styles.emptyCart}>
                <Text style={{ fontSize: 56, marginBottom: 12 }}>🛒</Text>
                <Text style={styles.emptyCartTitle}>Keranjang masih kosong</Text>
                <Text style={styles.emptyCartSub}>Pilih produk dari katalog</Text>
                <TouchableOpacity style={styles.emptyCartBtn} onPress={() => setShowCart(false)}>
                  <Ionicons name="arrow-back" size={16} color={BROWN} style={{ marginRight: 6 }} />
                  <Text style={styles.emptyCartBtnText}>Kembali ke Katalog</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <>
                <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
                  {cart.map((item, idx) => {
                    const def = getCategoryDef(item.product.category);
                    return (
                      <View key={item.product.id} style={[styles.cartItem, idx === cart.length - 1 && { borderBottomWidth: 0 }]}>
                        <View style={[styles.cartItemIcon, { backgroundColor: def.lightBg }]}>
                          <Ionicons name={def.icon as any} size={20} color={def.color} />
                        </View>
                        <View style={styles.cartItemInfo}>
                          <Text style={styles.cartItemName} numberOfLines={1}>{item.product.name}</Text>
                          <Text style={styles.cartItemPrice}>{formatRupiah(item.product.price)} / item</Text>
                        </View>
                        <View style={styles.cartItemControls}>
                          <TouchableOpacity
                            style={[styles.qtyCtrlBtn, item.qty === 1 && styles.qtyCtrlBtnDanger]}
                            onPress={() => item.qty === 1 ? removeItem(item.product.id) : updateQty(item.product.id, -1)}
                          >
                            <Ionicons name={item.qty === 1 ? "trash-outline" : "remove"} size={15} color={item.qty === 1 ? "#ef4444" : BROWN} />
                          </TouchableOpacity>
                          <Text style={styles.qtyNum}>{item.qty}</Text>
                          <TouchableOpacity style={styles.qtyCtrlBtn} onPress={() => updateQty(item.product.id, 1)}>
                            <Ionicons name="add" size={15} color={BROWN} />
                          </TouchableOpacity>
                        </View>
                        <Text style={[styles.cartItemSubtotal, { color: def.color }]}>
                          {formatRupiah(item.product.price * item.qty)}
                        </Text>
                      </View>
                    );
                  })}

                  {/* Diskon */}
                  <View style={styles.diskonRow}>
                    <View style={styles.diskonLeft}>
                      <View style={[styles.statIconBox, { backgroundColor: "#f0fdf4", marginBottom: 0, marginRight: 10 }]}>
                        <Ionicons name="pricetag" size={16} color="#22c55e" />
                      </View>
                      <Text style={styles.diskonLabel}>Diskon (Rp)</Text>
                    </View>
                    <TextInput
                      style={styles.diskonInput}
                      value={diskon}
                      onChangeText={(v) => setDiskon(v.replace(/[^0-9]/g, ""))}
                      keyboardType="numeric"
                      placeholder="0"
                      placeholderTextColor="#94a3b8"
                    />
                  </View>
                </ScrollView>

                {/* Summary */}
                <View style={styles.summaryBox}>
                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryLabel}>Subtotal</Text>
                    <Text style={styles.summaryValue}>{formatRupiah(subtotal)}</Text>
                  </View>
                  {diskonAmt > 0 && (
                    <View style={styles.summaryRow}>
                      <Text style={[styles.summaryLabel, { color: "#22c55e" }]}>Diskon</Text>
                      <Text style={[styles.summaryValue, { color: "#22c55e" }]}>- {formatRupiah(diskonAmt)}</Text>
                    </View>
                  )}
                  <View style={[styles.summaryRow, { borderTopWidth: 1.5, borderTopColor: "#fde68a", paddingTop: 12, marginTop: 6 }]}>
                    <Text style={styles.summaryTotalLabel}>TOTAL</Text>
                    <Text style={styles.summaryTotalValue}>{formatRupiah(total)}</Text>
                  </View>
                  <TouchableOpacity
                    style={styles.btnBayar}
                    onPress={() => { setShowCart(false); setTimeout(openPayment, 200); }}
                  >
                    <Text style={{ fontSize: 18, marginRight: 8 }}>💳</Text>
                    <Text style={styles.btnBayarText}>Proses Pembayaran</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>

      {/* ══ MODAL PEMBAYARAN ══ */}
      <Modal visible={showPayment} transparent animationType="none" onRequestClose={closePayment}>
        <Animated.View style={[styles.payOverlay, { opacity: payFade }]}>
          <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1, justifyContent: "flex-end" }}>
            <Animated.View style={[styles.paySheet, { transform: [{ translateY: paySlide }] }]}>
              <View style={styles.sheetHandle} />
              <View style={styles.payHeader}>
                <View style={styles.payHeaderLeft}>
                  <View style={styles.payHeaderIcon}>
                    <Ionicons name="wallet" size={18} color={BROWN} />
                  </View>
                  <Text style={styles.payTitle}>Pembayaran Tunai</Text>
                </View>
                <TouchableOpacity style={styles.sheetCloseBtn} onPress={closePayment}>
                  <Ionicons name="close" size={20} color="#64748b" />
                </TouchableOpacity>
              </View>

              <View style={styles.totalBox}>
                <Text style={{ fontSize: 28, marginBottom: 6 }}>🍰</Text>
                <Text style={styles.totalBoxLabel}>Total Tagihan</Text>
                <Text style={styles.totalBoxAmount}>{formatRupiah(total)}</Text>
                {diskonAmt > 0 && (
                  <View style={styles.totalBoxDiskon}>
                    <Ionicons name="pricetag" size={12} color="#fde68a" />
                    <Text style={styles.totalBoxDiskonText}>Sudah termasuk diskon {formatRupiah(diskonAmt)}</Text>
                  </View>
                )}
              </View>

              <Text style={styles.payFieldLabel}>Uang Diterima</Text>
              <View style={[styles.payInput, focusBayar && styles.payInputFocus]}>
                <Text style={styles.payInputPrefix}>Rp</Text>
                <TextInput
                  style={styles.payInputText}
                  placeholder="0"
                  placeholderTextColor="#d9770660"
                  keyboardType="numeric"
                  value={bayar}
                  onChangeText={(v) => setBayar(v.replace(/[^0-9]/g, ""))}
                  onFocus={() => setFocusBayar(true)}
                  onBlur={() => setFocusBayar(false)}
                  autoFocus
                />
              </View>

              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16 }} contentContainerStyle={{ gap: 8 }}>
                {quickAmounts.map((amt, i) => {
                  const active = bayar === String(amt);
                  return (
                    <TouchableOpacity key={i} style={[styles.quickBtn, active && styles.quickBtnActive]} onPress={() => setBayar(String(amt))}>
                      {i === 0 && <Ionicons name="checkmark-circle" size={13} color={active ? "#fff" : BROWN} style={{ marginRight: 4 }} />}
                      <Text style={[styles.quickBtnText, active && { color: "#fff" }]}>{i === 0 ? "Pas" : formatRupiah(amt)}</Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              {Number(bayar) >= total && (
                <View style={styles.kembalianBox}>
                  <View style={styles.kembalianLeft}>
                    <View style={styles.kembalianIconBox}>
                      <Ionicons name="cash" size={20} color="#16a34a" />
                    </View>
                    <Text style={styles.kembalianLabel}>Kembalian</Text>
                  </View>
                  <Text style={styles.kembalianAmount}>{formatRupiah(Number(bayar) - total)}</Text>
                </View>
              )}

              <TouchableOpacity
                style={[styles.btnProses, (!bayar || Number(bayar) < total) && styles.btnProsesDisabled]}
                onPress={processPayment}
                disabled={!bayar || Number(bayar) < total}
              >
                <Ionicons name="checkmark-circle" size={20} color="#fff" style={{ marginRight: 10 }} />
                <Text style={styles.btnProsesText}>Konfirmasi Pembayaran</Text>
              </TouchableOpacity>
            </Animated.View>
          </KeyboardAvoidingView>
        </Animated.View>
      </Modal>

      {/* ══ MODAL NOTA ══ */}
      <Modal visible={showReceipt} transparent animationType="none" onRequestClose={closeReceipt}>
        <Animated.View style={[styles.receiptOverlay, { opacity: receiptFade }]}>
          <Animated.View style={[styles.receiptWrapper, { transform: [{ translateY: receiptSlide }] }]}>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 120 }}>

              {/* Banner sukses */}
              <View style={styles.successBanner}>
                {/* ── FIX: tombol X hanya tutup, tidak simpan ── */}
                <TouchableOpacity style={styles.receiptCloseBtn} onPress={closeReceipt}>
                  <Ionicons name="close" size={20} color="#64748b" />
                </TouchableOpacity>
                <Text style={{ fontSize: 60, marginBottom: 10 }}>🎂</Text>
                <Text style={styles.successTitle}>Terima Kasih!</Text>
                <Text style={styles.successSub}>Pembayaran berhasil dicatat ✨</Text>
              </View>

              {receipt && (
                <View style={styles.receiptPaper}>
                  <View style={styles.receiptTopBar} />
                  <View style={styles.receiptHead}>
                    <View style={styles.receiptLogoRow}>
                      <Text style={{ fontSize: 28, marginRight: 10 }}>🍞</Text>
                      <View>
                        <Text style={styles.receiptStoreName}>{receipt.namaToko}</Text>
                        <Text style={styles.receiptStoreTagline}>Freshly Baked with Love 🧡</Text>
                      </View>
                    </View>
                    <View style={styles.receiptDivider} />
                    <View style={styles.receiptMetaRow}>
                      <View style={styles.receiptMetaItem}>
                        <Ionicons name="receipt-outline" size={12} color="#d97706" style={{ marginRight: 4 }} />
                        <Text style={styles.receiptMeta}>{receipt.noNota}</Text>
                      </View>
                      <View style={styles.receiptMetaItem}>
                        <Ionicons name="person-outline" size={12} color="#d97706" style={{ marginRight: 4 }} />
                        <Text style={styles.receiptMeta}>{receipt.kasir}</Text>
                      </View>
                    </View>
                    <View style={styles.receiptMetaRow}>
                      <View style={styles.receiptMetaItem}>
                        <Ionicons name="calendar-outline" size={12} color="#d97706" style={{ marginRight: 4 }} />
                        <Text style={styles.receiptMeta}>{receipt.tanggal}</Text>
                      </View>
                      <View style={styles.receiptMetaItem}>
                        <Ionicons name="time-outline" size={12} color="#d97706" style={{ marginRight: 4 }} />
                        <Text style={styles.receiptMeta}>{receipt.jam}</Text>
                      </View>
                    </View>
                    <View style={styles.receiptDivider} />
                  </View>

                  <View style={styles.receiptItems}>
                    {receipt.items.map((item, i) => {
                      const def = getCategoryDef(item.product.category);
                      return (
                        <View key={i} style={styles.receiptItem}>
                          <View style={[styles.receiptItemIcon, { backgroundColor: def.lightBg }]}>
                            <Ionicons name={def.icon as any} size={14} color={def.color} />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.receiptItemName}>{item.product.name}</Text>
                            <Text style={styles.receiptItemDetail}>{item.qty} × {formatRupiah(item.product.price)}</Text>
                          </View>
                          <Text style={[styles.receiptItemTotal, { color: def.color }]}>
                            {formatRupiah(item.product.price * item.qty)}
                          </Text>
                        </View>
                      );
                    })}
                  </View>

                  <View style={styles.receiptDivider} />
                  <View style={styles.receiptSummary}>
                    <View style={styles.receiptSumRow}>
                      <Text style={styles.receiptSumLabel}>Subtotal ({receipt.items.reduce((s, i) => s + i.qty, 0)} item)</Text>
                      <Text style={styles.receiptSumValue}>{formatRupiah(receipt.subtotal)}</Text>
                    </View>
                    {receipt.diskon > 0 && (
                      <View style={styles.receiptSumRow}>
                        <View style={{ flexDirection: "row", alignItems: "center" }}>
                          <Ionicons name="pricetag" size={12} color="#22c55e" style={{ marginRight: 4 }} />
                          <Text style={[styles.receiptSumLabel, { color: "#22c55e" }]}>Diskon</Text>
                        </View>
                        <Text style={[styles.receiptSumValue, { color: "#22c55e" }]}>- {formatRupiah(receipt.diskon)}</Text>
                      </View>
                    )}
                  </View>

                  <View style={styles.receiptTotalBox}>
                    <Text style={styles.receiptTotalLabel}>TOTAL</Text>
                    <Text style={styles.receiptTotalValue}>{formatRupiah(receipt.total)}</Text>
                  </View>

                  <View style={styles.receiptPayRows}>
                    <View style={styles.receiptSumRow}>
                      <View style={{ flexDirection: "row", alignItems: "center" }}>
                        <Ionicons name="cash-outline" size={13} color="#64748b" style={{ marginRight: 6 }} />
                        <Text style={styles.receiptSumLabel}>Tunai</Text>
                      </View>
                      <Text style={styles.receiptSumValue}>{formatRupiah(receipt.bayar)}</Text>
                    </View>
                    <View style={styles.receiptSumRow}>
                      <View style={{ flexDirection: "row", alignItems: "center" }}>
                        <Ionicons name="arrow-undo" size={13} color={HONEY} style={{ marginRight: 6 }} />
                        <Text style={[styles.receiptSumLabel, { fontWeight: "800", color: "#0f172a" }]}>Kembalian</Text>
                      </View>
                      <Text style={[styles.receiptSumValue, { fontWeight: "900", fontSize: 16, color: BROWN }]}>
                        {formatRupiah(receipt.kembalian)}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.receiptDivider} />
                  <View style={styles.receiptFooterBox}>
                    <Text style={{ fontSize: 24 }}>🍰 🥐 🍩</Text>
                    <Text style={styles.receiptFooter}>Terima kasih sudah berbelanja!</Text>
                    <Text style={styles.receiptFooterSub}>Produk tidak dapat dikembalikan setelah dibeli</Text>
                  </View>
                </View>
              )}
            </ScrollView>

            <View style={styles.receiptActions}>
              <TouchableOpacity style={styles.btnShare} onPress={handleCetakNota}>
                <Ionicons name="share-social-outline" size={19} color={BROWN} />
                <Text style={styles.btnShareText}>Bagikan</Text>
              </TouchableOpacity>
              {/* ── FIX: tombol ini satu-satunya yang simpan ke Firestore ── */}
              <TouchableOpacity style={styles.btnDone} onPress={finishTransaction}>
                <Ionicons name="add-circle-outline" size={19} color="#fff" style={{ marginRight: 8 }} />
                <Text style={styles.btnDoneText}>Transaksi Baru</Text>
              </TouchableOpacity>
            </View>
          </Animated.View>
        </Animated.View>
      </Modal>
    </View>
  );
}

// ── Sub komponen StatCard ─────────────────────────────────────────────────────
function StatCard({ icon, iconBg, iconColor, label, value, valueColor, smallValue }: any) {
  return (
    <View style={styles.statCard}>
      <View style={[styles.statIconBox, { backgroundColor: iconBg }]}>
        <Ionicons name={icon} size={18} color={iconColor} />
      </View>
      <Text style={[styles.statNumber, { fontSize: smallValue ? 13 : 20 }, valueColor && { color: valueColor }]}>
        {value}
      </Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#fffbf5" },
  loadingWrap: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#fffbf5" },
  loadingText: { marginTop: 12, fontSize: 15, color: "#92400e", fontWeight: "500" },
  header: {
    backgroundColor: C.burgDeep,
    paddingTop: Platform.OS === "ios" ? 56 : 42,
    paddingBottom: 26, paddingHorizontal: 20,
    flexDirection: "row", alignItems: "center",
    borderBottomLeftRadius: 28, borderBottomRightRadius: 28,
    overflow: "hidden",
  },
  headerCircle1: { position: "absolute", width: 200, height: 200, borderRadius: 100, backgroundColor: "rgba(180,83,9,0.18)", top: -80, right: -50 },
  headerCircle2: { position: "absolute", width: 120, height: 120, borderRadius: 60, backgroundColor: "rgba(217,119,6,0.12)", bottom: -40, left: 40 },
  headerCircle3: { position: "absolute", width: 80, height: 80, borderRadius: 40, backgroundColor: "rgba(254,243,199,0.08)", top: 10, left: 100 },
  backBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: C.glassLight, alignItems: "center", justifyContent: "center" },
  headerCenter: { flex: 1, alignItems: "center" },
  headerEmoji: { fontSize: 22, marginBottom: 2 },
  headerTitle: { fontSize: 20, fontWeight: "800", color: "#fff", letterSpacing: -0.5 },
  headerSub: { fontSize: 12, color: "#fde68a", marginTop: 2 },
  cartBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: C.glassLight, alignItems: "center", justifyContent: "center" },
  cartBadge: { position: "absolute", top: -4, right: -4, backgroundColor: "#ef4444", borderRadius: 10, minWidth: 18, height: 18, alignItems: "center", justifyContent: "center", paddingHorizontal: 4, borderWidth: 2, borderColor: BROWN_DARK },
  cartBadgeText: { fontSize: 10, color: "#fff", fontWeight: "800" },
  statsRow: { flexDirection: "row", marginHorizontal: 16, marginTop: 16, marginBottom: 4, gap: 10 },
  statCard: { flex: 1, backgroundColor: "#fff", borderRadius: 16, padding: 12, alignItems: "center", shadowColor: "#b45309", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 6, elevation: 3, borderWidth: 1, borderColor: "#fef3c7" },
  statIconBox: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center", marginBottom: 6 },
  statNumber: { fontSize: 20, fontWeight: "800", color: "#1e293b" },
  statLabel: { fontSize: 11, color: "#92400e", marginTop: 1, fontWeight: "500" },
  searchWrapper: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 6 },
  searchBar: { flexDirection: "row", alignItems: "center", backgroundColor: "#fff", borderRadius: 16, paddingHorizontal: 16, paddingVertical: 12, borderWidth: 1.5, borderColor: "#fde68a", shadowColor: "#b45309", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 6, elevation: 2 },
  searchFocused: { borderColor: HONEY },
  searchInput: { flex: 1, fontSize: 15, color: "#1e293b" },
  categoryScroll: { flexShrink: 0 },
  categoryScrollContent: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 8, gap: 8, alignItems: "center", flexDirection: "row" },
  categoryChip: { flexDirection: "row", alignItems: "center", paddingLeft: 10, paddingRight: 12, paddingVertical: 10, borderRadius: 22, borderWidth: 1.5, borderColor: "#fde68a", backgroundColor: "#fff", gap: 6, shadowColor: "#b45309", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 3, elevation: 1 },
  categoryChipIcon: { width: 28, height: 28, borderRadius: 9, alignItems: "center", justifyContent: "center" },
  categoryChipLabel: { fontSize: 13, fontWeight: "600", color: "#92400e" },
  categoryChipLabelActive: { color: "#fff" },
  categoryChipBadge: { minWidth: 20, height: 20, borderRadius: 10, alignItems: "center", justifyContent: "center", paddingHorizontal: 5 },
  categoryChipBadgeText: { fontSize: 11, fontWeight: "800" },
  grid: { paddingHorizontal: 12, paddingTop: 8, paddingBottom: 120 },
  productCard: { flex: 1, margin: 4, backgroundColor: "#fff", borderRadius: 18, padding: 14, borderWidth: 1.5, borderColor: "#fef3c7", shadowColor: "#b45309", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 6, elevation: 3 },
  productCardDisabled: { opacity: 0.5 },
  qtyBadge: { position: "absolute", top: 10, right: 10, borderRadius: 10, minWidth: 22, height: 22, alignItems: "center", justifyContent: "center", paddingHorizontal: 5, zIndex: 1 },
  qtyBadgeText: { fontSize: 11, color: "#fff", fontWeight: "800" },
  productIconBox: { width: 54, height: 54, borderRadius: 16, alignItems: "center", justifyContent: "center", marginBottom: 10 },
  productName: { fontSize: 13, fontWeight: "700", color: "#1e293b", marginBottom: 4, lineHeight: 18 },
  productPrice: { fontSize: 14, fontWeight: "800", marginBottom: 10 },
  productFooter: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  stockPill: { flexDirection: "row", alignItems: "center" },
  stockDot: { width: 6, height: 6, borderRadius: 3, marginRight: 5 },
  stockText: { fontSize: 11, color: "#64748b", fontWeight: "500" },
  addBtn: { width: 28, height: 28, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  emptyWrap: { alignItems: "center", padding: 48 },
  emptyTitle: { fontSize: 17, fontWeight: "700", color: "#92400e", marginTop: 4 },
  emptySubtitle: { fontSize: 13, color: "#d97706", marginTop: 6 },
  stickyBottom: { position: "absolute", bottom: 0, left: 0, right: 0, paddingHorizontal: 16, paddingBottom: Platform.OS === "ios" ? 28 : 14, paddingTop: 10 },
  stickyCartBtn: { flexDirection: "row", alignItems: "center", backgroundColor: C.burgDeep, borderRadius: 20, paddingVertical: 14, paddingHorizontal: 20, shadowColor: C.burgDeep, shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.35, shadowRadius: 20, elevation: 12 },
  stickyLeft: { flex: 1 },
  stickyQtyLabel: { fontSize: 12, color: "#fde68a" },
  stickyTotal: { fontSize: 20, fontWeight: "800", color: "#fff" },
  stickyRight: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: HONEY, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 14 },
  stickyBayarText: { fontSize: 14, fontWeight: "700", color: "#fff" },
  sheetOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  sheetHandle: { width: 44, height: 5, borderRadius: 3, backgroundColor: "#fde68a", alignSelf: "center", marginBottom: 20 },
  sheetCloseBtn: { width: 36, height: 36, borderRadius: 10, backgroundColor: "#f1f5f9", alignItems: "center", justifyContent: "center" },
  cartSheet: { backgroundColor: "#fffbf5", borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, maxHeight: "90%", paddingBottom: Platform.OS === "ios" ? 36 : 24 },
  cartHeader: { flexDirection: "row", alignItems: "center", marginBottom: 16 },
  cartHeaderLeft: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10 },
  cartHeaderIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: "#fef3c7", alignItems: "center", justifyContent: "center" },
  cartTitle: { fontSize: 20, fontWeight: "800", color: "#1e293b" },
  cartHeaderRight: { flexDirection: "row", alignItems: "center", gap: 8 },
  clearBtn: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, backgroundColor: "#fef2f2" },
  clearBtnText: { fontSize: 12, color: "#ef4444", fontWeight: "600" },
  emptyCart: { alignItems: "center", paddingVertical: 48 },
  emptyCartTitle: { fontSize: 18, fontWeight: "700", color: "#1e293b", marginTop: 14 },
  emptyCartSub: { fontSize: 14, color: "#92400e", marginTop: 4, marginBottom: 20 },
  emptyCartBtn: { flexDirection: "row", alignItems: "center", borderWidth: 1.5, borderColor: BROWN, borderRadius: 14, paddingHorizontal: 20, paddingVertical: 11 },
  emptyCartBtnText: { fontSize: 14, fontWeight: "700", color: BROWN },
  cartItem: { flexDirection: "row", alignItems: "center", paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: "#fef3c7", gap: 10 },
  cartItemIcon: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  cartItemInfo: { flex: 1 },
  cartItemName: { fontSize: 14, fontWeight: "700", color: "#1e293b" },
  cartItemPrice: { fontSize: 12, color: "#92400e", marginTop: 2 },
  cartItemControls: { flexDirection: "row", alignItems: "center", gap: 6 },
  qtyCtrlBtn: { width: 30, height: 30, borderRadius: 8, backgroundColor: "#fef3c7", alignItems: "center", justifyContent: "center" },
  qtyCtrlBtnDanger: { backgroundColor: "#fef2f2" },
  qtyNum: { fontSize: 15, fontWeight: "800", color: "#1e293b", minWidth: 22, textAlign: "center" },
  cartItemSubtotal: { fontSize: 14, fontWeight: "800", minWidth: 80, textAlign: "right" },
  diskonRow: { flexDirection: "row", alignItems: "center", paddingVertical: 14, borderTopWidth: 1, borderTopColor: "#fef3c7", marginTop: 4 },
  diskonLeft: { flex: 1, flexDirection: "row", alignItems: "center" },
  diskonLabel: { fontSize: 15, color: "#92400e", fontWeight: "600" },
  diskonInput: { borderWidth: 1.5, borderColor: "#fde68a", borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, fontSize: 15, color: "#1e293b", minWidth: 110, textAlign: "right", backgroundColor: "#fff" },
  summaryBox: { paddingTop: 16, borderTopWidth: 1, borderTopColor: "#fde68a" },
  summaryRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 6 },
  summaryLabel: { fontSize: 15, color: "#64748b" },
  summaryValue: { fontSize: 15, color: "#1e293b", fontWeight: "600" },
  summaryTotalLabel: { fontSize: 18, fontWeight: "800", color: "#1e293b" },
  summaryTotalValue: { fontSize: 20, fontWeight: "900", color: BROWN },
  btnBayar: { flexDirection: "row", alignItems: "center", justifyContent: "center", backgroundColor: C.burgDeep, borderRadius: 18, paddingVertical: 16, marginTop: 16, shadowColor: C.burgDeep, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.3, shadowRadius: 12, elevation: 8 },
  btnBayarText: { fontSize: 16, fontWeight: "800", color: "#fff" },
  payOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end" },
  paySheet: { backgroundColor: "#fffbf5", borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, paddingBottom: Platform.OS === "ios" ? 40 : 24 },
  payHeader: { flexDirection: "row", alignItems: "center", marginBottom: 20 },
  payHeaderLeft: { flex: 1, flexDirection: "row", alignItems: "center", gap: 12 },
  payHeaderIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: "#fef3c7", alignItems: "center", justifyContent: "center" },
  payTitle: { fontSize: 20, fontWeight: "800", color: "#1e293b" },
  totalBox: { backgroundColor: C.burgDeep, borderRadius: 20, paddingVertical: 24, paddingHorizontal: 20, alignItems: "center", marginBottom: 22 },
  totalBoxLabel: { fontSize: 13, color: "#fde68a", marginBottom: 6 },
  totalBoxAmount: { fontSize: 36, fontWeight: "900", color: "#fff" },
  totalBoxDiskon: { flexDirection: "row", alignItems: "center", marginTop: 6, gap: 5 },
  totalBoxDiskonText: { fontSize: 12, color: "#fde68a" },
  payFieldLabel: { fontSize: 13, fontWeight: "700", color: "#92400e", marginBottom: 10 },
  payInput: { flexDirection: "row", alignItems: "center", borderWidth: 2, borderColor: "#fde68a", borderRadius: 16, paddingHorizontal: 16, marginBottom: 14, backgroundColor: "#fff" },
  payInputFocus: { borderColor: HONEY },
  payInputPrefix: { fontSize: 18, fontWeight: "700", color: "#d97706", marginRight: 8 },
  payInputText: { flex: 1, fontSize: 28, fontWeight: "800", color: "#1e293b", paddingVertical: 12 },
  quickBtn: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12, borderWidth: 1.5, borderColor: "#fde68a", backgroundColor: "#fff" },
  quickBtnActive: { backgroundColor: HONEY, borderColor: HONEY },
  quickBtnText: { fontSize: 13, fontWeight: "700", color: "#92400e" },
  kembalianBox: { flexDirection: "row", alignItems: "center", backgroundColor: "#f0fdf4", borderRadius: 14, padding: 14, marginBottom: 16 },
  kembalianLeft: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10 },
  kembalianIconBox: { width: 36, height: 36, borderRadius: 10, backgroundColor: "#dcfce7", alignItems: "center", justifyContent: "center" },
  kembalianLabel: { fontSize: 16, fontWeight: "600", color: "#166534" },
  kembalianAmount: { fontSize: 22, fontWeight: "900", color: "#16a34a" },
  btnProses: { flexDirection: "row", alignItems: "center", justifyContent: "center", backgroundColor: HONEY, borderRadius: 18, paddingVertical: 17, shadowColor: HONEY, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.35, shadowRadius: 12, elevation: 8 },
  btnProsesDisabled: { backgroundColor: "#cbd5e1", shadowOpacity: 0 },
  btnProsesText: { fontSize: 16, fontWeight: "800", color: "#fff" },
  receiptOverlay: { flex: 1, backgroundColor: "#fffbf5" },
  receiptWrapper: { flex: 1, backgroundColor: "#fffbf5" },
  receiptCloseBtn: { position: "absolute", top: 0, right: 0, zIndex: 10, width: 40, height: 40, borderRadius: 12, backgroundColor: "#fef3c7", alignItems: "center", justifyContent: "center" },
  successBanner: { alignItems: "center", paddingTop: Platform.OS === "ios" ? 60 : 48, paddingBottom: 24, paddingHorizontal: 24, position: "relative" },
  successTitle: { fontSize: 26, fontWeight: "900", color: "#1e293b" },
  successSub: { fontSize: 14, color: "#92400e", marginTop: 6 },
  receiptPaper: { backgroundColor: "#fff", marginHorizontal: 16, borderRadius: 20, paddingBottom: 8, shadowColor: "#b45309", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 16, elevation: 8, overflow: "hidden", borderWidth: 1, borderColor: "#fef3c7" },
  receiptTopBar: { height: 8, backgroundColor: C.burgDeep },
  receiptHead: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 4 },
  receiptLogoRow: { flexDirection: "row", alignItems: "center", marginBottom: 14 },
  receiptStoreName: { fontSize: 18, fontWeight: "900", color: "#1e293b" },
  receiptStoreTagline: { fontSize: 11, color: "#d97706", marginTop: 2 },
  receiptDivider: { borderTopWidth: 1, borderTopColor: "#fef3c7", borderStyle: "dashed", marginVertical: 12, marginHorizontal: 20 },
  receiptMetaRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 5 },
  receiptMetaItem: { flexDirection: "row", alignItems: "center" },
  receiptMeta: { fontSize: 12, color: "#64748b" },
  receiptItems: { paddingHorizontal: 20, paddingBottom: 4 },
  receiptItem: { flexDirection: "row", alignItems: "flex-start", marginBottom: 14, gap: 10 },
  receiptItemIcon: { width: 32, height: 32, borderRadius: 8, alignItems: "center", justifyContent: "center", marginTop: 1 },
  receiptItemName: { fontSize: 14, fontWeight: "700", color: "#1e293b" },
  receiptItemDetail: { fontSize: 12, color: "#92400e", marginTop: 2 },
  receiptItemTotal: { fontSize: 14, fontWeight: "800", minWidth: 80, textAlign: "right", marginTop: 1 },
  receiptSummary: { paddingHorizontal: 20 },
  receiptSumRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 6 },
  receiptSumLabel: { fontSize: 13, color: "#64748b" },
  receiptSumValue: { fontSize: 13, color: "#1e293b", fontWeight: "600" },
  receiptTotalBox: { backgroundColor: C.burgDeep, marginHorizontal: 20, borderRadius: 14, flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 18, paddingVertical: 16, marginTop: 10, marginBottom: 14 },
  receiptTotalLabel: { fontSize: 13, fontWeight: "700", color: "#fde68a", letterSpacing: 1.5 },
  receiptTotalValue: { fontSize: 24, fontWeight: "900", color: "#fff" },
  receiptPayRows: { paddingHorizontal: 20, marginBottom: 8 },
  receiptFooterBox: { alignItems: "center", padding: 16, paddingTop: 8 },
  receiptFooter: { fontSize: 14, fontWeight: "700", color: "#1e293b", textAlign: "center", marginTop: 8 },
  receiptFooterSub: { fontSize: 11, color: "#94a3b8", textAlign: "center", marginTop: 4, lineHeight: 16 },
  receiptActions: { position: "absolute", bottom: 0, left: 0, right: 0, flexDirection: "row", gap: 12, padding: 16, paddingBottom: Platform.OS === "ios" ? 32 : 16, backgroundColor: "#fff", borderTopWidth: 1, borderTopColor: "#fef3c7" },
  btnShare: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: BROWN, borderRadius: 16, paddingVertical: 14, gap: 8, backgroundColor: "#fffbf5" },
  btnShareText: { fontSize: 15, fontWeight: "700", color: BROWN },
  btnDone: { flex: 2, flexDirection: "row", alignItems: "center", justifyContent: "center", backgroundColor: HONEY, borderRadius: 16, paddingVertical: 14, shadowColor: HONEY, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 10, elevation: 6 },
  btnDoneText: { fontSize: 15, fontWeight: "800", color: "#fff" },
});