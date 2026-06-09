// RegisterOperatorScreen.tsx — Velvet Crumbs Patisserie ✦
import React, { useState, useEffect } from 'react';
import {
  StyleSheet, Text, View, TextInput, TouchableOpacity,
  ScrollView, Alert, KeyboardAvoidingView, Platform,
  ActivityIndicator, Switch,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { registerOperator, getOperatorsByOwner, toggleOperatorStatus, OperatorData } from './RegisterOperatorHandler';
import { C, R } from './theme';

type Props = {
  onBack: () => void; ownerId: string;
  ownerEmail: string; ownerPassword: string;
};

export default function RegisterOperatorScreen({ onBack, ownerId, ownerEmail, ownerPassword }: Props) {
  const [name,     setName]     = useState('');
  const [email,    setEmail]    = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [focused,  setFocused]  = useState<string | null>(null);
  const [loading,  setLoading]  = useState(false);
  const [loadingList, setLoadingList] = useState(true);
  const [operators, setOperators] = useState<OperatorData[]>([]);
  const [showForm,  setShowForm]  = useState(false);

  const loadOperators = async () => {
    setLoadingList(true);
    const data = await getOperatorsByOwner(ownerId);
    setOperators(data);
    setLoadingList(false);
  };
  useEffect(() => { loadOperators(); }, []);

  const handleSubmit = async () => {
    setLoading(true);
    const result = await registerOperator({ name, email, password, ownerId, ownerEmail, ownerPassword });
    setLoading(false);
    if (result.success) {
      Alert.alert('Kasir Berhasil Ditambahkan', `${name} sudah bisa login.\nEmail: ${email}\nPassword: ${password}`, [{ text: 'OK' }]);
      setName(''); setEmail(''); setPassword(''); setShowForm(false);
      loadOperators();
    }
  };

  const handleToggle = async (kasir: OperatorData) => {
    const newStatus = !kasir.isActive;
    Alert.alert('Konfirmasi', `Yakin ingin ${newStatus ? 'mengaktifkan' : 'menonaktifkan'} kasir ${kasir.name}?`, [
      { text: 'Batal', style: 'cancel' },
      { text: 'Ya', onPress: async () => { const ok = await toggleOperatorStatus(kasir.uid, newStatus); if (ok) loadOperators(); } },
    ]);
  };

  return (
    <KeyboardAvoidingView style={s.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>

      {/* ── HEADER ── */}
      <View style={s.header}>
        <View style={s.hDecor1} /><View style={s.hDecor2} />
        <TouchableOpacity style={s.backBtn} onPress={onBack}>
          <Ionicons name="arrow-back" size={20} color={C.white} />
        </TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={s.hTitle}>Kelola Kasir</Text>
          <Text style={s.hSub}>Daftar & atur akun kasir toko</Text>
        </View>
        <TouchableOpacity style={[s.addBtn, showForm && s.addBtnClose]} onPress={() => setShowForm(v => !v)}>
          <Ionicons name={showForm ? 'close' : 'add'} size={22} color={C.burgDeep} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="always">

        {/* ── FORM ── */}
        {showForm && (
          <View style={s.formCard}>
            <View style={s.formTitleRow}>
              <View style={s.formIconWrap}><Ionicons name="person-add-outline" size={18} color={C.burg} /></View>
              <Text style={s.formTitle}>Tambah Kasir Baru</Text>
            </View>

            {[
              { key:'name',     icon:'person-outline',      ph:'Nama kasir',              val:name,     set:setName,     type:undefined },
              { key:'email',    icon:'mail-outline',        ph:'Email kasir',             val:email,    set:setEmail,    type:'email-address' as any },
            ].map(f => (
              <View key={f.key} style={[s.inputRow, focused === f.key && s.inputFocus]}>
                <View style={s.inputIcon}><Ionicons name={f.icon as any} size={17} color={C.burg} /></View>
                <TextInput style={s.input} placeholder={f.ph} placeholderTextColor={C.textMuted}
                  value={f.val} onChangeText={f.set} keyboardType={f.type}
                  autoCapitalize={f.key === 'name' ? 'words' : 'none'}
                  onFocus={() => setFocused(f.key)} onBlur={() => setFocused(null)} editable={!loading} />
              </View>
            ))}

            <View style={[s.inputRow, focused === 'password' && s.inputFocus]}>
              <View style={s.inputIcon}><Ionicons name="lock-closed-outline" size={17} color={C.burg} /></View>
              <TextInput style={[s.input, { flex: 1 }]} placeholder="Password kasir (min 6 karakter)"
                placeholderTextColor={C.textMuted} value={password} onChangeText={setPassword}
                secureTextEntry={!showPass} autoCapitalize="none"
                onFocus={() => setFocused('password')} onBlur={() => setFocused(null)} editable={!loading} />
              <TouchableOpacity onPress={() => setShowPass(v => !v)} style={{ padding: 10 }}>
                <Ionicons name={showPass ? 'eye-off-outline' : 'eye-outline'} size={17} color={C.textMuted} />
              </TouchableOpacity>
            </View>

            <View style={s.infoBox}>
              <Ionicons name="information-circle-outline" size={15} color={C.burg} />
              <Text style={s.infoTxt}>Kasir langsung bisa login. Catat email & password untuk diberikan ke kasir.</Text>
            </View>

            <TouchableOpacity style={[s.submitBtn, loading && s.btnOff]} onPress={handleSubmit} disabled={loading} activeOpacity={0.85}>
              {loading ? <ActivityIndicator color={C.burgDeep} /> : (
                <><Ionicons name="person-add-outline" size={18} color={C.burgDeep} /><Text style={s.submitText}>Tambahkan Kasir</Text></>
              )}
            </TouchableOpacity>
          </View>
        )}

        {/* ── LIST HEADER ── */}
        <View style={s.listHeader}>
          <View style={s.listIconWrap}><Ionicons name="people-outline" size={18} color={C.burg} /></View>
          <Text style={s.sectionTitle}>Daftar Kasir</Text>
          <View style={s.countBadge}><Text style={s.countText}>{operators.length}</Text></View>
        </View>

        {loadingList ? (
          <View style={s.loadingBox}>
            <ActivityIndicator color={C.burg} />
            <Text style={s.loadingText}>Memuat data kasir...</Text>
          </View>
        ) : operators.length === 0 ? (
          <View style={s.emptyBox}>
            <Text style={s.emptyEmoji}>👥</Text>
            <Text style={s.emptyTitle}>Belum ada kasir terdaftar</Text>
            <Text style={s.emptySub}>Tap tombol + di atas untuk menambahkan kasir pertama</Text>
            <TouchableOpacity style={s.emptyBtn} onPress={() => setShowForm(true)}>
              <Ionicons name="add" size={16} color={C.white} />
              <Text style={s.emptyBtnText}>Tambah Kasir</Text>
            </TouchableOpacity>
          </View>
        ) : (
          operators.map((kasir) => (
            <View key={kasir.uid} style={s.kasirCard}>
              <View style={[s.kasirAvatar, { backgroundColor: kasir.isActive ? C.burgLight : '#f1f5f9' }]}>
                <Ionicons name="person" size={22} color={kasir.isActive ? C.burg : C.textMuted} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.kasirName}>{kasir.name}</Text>
                <Text style={s.kasirEmail}>{kasir.email}</Text>
                <View style={[s.statusBadge, { backgroundColor: kasir.isActive ? C.successBg : C.dangerBg }]}>
                  <View style={[s.statusDot, { backgroundColor: kasir.isActive ? C.success : C.danger }]} />
                  <Text style={[s.statusText, { color: kasir.isActive ? '#15803d' : '#b91c1c' }]}>
                    {kasir.isActive ? 'Aktif' : 'Nonaktif'}
                  </Text>
                </View>
              </View>
              <Switch
                value={kasir.isActive} onValueChange={() => handleToggle(kasir)}
                trackColor={{ false: '#fca5a5', true: C.burgLight }}
                thumbColor={kasir.isActive ? C.burg : '#ef4444'}
              />
            </View>
          ))
        )}
        <View style={{ height: 32 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  root:  { flex: 1, backgroundColor: C.cream },

  header: {
    backgroundColor: C.burgDeep,
    paddingTop: 52, paddingBottom: 22, paddingHorizontal: 20,
    flexDirection: 'row', alignItems: 'center', overflow: 'hidden',
  },
  hDecor1: { position:'absolute', width:180, height:180, borderRadius:90, backgroundColor: C.glassLight, top:-70, right:-50 },
  hDecor2: { position:'absolute', width:100, height:100, borderRadius:50, backgroundColor:'rgba(201,151,58,0.1)', bottom:-30, left:30 },
  backBtn: { width:38, height:38, borderRadius:R.full, backgroundColor: C.glassLight, alignItems:'center', justifyContent:'center' },
  hTitle:  { color: C.white, fontSize: 18, fontWeight: '800' },
  hSub:    { color: 'rgba(255,255,255,0.6)', fontSize: 12, marginTop: 2 },
  addBtn:  { width:38, height:38, borderRadius:R.full, backgroundColor: C.gold, alignItems:'center', justifyContent:'center' },
  addBtnClose: { backgroundColor:'rgba(255,255,255,0.2)' },

  scroll: { padding: 16, paddingBottom: 48 },

  formCard: {
    backgroundColor: C.white, borderRadius: R.lg,
    padding: 20, marginBottom: 20,
    shadowColor: C.burg, shadowOffset:{width:0,height:4}, shadowOpacity:0.1, shadowRadius:12, elevation:5,
    borderWidth: 1, borderColor: C.border,
  },
  formTitleRow: { flexDirection:'row', alignItems:'center', gap:10, marginBottom:18 },
  formIconWrap: { width:34, height:34, borderRadius:R.sm, backgroundColor: C.burgLight, alignItems:'center', justifyContent:'center' },
  formTitle:    { fontSize:16, fontWeight:'800', color: C.textDark },

  inputRow: {
    flexDirection:'row', alignItems:'center',
    backgroundColor: C.burgLight, borderRadius: R.md,
    borderWidth:1.5, borderColor:'transparent', marginBottom:12,
  },
  inputFocus: { borderColor: C.burg, backgroundColor: C.white },
  inputIcon:  { paddingLeft:14, paddingRight:8 },
  input:      { flex:1, paddingVertical:13, paddingRight:10, fontSize:14, color: C.textDark },

  infoBox: { flexDirection:'row', alignItems:'flex-start', gap:8, backgroundColor: C.burgLight, borderRadius:R.sm+2, padding:12, marginBottom:16 },
  infoTxt: { flex:1, fontSize:12, color: C.burg, lineHeight:18 },

  submitBtn: {
    flexDirection:'row', alignItems:'center', justifyContent:'center', gap:8,
    backgroundColor: C.gold, borderRadius: R.md, paddingVertical:15,
    shadowColor: C.gold, shadowOffset:{width:0,height:6}, shadowOpacity:0.3, shadowRadius:12, elevation:6,
  },
  btnOff:     { opacity:0.6, shadowOpacity:0, elevation:0 },
  submitText: { color: C.burgDeep, fontSize:15, fontWeight:'800' },

  listHeader: { flexDirection:'row', alignItems:'center', gap:10, marginBottom:14 },
  listIconWrap:{ width:34, height:34, borderRadius:R.sm, backgroundColor: C.burgLight, alignItems:'center', justifyContent:'center' },
  sectionTitle:{ fontSize:16, fontWeight:'800', color: C.textDark, flex:1 },
  countBadge:  { backgroundColor: C.burg, borderRadius:R.full, paddingHorizontal:10, paddingVertical:3 },
  countText:   { color: C.white, fontSize:12, fontWeight:'800' },

  loadingBox:  { alignItems:'center', paddingVertical:40, gap:12 },
  loadingText: { color: C.textMuted, fontSize:14 },

  emptyBox:    { alignItems:'center', backgroundColor: C.white, borderRadius: R.lg, paddingVertical:40, paddingHorizontal:24, borderWidth:1, borderColor: C.border },
  emptyEmoji:  { fontSize:48, marginBottom:12 },
  emptyTitle:  { fontSize:16, fontWeight:'800', color: C.textMuted, marginBottom:6 },
  emptySub:    { fontSize:13, color: C.textMuted, textAlign:'center', lineHeight:18, marginBottom:20 },
  emptyBtn:    { flexDirection:'row', alignItems:'center', gap:6, backgroundColor: C.burg, paddingHorizontal:20, paddingVertical:11, borderRadius: R.md },
  emptyBtnText:{ color: C.white, fontWeight:'700', fontSize:14 },

  kasirCard: {
    backgroundColor: C.white, borderRadius: R.md,
    padding:16, flexDirection:'row', alignItems:'center', gap:12,
    marginBottom:10, borderWidth:1, borderColor: C.border,
    shadowColor: C.burg, shadowOffset:{width:0,height:2}, shadowOpacity:0.07, shadowRadius:6, elevation:2,
  },
  kasirAvatar: { width:48, height:48, borderRadius:R.md, alignItems:'center', justifyContent:'center' },
  kasirName:   { fontSize:15, fontWeight:'700', color: C.textDark, marginBottom:2 },
  kasirEmail:  { fontSize:12, color: C.textMuted, marginBottom:6 },
  statusBadge: { flexDirection:'row', alignItems:'center', paddingHorizontal:8, paddingVertical:3, borderRadius:R.full, alignSelf:'flex-start', gap:5 },
  statusDot:   { width:6, height:6, borderRadius:3 },
  statusText:  { fontSize:11, fontWeight:'700' },
});
