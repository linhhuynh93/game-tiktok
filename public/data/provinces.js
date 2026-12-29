// 34 tỉnh thành Việt Nam (theo địa giới từ 01/07/2025). `old` = tên trước sáp nhập, comment tên cũ vẫn được nhận.
// `ab` = viết tắt, chỉ nhận khi comment đúng y hệt.
const P = (code, name, flag, old = [], ab = []) => ({ code, name, flag, old, ab });
export const PROVINCES = [
  P('HN', 'Hà Nội', '🍜', [], ['hn']),
  P('HCM', 'TP.HCM', '🌆', ['Bình Dương', 'Bà Rịa Vũng Tàu', 'Vũng Tàu', 'Bà Rịa'], ['hcm', 'tphcm', 'sg']),
  P('HP', 'Hải Phòng', '🦀', ['Hải Dương'], ['hp']),
  P('DNA', 'Đà Nẵng', '🐉', ['Quảng Nam', 'Hội An'], ['dn']),
  P('HUE', 'Huế', '🏯', ['Thừa Thiên Huế'], []),
  P('CT', 'Cần Thơ', '🛶', ['Sóc Trăng', 'Hậu Giang'], ['ct']),
  P('CB', 'Cao Bằng', '🏞️', [], ['cb']),
  P('LS', 'Lạng Sơn', '🌸', [], ['ls']),
  P('QNI', 'Quảng Ninh', '🚢', ['Hạ Long'], ['qn']),
  P('LCH', 'Lai Châu', '⛰️'),
  P('DB', 'Điện Biên', '🎖️', [], ['db']),
  P('SL', 'Sơn La', '🐄', [], ['sl']),
  P('TH', 'Thanh Hóa', '🥁', [], ['th']),
  P('NA', 'Nghệ An', '🪷', [], ['na']),
  P('HT', 'Hà Tĩnh', '🍊', [], ['ht']),
  P('TQ', 'Tuyên Quang', '🏮', ['Hà Giang'], ['tq']),
  P('LCA', 'Lào Cai', '🏔️', ['Yên Bái', 'Sa Pa', 'Sapa']),
  P('TN', 'Thái Nguyên', '🍵', ['Bắc Kạn', 'Bắc Cạn'], ['tn']),
  P('PT', 'Phú Thọ', '🌴', ['Vĩnh Phúc', 'Hòa Bình'], ['pt']),
  P('BN', 'Bắc Ninh', '🎶', ['Bắc Giang'], ['bn']),
  P('HY', 'Hưng Yên', '🍯', ['Thái Bình'], ['hy']),
  P('NB', 'Ninh Bình', '🚣', ['Hà Nam', 'Nam Định'], ['nb']),
  P('QT', 'Quảng Trị', '🕊️', ['Quảng Bình'], ['qt']),
  P('QNG', 'Quảng Ngãi', '🧄', ['Kon Tum'], []),
  P('GL', 'Gia Lai', '🌋', ['Bình Định', 'Quy Nhơn'], ['gl']),
  P('KH', 'Khánh Hòa', '🏖️', ['Ninh Thuận', 'Nha Trang'], ['kh']),
  P('LD', 'Lâm Đồng', '🍓', ['Đắk Nông', 'Đắc Nông', 'Bình Thuận', 'Đà Lạt'], ['ld']),
  P('DL', 'Đắk Lắk', '☕', ['Đắc Lắc', 'Phú Yên', 'Daklak'], ['dl']),
  P('DNI', 'Đồng Nai', '🌳', ['Bình Phước'], []),
  P('TNI', 'Tây Ninh', '🌶️', ['Long An'], []),
  P('VL', 'Vĩnh Long', '🥥', ['Bến Tre', 'Trà Vinh'], ['vl']),
  P('DT', 'Đồng Tháp', '🌻', ['Tiền Giang'], ['dt']),
  P('AG', 'An Giang', '🌾', ['Kiên Giang', 'Phú Quốc'], ['ag']),
  P('CM', 'Cà Mau', '🦐', ['Bạc Liêu'], ['cm']),
];
PROVINCES.find((p) => p.code === 'HCM').old.push('Sài Gòn', 'Hồ Chí Minh', 'Thành phố Hồ Chí Minh');

const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
// tên dài xét trước để không nhận nhầm
const NAMES = PROVINCES.flatMap((p) => [p.name, ...p.old].map((n) => ({ p, n, k: norm(n) }))).sort((a, b) => b.k.length - a.k.length);

// Tìm tỉnh trong comment: "Nam Định cố lên", "mình ở huế", "hn"... -> { p, said } hoặc null
export function findProvince(text) {
  const t = norm(text);
  if (!t) return null;
  const ab = PROVINCES.find((p) => p.ab.includes(t));
  if (ab) return { p: ab, said: ab.name };
  const hit = NAMES.find((x) => ` ${t} `.includes(` ${x.k} `));
  return hit ? { p: hit.p, said: hit.n } : null;
}
