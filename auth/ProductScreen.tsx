import { C } from './theme';
// auth/ProductScreen.tsx
import React, { useState, useRef, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Modal,
  Alert,
  Animated,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  collection, query, where, getDocs,
  addDoc, updateDoc, deleteDoc, doc, serverTimestamp,
  orderBy,
} from 'firebase/firestore';
import { auth, db } from '../config/firebase';

// ─── Types ────────────────────────────────────────────────────────────────────

export type Product = {
  id: string;
  name: string;
  price: number;
  stock: number;
  category: string;
  description?: string;
};

type Props = {
  onBack: () => void;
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
  { label: 'Semua',   icon: 'grid',  color: '#b45309', bg: '#b45309', lightBg: '#fef3c7' },
  { label: 'Roti',    icon: 'cafe',  color: '#92400e', bg: '#92400e', lightBg: '#fde68a' },
  { label: 'Kue',     icon: 'heart', color: '#be185d', bg: '#be185d', lightBg: '#fce7f3' },
  { label: 'Pastri',  icon: 'star',  color: '#b45309', bg: '#b45309', lightBg: '#fef9c3' },
  { label: 'Minuman', icon: 'wine',  color: '#0e7490', bg: '#0e7490', lightBg: '#e0f2fe' },
  { label: 'Snack',   icon: 'pizza', color: '#7c3aed', bg: '#7c3aed', lightBg: '#ede9fe' },
  { label: 'Lainnya', icon: 'apps',  color: '#64748b', bg: '#64748b', lightBg: '#f1f5f9' },
];

const CATEGORIES = CATEGORY_DEFS.filter(c => c.label !== 'Semua').map(c => c.label);

const getCategoryDef = (label: string): CategoryDef =>
  CATEGORY_DEFS.find(c => c.label === label) ?? CATEGORY_DEFS[CATEGORY_DEFS.length - 1];

// ─── Helpers ──────────────────────────────────────────────────────────────────
const formatRupiah = (n: number) => 'Rp ' + n.toLocaleString('id-ID');

// ─── Main Component ───────────────────────────────────────────────────────────

