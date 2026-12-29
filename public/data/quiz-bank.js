// Ngân hàng câu hỏi Đố vui = quiz.json (viết tay) + các nhóm tạo từ bảng dữ liệu bên dưới.
// Mỗi câu: { q, a:[đáp án đúng, 3 sai], cat, l: 1 dễ / 2 vừa / 3 khó, pic?: emoji lớn, x?: giải thích ngắn, k: khoá để nhớ câu đã hỏi }
import { PROVINCES } from '/data/provinces.js';

const rnd = (n) => Math.floor(Math.random() * n);
const shuffle = (a) => a.map((x) => [Math.random(), x]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
const table = (s) => s.trim().split('\n').map((l) => l.trim().split('|'));
// 3 đáp án sai lấy từ cùng nhóm, không trùng nhau và không trùng đáp án đúng
const others = (list, right) => shuffle([...new Set(list)].filter((x) => x !== right)).slice(0, 3);
const flag = (cc) => String.fromCodePoint(...[...cc].map((c) => 0x1f1a5 + c.charCodeAt(0)));

// mã|nước|thủ đô ('' = không hỏi)|châu lục|độ khó
const COUNTRIES = table(`
JP|Nhật Bản|Tokyo|Châu Á|1
KR|Hàn Quốc|Seoul|Châu Á|1
CN|Trung Quốc|Bắc Kinh|Châu Á|1
TH|Thái Lan|Bangkok|Châu Á|1
LA|Lào|Viêng Chăn|Châu Á|1
KH|Campuchia|Phnôm Pênh|Châu Á|1
MY|Malaysia|Kuala Lumpur|Châu Á|2
SG|Singapore||Châu Á|1
PH|Philippines|Manila|Châu Á|2
ID|Indonesia||Châu Á|2
MM|Myanmar|Naypyidaw|Châu Á|3
BN|Brunei|Bandar Seri Begawan|Châu Á|3
TL|Đông Timor|Dili|Châu Á|3
IN|Ấn Độ|New Delhi|Châu Á|1
PK|Pakistan|Islamabad|Châu Á|3
BD|Bangladesh|Dhaka|Châu Á|3
NP|Nepal|Kathmandu|Châu Á|3
BT|Bhutan|Thimphu|Châu Á|3
MN|Mông Cổ|Ulaanbaatar|Châu Á|2
KZ|Kazakhstan|Astana|Châu Á|3
UZ|Uzbekistan|Tashkent|Châu Á|3
SA|Ả Rập Xê Út|Riyadh|Châu Á|2
AE|UAE|Abu Dhabi|Châu Á|3
QA|Qatar|Doha|Châu Á|2
KW|Kuwait|Kuwait City|Châu Á|3
IR|Iran|Tehran|Châu Á|3
IQ|Iraq|Baghdad|Châu Á|3
JO|Jordan|Amman|Châu Á|3
LB|Li Băng|Beirut|Châu Á|3
GB|Vương quốc Anh|London|Châu Âu|1
FR|Pháp|Paris|Châu Âu|1
DE|Đức|Berlin|Châu Âu|1
IT|Ý|Rome|Châu Âu|1
ES|Tây Ban Nha|Madrid|Châu Âu|1
PT|Bồ Đào Nha|Lisbon|Châu Âu|2
NL|Hà Lan|Amsterdam|Châu Âu|2
BE|Bỉ|Brussels|Châu Âu|2
CH|Thuỵ Sĩ|Bern|Châu Âu|2
AT|Áo|Vienna|Châu Âu|2
SE|Thuỵ Điển|Stockholm|Châu Âu|2
NO|Na Uy|Oslo|Châu Âu|2
DK|Đan Mạch|Copenhagen|Châu Âu|2
FI|Phần Lan|Helsinki|Châu Âu|2
IS|Iceland|Reykjavik|Châu Âu|3
IE|Ireland|Dublin|Châu Âu|3
PL|Ba Lan|Warszawa|Châu Âu|2
CZ|Séc|Praha|Châu Âu|2
HU|Hungary|Budapest|Châu Âu|3
RO|Romania|Bucharest|Châu Âu|3
BG|Bulgaria|Sofia|Châu Âu|3
GR|Hy Lạp|Athens|Châu Âu|2
HR|Croatia|Zagreb|Châu Âu|3
RS|Serbia|Belgrade|Châu Âu|3
UA|Ukraina|Kyiv|Châu Âu|2
RU|Nga|Moskva|Châu Âu|1
EE|Estonia|Tallinn|Châu Âu|3
LV|Latvia|Riga|Châu Âu|3
LT|Litva|Vilnius|Châu Âu|3
AL|Albania|Tirana|Châu Âu|3
MT|Malta|Valletta|Châu Âu|3
US|Mỹ|Washington D.C.|Châu Mỹ|1
CA|Canada|Ottawa|Châu Mỹ|2
MX|Mexico|Mexico City|Châu Mỹ|2
CU|Cuba|La Habana|Châu Mỹ|2
JM|Jamaica|Kingston|Châu Mỹ|3
PA|Panama|Panama City|Châu Mỹ|3
CR|Costa Rica|San José|Châu Mỹ|3
GT|Guatemala|Guatemala City|Châu Mỹ|3
BR|Brazil|Brasília|Châu Mỹ|2
AR|Argentina|Buenos Aires|Châu Mỹ|2
CL|Chile|Santiago|Châu Mỹ|2
PE|Peru|Lima|Châu Mỹ|3
CO|Colombia|Bogotá|Châu Mỹ|3
VE|Venezuela|Caracas|Châu Mỹ|3
UY|Uruguay|Montevideo|Châu Mỹ|3
PY|Paraguay|Asunción|Châu Mỹ|3
EG|Ai Cập|Cairo|Châu Phi|2
MA|Maroc|Rabat|Châu Phi|3
DZ|Algeria|Algiers|Châu Phi|3
TN|Tunisia|Tunis|Châu Phi|3
KE|Kenya|Nairobi|Châu Phi|3
ET|Ethiopia|Addis Ababa|Châu Phi|3
NG|Nigeria|Abuja|Châu Phi|3
GH|Ghana|Accra|Châu Phi|3
SN|Senegal|Dakar|Châu Phi|3
CM|Cameroon|Yaoundé|Châu Phi|3
AO|Angola|Luanda|Châu Phi|3
MZ|Mozambique|Maputo|Châu Phi|3
MG|Madagascar|Antananarivo|Châu Phi|3
ZA|Nam Phi||Châu Phi|2
UG|Uganda|Kampala|Châu Phi|3
RW|Rwanda|Kigali|Châu Phi|3
ZW|Zimbabwe|Harare|Châu Phi|3
AU|Úc|Canberra|Châu Đại Dương|2
NZ|New Zealand|Wellington|Châu Đại Dương|2
FJ|Fiji|Suva|Châu Đại Dương|3
PG|Papua New Guinea|Port Moresby|Châu Đại Dương|3
`);

// biển số xe theo tỉnh thành trước sáp nhập 2025
const PLATES = '11 Cao Bằng,12 Lạng Sơn,14 Quảng Ninh,15 Hải Phòng,17 Thái Bình,18 Nam Định,19 Phú Thọ,20 Thái Nguyên,21 Yên Bái,22 Tuyên Quang,23 Hà Giang,24 Lào Cai,25 Lai Châu,26 Sơn La,27 Điện Biên,28 Hòa Bình,29 Hà Nội,34 Hải Dương,35 Ninh Bình,36 Thanh Hóa,37 Nghệ An,38 Hà Tĩnh,43 Đà Nẵng,47 Đắk Lắk,48 Đắk Nông,49 Lâm Đồng,59 TP.HCM,60 Đồng Nai,61 Bình Dương,62 Long An,63 Tiền Giang,64 Vĩnh Long,65 Cần Thơ,66 Đồng Tháp,67 An Giang,68 Kiên Giang,69 Cà Mau,70 Tây Ninh,71 Bến Tre,72 Bà Rịa - Vũng Tàu,73 Quảng Bình,74 Quảng Trị,75 Huế,76 Quảng Ngãi,77 Bình Định,78 Phú Yên,79 Khánh Hòa,81 Gia Lai,82 Kon Tum,83 Sóc Trăng,84 Trà Vinh,85 Ninh Thuận,86 Bình Thuận,88 Vĩnh Phúc,89 Hưng Yên,90 Hà Nam,92 Quảng Nam,93 Bình Phước,94 Bạc Liêu,95 Hậu Giang,97 Bắc Kạn,98 Bắc Giang,99 Bắc Ninh'
  .split(',').map((s) => [s.slice(0, 2), s.slice(3)]);

// từ tiếng Anh|nghĩa|emoji, mỗi dòng một chủ đề (đáp án sai lấy trong cùng chủ đề)
const WORDS = `
cat|con mèo|🐱;dog|con chó|🐶;horse|con ngựa|🐴;cow|con bò|🐮;pig|con lợn|🐷;tiger|con hổ|🐯;lion|sư tử|🦁;bear|con gấu|🐻;monkey|con khỉ|🐵;rabbit|con thỏ|🐰;fox|con cáo|🦊;elephant|con voi|🐘;mouse|con chuột|🐭;sheep|con cừu|🐑;goat|con dê|🐐;deer|con hươu|🦌;camel|lạc đà|🐫;giraffe|hươu cao cổ|🦒;zebra|ngựa vằn|🦓;squirrel|con sóc|🐿️;hedgehog|con nhím|🦔;wolf|con sói|🐺
chicken|con gà|🐔;duck|con vịt|🦆;owl|con cú|🦉;eagle|đại bàng|🦅;parrot|con vẹt|🦜;peacock|con công|🦚;swan|thiên nga|🦢;penguin|chim cánh cụt|🐧;bat|con dơi|🦇
fish|con cá|🐟;shark|cá mập|🦈;whale|cá voi|🐳;dolphin|cá heo|🐬;octopus|bạch tuộc|🐙;crab|con cua|🦀;shrimp|con tôm|🦐;turtle|con rùa|🐢;crocodile|cá sấu|🐊;frog|con ếch|🐸;snake|con rắn|🐍;snail|ốc sên|🐌
bee|con ong|🐝;ant|con kiến|🐜;spider|con nhện|🕷️;mosquito|con muỗi|🦟;ladybug|con bọ rùa|🐞;cricket|con dế|🦗
orange|quả cam|🍊;banana|quả chuối|🍌;grape|quả nho|🍇;watermelon|dưa hấu|🍉;strawberry|dâu tây|🍓;mango|quả xoài|🥭;coconut|quả dừa|🥥;peach|quả đào|🍑;pear|quả lê|🍐;cherry|quả anh đào|🍒;lemon|quả chanh vàng|🍋;avocado|quả bơ|🥑;kiwi|quả kiwi|🥝
carrot|cà rốt|🥕;corn|quả ngô|🌽;tomato|cà chua|🍅;potato|khoai tây|🥔;onion|hành tây|🧅;garlic|tỏi|🧄;cucumber|dưa chuột|🥒;eggplant|cà tím|🍆;mushroom|nấm|🍄;pumpkin|bí ngô|🎃;broccoli|bông cải xanh|🥦;chili|quả ớt|🌶️
rice|cơm|🍚;bread|bánh mì|🍞;egg|quả trứng|🥚;cheese|phô mai|🧀;milk|sữa|🥛;honey|mật ong|🍯;salt|muối|🧂;noodles|mì sợi|🍜;cookie|bánh quy|🍪;candy|kẹo|🍬;ice cream|kem|🍦;tea|trà|🍵;coffee|cà phê|☕
car|ô tô|🚗;bicycle|xe đạp|🚲;motorbike|xe máy|🏍️;train|tàu hoả|🚆;airplane|máy bay|✈️;ship|tàu thuỷ|🚢;bus|xe buýt|🚌;truck|xe tải|🚚;ambulance|xe cứu thương|🚑;fire truck|xe cứu hoả|🚒;helicopter|trực thăng|🚁;rocket|tên lửa|🚀
sun|mặt trời|☀️;moon|mặt trăng|🌙;star|ngôi sao|⭐;cloud|đám mây|☁️;rainbow|cầu vồng|🌈;snow|tuyết|❄️;fire|lửa|🔥;umbrella|cái ô|☂️;mountain|ngọn núi|⛰️;island|hòn đảo|🏝️;volcano|núi lửa|🌋;tree|cái cây|🌳;leaf|chiếc lá|🍃;sunflower|hoa hướng dương|🌻
book|quyển sách|📖;pencil|bút chì|✏️;scissors|cái kéo|✂️;clock|đồng hồ treo tường|🕰️;key|chìa khoá|🔑;door|cánh cửa|🚪;chair|cái ghế|🪑;bed|cái giường|🛏️;mirror|cái gương|🪞;lamp|cái đèn|💡;bell|cái chuông|🔔;hammer|cái búa|🔨;ladder|cái thang|🪜;broom|cái chổi|🧹;knife|con dao bếp|🔪;spoon|cái thìa|🥄;bathtub|bồn tắm|🛁
shirt|áo sơ mi|👔;dress|váy liền|👗;shoe|giày|👟;hat|cái mũ|👒;glasses|mắt kính|👓;ring|chiếc nhẫn|💍;socks|đôi tất|🧦;gloves|găng tay|🧤;scarf|khăn quàng|🧣;crown|vương miện|👑
eye|con mắt|👁️;ear|cái tai|👂;nose|cái mũi|👃;tooth|cái răng|🦷;hand|bàn tay|✋;foot|bàn chân|🦶;brain|bộ não|🧠;bone|khúc xương|🦴;tongue|cái lưỡi|👅
teacher|giáo viên|;farmer|nông dân|;nurse|y tá|;engineer|kỹ sư|;pilot|phi công|;singer|ca sĩ|;police officer|cảnh sát|;firefighter|lính cứu hoả|;chef|đầu bếp|;lawyer|luật sư|;artist|hoạ sĩ|;journalist|nhà báo|
happy|vui vẻ|;sad|buồn|;angry|tức giận|;tired|mệt mỏi|;hungry|đói bụng|;thirsty|khát nước|;scared|sợ hãi|;brave|dũng cảm|;lazy|lười biếng|;clever|thông minh|;shy|nhút nhát|
red|màu đỏ|;green|màu xanh lá|;yellow|màu vàng|;purple|màu tím|;pink|màu hồng|;brown|màu nâu|;black|màu đen|;white|màu trắng|;grey|màu xám|
run|chạy|;swim|bơi|;sleep|ngủ|;eat|ăn|;write|viết|;read|đọc|;sing|hát|;dance|nhảy múa|;cook|nấu ăn|;laugh|cười|;cry|khóc|;buy|mua|;sell|bán|;forget|quên|;remember|nhớ|
kitchen|nhà bếp|;bedroom|phòng ngủ|;hospital|bệnh viện|;airport|sân bay|;market|chợ|;beach|bãi biển|;bridge|cây cầu|;farm|nông trại|;bakery|tiệm bánh|;museum|bảo tàng|;pharmacy|hiệu thuốc|
`.trim().split('\n').map((l) => l.split(';').map((w) => w.split('|')));

const CHEM = 'Ag|Bạc,Fe|Sắt,Cu|Đồng,Al|Nhôm,Zn|Kẽm,Pb|Chì,Sn|Thiếc,Hg|Thuỷ ngân,Na|Natri,K|Kali,Ca|Canxi,Mg|Magie,H|Hydro,O|Oxy,N|Nitơ,C|Carbon,S|Lưu huỳnh,P|Phốt pho,Cl|Clo,I|I-ốt,He|Heli,Ne|Neon,Si|Silic,Ni|Niken,Pt|Bạch kim,U|Urani'.split(',').map((s) => s.split('|'));
const MONEY = 'Trung Quốc|Nhân dân tệ,Ấn Độ|Rupee Ấn Độ,Lào|Kíp,Campuchia|Riel,Malaysia|Ringgit,Indonesia|Rupiah,Philippines|Peso Philippines,Vương quốc Anh|Bảng Anh,Mỹ|Đô la Mỹ,Nga|Rúp,Thuỵ Sĩ|Franc Thuỵ Sĩ,Brazil|Real,Thổ Nhĩ Kỳ|Lira,Myanmar|Kyat,Mông Cổ|Tugrik,Ba Lan|Zloty,Nam Phi|Rand,Kuwait|Dinar Kuwait,Bangladesh|Taka'.split(',').map((s) => s.split('|'));
const ZODIAC = ['Chuột', 'Trâu', 'Hổ', 'Mèo', 'Rồng', 'Rắn', 'Ngựa', 'Dê', 'Khỉ', 'Gà', 'Chó', 'Lợn'];
const ZICON = ['🐭', '🐃', '🐯', '🐱', '🐲', '🐍', '🐴', '🐐', '🐵', '🐔', '🐶', '🐷'];
const cap = (s) => s[0].toUpperCase() + s.slice(1);

export function buildBank(hand) {
  const out = hand.map((o) => ({ ...o, k: 'h:' + o.q }));
  const add = (k, cat, l, q, right, pool, extra = {}) => out.push({ k, cat, l, q, a: [right, ...others(pool, right)], ...extra });

  for (const [cc, name, city, cont, lv] of COUNTRIES) {
    const l = Number(lv);
    const near = COUNTRIES.filter((c) => c[3] === cont).length > 5 ? COUNTRIES.filter((c) => c[3] === cont) : COUNTRIES;
    add('f:' + cc, 'Quốc kỳ', l, 'Đây là quốc kỳ của nước nào?', name, near.map((c) => c[1]), { pic: flag(cc) });
    if (city) {
      if (city.includes(name)) continue; // tên thủ đô lộ đáp án
      const x = `${city} là thủ đô của ${name}`;
      add('c:' + cc, 'Thủ đô', l, `Thủ đô của ${name} là thành phố nào?`, city, near.map((c) => c[2]).filter(Boolean), { x });
      add('r:' + cc, 'Thủ đô', Math.min(3, l + 1), `${city} là thủ đô của nước nào?`, name, near.map((c) => c[1]), { x });
    }
    if (!['RU', 'KZ', 'EG'].includes(cc)) add('t:' + cc, 'Địa lý', l, `${name} nằm ở châu lục nào?`, cont, COUNTRIES.map((c) => c[3]), { pic: flag(cc) });
  }
  for (const [no, name] of PLATES) {
    add('p:' + no, 'Biển số xe', 2, `Biển số xe ${no} là của nơi nào (theo tên cũ)?`, name, PLATES.map((p) => p[1]), { pic: '🚗' });
    if (!['15', '29', '59', '60'].includes(no)) add('n:' + no, 'Biển số xe', 3, `Xe của ${name} (tên cũ) mang biển số bao nhiêu?`, no, PLATES.map((p) => p[0]), { pic: '🚗' });
  }
  const OLD = 'Hải Dương,Quảng Nam,Sóc Trăng,Hậu Giang,Hà Giang,Yên Bái,Bắc Kạn,Vĩnh Phúc,Hòa Bình,Bắc Giang,Thái Bình,Hà Nam,Nam Định,Quảng Bình,Kon Tum,Bình Định,Ninh Thuận,Đắk Nông,Bình Thuận,Phú Yên,Bình Phước,Long An,Bến Tre,Trà Vinh,Tiền Giang,Kiên Giang,Bạc Liêu,Bình Dương,Bà Rịa Vũng Tàu'.split(',');
  for (const o of OLD) {
    const p = PROVINCES.find((v) => v.old.includes(o));
    if (p) add('m:' + o, 'Tỉnh thành', 2, `Sau sáp nhập 2025, ${o} nay thuộc tỉnh/thành nào?`, p.name, PROVINCES.map((v) => v.name), { x: `${o} nay thuộc ${p.name}` });
  }
  for (let y = 1950; y <= 2030; y++) {
    const i = (y - 4) % 12;
    add('z:' + y, '12 con giáp', 2, `Năm ${y} âm lịch là năm con gì?`, ZODIAC[i], ZODIAC, { x: `${y} là năm con ${ZODIAC[i]} ${ZICON[i]}` });
  }
  for (const group of WORDS) for (const [en, vi, pic] of group) {
    const l = en.length > 8 ? 3 : 2;
    add('e:' + en, 'Tiếng Anh', l, `"${cap(vi)}" tiếng Anh là gì?`, cap(en), group.map((w) => cap(w[0])), { ...(pic ? { pic } : {}), x: `${cap(en)} = ${vi}` });
    add('v:' + en, 'Tiếng Anh', l, `"${cap(en)}" nghĩa là gì?`, cap(vi), group.map((w) => cap(w[1])), { x: `${cap(en)} = ${vi}` });
  }
  for (const [s, n] of CHEM) {
    add('s:' + s, 'Hoá học', 3, `Ký hiệu hoá học "${s}" là nguyên tố nào?`, n, CHEM.map((c) => c[1]), { pic: '🧪' });
    add('y:' + s, 'Hoá học', 3, `${n} có ký hiệu hoá học là gì?`, s, CHEM.map((c) => c[0]), { pic: '🧪' });
  }
  for (const [c, m] of MONEY) add('d:' + c, 'Tiền tệ', 3, `Đơn vị tiền của ${c} là gì?`, m, MONEY.map((v) => v[1]), { pic: '💵' });
  const had = new Set(); // bỏ câu trùng chữ (trừ câu có hình vì chữ giống nhưng hình khác)
  return out.filter((o) => { const key = o.q + (o.pic || ''); if (had.has(o.q) || had.has(key)) return false; had.add(o.pic ? key : o.q); return true; });
}

// Tính nhẩm: gần như vô hạn, dùng xen kẽ và làm "van an toàn" khi các nhóm khác đã hỏi hết
export function mathQuestion() {
  const kind = rnd(6);
  let q, r, l = 2, x;
  if (kind === 0) { const a = 11 + rnd(80), b = 11 + rnd(80); q = `${a} + ${b} = ?`; r = a + b; l = 1; }
  else if (kind === 1) { const a = 50 + rnd(50), b = 11 + rnd(38); q = `${a} − ${b} = ?`; r = a - b; l = 1; }
  else if (kind === 2) { const a = 6 + rnd(14), b = 3 + rnd(7); q = `${a} × ${b} = ?`; r = a * b; }
  else if (kind === 3) { const b = 3 + rnd(7), c = 6 + rnd(15); q = `${b * c} : ${b} = ?`; r = c; }
  else if (kind === 4) { const a = 2 + rnd(19), b = 2 + rnd(8), c = 2 + rnd(8); q = `${a} + ${b} × ${c} = ?`; r = a + b * c; l = 3; x = 'Nhân trước, cộng sau!'; }
  else { const a = 1 + rnd(20), d = 2 + rnd(11); q = `Số tiếp theo: ${[0, 1, 2, 3].map((i) => a + d * i).join(', ')}, ...?`; r = a + d * 4; l = 2; x = `Mỗi số cách nhau ${d} đơn vị`; }
  const wrong = new Set();
  while (wrong.size < 3) { const w = r + pickDelta(); if (w > 0 && w !== r) wrong.add(w); }
  return { k: 'a:' + q, q, a: [r, ...wrong].map(String), cat: 'Tính nhanh', l, pic: '🧮', ...(x ? { x } : {}) };
}
const pickDelta = () => (rnd(2) ? 1 : -1) * [1, 2, 3, 5, 10, 10][rnd(6)];

// Chọn câu sao cho không lặp: `seen` = { khoá: phút } được lưu lại, nên tải lại màn hình hay khởi động lại app vẫn nhớ.
// Ưu tiên câu chưa từng hỏi -> hết thì lấy câu hỏi lâu nhất (cách ít nhất REST giờ) -> vẫn không có thì ra câu tính nhẩm mới.
export const REST = 20;
// gen: hàm tạo câu vô hạn (null = không có, khi hết câu mới thì lấy lại câu hỏi lâu nhất) · genRate: tỉ lệ xen kẽ
export function pickQuestion(bank, seen, recent, level, { now = Date.now(), gen = mathQuestion, genRate = 0.08 } = {}) {
  const min = Math.floor(now / 60000);
  const math = () => { for (let i = 0; i < 300; i++) { const m = gen(); if (!(m.k in seen)) return m; } return gen(); };
  const cats = recent.slice(-3).map((r) => r.cat); const facts = recent.map((r) => r.k.slice(2));
  let o = null;
  if (gen && Math.random() < genRate && !cats.includes('Tính nhanh')) o = math();
  if (!o) {
    let pool = bank.filter((b) => !(b.k in seen));
    if (!pool.length) pool = bank.filter((b) => min - seen[b.k] > REST * 60).sort((a, b) => seen[a.k] - seen[b.k]).slice(0, 150);
    const tries = [(b) => b.l === level && !cats.includes(b.cat) && !facts.includes(b.k.slice(2)), (b) => !cats.includes(b.cat) && !facts.includes(b.k.slice(2)), (b) => !facts.includes(b.k.slice(2)), () => true];
    for (const ok of tries) { const c = pool.filter(ok); if (c.length) { o = c[rnd(c.length)]; break; } }
  }
  if (!o) o = gen ? math() : bank.slice().sort((a, b) => (seen[a.k] || 0) - (seen[b.k] || 0))[rnd(Math.min(30, bank.length))];
  seen[o.k] = min;
  for (const k in seen) if (k[0] === 'a' && min - seen[k] > REST * 60) delete seen[k];
  recent.push(o); if (recent.length > 60) recent.shift();
  const order = shuffle([0, 1, 2, 3]); // đáp án đúng nằm ở vị trí ngẫu nhiên
  return { ...o, a: order.map((i) => o.a[i]), c: order.indexOf(0) };
}
