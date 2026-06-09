// theme.ts — Velvet Crumbs Patisserie
// Satu sumber kebenaran untuk seluruh warna & style aplikasi

export const C = {
  // ── Primary Burgundy ──────────────────────────────────────
  burgDeep:     '#4A0E20',   // darkest — status bar, deep header
  burg:         '#6B1530',   // primary brand
  burgMid:      '#8B1E40',   // mid tone
  burgLight:    '#F5E8ED',   // input bg, surface tint
  burgLighter:  '#FDF0F4',   // page bg tint

  // ── Gold Accent ───────────────────────────────────────────
  gold:         '#C9973A',   // CTA buttons, highlights
  goldLight:    '#F5E6C0',   // badge bg, soft accent
  goldDark:     '#A87A28',   // pressed gold

  // ── Neutrals ──────────────────────────────────────────────
  cream:        '#FBF6F0',   // page background
  white:        '#FFFFFF',
  textDark:     '#250A14',   // primary text
  textBody:     '#4A2535',   // body text
  textMuted:    '#9B7080',   // placeholder, secondary
  border:       'rgba(107,21,48,0.12)',
  borderMid:    'rgba(107,21,48,0.22)',

  // ── Semantic ──────────────────────────────────────────────
  success:      '#16a34a',
  successBg:    '#dcfce7',
  danger:       '#DC2626',
  dangerBg:     '#FEF2F2',
  dangerBorder: '#FECACA',
  info:         '#0369a1',
  infoBg:       '#e0f2fe',

  // ── Overlay / misc ────────────────────────────────────────
  overlay:      'rgba(74,14,32,0.55)',
  glassLight:   'rgba(255,255,255,0.12)',
  glassBorder:  'rgba(255,255,255,0.18)',
};

export const R = {
  xs: 8, sm: 12, md: 16, lg: 20, xl: 28, full: 999,
};

export const formatRupiah = (n: number) => 'Rp ' + n.toLocaleString('id-ID');