export default function ProductScreen({ onBack }: Props) {
  const [products, setProducts]                 = useState<Product[]>([]);
  const [loading, setLoading]                   = useState(true);
  const [search, setSearch]                     = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Semua');
  const [modalVisible, setModalVisible]         = useState(false);
  const [editingProduct, setEditingProduct]     = useState<Product | null>(null);

  // Form
  const [formName, setFormName]               = useState('');
  const [formPrice, setFormPrice]             = useState('');
  const [formStock, setFormStock]             = useState('');
  const [formCategory, setFormCategory]       = useState('Roti');
  const [formDescription, setFormDescription] = useState('');
  const [focusedField, setFocusedField]       = useState<string | null>(null);
  const [showCategoryPicker, setShowCategoryPicker] = useState(false);

  const fadeAnim  = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(60)).current;

  useEffect(() => { loadProducts(); }, []);

  // ── Load dari Firestore ──────────────────────────────────────────────────
  const loadProducts = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;

    try {
      const q = query(
        collection(db, 'products'),
        where('uid', '==', uid),
        orderBy('createdAt', 'desc')
      );
      const snap = await getDocs(q);

      // Kalau kosong, tampilkan kosong — user tambah sendiri
      setProducts(snap.docs.map(d => ({ id: d.id, ...d.data() } as Product)));

    } catch (e) {
      console.error('[ProductScreen] Gagal load:', e);
      Alert.alert('Error', 'Gagal memuat produk.');
    } finally {
      setLoading(false);
    }
  };

  // ── Modal open/close ─────────────────────────────────────────────────────
  const openModal = (product?: Product) => {
    if (product) {
      setEditingProduct(product);
      setFormName(product.name);
      setFormPrice(product.price.toString());
      setFormStock(product.stock.toString());
      setFormCategory(product.category);
      setFormDescription(product.description || '');
    } else {
      setEditingProduct(null);
      setFormName('');
      setFormPrice('');
      setFormStock('');
      setFormCategory('Roti');
      setFormDescription('');
    }
    setModalVisible(true);
    fadeAnim.setValue(0);
    slideAnim.setValue(60);
    Animated.parallel([
      Animated.timing(fadeAnim,  { toValue: 1, duration: 280, useNativeDriver: true }),
      Animated.spring(slideAnim, { toValue: 0, tension: 80, friction: 10, useNativeDriver: true }),
    ]).start();
  };

  const closeModal = () => {
    Animated.parallel([
      Animated.timing(fadeAnim,  { toValue: 0, duration: 200, useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: 60, duration: 200, useNativeDriver: true }),
    ]).start(() => {
      setModalVisible(false);
      setShowCategoryPicker(false);
    });
  };

  // ── CRUD Firestore ───────────────────────────────────────────────────────
  const handleSave = async () => {
    if (!formName.trim()) { Alert.alert('Perhatian', 'Nama produk wajib diisi'); return; }
    if (!formPrice.trim() || isNaN(Number(formPrice)) || Number(formPrice) < 0) {
      Alert.alert('Perhatian', 'Harga tidak valid'); return;
    }
    if (!formStock.trim() || isNaN(Number(formStock)) || Number(formStock) < 0) {
      Alert.alert('Perhatian', 'Stok tidak valid'); return;
    }

    const uid = auth.currentUser?.uid;
    if (!uid) return;

    const productData = {
      name: formName.trim(),
      price: Number(formPrice),
      stock: Number(formStock),
      category: formCategory,
      description: formDescription.trim(),
    };

    try {
      if (editingProduct) {
        // Update dokumen yang ada
        await updateDoc(doc(db, 'products', editingProduct.id), productData);
        setProducts(prev => prev.map(p =>
          p.id === editingProduct.id ? { ...p, ...productData } : p
        ));
        Alert.alert('✅ Berhasil', 'Produk berhasil diperbarui');
      } else {
        // Tambah dokumen baru
        const docRef = await addDoc(collection(db, 'products'), {
          ...productData,
          uid,
          createdAt: serverTimestamp(),
        });
        setProducts(prev => [{ id: docRef.id, ...productData }, ...prev]);
        Alert.alert('✅ Berhasil', 'Produk berhasil ditambahkan');
      }
      closeModal();
    } catch (e) {
      console.error('Gagal simpan produk:', e);
      Alert.alert('Error', 'Gagal menyimpan produk.');
    }
  };

  const handleDelete = (product: Product) => {
    Alert.alert(
      'Hapus Produk',
      `Yakin ingin menghapus "${product.name}"?`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus', style: 'destructive',
          onPress: async () => {
            try {
              await deleteDoc(doc(db, 'products', product.id));
              setProducts(prev => prev.filter(p => p.id !== product.id));
            } catch (e) {
              Alert.alert('Error', 'Gagal menghapus produk.');
            }
          },
        },
      ]
    );
  };

  // ── Filter ────────────────────────────────────────────────────────────────
  const filtered = products.filter(p => {
    const matchSearch = p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.category.toLowerCase().includes(search.toLowerCase());
    const matchCat = selectedCategory === 'Semua' || p.category === selectedCategory;
    return matchSearch && matchCat;
  });

  const lowStock = products.filter(p => p.stock < 10).length;

  // ─────────────────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <View style={styles.loadingWrap}>
        <Text style={{ fontSize: 48, marginBottom: 16 }}>🍰</Text>
        <ActivityIndicator size="large" color={HONEY} />
        <Text style={styles.loadingText}>Memuat data produk...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={BROWN_DARK} />

      {/* ══ HEADER ══ */}
      <View style={styles.header}>
        <View style={styles.headerCircle1} />
        <View style={styles.headerCircle2} />

        <TouchableOpacity onPress={onBack} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color="#fff" />
        </TouchableOpacity>

        <View style={styles.headerCenter}>
          <Text style={styles.headerEmoji}>🍞</Text>
          <Text style={styles.headerTitle}>Daftar Produk</Text>
          <Text style={styles.headerSub}>{products.length} item tersimpan</Text>
        </View>

        <TouchableOpacity style={styles.addBtnHeader} onPress={() => openModal()}>
          <Ionicons name="add" size={24} color="#fff" />
        </TouchableOpacity>
      </View>

      {/* ══ STATS ══ */}
      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <View style={[styles.statIconBox, { backgroundColor: '#fef3c7' }]}>
            <Ionicons name="cube" size={18} color={HONEY} />
          </View>
          <Text style={styles.statNumber}>{products.length}</Text>
          <Text style={styles.statLabel}>Total Produk</Text>
        </View>
        <View style={styles.statCard}>
          <View style={[styles.statIconBox, { backgroundColor: lowStock > 0 ? '#fef2f2' : '#f0fdf4' }]}>
            <Ionicons name="warning" size={18} color={lowStock > 0 ? '#ef4444' : '#22c55e'} />
          </View>
          <Text style={[styles.statNumber, lowStock > 0 && { color: '#ef4444' }]}>{lowStock}</Text>
          <Text style={styles.statLabel}>Stok Menipis</Text>
        </View>
        <View style={styles.statCard}>
          <View style={[styles.statIconBox, { backgroundColor: '#fef3c7' }]}>
            <Ionicons name="pricetag" size={18} color={BROWN} />
          </View>
          <Text style={styles.statNumber}>{CATEGORIES.length}</Text>
          <Text style={styles.statLabel}>Kategori</Text>
        </View>
      </View>

      {/* ══ SEARCH ══ */}
      <View style={styles.searchWrapper}>
        <View style={[styles.searchBar, focusedField === 'search' && styles.searchFocused]}>
          <Ionicons name="search-outline" size={20} color={HONEY} style={{ marginRight: 10 }} />
          <TextInput
            style={styles.searchInput}
            placeholder="Cari nama produk atau kategori..."
            placeholderTextColor="#d9770688"
            value={search}
            onChangeText={setSearch}
            onFocus={() => setFocusedField('search')}
            onBlur={() => setFocusedField(null)}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch('')}>
              <Ionicons name="close-circle" size={18} color={HONEY} />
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
        {CATEGORY_DEFS.map(cat => {
          const active = selectedCategory === cat.label;
          const count = cat.label === 'Semua'
            ? products.length
            : products.filter(p => p.category === cat.label).length;
          return (
            <TouchableOpacity
              key={cat.label}
              style={[styles.categoryChip, active && { backgroundColor: cat.bg, borderColor: cat.bg }]}
              onPress={() => setSelectedCategory(cat.label)}
              activeOpacity={0.75}
            >
              <View style={[styles.categoryChipIcon, { backgroundColor: active ? 'rgba(255,255,255,0.22)' : cat.lightBg }]}>
                <Ionicons name={cat.icon as any} size={14} color={active ? '#fff' : cat.color} />
              </View>
              <Text style={[styles.categoryChipLabel, active && styles.categoryChipLabelActive]}>
                {cat.label}
              </Text>
              <View style={[styles.categoryChipBadge, { backgroundColor: active ? 'rgba(255,255,255,0.28)' : cat.lightBg }]}>
                <Text style={[styles.categoryChipBadgeText, { color: active ? '#fff' : cat.color }]}>{count}</Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* ══ PRODUCT LIST ══ */}
      <ScrollView contentContainerStyle={styles.listContent} showsVerticalScrollIndicator={false}>
        {filtered.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={{ fontSize: 64, marginBottom: 16 }}>🍞</Text>
            <Text style={styles.emptyTitle}>Produk tidak ditemukan</Text>
            <Text style={styles.emptySubtitle}>Coba ubah kata kunci atau tambah produk baru</Text>
            <TouchableOpacity style={styles.emptyAddBtn} onPress={() => openModal()}>
              <Ionicons name="add" size={18} color="#fff" />
              <Text style={styles.emptyAddBtnText}>Tambah Produk</Text>
            </TouchableOpacity>
          </View>
        ) : (
          filtered.map(product => (
            <ProductCard
              key={product.id}
              product={product}
              onEdit={() => openModal(product)}
              onDelete={() => handleDelete(product)}
            />
          ))
        )}
        <View style={{ height: 100 }} />
      </ScrollView>

      {/* ══ FAB ══ */}
      <TouchableOpacity style={styles.fab} onPress={() => openModal()} activeOpacity={0.85}>
        <Ionicons name="add" size={28} color="#fff" />
      </TouchableOpacity>

      {/* ══ MODAL TAMBAH / EDIT ══ */}
      <Modal visible={modalVisible} transparent animationType="none" onRequestClose={closeModal}>
        <Animated.View style={[styles.modalOverlay, { opacity: fadeAnim }]}>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={{ flex: 1, justifyContent: 'flex-end' }}
          >
            <Animated.View style={[styles.modalSheet, { transform: [{ translateY: slideAnim }] }]}>
              <View style={styles.modalHandle} />

              <View style={styles.modalHeader}>
                <View style={styles.modalTitleRow}>
                  <View style={[styles.modalTitleIcon, { backgroundColor: editingProduct ? '#fef3c7' : '#fde68a' }]}>
                    <Ionicons
                      name={editingProduct ? 'create' : 'add-circle'}
                      size={20}
                      color={editingProduct ? BROWN : HONEY}
                    />
                  </View>
                  <Text style={styles.modalTitle}>
                    {editingProduct ? 'Edit Produk' : 'Tambah Produk Baru'}
                  </Text>
                </View>
                <TouchableOpacity onPress={closeModal} style={styles.modalCloseBtn}>
                  <Ionicons name="close" size={20} color="#64748b" />
                </TouchableOpacity>
              </View>

              <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                <FormField
                  label="Nama Produk *"
                  placeholder="Contoh: Croissant Butter"
                  value={formName}
                  onChangeText={setFormName}
                  fieldKey="name"
                  focused={focusedField}
                  onFocus={setFocusedField}
                />

                <View style={styles.rowFields}>
                  <View style={{ flex: 1, marginRight: 8 }}>
                    <FormField
                      label="Harga (Rp) *"
                      placeholder="0"
                      value={formPrice}
                      onChangeText={setFormPrice}
                      fieldKey="price"
                      focused={focusedField}
                      onFocus={setFocusedField}
                      keyboardType="numeric"
                    />
                  </View>
                  <View style={{ flex: 1, marginLeft: 8 }}>
                    <FormField
                      label="Stok *"
                      placeholder="0"
                      value={formStock}
                      onChangeText={setFormStock}
                      fieldKey="stock"
                      focused={focusedField}
                      onFocus={setFocusedField}
                      keyboardType="numeric"
                    />
                  </View>
                </View>

                {/* Kategori Picker */}
                <Text style={styles.fieldLabel}>Kategori *</Text>
                <TouchableOpacity
                  style={[styles.categorySelector, showCategoryPicker && styles.categorySelectorActive]}
                  onPress={() => setShowCategoryPicker(!showCategoryPicker)}
                >
                  {(() => {
                    const def = getCategoryDef(formCategory);
                    return (
                      <>
                        <View style={[styles.catSelectorIconBox, { backgroundColor: def.lightBg }]}>
                          <Ionicons name={def.icon as any} size={16} color={def.color} />
                        </View>
                        <Text style={styles.categorySelectorText}>{formCategory}</Text>
                        <Ionicons
                          name={showCategoryPicker ? 'chevron-up' : 'chevron-down'}
                          size={18} color="#64748b"
                        />
                      </>
                    );
                  })()}
                </TouchableOpacity>

                {showCategoryPicker && (
                  <View style={styles.categoryOptions}>
                    {CATEGORY_DEFS.filter(c => c.label !== 'Semua').map(cat => (
                      <TouchableOpacity
                        key={cat.label}
                        style={[styles.categoryOption, formCategory === cat.label && styles.categoryOptionActive]}
                        onPress={() => { setFormCategory(cat.label); setShowCategoryPicker(false); }}
                      >
                        <View style={[styles.catOptionIconBox, { backgroundColor: cat.lightBg }]}>
                          <Ionicons name={cat.icon as any} size={16} color={cat.color} />
                        </View>
                        <Text style={[styles.categoryOptionText, formCategory === cat.label && { color: HONEY, fontWeight: '700' }]}>
                          {cat.label}
                        </Text>
                        {formCategory === cat.label && (
                          <Ionicons name="checkmark-circle" size={18} color={HONEY} style={{ marginLeft: 'auto' }} />
                        )}
                      </TouchableOpacity>
                    ))}
                  </View>
                )}

                <FormField
                  label="Deskripsi (opsional)"
                  placeholder="Deskripsi singkat produk..."
                  value={formDescription}
                  onChangeText={setFormDescription}
                  fieldKey="description"
                  focused={focusedField}
                  onFocus={setFocusedField}
                  multiline
                />

                <View style={styles.modalActions}>
                  <TouchableOpacity style={styles.btnCancel} onPress={closeModal}>
                    <Text style={styles.btnCancelText}>Batal</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.btnSave} onPress={handleSave}>
                    <Ionicons
                      name={editingProduct ? 'checkmark-circle' : 'add-circle'}
                      size={20} color="#fff" style={{ marginRight: 8 }}
                    />
                    <Text style={styles.btnSaveText}>
                      {editingProduct ? 'Simpan Perubahan' : 'Tambahkan'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </ScrollView>
            </Animated.View>
          </KeyboardAvoidingView>
        </Animated.View>
      </Modal>
    </View>
  );
}

// ─── FormField ────────────────────────────────────────────────────────────────

function FormField({
  label, placeholder, value, onChangeText,
  fieldKey, focused, onFocus, keyboardType, multiline,
}: {
  label: string; placeholder: string; value: string;
  onChangeText: (t: string) => void; fieldKey: string;
  focused: string | null; onFocus: (k: string | null) => void;
  keyboardType?: any; multiline?: boolean;
}) {
  return (
    <View style={{ marginBottom: 16 }}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={[
        styles.fieldInput,
        focused === fieldKey && styles.fieldInputFocused,
        multiline && { minHeight: 80 },
      ]}>
        <TextInput
          style={[styles.fieldTextInput, multiline && { textAlignVertical: 'top', height: 80 }]}
          placeholder={placeholder}
          placeholderTextColor="#94a3b8"
          value={value}
          onChangeText={onChangeText}
          keyboardType={keyboardType || 'default'}
          multiline={multiline}
          onFocus={() => onFocus(fieldKey)}
          onBlur={() => onFocus(null)}
        />
      </View>
    </View>
  );
}

// ─── ProductCard ──────────────────────────────────────────────────────────────

function ProductCard({ product, onEdit, onDelete }: {
  product: Product; onEdit: () => void; onDelete: () => void;
}) {
  const def        = getCategoryDef(product.category);
  const isLowStock = product.stock < 10;

  return (
    <View style={styles.productCard}>
      <View style={[styles.productAccent, { backgroundColor: def.color }]} />
      <View style={styles.productBody}>
        <View style={styles.productTop}>
          <View style={{ flex: 1, paddingRight: 10 }}>
            <Text style={styles.productName} numberOfLines={1}>{product.name}</Text>
            {product.description ? (
              <Text style={styles.productDesc} numberOfLines={1}>{product.description}</Text>
            ) : null}
          </View>
          <View style={[styles.categoryBadge, { backgroundColor: def.lightBg, borderColor: def.color + '40' }]}>
            <Ionicons name={def.icon as any} size={11} color={def.color} style={{ marginRight: 3 }} />
            <Text style={[styles.categoryBadgeText, { color: def.color }]}>{product.category}</Text>
          </View>
        </View>

        <View style={styles.productBottom}>
          <View>
            <Text style={[styles.productPrice, { color: def.color }]}>{formatRupiah(product.price)}</Text>
            <View style={styles.stockRow}>
              <View style={[styles.stockDot, { backgroundColor: isLowStock ? '#ef4444' : '#22c55e' }]} />
              <Text style={[styles.stockText, isLowStock && { color: '#ef4444' }]}>
                Stok: {product.stock}{isLowStock ? ' ⚠️' : ''}
              </Text>
            </View>
          </View>
          <View style={styles.productActions}>
            <TouchableOpacity style={styles.editBtn} onPress={onEdit}>
              <Ionicons name="create-outline" size={18} color={HONEY} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.deleteBtn} onPress={onDelete}>
              <Ionicons name="trash-outline" size={18} color="#ef4444" />
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const BROWN_DARK = C.burgDeep;
const BROWN      = '#92400e';
const HONEY      = '#d97706';

const styles = StyleSheet.create({
  container:   { flex: 1, backgroundColor: '#fffbf5' },
  loadingWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fffbf5' },
  loadingText: { marginTop: 12, fontSize: 15, color: '#92400e', fontWeight: '500' },

  // ── Header ──
  header: {
    backgroundColor: BROWN_DARK,
    paddingTop: Platform.OS === 'ios' ? 56 : 42,
    paddingBottom: 26, paddingHorizontal: 20,
    flexDirection: 'row', alignItems: 'center',
    borderBottomLeftRadius: 28, borderBottomRightRadius: 28,
    overflow: 'hidden',
  },
  headerCircle1: {
    position: 'absolute', width: 200, height: 200, borderRadius: 100,
    backgroundColor: 'rgba(180,83,9,0.18)', top: -80, right: -50,
  },
  headerCircle2: {
    position: 'absolute', width: 120, height: 120, borderRadius: 60,
    backgroundColor: 'rgba(217,119,6,0.12)', bottom: -40, left: 40,
  },
  backBtn: {
    width: 40, height: 40, borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center', justifyContent: 'center',
  },
  headerCenter: { flex: 1, alignItems: 'center' },
  headerEmoji:  { fontSize: 22, marginBottom: 2 },
  headerTitle:  { fontSize: 20, fontWeight: '800', color: '#fff', letterSpacing: -0.5 },
  headerSub:    { fontSize: 12, color: '#fde68a', marginTop: 2 },
  addBtnHeader: {
    width: 40, height: 40, borderRadius: 12,
    backgroundColor: HONEY, alignItems: 'center', justifyContent: 'center',
  },

  // ── Stats ──
  statsRow: { flexDirection: 'row', marginHorizontal: 16, marginTop: 16, marginBottom: 4, gap: 10 },
  statCard: {
    flex: 1, backgroundColor: '#fff', borderRadius: 16, padding: 12, alignItems: 'center',
    shadowColor: '#b45309', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 6, elevation: 3,
    borderWidth: 1, borderColor: '#fef3c7',
  },
  statIconBox: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  statNumber:  { fontSize: 22, fontWeight: '800', color: '#1e293b' },
  statLabel:   { fontSize: 11, color: '#92400e', marginTop: 1, fontWeight: '500' },

  // ── Search ──
  searchWrapper: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 6 },
  searchBar: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff',
    borderRadius: 16, paddingHorizontal: 16, paddingVertical: 12,
    borderWidth: 1.5, borderColor: '#fde68a',
    shadowColor: '#b45309', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 6, elevation: 2,
  },
  searchFocused: { borderColor: HONEY },
  searchInput:   { flex: 1, fontSize: 15, color: '#1e293b' },

  // ── Category Chips ──
  categoryScroll:        { flexShrink: 0 },
  categoryScrollContent: {
    paddingHorizontal: 16, paddingTop: 8, paddingBottom: 8,
    gap: 8, alignItems: 'center', flexDirection: 'row',
  },
  categoryChip: {
    flexDirection: 'row', alignItems: 'center',
    paddingLeft: 10, paddingRight: 12, paddingVertical: 10,
    borderRadius: 22, borderWidth: 1.5, borderColor: '#fde68a',
    backgroundColor: '#fff', gap: 6,
    shadowColor: '#b45309', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 3, elevation: 1,
  },
  categoryChipIcon:        { width: 28, height: 28, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  categoryChipLabel:       { fontSize: 13, fontWeight: '600', color: '#92400e' },
  categoryChipLabelActive: { color: '#fff' },
  categoryChipBadge:       { minWidth: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 },
  categoryChipBadgeText:   { fontSize: 11, fontWeight: '800' },

  // ── List ──
  listContent: { paddingHorizontal: 16, paddingTop: 6 },

  emptyState:    { alignItems: 'center', paddingTop: 60 },
  emptyTitle:    { fontSize: 18, fontWeight: '700', color: '#92400e' },
  emptySubtitle: { fontSize: 14, color: '#d97706', marginTop: 6, textAlign: 'center', paddingHorizontal: 32 },
  emptyAddBtn:   {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: HONEY, borderRadius: 14,
    paddingHorizontal: 20, paddingVertical: 12, marginTop: 24,
  },
  emptyAddBtnText: { fontSize: 15, fontWeight: '700', color: '#fff' },

  // ── Product Card ──
  productCard: {
    backgroundColor: '#fff', borderRadius: 20, marginBottom: 12,
    flexDirection: 'row', overflow: 'hidden',
    shadowColor: '#b45309', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.08, shadowRadius: 8, elevation: 4,
    borderWidth: 1, borderColor: '#fef3c7',
  },
  productAccent: { width: 5 },
  productBody:   { flex: 1, padding: 14 },
  productTop:    { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 10 },
  productName:   { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  productDesc:   { fontSize: 12, color: '#94a3b8', marginTop: 3 },
  categoryBadge: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 8, paddingVertical: 4,
    borderRadius: 20, borderWidth: 1,
  },
  categoryBadgeText: { fontSize: 11, fontWeight: '700' },
  productBottom:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  productPrice:      { fontSize: 16, fontWeight: '800' },
  stockRow:          { flexDirection: 'row', alignItems: 'center', marginTop: 3 },
  stockDot:          { width: 7, height: 7, borderRadius: 4, marginRight: 6 },
  stockText:         { fontSize: 12, color: '#64748b', fontWeight: '500' },
  productActions:    { flexDirection: 'row', gap: 8 },
  editBtn:   { width: 36, height: 36, borderRadius: 10, backgroundColor: '#fef3c7', alignItems: 'center', justifyContent: 'center' },
  deleteBtn: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#fef2f2', alignItems: 'center', justifyContent: 'center' },

  // ── FAB ──
  fab: {
    position: 'absolute', bottom: 28, right: 24,
    width: 60, height: 60, borderRadius: 20,
    backgroundColor: HONEY, alignItems: 'center', justifyContent: 'center',
    shadowColor: HONEY, shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.45, shadowRadius: 16, elevation: 12,
  },

  // ── Modal ──
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.6)', justifyContent: 'flex-end' },
  modalSheet: {
    backgroundColor: '#fffbf5', borderTopLeftRadius: 28, borderTopRightRadius: 28,
    padding: 24, paddingBottom: Platform.OS === 'ios' ? 40 : 24, maxHeight: '93%',
  },
  modalHandle: {
    width: 44, height: 5, borderRadius: 3,
    backgroundColor: '#fde68a', alignSelf: 'center', marginBottom: 20,
  },
  modalHeader:    { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  modalTitleRow:  { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  modalTitleIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  modalTitle:     { fontSize: 20, fontWeight: '800', color: '#0f172a' },
  modalCloseBtn:  { width: 36, height: 36, borderRadius: 10, backgroundColor: '#f1f5f9', alignItems: 'center', justifyContent: 'center' },

  rowFields:         { flexDirection: 'row' },
  fieldLabel:        { fontSize: 13, fontWeight: '700', color: '#92400e', marginBottom: 8, letterSpacing: 0.3 },
  fieldInput:        { backgroundColor: '#fffbf5', borderRadius: 14, borderWidth: 1.5, borderColor: '#fde68a', marginBottom: 4 },
  fieldInputFocused: { borderColor: HONEY, backgroundColor: '#fff' },
  fieldTextInput:    { paddingHorizontal: 14, paddingVertical: 13, fontSize: 15, color: '#1e293b' },

  categorySelector: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#fffbf5', borderRadius: 14,
    borderWidth: 1.5, borderColor: '#fde68a',
    paddingHorizontal: 12, paddingVertical: 11, marginBottom: 12, gap: 10,
  },
  categorySelectorActive: { borderColor: HONEY, backgroundColor: '#fff' },
  catSelectorIconBox:     { width: 30, height: 30, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  categorySelectorText:   { flex: 1, fontSize: 15, color: '#1e293b', fontWeight: '500' },
  categoryOptions: {
    backgroundColor: '#fff', borderRadius: 16,
    borderWidth: 1.5, borderColor: '#fde68a',
    marginBottom: 16, overflow: 'hidden',
    shadowColor: '#b45309', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.08, shadowRadius: 12, elevation: 6,
  },
  categoryOption: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 14, paddingVertical: 12,
    borderBottomWidth: 1, borderBottomColor: '#fef3c7', gap: 12,
  },
  categoryOptionActive: { backgroundColor: '#fef3c7' },
  catOptionIconBox:     { width: 32, height: 32, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  categoryOptionText:   { fontSize: 15, color: '#1e293b', fontWeight: '500' },

  modalActions: { flexDirection: 'row', gap: 12, marginTop: 8 },
  btnCancel: {
    flex: 1, paddingVertical: 15, borderRadius: 16,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#fef3c7', borderWidth: 1.5, borderColor: '#fde68a',
  },
  btnCancelText: { fontSize: 15, fontWeight: '700', color: BROWN },
  btnSave: {
    flex: 2, flexDirection: 'row', paddingVertical: 15,
    borderRadius: 16, alignItems: 'center', justifyContent: 'center',
    backgroundColor: HONEY,
    shadowColor: HONEY, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.35, shadowRadius: 12, elevation: 8,
  },
  btnSaveText: { fontSize: 15, fontWeight: '700', color: '#fff' },
});