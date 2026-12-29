// Giáo trình LỚP HỌC TIẾNG ANH: 6 chặng, mỗi chặng 12 bài, từ vỡ lòng đến nâng cao.
// Mỗi bài:
//   # biểu tượng|tên bài|tên tiếng Anh|bối cảnh (class cafe home street shop office airport nature party)
//   g mẫu câu|giải thích ngắn
//   p câu tiếng Anh, từ khoá đặt trong *sao*|nghĩa            (5 câu)
//   A / B lời thoại|nghĩa                                      (4 câu, A giọng nữ, B giọng nam)
//   h câu đố mở bài|đáp án ĐÚNG|đáp án sai|giải thích    (đố ở đầu bài, bật mí ở cuối bài)
//   w câu đáp hài hước, sai hẳn, đặt cạnh câu cuối hội thoại để người xem đoán|nghĩa
//   t mẹo phát âm hoặc lỗi hay gặp, phần tiếng Anh đặt trong {ngoặc nhọn} để giọng Anh đọc
//   q câu hỏi|đáp án ĐÚNG|sai|sai|giải thích                   (2 câu)
export const LEVELS = [
  { id: 'A0', name: 'Vỡ lòng', color: '#35d07f', icon: '🌱' },
  { id: 'A1', name: 'Căn bản', color: '#3fa9ff', icon: '🚲' },
  { id: 'A2', name: 'Sơ cấp', color: '#a98bff', icon: '🛵' },
  { id: 'B1', name: 'Trung cấp', color: '#ffb020', icon: '🚗' },
  { id: 'B2', name: 'Khá', color: '#ff7a45', icon: '🚄' },
  { id: 'C1', name: 'Nâng cao', color: '#ff5ea8', icon: '🚀' },
];

export const TEXT = {
A0: `
# 👋|Chào hỏi|Saying hello|class
g Hello! / Hi!|Hello và Hi đều là xin chào, Hi thân mật hơn
p *Hello*, everyone!|Xin chào mọi người!
p Good *morning*!|Chào buổi sáng!
p How *are* you?|Bạn khoẻ không?
p I'm *fine*, thank you.|Mình khoẻ, cảm ơn bạn.
p *Goodbye*! See you later.|Tạm biệt! Hẹn gặp lại.
A Hi! How are you?|Chào bạn! Bạn khoẻ không?
B I'm fine, thank you. And you?|Mình khoẻ, cảm ơn. Còn bạn?
A I'm great!|Mình rất khoẻ!
B See you later!|Hẹn gặp lại nhé!
h Người Mỹ chào "What's up?", bạn hiểu sao?|Chỉ là câu chào|Hỏi trên trời có gì|"What's up?" là câu chào thân mật
w I am a chicken.|Mình là con gà.
t {Good night} là chúc ngủ ngon, không dùng để chào khi gặp nhau buổi tối.
q Buổi tối gặp bạn, bạn chào thế nào?|Good evening!|Good night!|Goodbye!|Good evening để chào, Good night để chúc ngủ ngon
q "Thank you" nghĩa là gì?|Cảm ơn|Xin lỗi|Tạm biệt|Thank you = cảm ơn
# 🙋|Tên bạn là gì?|What's your name?|class
g My name is ... / I'm ...|Hai cách giới thiệu tên, I'm nghe tự nhiên hơn
p What's your *name*?|Bạn tên là gì?
p *My* name is Lan.|Tên mình là Lan.
p *Nice* to meet you.|Rất vui được gặp bạn.
p This is my *friend*, Nam.|Đây là bạn mình, Nam.
p How do you *spell* it?|Tên đó đánh vần thế nào?
A Hello! What's your name?|Xin chào! Bạn tên gì?
B I'm Tom. Nice to meet you.|Mình là Tom. Rất vui được gặp bạn.
A Nice to meet you, too.|Mình cũng rất vui được gặp bạn.
B This is my friend, Anna.|Đây là Anna, bạn mình.
h "Break a leg!" là lời chúc gì?|Chúc may mắn|Chúc gãy chân|Hay dùng để chúc trước khi lên sân khấu
w My name is hungry.|Tên mình là đói bụng.
t {Nice} có âm s ở cuối, nhớ bật ra cho rõ, đừng bỏ mất nhé.
q Có người nói "Nice to meet you". Bạn đáp lại?|Nice to meet you, too.|I'm fine.|Goodbye.|Thêm "too" nghĩa là "cũng vậy"
q ____ name is Tom.|My|I|Me|My + danh từ: của tôi
# 🔢|Số đếm|Numbers|class
g one, two, three ...|Số đếm đi trước danh từ: two cats
p I have *two* cats.|Mình có hai con mèo.
p My phone *number* is zero nine one.|Số điện thoại của mình là không chín một.
p There are *seven* days in a week.|Một tuần có bảy ngày.
p I'm *twenty* years old.|Mình hai mươi tuổi.
p How *many* books do you have?|Bạn có bao nhiêu quyển sách?
A How old are you?|Bạn bao nhiêu tuổi?
B I'm twenty. And you?|Mình hai mươi. Còn bạn?
A I'm nineteen.|Mình mười chín.
B You look younger!|Trông bạn trẻ hơn đấy!
h Số nào có số chữ cái đúng bằng chính nó?|four|five|four có 4 chữ cái, five chỉ có 4
w You are a number.|Bạn là một con số.
t Nói tuổi dùng động từ {be}: {I'm twenty}. Không nói {I have twenty years}.
q "Mình 20 tuổi" nói sao cho đúng?|I'm twenty.|I have twenty.|I twenty old.|Nói tuổi dùng I'm / He's / She's
q Số nhiều của "cat" là gì?|cats|cat|cates|Từ 2 trở lên thường thêm s
# 🌈|Màu sắc|Colours|shop
g It's + màu|Màu đứng TRƯỚC danh từ: a red car
p My favourite *colour* is blue.|Màu yêu thích của mình là xanh dương.
p I like your *red* shirt.|Mình thích áo đỏ của bạn.
p The sky is *blue* today.|Hôm nay trời xanh.
p She has a *black* bag.|Cô ấy có một cái túi đen.
p Do you like *green* apples?|Bạn có thích táo xanh không?
A What's your favourite colour?|Bạn thích màu gì nhất?
B Yellow. And you?|Màu vàng. Còn bạn?
A I love pink!|Mình mê màu hồng!
B Your bag is pink, too!|Túi của bạn cũng màu hồng kìa!
h "I'm feeling blue" nghĩa là gì?|Mình đang buồn|Mình bị nhuộm xanh|blue còn có nghĩa là buồn
w I love Monday morning.|Mình mê sáng thứ Hai.
t Tiếng Việt nói áo đỏ, tiếng Anh đảo lại: {red shirt}.
q "Xe đỏ" trong tiếng Anh là?|a red car|a car red|red a car|Màu đứng trước danh từ
q Trộn xanh dương và vàng ra màu gì?|green|purple|orange|Blue + yellow = green
# 👨‍👩‍👧|Gia đình|My family|home
g This is my ...|Dùng để giới thiệu người thân
p This is my *mother*.|Đây là mẹ mình.
p I have one *brother*.|Mình có một anh em trai.
p My *sister* is a student.|Chị em gái của mình là học sinh.
p My *father* works at home.|Bố mình làm việc ở nhà.
p I *love* my family.|Mình yêu gia đình mình.
A Is this your family?|Đây là gia đình bạn à?
B Yes. This is my mother.|Ừ. Đây là mẹ mình.
A She's beautiful!|Cô ấy đẹp quá!
B Thank you! And this is my sister.|Cảm ơn bạn! Còn đây là chị gái mình.
h "Brother-in-law" là ai?|Anh em rể hoặc anh em chồng, vợ|Anh trai làm luật sư|in-law chỉ người thân bên vợ hoặc chồng
w No, she is a table.|Không, cô ấy là cái bàn.
t Âm th trong {mother}, {father}, {brother}: đặt nhẹ đầu lưỡi giữa hai hàm răng rồi rung giọng.
q Mẹ của mẹ bạn là ai?|grandmother|aunt|sister|Grandmother = bà
q ____ is my father. (nói về bố)|He|She|It|He dùng cho nam, She dùng cho nữ
# 🍚|Đồ ăn quen thuộc|Food I like|cafe
g I like ... / I don't like ...|Nói thích và không thích
p I *like* rice and chicken.|Mình thích cơm và gà.
p I don't like *onions*.|Mình không thích hành.
p I'm *hungry*.|Mình đói.
p This soup is very *hot*.|Món canh này rất nóng.
p Can I have some *water*?|Cho mình xin chút nước được không?
A Are you hungry?|Bạn đói không?
B Yes! I want some noodles.|Có! Mình muốn ăn mì.
A Do you like chicken?|Bạn thích thịt gà không?
B Yes, I love it!|Có, mình mê luôn!
h "Piece of cake" ngoài miếng bánh còn nghĩa gì?|Dễ ợt|Rất ngọt|It's a piece of cake = dễ như ăn bánh
w Yes, chicken is my teacher.|Có, gà là cô giáo mình.
t {Hungry} là đói, {angry} là giận. Nhớ bật hơi ở đầu {hungry}.
q I ____ like onions. (không thích)|don't|not|no|I don't + động từ
q "I'm thirsty" nghĩa là gì?|Tôi khát nước|Tôi đói|Tôi mệt|Thirsty = khát
# 📅|Ngày trong tuần|Days of the week|class
g on + ngày|on Monday, on Sunday
p Today is *Monday*.|Hôm nay là thứ Hai.
p *Tomorrow* is Tuesday.|Ngày mai là thứ Ba.
p I play football on *Sunday*.|Mình đá bóng vào Chủ nhật.
p What *day* is it today?|Hôm nay là thứ mấy?
p See you on *Friday*!|Hẹn gặp bạn thứ Sáu nhé!
A What day is it today?|Hôm nay thứ mấy vậy?
B It's Friday!|Thứ Sáu rồi!
A Great! Tomorrow is Saturday.|Tuyệt! Mai là thứ Bảy.
B Let's go to the park!|Mình đi công viên đi!
h Ngày nào có chữ d không đọc lên?|Wednesday|Monday|Wednesday đọc như "wenz-day"
w Let's eat the homework!|Mình ăn bài tập đi!
t Ngày trong tuần luôn viết hoa chữ cái đầu: {Monday}, {Tuesday}, {Wednesday}.
q I work ____ Monday.|on|in|at|on + ngày trong tuần
q Ngày nào đến sau "Wednesday"?|Thursday|Tuesday|Friday|Wednesday là thứ Tư, Thursday là thứ Năm
# ⏰|Mấy giờ rồi?|What time is it?|home
g It's + giờ|It's seven o'clock
p What *time* is it?|Mấy giờ rồi?
p It's *seven* o'clock.|Bảy giờ rồi.
p I get up *at* six.|Mình thức dậy lúc sáu giờ.
p It's *half* past eight.|Tám giờ rưỡi rồi.
p I'm *late*!|Mình trễ rồi!
A What time is it?|Mấy giờ rồi?
B It's eight o'clock.|Tám giờ rồi.
A Oh no! I'm late!|Ôi không! Mình trễ rồi!
B Hurry up!|Nhanh lên!
h "Time flies" nghĩa là gì?|Thời gian trôi nhanh|Đồng hồ biết bay|fly ở đây là trôi nhanh như bay
w Let's sleep again.|Mình ngủ tiếp đi.
t {O'clock} chỉ dùng cho giờ chẵn: {six o'clock}. Sáu giờ rưỡi thì nói {six thirty}.
q I get up ____ six.|at|on|in|at + giờ
q "Half past eight" là mấy giờ?|8:30|8:15|7:30|Half past = hơn nửa tiếng
# 🐶|Con vật dễ thương|Animals|nature
g a / an|an đứng trước âm nguyên âm: an elephant
p I have a *dog*.|Mình có một con chó.
p The *cat* is under the table.|Con mèo ở dưới bàn.
p An *elephant* is very big.|Con voi rất to.
p *Birds* can fly.|Chim biết bay.
p My rabbit is *small* and white.|Con thỏ của mình nhỏ và trắng.
A Do you have a pet?|Bạn có nuôi thú cưng không?
B Yes, I have a cat.|Có, mình nuôi một con mèo.
A What's her name?|Bé tên gì?
B Her name is Bella.|Bé tên là Bella.
h "Raining cats and dogs" nghĩa là gì?|Mưa rất to|Mưa ra chó mèo|Thành ngữ vui để tả mưa như trút nước
w Her name is Lunch.|Bé tên là Bữa Trưa.
t {Bird} có âm ơ dài và có âm d ở cuối, nhớ đọc cho đủ nhé.
q ____ elephant is big.|An|A|One of|an đứng trước âm nguyên âm a, e, i, o, u
q Con nào biết bay?|a bird|a dog|a rabbit|Bird = chim
# 🏠|Đồ trong nhà|At home|home
g There is / There are|Có một cái / có nhiều cái
p There is a *table* in the kitchen.|Có một cái bàn trong bếp.
p There *are* two chairs.|Có hai cái ghế.
p The *key* is on the desk.|Chìa khoá ở trên bàn làm việc.
p Please open the *door*.|Làm ơn mở cửa.
p My *phone* is on the bed.|Điện thoại của mình ở trên giường.
A Where is my phone?|Điện thoại của mình đâu nhỉ?
B It's on the table.|Nó ở trên bàn.
A No, it isn't.|Không có ở đó.
B Look! It's in your hand!|Nhìn kìa! Nó ở trong tay bạn đó!
h "Couch potato" là ai?|Người lười, nằm xem tivi suốt|Người trồng khoai|couch là ghế sofa, potato là củ khoai
w I ate your phone.|Mình ăn điện thoại của bạn rồi.
t {in} là ở trong, {on} là ở trên mặt, {under} là ở dưới.
q There ____ two chairs.|are|is|am|There are + số nhiều
q The cat is ____ the table. (ở dưới)|under|on|in|under = ở dưới
# 🌦️|Thời tiết|The weather|nature
g It's + thời tiết|It's hot, It's raining
p It's very *hot* today.|Hôm nay rất nóng.
p It's *raining* now.|Trời đang mưa.
p Take your *umbrella*.|Mang ô theo nhé.
p I like *sunny* days.|Mình thích những ngày nắng.
p It's *cold* in winter.|Mùa đông trời lạnh.
A How's the weather?|Thời tiết thế nào?
B It's raining.|Trời đang mưa.
A Take your umbrella!|Mang ô theo nhé!
B Good idea. Thanks!|Ý hay đó. Cảm ơn!
h "Under the weather" nghĩa là gì?|Không được khoẻ|Đang đứng dưới mưa|I'm under the weather = mình hơi mệt
w No, I like water.|Không, mình thích nước.
t Nói về thời tiết thường mở đầu bằng {It's}. Nói {It's hot today}, đừng nói {Today hot}.
q "Hôm nay nóng" nói thế nào?|It's hot today.|Today hot.|Today is have hot.|Thời tiết dùng It's
q Trời mưa, bạn cần gì?|an umbrella|sunglasses|a fan|Umbrella = cái ô
# 🎯|Câu lệnh đơn giản|Easy instructions|class
g Động từ đứng đầu câu|Thêm please cho lịch sự
p Please sit *down*.|Mời ngồi xuống.
p *Listen* and repeat.|Nghe và nhắc lại.
p Don't *worry*.|Đừng lo.
p Speak *slowly*, please.|Làm ơn nói chậm thôi.
p Can you *help* me?|Bạn giúp mình được không?
A Can you help me?|Bạn giúp mình được không?
B Sure! Open your book.|Được chứ! Mở sách ra nào.
A Please speak slowly.|Bạn nói chậm giúp mình nhé.
B OK. Listen and repeat.|Được. Nghe và nhắc lại nhé.
h "Please hold" trên điện thoại nghĩa là gì?|Vui lòng giữ máy|Làm ơn ôm tôi|hold ở đây là giữ máy chờ
w My book is sleeping.|Sách của mình đang ngủ.
t Khi chưa nghe kịp, hãy nói {Sorry?} hoặc {Can you say that again?}
q ____ worry! (đừng lo)|Don't|Not|No|Don't + động từ = đừng làm gì
q Bạn chưa nghe rõ, bạn nói?|Can you say that again?|Be quiet.|Sit down.|Nhờ nhắc lại một cách lịch sự
`,
A1: `
# ☕|Gọi đồ uống|Ordering a drink|cafe
g I'd like ..., please.|Cách gọi món lịch sự, thay cho I want
p I'd *like* a coffee, please.|Cho tôi một ly cà phê.
p Can I have the *menu*, please?|Cho tôi xem thực đơn được không?
p With *milk*, but no sugar.|Có sữa nhưng không đường.
p For here or to *go*?|Dùng tại đây hay mang đi?
p How *much* is it?|Hết bao nhiêu tiền?
A Hi! What would you like?|Chào bạn! Bạn dùng gì?
B I'd like an iced coffee, please.|Cho mình một cà phê đá.
A For here or to go?|Dùng tại đây hay mang đi?
B To go, please. How much is it?|Mang đi nhé. Hết bao nhiêu vậy?
h "Cà phê đá" là món nào?|iced coffee|stone coffee|đá lạnh là ice, stone là cục đá
w I will go to the Moon.|Tôi sẽ lên Mặt Trăng.
t {I want coffee} không sai nhưng nghe hơi cộc. {I'd like a coffee} lịch sự hơn nhiều.
q Câu gọi món nào lịch sự nhất?|I'd like a tea, please.|Give me tea.|I want tea now.|I'd like + please là lịch sự nhất
q "To go" ở quán cà phê nghĩa là gì?|Mang đi|Đi vệ sinh|Đi nhanh lên|To go = mang đi
# 🛍️|Đi mua sắm|Going shopping|shop
g How much is / are ...?|is cho một món, are cho nhiều món
p How much *are* these shoes?|Đôi giày này bao nhiêu tiền?
p Can I *try* it on?|Mình mặc thử được không?
p Do you have a *bigger* size?|Có cỡ lớn hơn không?
p It's too *expensive*.|Đắt quá.
p I'll *take* it.|Mình lấy cái này.
A Can I help you?|Tôi giúp gì được cho bạn?
B Yes. Can I try this on?|Vâng. Mình mặc thử được không?
A Sure. What size are you?|Được chứ. Bạn mặc cỡ nào?
B Medium, please.|Cỡ vừa nhé.
h "Window shopping" là đi làm gì?|Ngắm đồ mà không mua|Đi mua cửa sổ|Chỉ ngắm đồ qua cửa kính cửa hàng
w I'm a very small elephant.|Tôi là con voi rất nhỏ.
t {Shoes} là số nhiều nên dùng {are these shoes}, không dùng {is this shoes}.
q How much ____ this shirt?|is|are|do|Một cái áo: is
q Bạn quyết định mua, bạn nói?|I'll take it.|I'm just looking.|It's too small.|I'll take it = tôi lấy cái này
# 🗺️|Hỏi đường|Asking for directions|street
g Go straight / Turn left / Turn right|Đi thẳng, rẽ trái, rẽ phải
p Excuse me, where is the *station*?|Xin lỗi, nhà ga ở đâu ạ?
p Go *straight* ahead.|Đi thẳng về phía trước.
p Turn *left* at the corner.|Rẽ trái ở góc đường.
p It's *next* to the bank.|Nó ở cạnh ngân hàng.
p Is it *far* from here?|Chỗ đó có xa đây không?
A Excuse me, where is the bank?|Xin lỗi, ngân hàng ở đâu ạ?
B Go straight, then turn right.|Đi thẳng rồi rẽ phải.
A Is it far?|Có xa không ạ?
B No, just five minutes.|Không, năm phút thôi.
h Người Mỹ gọi vỉa hè là gì?|sidewalk|sideboard|Người Anh gọi là pavement
w Yes, it's on the Moon.|Có, nó ở trên Mặt Trăng.
t {Excuse me} để bắt chuyện, {Sorry} để xin lỗi. Hỏi đường thì mở đầu bằng {Excuse me}.
q Muốn hỏi người lạ, bạn mở lời bằng?|Excuse me|Hey you|Goodbye|Excuse me = xin lỗi, cho hỏi
q "Next to" nghĩa là gì?|Bên cạnh|Đối diện|Phía sau|next to = beside
# 🌅|Một ngày của tôi|My daily routine|home
g He / She + động từ thêm s|I work, he works
p I *usually* get up at six.|Mình thường dậy lúc sáu giờ.
p She *goes* to work by bus.|Cô ấy đi làm bằng xe buýt.
p I *have* breakfast at home.|Mình ăn sáng ở nhà.
p He *never* drinks coffee.|Anh ấy không bao giờ uống cà phê.
p We go to *bed* at eleven.|Chúng mình đi ngủ lúc mười một giờ.
A What time do you get up?|Bạn dậy lúc mấy giờ?
B At six. I go running.|Sáu giờ. Mình đi chạy bộ.
A Every day?|Ngày nào cũng vậy à?
B Not on Sunday!|Trừ Chủ nhật ra!
h "Early bird" là người thế nào?|Người dậy sớm|Người nuôi chim|Trái ngược là night owl, cú đêm
w Yes, I run in my dreams!|Có, mình chạy trong mơ!
t Quên chữ s là lỗi rất phổ biến: đừng nói {He work}, hãy nói {He works}.
q She ____ to work by bus.|goes|go|going|She + động từ thêm s hoặc es
q ____ he like coffee?|Does|Do|Is|Hỏi với he, she, it dùng Does
# 🧑‍🍳|Nghề nghiệp|Jobs|office
g I'm a / an + nghề|Luôn có a hoặc an trước nghề
p What do you *do*?|Bạn làm nghề gì?
p I'm a *teacher*.|Mình là giáo viên.
p She *works* in a hospital.|Cô ấy làm ở bệnh viện.
p I'm *looking* for a new job.|Mình đang tìm việc mới.
p My *boss* is very kind.|Sếp mình rất tốt bụng.
A What do you do?|Bạn làm nghề gì?
B I'm a nurse. And you?|Mình là y tá. Còn bạn?
A I'm an engineer.|Mình là kỹ sư.
B That's a cool job!|Nghề đó hay quá!
h "Night shift" là gì?|Ca đêm|Đổi giường ngủ|shift = ca làm việc
w I can't eat an engineer.|Mình không ăn được kỹ sư.
t {What do you do?} là hỏi nghề nghiệp, không phải hỏi bạn đang làm gì.
q "What do you do?" hỏi về điều gì?|Nghề nghiệp|Việc đang làm lúc này|Sở thích|Đang làm gì = What are you doing?
q She is ____ engineer.|an|a|không cần gì|an trước âm nguyên âm e
# 🎸|Sở thích|Hobbies|nature
g like / love + V-ing|I like cooking
p I like *listening* to music.|Mình thích nghe nhạc.
p She is *good* at drawing.|Cô ấy vẽ giỏi.
p What do you do in your free *time*?|Lúc rảnh bạn làm gì?
p I'm *learning* the guitar.|Mình đang học đàn ghi-ta.
p Do you want to *join* us?|Bạn muốn tham gia cùng tụi mình không?
A What do you do in your free time?|Lúc rảnh bạn làm gì?
B I love cooking.|Mình rất thích nấu ăn.
A What can you cook?|Bạn nấu được món gì?
B Only instant noodles!|Mỗi mì gói thôi!
h "I'm all ears" nghĩa là gì?|Mình đang chăm chú nghe|Mình có nhiều tai|Dùng khi bạn rất muốn nghe ai đó nói
w I can cook my guitar.|Mình nấu được đàn ghi-ta.
t {Listen to music}: đừng quên chữ {to} nhé.
q She is good ____ drawing.|at|in|with|good at = giỏi về
q I like ____ music.|listening to|listening|listen|listen luôn đi với to
# 🚌|Đi lại|Getting around|street
g by + phương tiện|by bus, by train, nhưng on foot
p I go to school *by* bike.|Mình đi học bằng xe đạp.
p Where can I *buy* a ticket?|Mình mua vé ở đâu được?
p The bus *leaves* at nine.|Xe buýt khởi hành lúc chín giờ.
p How *long* does it take?|Mất bao lâu?
p We *missed* the train.|Tụi mình bị lỡ tàu.
A Does this bus go to the beach?|Xe buýt này có ra biển không?
B Yes, it does.|Có đó.
A How long does it take?|Mất bao lâu ạ?
B About twenty minutes.|Khoảng hai mươi phút.
h "Miss the bus" là gì?|Lỡ chuyến xe buýt|Nhớ chiếc xe buýt|miss vừa là nhớ, vừa là lỡ
w It takes two bananas.|Mất hai quả chuối.
t Đi bộ là {on foot}. Nhiều người hay nói nhầm thành {by foot}.
q I go to school ____ foot.|on|by|with|on foot = đi bộ
q "How long does it take?" hỏi gì?|Mất bao lâu|Dài bao nhiêu mét|Xa bao nhiêu|take + thời gian = mất bao lâu
# 📱|Gọi điện thoại|On the phone|home
g This is + tên|Trên điện thoại không nói I am + tên
p Hello, *this* is Mai.|Alo, Mai đây ạ.
p Can I *speak* to John?|Cho mình gặp John được không?
p *Hold* on, please.|Vui lòng giữ máy.
p Can I leave a *message*?|Mình để lại lời nhắn được không?
p I'll *call* you back.|Mình sẽ gọi lại cho bạn.
A Hello, this is Mai. Is Tom there?|Alo, Mai đây. Có Tom ở đó không ạ?
B Sorry, he's out.|Xin lỗi, cậu ấy ra ngoài rồi.
A Can I leave a message?|Mình để lại lời nhắn được không?
B Of course.|Tất nhiên rồi.
h Cúp máy trong tiếng Anh là?|hang up|hand up|hang up = cúp máy
w No, messages are too heavy.|Không, lời nhắn nặng lắm.
t Gọi điện thì nói {This is Mai}, đừng nói {I am Mai}.
q Trên điện thoại, bạn giới thiệu mình thế nào?|This is Mai.|Here is Mai.|She is Mai.|This is + tên
q "Hold on" nghĩa là gì?|Giữ máy, chờ chút|Cúp máy|Gọi lại sau|hang up mới là cúp máy
# 🍜|Ở nhà hàng|At a restaurant|cafe
g Could we have ...?|Hỏi xin nhẹ nhàng hơn Can
p A *table* for two, please.|Cho một bàn hai người.
p Are you ready to *order*?|Quý khách gọi món chưa ạ?
p What do you *recommend*?|Bạn gợi ý món nào?
p This is *delicious*!|Món này ngon quá!
p Could we have the *bill*, please?|Cho chúng tôi thanh toán ạ.
A Are you ready to order?|Quý khách gọi món chưa ạ?
B What do you recommend?|Bạn gợi ý món nào?
A The fish is very fresh.|Cá hôm nay rất tươi.
B Great, I'll have that.|Tuyệt, cho tôi món đó.
h "It's on me" ở nhà hàng nghĩa là gì?|Để mình trả tiền|Đồ ăn dính vào mình|It's on me = bữa này mình mời
w Great, I'll take it swimming.|Tuyệt, tôi sẽ dẫn nó đi bơi.
t Người Anh nói {the bill}, người Mỹ nói {the check}. Cả hai đều là hoá đơn.
q Ăn xong muốn tính tiền, bạn nói?|Could we have the bill, please?|How are you?|A table for two.|bill = hoá đơn
q "Delicious" dùng để khen gì?|Món ăn|Thời tiết|Quần áo|delicious = ngon
# 🩺|Khi bị ốm|Feeling ill|home
g I have a + bệnh|I have a headache
p I don't feel *well*.|Mình thấy không khoẻ.
p I have a *headache*.|Mình bị đau đầu.
p You should *see* a doctor.|Bạn nên đi khám bác sĩ.
p Take this *medicine* twice a day.|Uống thuốc này hai lần một ngày.
p I hope you feel *better* soon.|Mong bạn sớm khoẻ lại.
A What's the matter?|Bạn bị sao vậy?
B I have a stomachache.|Mình bị đau bụng.
A You should see a doctor.|Bạn nên đi khám đi.
B You're right. Thank you.|Bạn nói đúng. Cảm ơn nhé.
h "Butterflies in my stomach" nghĩa là gì?|Thấy hồi hộp|Bị đau bụng|Cảm giác nôn nao trước việc quan trọng
w No, the doctor should see a movie.|Không, bác sĩ nên đi xem phim.
t Uống thuốc là {take medicine}, không phải {drink medicine}.
q Uống thuốc tiếng Anh là?|take medicine|drink medicine|eat medicine|Luôn dùng take với thuốc
q You ____ see a doctor. (nên)|should|are|have|should + động từ = nên
# 🕺|Đang làm gì đó?|Right now|party
g am / is / are + V-ing|Việc đang diễn ra lúc nói
p What are you *doing*?|Bạn đang làm gì vậy?
p I'm *watching* TV.|Mình đang xem tivi.
p They are *playing* outside.|Bọn trẻ đang chơi bên ngoài.
p She isn't *sleeping*.|Cô ấy đang không ngủ.
p *Look*! It's snowing!|Nhìn kìa! Tuyết đang rơi!
A What are you doing?|Bạn đang làm gì đó?
B I'm watching a live lesson.|Mình đang xem một buổi học trực tiếp.
A Is it good?|Có hay không?
B Yes! Come and join!|Hay lắm! Vào học cùng đi!
h "I'm dead" trên mạng thường nghĩa là gì?|Cười xỉu|Cần gọi cấp cứu|Tiếng lóng: buồn cười quá mức
w Yes! It tastes like chicken!|Có! Vị như thịt gà!
t Đừng quên động từ {be}: không nói {I watching}, hãy nói {I'm watching}.
q They ____ playing outside.|are|is|do|they đi với are
q Câu nào nói về việc đang xảy ra?|I'm eating lunch.|I eat lunch every day.|I ate lunch.|be + V-ing = đang
# 🎂|Mời và hẹn|Invitations|party
g Would you like to ...?|Lời mời lịch sự
p *Would* you like to come?|Bạn muốn đến không?
p Are you *free* on Saturday?|Thứ Bảy bạn rảnh không?
p Let's *meet* at seven.|Mình gặp nhau lúc bảy giờ nhé.
p Sorry, I'm *busy*.|Xin lỗi, mình bận rồi.
p That *sounds* great!|Nghe tuyệt đó!
A Are you free on Saturday?|Thứ Bảy bạn rảnh không?
B Yes, why?|Rảnh, sao vậy?
A Come to my birthday party!|Đến tiệc sinh nhật mình nhé!
B Sounds great! What time?|Nghe hay đó! Mấy giờ?
h "RSVP" trên thiệp mời nghĩa là gì?|Vui lòng báo có đến không|Rất sang và đẹp|Viết tắt từ tiếng Pháp: vui lòng hồi đáp
w I had my birthday for lunch.|Mình ăn sinh nhật vào bữa trưa.
t {Would you like to come?} là lời mời. {Do you like coming?} là hỏi sở thích.
q Would you like ____ biscuits?|some|a|much|Lời mời dùng some, biscuits là số nhiều
q Câu nào là lời từ chối lịch sự?|I'd love to, but I'm busy.|No.|I don't like you.|I'd love to, but... rất hay dùng
`,
A2: `
# 📸|Kể chuyện hôm qua|Yesterday|nature
g Động từ quá khứ|go → went, eat → ate, see → saw
p I *went* to the beach yesterday.|Hôm qua mình đi biển.
p We *ate* a lot of seafood.|Tụi mình ăn rất nhiều hải sản.
p Did you *have* a good time?|Bạn đi có vui không?
p I didn't *sleep* well last night.|Đêm qua mình ngủ không ngon.
p It *was* an amazing trip.|Đó là một chuyến đi tuyệt vời.
A How was your weekend?|Cuối tuần của bạn thế nào?
B Great! I went to Da Lat.|Tuyệt! Mình đi Đà Lạt.
A Did you take any photos?|Bạn có chụp ảnh không?
B Yes, about five hundred!|Có, khoảng năm trăm tấm!
h Quá khứ của "read" viết thế nào?|read|readed|Viết giống nhau nhưng quá khứ đọc là "red"
w No, my camera is a fish.|Không, máy ảnh của mình là con cá.
t Sau {did} và {didn't}, động từ về nguyên mẫu: {I didn't go}, không phải {I didn't went}.
q I didn't ____ to school yesterday.|go|went|going|Sau didn't là động từ nguyên mẫu
q Quá khứ của "buy" là gì?|bought|buyed|brought|buy → bought, bring → brought
# 🔮|Kế hoạch sắp tới|Future plans|airport
g be going to + động từ|Việc đã định làm
p I'm *going* to visit my grandparents.|Mình sẽ đi thăm ông bà.
p What are you going to *do* tomorrow?|Ngày mai bạn định làm gì?
p We're going to *travel* by train.|Tụi mình sẽ đi bằng tàu hoả.
p I'm not going to *give* up.|Mình sẽ không bỏ cuộc đâu.
p I can't *wait*!|Mình háo hức quá!
A Any plans for the holiday?|Bạn có kế hoạch gì cho kỳ nghỉ chưa?
B I'm going to visit Hue.|Mình sẽ đi thăm Huế.
A Lucky you! For how long?|Thích thế! Đi bao lâu?
B Just three days.|Ba ngày thôi.
h "Touch wood" người Anh nói để làm gì?|Cầu cho khỏi xui|Rủ đi đốn cây|Người Mỹ nói knock on wood
w About three kilos.|Khoảng ba ký.
t Nói nhanh, {going to} thường thành {gonna}. Khi viết thì vẫn nên viết đầy đủ.
q I'm going ____ study tonight.|to|for|at|be going to + động từ
q "I can't wait!" nghĩa là gì?|Mình rất háo hức|Mình không chờ đâu, đi đây|Mình bị trễ|Dùng khi mong điều gì đó tới
# ⚖️|So sánh|Comparing things|shop
g -er than / more ... than|Từ ngắn thêm er, từ dài thêm more
p This bag is *cheaper* than that one.|Cái túi này rẻ hơn cái kia.
p English is *easier* than I thought.|Tiếng Anh dễ hơn mình tưởng.
p She is the *best* student in the class.|Cô ấy là học sinh giỏi nhất lớp.
p This phone is *more* expensive.|Điện thoại này đắt hơn.
p He is as *tall* as his father.|Cậu ấy cao bằng bố.
A Which one is better?|Cái nào tốt hơn?
B The blue one is cheaper.|Cái màu xanh rẻ hơn.
A But the red one is prettier.|Nhưng cái màu đỏ đẹp hơn.
B Then buy both!|Vậy mua cả hai đi!
h "Apples and oranges" ám chỉ điều gì?|Hai thứ không thể so sánh|Hai thứ giống hệt nhau|Vì táo và cam là hai loại khác nhau
w Then paint the shop!|Vậy sơn cả cửa hàng đi!
t Không nói {more cheaper}. Từ ngắn dùng {cheaper}, từ dài dùng {more expensive}.
q Câu nào đúng?|She is taller than me.|She is more tall than me.|She is taller me.|Từ ngắn: tall → taller than
q So sánh nhất của "good" là?|the best|the goodest|the better|good, better, the best
# 🏨|Khách sạn|At the hotel|airport
g I have a reservation.|Câu đầu tiên khi nhận phòng
p I have a *reservation* for tonight.|Tôi đã đặt phòng cho tối nay.
p Is breakfast *included*?|Có bao gồm bữa sáng không?
p What time is *checkout*?|Mấy giờ trả phòng ạ?
p The air conditioner doesn't *work*.|Máy lạnh bị hỏng.
p Could I have an extra *towel*?|Cho tôi thêm một cái khăn được không?
A Good evening. Can I help you?|Chào buổi tối. Tôi giúp gì được ạ?
B Yes, I have a reservation.|Vâng, tôi có đặt phòng rồi.
A May I see your passport?|Cho tôi xem hộ chiếu được không?
B Here you are.|Đây ạ.
h Khách sạn Anh ghi "Ground floor" là tầng nào?|Tầng trệt|Tầng hầm|Ở Anh, first floor là tầng lầu một
w Sorry, I ate it on the plane.|Xin lỗi, tôi ăn nó trên máy bay rồi.
t Đồ bị hỏng thì nói đơn giản thôi: {It doesn't work}.
q Máy lạnh bị hỏng, bạn nói?|It doesn't work.|It isn't a job.|It is lazy.|work còn nghĩa là hoạt động
q Đưa đồ cho ai đó, bạn nói?|Here you are.|Where are you?|There is you.|Here you are = của bạn đây
# 🙅|Phải và không được|Rules|class
g must / have to / can't|Bắt buộc và cấm
p You *must* wear a helmet.|Bạn phải đội mũ bảo hiểm.
p You can't *park* here.|Bạn không được đỗ xe ở đây.
p I *have* to work on Saturday.|Mình phải làm việc thứ Bảy.
p You don't have to *pay*.|Bạn không cần phải trả tiền.
p Please turn *off* your phone.|Vui lòng tắt điện thoại.
A Can I take photos here?|Mình chụp ảnh ở đây được không?
B Sorry, you can't.|Xin lỗi, không được ạ.
A Do I have to pay?|Mình có phải trả tiền không?
B No, it's free today.|Không, hôm nay miễn phí.
h "Rule of thumb" là gì?|Quy tắc theo kinh nghiệm|Luật về ngón tay cái|Cách ước chừng, không cần chính xác tuyệt đối
w Yes, please pay with a song.|Có, xin trả bằng một bài hát.
t {You don't have to} là bạn không cần. {You mustn't} là bạn bị cấm. Hai câu khác hẳn nhau.
q "You don't have to come" nghĩa là gì?|Bạn không cần phải đến|Bạn bị cấm đến|Bạn phải đến|don't have to = không bắt buộc
q She ____ to get up early.|has|have|must|she has to; must không đi với to
# 😊|Tính cách|Describing people|party
g What is he like?|Hỏi về tính cách
p My best friend is very *funny*.|Bạn thân của mình rất hài hước.
p She's *shy* but friendly.|Cô ấy nhút nhát nhưng thân thiện.
p He's always *late*.|Anh ấy lúc nào cũng trễ.
p What does she *look* like?|Cô ấy trông thế nào?
p He has *short* black hair.|Anh ấy có mái tóc đen ngắn.
A What's your new boss like?|Sếp mới của bạn là người thế nào?
B She's strict but fair.|Cô ấy nghiêm khắc nhưng công bằng.
A Is she friendly?|Cô ấy có thân thiện không?
B Yes, after her morning coffee!|Có, sau ly cà phê sáng!
h "He's a big cheese" nói về ai?|Người quan trọng|Người mê phô mai|Cách nói vui về nhân vật có vai vế
w No, she's a coffee machine.|Không, cô ấy là máy pha cà phê.
t Hỏi ngoại hình: {What does he look like?} Hỏi tính cách: {What is he like?}
q "What is she like?" hỏi về gì?|Tính cách|Sở thích|Ngoại hình|Sở thích: What does she like?
q She ____ long hair.|has|is|does|Có tóc dài: has long hair
# 🧳|Ở sân bay|At the airport|airport
g Where is / Where can I ...?|Câu cứu nguy khi đi lạc
p Where is the check-in *desk*?|Quầy làm thủ tục ở đâu?
p I'd like a *window* seat.|Tôi muốn ghế cạnh cửa sổ.
p My *luggage* is missing.|Hành lý của tôi bị thất lạc.
p The flight is *delayed*.|Chuyến bay bị hoãn giờ.
p Which *gate* is it?|Cửa ra máy bay số mấy?
A Window or aisle seat?|Ghế cửa sổ hay lối đi ạ?
B Window, please.|Cửa sổ ạ.
A Here's your boarding pass.|Thẻ lên máy bay của bạn đây.
B Thank you. Which gate is it?|Cảm ơn. Cửa số mấy ạ?
h "Red-eye flight" là chuyến bay nào?|Chuyến bay đêm|Chuyến bay màu đỏ|Bay xuyên đêm nên mắt đỏ vì thiếu ngủ
w Thank you. Can I drive the plane?|Cảm ơn. Tôi lái máy bay được không?
t {Luggage} không đếm được nên không thêm s. Muốn đếm thì nói {two bags}.
q Từ nào KHÔNG thêm s?|luggage|bag|ticket|luggage là danh từ không đếm được
q "Aisle seat" là ghế nào?|Ghế cạnh lối đi|Ghế cạnh cửa sổ|Ghế hạng sang|Chữ s trong aisle không đọc
# 🍳|Nấu ăn|Cooking|home
g First, then, after that, finally|Kể các bước theo thứ tự
p First, *wash* the vegetables.|Đầu tiên, rửa rau.
p Then *cut* the meat into pieces.|Sau đó cắt thịt thành miếng.
p *Add* a little salt.|Thêm một chút muối.
p *Boil* the noodles for three minutes.|Luộc mì trong ba phút.
p It *smells* so good!|Thơm quá!
A What are you making?|Bạn đang nấu gì vậy?
B Fried rice. Can you cut the carrots?|Cơm chiên. Bạn cắt cà rốt giúp nhé?
A Sure. How much salt?|Được. Bao nhiêu muối?
B Just a little.|Một chút thôi.
h "Take it with a pinch of salt" nghĩa là gì?|Đừng tin hoàn toàn|Nhớ nêm thêm muối|Dùng khi thông tin chưa chắc đúng
w Just two buckets.|Hai xô thôi.
t {Cook} là người nấu ăn, còn {cooker} là cái bếp. Đừng gọi người là {cooker} nhé!
q "My mother is a good ____."|cook|cooker|cooking|cooker là cái nồi, cái bếp
q Add ____ salt. (một chút)|a little|a few|many|salt không đếm được nên dùng a little
# 🎬|Phim và nhạc|Movies and music|home
g What kind of ...?|Hỏi thể loại
p What *kind* of music do you like?|Bạn thích thể loại nhạc nào?
p I'm really *into* K-pop.|Mình rất mê K-pop.
p The film was so *boring*.|Bộ phim chán quá.
p I was *bored* the whole time.|Mình thấy chán suốt buổi.
p Have you *seen* this film?|Bạn xem phim này chưa?
A What kind of films do you like?|Bạn thích thể loại phim nào?
B Horror films!|Phim kinh dị!
A Aren't you scared?|Bạn không sợ à?
B I watch them with the lights on!|Mình bật đèn lên xem!
h "Break the ice" nghĩa là gì?|Phá không khí ngại ngùng|Đập đá pha nước|Làm quen cho bớt ngại
w No, the ghosts are my cousins.|Không, mấy con ma là họ hàng mình.
t {I'm bored} là mình thấy chán. {I'm boring} lại thành mình là người nhạt nhẽo!
q Bạn đang thấy chán, bạn nói?|I'm bored.|I'm boring.|I bore.|-ed: cảm giác của mình, -ing: tính chất của vật
q "I'm into music" nghĩa là gì?|Mình mê âm nhạc|Mình ở trong phòng nhạc|Mình ghét nhạc|be into = rất thích
# 💰|Tiền bạc|Money|shop
g spend / save / borrow / lend|Tiêu, tiết kiệm, mượn, cho mượn
p I *spend* too much money online.|Mình tiêu quá nhiều tiền trên mạng.
p I'm *saving* money for a trip.|Mình đang để dành tiền đi chơi.
p Can I *borrow* some money?|Mình mượn ít tiền được không?
p Can I pay by *card*?|Tôi trả bằng thẻ được không?
p I can't *afford* it.|Mình không đủ tiền mua nó.
A Can I pay by card?|Tôi trả bằng thẻ được không?
B Sorry, cash only.|Xin lỗi, chỉ nhận tiền mặt.
A Is there an ATM near here?|Gần đây có máy rút tiền không?
B Yes, across the street.|Có, bên kia đường.
h "Broke" trong "I'm broke" nghĩa là gì?|Hết tiền|Bị gãy|I'm broke = mình cháy túi
w Yes, it's in my soup.|Có, nó ở trong bát canh của tôi.
t {Borrow} là mượn của người khác, {lend} là cho người khác mượn.
q Can you ____ me some money? (cho mình mượn)|lend|borrow|spend|lend me = cho tôi mượn
q "Cash only" nghĩa là gì?|Chỉ nhận tiền mặt|Chỉ nhận thẻ|Miễn phí|cash = tiền mặt
# 🌏|Đã từng|Experiences|airport
g have / has + V3|Trải nghiệm, không nói rõ khi nào
p Have you *ever* been to Japan?|Bạn đã từng đến Nhật chưa?
p I've *never* tried sushi.|Mình chưa từng ăn sushi.
p She has *just* finished her homework.|Cô ấy vừa làm xong bài tập.
p I've *lost* my keys.|Mình làm mất chìa khoá rồi.
p We haven't *met* before.|Chúng ta chưa gặp nhau bao giờ.
A Have you ever been to Sa Pa?|Bạn từng đến Sa Pa chưa?
B No, never. Have you?|Chưa bao giờ. Còn bạn?
A Yes, I went there last year.|Rồi, mình đi năm ngoái.
B I'm so jealous!|Ghen tị quá!
h "Bucket list" là danh sách gì?|Những điều muốn làm trong đời|Các loại xô chậu|Việc muốn trải nghiệm ít nhất một lần
w Me too, I was a mountain.|Mình cũng vậy, mình từng là ngọn núi.
t Có thời gian cụ thể như {last year} thì dùng quá khứ đơn, không dùng {have}.
q I have never ____ sushi.|eaten|ate|eat|have + quá khứ phân từ: eat, ate, eaten
q I ____ him last week.|saw|have seen|see|last week là thời gian cụ thể nên dùng quá khứ đơn
# 🏋️|Sức khoẻ|Staying healthy|nature
g You should ... / Why don't you ...?|Khuyên nhủ
p You should *drink* more water.|Bạn nên uống nhiều nước hơn.
p Why don't you *go* for a walk?|Sao bạn không đi dạo một chút?
p I'm trying to *lose* weight.|Mình đang cố giảm cân.
p I *exercise* three times a week.|Mình tập thể dục ba lần một tuần.
p Don't stay up too *late*.|Đừng thức khuya quá.
A I'm always tired.|Lúc nào mình cũng mệt.
B Why don't you sleep earlier?|Sao bạn không ngủ sớm hơn?
A I can't stop watching videos!|Mình không ngừng xem video được!
B Put your phone in another room.|Để điện thoại sang phòng khác đi.
h "Sleep like a log" nghĩa là gì?|Ngủ say như chết|Ngủ trên khúc gỗ|log là khúc gỗ
w Then watch them with your shoes.|Vậy hãy xem bằng đôi giày.
t Giảm cân là {lose weight}. Viết dư một chữ o thành {loose} thì lại là lỏng, rộng.
q Ba lần một tuần là?|three times a week|three time in week|three weeks a time|times a week
q Why don't you ____ earlier?|sleep|sleeping|to sleep|Why don't you + động từ nguyên mẫu
`,
B1: `
# 💼|Phỏng vấn xin việc|A job interview|office
g I have experience in ...|Nói về kinh nghiệm
p I have two years of *experience*.|Tôi có hai năm kinh nghiệm.
p I'm good at working under *pressure*.|Tôi làm việc tốt dưới áp lực.
p I'm a fast *learner*.|Tôi học hỏi nhanh.
p Why did you *leave* your last job?|Vì sao bạn nghỉ công việc trước?
p When can you *start*?|Khi nào bạn bắt đầu được?
A Tell me about yourself.|Hãy giới thiệu về bản thân bạn.
B I've worked in sales for two years.|Tôi đã làm bán hàng hai năm.
A What are your strengths?|Điểm mạnh của bạn là gì?
B I'm patient and I learn fast.|Tôi kiên nhẫn và học nhanh.
h "Get cold feet" trước ngày trọng đại là gì?|Chùn bước vì lo|Bị lạnh chân|Hay nói về người chùn bước phút chót
w I can sleep for twelve hours.|Tôi ngủ được mười hai tiếng liền.
t {Tell me about yourself} là hỏi về công việc và kỹ năng, không cần kể hết tiểu sử.
q I have worked here ____ 2020.|since|for|from|since + mốc thời gian, for + khoảng thời gian
q Trả lời "What are your strengths?" bằng?|I'm patient and organised.|I'm very strong, I lift weights.|I'm 25.|strengths = điểm mạnh
# 📧|Email công việc|Work emails|office
g I'm writing to ...|Câu mở đầu nêu lý do viết
p I'm *writing* to ask about the job.|Tôi viết thư để hỏi về công việc.
p Please find the file *attached*.|Vui lòng xem tệp đính kèm.
p I look *forward* to hearing from you.|Tôi mong sớm nhận được hồi âm.
p Sorry for the late *reply*.|Xin lỗi vì trả lời muộn.
p Could you *send* me the details?|Bạn gửi tôi thông tin chi tiết được không?
A Did you get my email?|Anh nhận được email của tôi chưa?
B Yes, but there was no attachment.|Rồi, nhưng không có tệp đính kèm.
A Oops! I'll send it again.|Ôi! Tôi gửi lại ngay.
B It happens to everyone.|Ai cũng từng bị vậy mà.
h "ASAP" trong email nghĩa là gì?|Càng sớm càng tốt|Vào ngày thứ Bảy|as soon as possible
w My email is on a diet.|Email của tôi đang ăn kiêng.
t Sau {look forward to} là động từ thêm ing: {I look forward to hearing from you}.
q I look forward to ____ you.|meeting|meet|met|look forward to + V-ing
q Mở đầu email trang trọng bằng?|Dear Ms Lee,|Hey Lee!|Yo!|Dear + danh xưng + họ
# 🤷|Nêu ý kiến|Giving opinions|class
g In my opinion, ... / I think ...|Mở đầu khi nêu quan điểm
p In my *opinion*, it's too risky.|Theo mình, việc đó quá rủi ro.
p I totally *agree* with you.|Mình hoàn toàn đồng ý với bạn.
p I see your *point*, but I disagree.|Mình hiểu ý bạn, nhưng mình không đồng ý.
p It *depends* on the price.|Còn tuỳ vào giá cả.
p What do you *think* about it?|Bạn nghĩ sao về điều đó?
A I think phones are bad for kids.|Mình nghĩ điện thoại có hại cho trẻ em.
B It depends on how they use them.|Còn tuỳ cách các bé dùng.
A Good point.|Ý hay đó.
B Balance is the key.|Quan trọng là cân bằng.
h "Agree to disagree" nghĩa là gì?|Tôn trọng việc khác ý kiến|Đồng ý tất cả|Mỗi người giữ quan điểm của mình
w My phone is a kid too.|Điện thoại mình cũng là trẻ con.
t Hãy nói {I agree}, không nói {I am agree}.
q Câu nào đúng?|I agree with you.|I am agree with you.|I agree to you.|agree là động từ, không cần am
q It depends ____ the weather.|on|of|in|depend on = tuỳ vào
# 🌧️|Nếu ... thì ...|Real conditions|nature
g If + hiện tại, will + động từ|Điều có thể xảy ra
p If it rains, we'll *stay* at home.|Nếu trời mưa, tụi mình sẽ ở nhà.
p If you study hard, you'll *pass*.|Nếu học chăm, bạn sẽ đậu.
p I'll call you if I *need* help.|Mình sẽ gọi nếu cần giúp.
p *Unless* you hurry, we'll be late.|Nếu bạn không nhanh lên, mình sẽ trễ.
p What will you do if you *fail*?|Bạn sẽ làm gì nếu trượt?
A What if it rains tomorrow?|Lỡ mai mưa thì sao?
B We'll watch a film at home.|Mình sẽ xem phim ở nhà.
A And if it's sunny?|Còn nếu trời nắng?
B Then we'll go to the beach!|Thì mình ra biển!
h "Take a rain check" là lời gì?|Hẹn dịp khác|Kiểm tra trời mưa|Cách từ chối khéo và hẹn lần sau
w Then I'll marry an umbrella.|Vậy mình sẽ cưới cái ô.
t Sau {if} không dùng {will}: đừng nói {If it will rain}, hãy nói {If it rains}.
q If it ____, I'll stay home.|rains|will rain|rained|Sau if dùng hiện tại đơn
q "Unless" gần nghĩa với?|if ... not|because|although|unless = if not
# 🧠|Từng quen|Used to|home
g used to + động từ|Thói quen trong quá khứ, nay không còn
p I used to *live* in the countryside.|Mình từng sống ở quê.
p She used to be *afraid* of dogs.|Cô ấy từng sợ chó.
p We didn't use to *have* the internet.|Hồi đó tụi mình không có internet.
p I'm *used* to getting up early.|Mình quen dậy sớm rồi.
p Things have *changed* a lot.|Mọi thứ đã thay đổi nhiều.
A Did you use to play outside?|Hồi nhỏ bạn có hay chơi ngoài trời không?
B Every day! We used to fly kites.|Ngày nào cũng chơi! Tụi mình hay thả diều.
A Kids don't do that now.|Trẻ con giờ ít chơi vậy.
B They're used to phones.|Các bé quen với điện thoại rồi.
h "Old habits die hard" nghĩa là gì?|Thói quen cũ khó bỏ|Người già rất khoẻ|die hard = rất khó mất đi
w Kites are afraid of kids.|Diều sợ trẻ con.
t {I used to do it} là mình từng làm. {I'm used to doing it} là mình quen làm rồi.
q I'm used to ____ early.|getting up|get up|got up|be used to + V-ing
q "I used to smoke" nghĩa là?|Tôi từng hút thuốc, giờ thì không|Tôi quen hút thuốc|Tôi đang hút thuốc|used to = từng
# 🛠️|Than phiền lịch sự|Making complaints|shop
g I'm afraid ...|Làm mềm câu báo tin không vui
p I'm *afraid* there's a problem.|Tôi e là có vấn đề.
p This isn't what I *ordered*.|Đây không phải món tôi gọi.
p I'd like a *refund*, please.|Tôi muốn được hoàn tiền.
p Could you *check* it again?|Bạn kiểm tra lại được không?
p I'd like to speak to the *manager*.|Tôi muốn nói chuyện với quản lý.
A Excuse me, this soup is cold.|Xin lỗi, món canh này bị nguội.
B I'm so sorry. I'll change it.|Tôi rất xin lỗi. Để tôi đổi ạ.
A Thank you. No rush.|Cảm ơn. Không vội đâu.
B It's on the house.|Món này quán mời ạ.
h "The customer is always right" nghĩa là?|Khách hàng luôn đúng|Khách luôn đứng bên phải|right ở đây là đúng
w Your soup has gone home.|Món canh của bạn về nhà rồi.
t {On the house} nghĩa là quán mời miễn phí, không phải ở trên nóc nhà đâu!
q "It's on the house" nghĩa là gì?|Quán mời, miễn phí|Nó ở trên mái nhà|Mang về nhà|Thành ngữ hay gặp ở nhà hàng
q Câu phàn nàn nào lịch sự hơn?|I'm afraid this is cold.|This is terrible!|Your food is bad!|I'm afraid làm câu nhẹ đi
# 🔗|Cụm động từ hằng ngày|Everyday phrasal verbs|home
g động từ + up / off / on|Nghĩa thay đổi hẳn theo giới từ
p I need to *look* up this word.|Mình cần tra từ này.
p Don't put it *off* any longer.|Đừng trì hoãn nữa.
p We've run *out* of milk.|Nhà hết sữa rồi.
p She takes *after* her mother.|Cô ấy giống mẹ.
p I'm *looking* forward to the weekend.|Mình đang mong tới cuối tuần.
A We've run out of coffee!|Hết cà phê rồi!
B Can you pick some up?|Bạn mua thêm được không?
A OK. Anything else?|Được. Còn gì nữa không?
B Yes, don't forget your wallet!|Có, đừng quên ví nhé!
h "Hang out" nghĩa là gì?|Đi chơi cùng nhau|Phơi đồ ngoài trời|Hang out with friends = đi chơi với bạn
w Yes, buy me a new house.|Có, mua cho mình căn nhà mới.
t Hãy học cả cụm trong một câu, đừng dịch từng chữ một.
q "Put off" nghĩa là gì?|Trì hoãn|Mặc vào|Tắt đi|put on mới là mặc vào
q We've run out ____ milk.|of|off|from|run out of = hết sạch
# 🏙️|Thành phố và quê|City or countryside?|street
g too much / too many / not enough|Quá nhiều, không đủ
p There's too much *traffic* here.|Ở đây xe cộ quá đông.
p There aren't *enough* green spaces.|Không có đủ mảng xanh.
p Life is more *peaceful* in the countryside.|Cuộc sống ở quê yên bình hơn.
p The *cost* of living is high.|Chi phí sinh hoạt cao.
p I'd *rather* live near the sea.|Mình thích sống gần biển hơn.
A Do you like living in the city?|Bạn có thích sống ở thành phố không?
B Yes, but it's too noisy.|Có, nhưng ồn quá.
A Would you move to the countryside?|Bạn có muốn chuyển về quê không?
B Maybe when I retire.|Có lẽ khi mình nghỉ hưu.
h Nơi nào được gọi là "The Big Apple"?|New York|London|Biệt danh nổi tiếng của New York
w No, the cows are too noisy.|Không, bò ồn quá.
t Không đếm được: {too much traffic}. Đếm được: {too many cars}.
q There are too ____ cars.|many|much|enough|cars đếm được nên dùng many
q I'd rather ____ at home.|stay|staying|to stay|would rather + động từ nguyên mẫu
# 💔|Cảm xúc|Feelings|party
g I feel ... / It makes me ...|Diễn tả cảm xúc
p I'm *proud* of you.|Mình tự hào về bạn.
p It makes me *nervous*.|Điều đó làm mình hồi hộp.
p Don't be so *hard* on yourself.|Đừng quá khắt khe với bản thân.
p I'm really *disappointed*.|Mình thật sự thất vọng.
p Cheer *up*! It'll be fine.|Vui lên nào! Sẽ ổn thôi.
A What's wrong? You look upset.|Sao vậy? Trông bạn buồn thế.
B I failed my driving test.|Mình trượt thi lái xe rồi.
A Cheer up! You can try again.|Vui lên! Bạn thi lại được mà.
B Thanks. You always help me.|Cảm ơn. Bạn luôn giúp mình.
h "Over the moon" là cảm giác gì?|Cực kỳ vui|Rất cô đơn|Vui như bay qua Mặt Trăng
w Next time I'll drive a horse.|Lần sau mình sẽ lái ngựa.
t Học theo cặp nhé: {proud of}, {afraid of}, {worried about}, {interested in}.
q I'm proud ____ my son.|of|about|with|proud of = tự hào về
q Bạn mình đang buồn, bạn nói?|Cheer up!|Shut up!|Hurry up!|cheer up = vui lên
# 📱|Mạng xã hội|Social media|office
g who / which / that|Nối hai câu để tả rõ hơn
p She's the girl *who* won the prize.|Cô ấy là người đã đoạt giải.
p This is the app *that* I told you about.|Đây là ứng dụng mình đã kể với bạn.
p The video went *viral* overnight.|Video lan truyền chóng mặt sau một đêm.
p Don't *share* your password.|Đừng chia sẻ mật khẩu.
p I follow people who *inspire* me.|Mình theo dõi những người truyền cảm hứng cho mình.
A Did you see that video?|Bạn xem video đó chưa?
B The one that went viral?|Cái đang nổi rần rần đó hả?
A Yes! The dog is so smart.|Ừ! Con chó khôn ghê.
B I've watched it ten times.|Mình xem mười lần rồi.
h "Netizen" là ai?|Cư dân mạng|Người bán lưới|internet + citizen
w Yes, he fixed my computer.|Ừ, nó sửa máy tính cho mình rồi.
t {Who} dùng cho người, {which} dùng cho vật, {that} dùng được cho cả hai.
q The man ____ lives next door is kind.|who|which|where|who dùng cho người
q "Go viral" nghĩa là gì?|Lan truyền rất nhanh|Bị nhiễm bệnh|Bị xoá|Nói về nội dung trên mạng
# 🧾|Câu bị động|The passive|street
g be + V3|Khi việc quan trọng hơn người làm
p This house was *built* in 1990.|Ngôi nhà này được xây năm 1990.
p English is *spoken* all over the world.|Tiếng Anh được nói khắp thế giới.
p My bike was *stolen* last night.|Xe đạp của mình bị trộm tối qua.
p The meeting has been *cancelled*.|Cuộc họp đã bị huỷ.
p It's *made* by hand.|Nó được làm bằng tay.
A Is this bag made in Vietnam?|Cái túi này sản xuất ở Việt Nam à?
B Yes, it's made by hand.|Vâng, làm thủ công ạ.
A How long does it take?|Mất bao lâu vậy?
B Each one takes three days.|Mỗi cái mất ba ngày.
h "White elephant" là món đồ thế nào?|Tốn kém mà vô dụng|Quý và rất đẹp|Đồ đắt tiền nhưng chẳng dùng được gì
w It eats three times a day.|Nó ăn ba bữa một ngày.
t Đừng quên động từ {be}: {It's made in Vietnam}, không phải {It made in Vietnam}.
q This phone ____ in Korea.|was made|made|was making|Bị động: be + V3
q My bike was ____.|stolen|stole|steal|steal, stole, stolen
# 🎤|Nói cho trôi chảy|Sounding natural|class
g Well, ... / Actually, ... / You know, ...|Từ đệm giúp câu nói mềm hơn
p *Actually*, I've changed my mind.|Thật ra mình đổi ý rồi.
p Let me *think* about it.|Để mình nghĩ đã.
p It's on the tip of my *tongue*.|Từ đó ở ngay đầu lưỡi mà không nhớ ra.
p What do you *mean* by that?|Ý bạn là sao?
p To be *honest*, I forgot.|Nói thật là mình quên mất.
A What's the word for this?|Cái này gọi là gì nhỉ?
B It's on the tip of my tongue!|Từ đó ở ngay đầu lưỡi mình!
A Take your time.|Cứ từ từ.
B Oh, I remember! A corkscrew!|À nhớ rồi! Cái mở nút chai!
h "Cat got your tongue?" dùng để hỏi gì?|Sao im lặng thế?|Mèo cắn lưỡi bạn à?|Hỏi vui khi ai đó không chịu nói
w I will call it Steven!|Mình sẽ gọi nó là Steven!
t {Actually} nghĩa là thật ra. Còn hiện tại là {currently}.
q "Actually" nghĩa là gì?|Thật ra|Hiện tại|Tích cực|currently mới là hiện tại
q Cần thời gian suy nghĩ, bạn nói?|Let me think about it.|I don't care.|Never mind.|Câu giúp bạn có thêm thời gian
`,
B2: `
# 🧭|Giá như|Unreal conditions|nature
g If + quá khứ, would + động từ|Điều không có thật ở hiện tại
p If I *were* you, I'd take the job.|Nếu là bạn, mình sẽ nhận việc đó.
p If I had more time, I'd *travel* more.|Nếu có nhiều thời gian hơn, mình sẽ đi nhiều hơn.
p What *would* you do if you were rich?|Bạn sẽ làm gì nếu bạn giàu?
p I *wish* I could speak French.|Ước gì mình nói được tiếng Pháp.
p It would be *better* if we waited.|Sẽ tốt hơn nếu chúng ta chờ.
A What would you do with a million dollars?|Có một triệu đô bạn sẽ làm gì?
B I'd buy a house by the sea.|Mình sẽ mua nhà bên bờ biển.
A Would you still work?|Bạn vẫn đi làm chứ?
B Only on rainy days!|Chỉ những ngày mưa thôi!
h "When pigs fly" nghĩa là gì?|Không bao giờ xảy ra|Khi trời có gió|Giống như nói bao giờ lợn biết bay
w Yes, as a professional pillow.|Có, làm một cái gối chuyên nghiệp.
t Với điều không có thật, dùng {were} cho mọi ngôi: {If I were you}.
q If I ____ rich, I'd travel the world.|were|am|will be|Điều không có thật dùng quá khứ, be → were
q I wish I ____ taller.|were|am|will be|wish + quá khứ cho ước muốn hiện tại
# 🗣️|Thuật lại lời nói|Reported speech|office
g said (that) + lùi một thì|am → was, will → would
p She *said* that she was tired.|Cô ấy nói là cô ấy mệt.
p He *told* me to wait outside.|Anh ấy bảo mình chờ bên ngoài.
p They asked me where I *lived*.|Họ hỏi mình sống ở đâu.
p He *promised* he would call.|Anh ấy hứa sẽ gọi.
p She *denied* taking the money.|Cô ấy phủ nhận việc lấy tiền.
A What did the boss say?|Sếp nói gì vậy?
B She said we did a great job.|Cô ấy nói chúng ta làm rất tốt.
A Really? Anything else?|Thật à? Còn gì nữa không?
B She told us to go home early!|Cô ấy bảo chúng ta về sớm!
h "Word of mouth" nghĩa là gì?|Truyền miệng|Từ khó đọc|Thông tin truyền từ người này sang người khác
w She said the sofa is angry.|Cô ấy nói ghế sofa đang giận.
t {Tell} đi thẳng với người: {He told me}. Không nói {He said me}.
q She ____ me that she was busy.|told|said|spoke|tell + người
q He asked me where I ____.|lived|did live|do live|Câu hỏi thuật lại không đảo trợ động từ
# 🤝|Đàm phán|Negotiating|office
g Would you be willing to ...?|Đề nghị một cách khéo léo
p Would you be *willing* to lower the price?|Bên anh có sẵn lòng giảm giá không?
p Let's meet *halfway*.|Mỗi bên nhường một chút nhé.
p That's a *fair* offer.|Đó là một đề nghị hợp lý.
p I'm afraid that's our final *offer*.|Tôi e đó là đề nghị cuối cùng.
p We have a *deal*!|Chúng ta chốt nhé!
A Could you lower the price?|Anh giảm giá được không?
B If you order more, yes.|Nếu chị đặt nhiều hơn thì được.
A How about two hundred units?|Hai trăm cái thì sao?
B Then we have a deal.|Vậy thì chốt.
h "Win-win" là tình huống gì?|Đôi bên cùng có lợi|Thắng hai lần liền|Cả hai phía đều được lợi
w Then I need a bigger bathtub.|Vậy tôi cần bồn tắm lớn hơn.
t {Meet halfway} nghĩa bóng là mỗi bên nhượng bộ một chút.
q "Let's meet halfway" trong đàm phán là?|Mỗi bên nhượng bộ một chút|Hẹn gặp ở giữa đường|Dừng cuộc họp|Thành ngữ về thoả hiệp
q Chốt được thoả thuận, bạn nói?|We have a deal.|No way.|I'm lost.|deal = thoả thuận
# 🌱|Môi trường|The environment|nature
g the more ..., the more ...|Càng ... càng ...
p We should *reduce* plastic waste.|Chúng ta nên giảm rác thải nhựa.
p Climate *change* affects everyone.|Biến đổi khí hậu ảnh hưởng đến mọi người.
p Many *species* are in danger.|Nhiều loài đang gặp nguy hiểm.
p We need to take *action* now.|Chúng ta cần hành động ngay.
p Small changes make a big *difference*.|Thay đổi nhỏ tạo nên khác biệt lớn.
A Do you recycle?|Bạn có phân loại rác tái chế không?
B Yes, and I carry my own bottle.|Có, và mình mang theo chai riêng.
A Does it really help?|Có thật sự giúp ích không?
B Every little helps.|Góp gió thành bão mà.
h "Go green" nghĩa là gì?|Sống thân thiện với môi trường|Sơn nhà màu xanh|green gắn với môi trường
w No, my bottle is on holiday.|Không, chai của mình đi nghỉ mát rồi.
t {Affect} là động từ, ảnh hưởng tới. {Effect} là danh từ, sự ảnh hưởng.
q Pollution has a bad ____ on health.|effect|affect|effort|have an effect on
q "Make a difference" nghĩa là gì?|Tạo nên sự khác biệt|Làm bài toán trừ|Cãi nhau|Không dùng do a difference
# 🕰️|Đáng lẽ|Regrets|home
g should have + V3|Tiếc điều đã không làm
p I should have *listened* to you.|Đáng lẽ mình nên nghe bạn.
p You shouldn't have *said* that.|Đáng lẽ bạn không nên nói thế.
p I *regret* not studying harder.|Mình tiếc vì đã không học chăm hơn.
p If I had known, I would have *helped*.|Nếu biết thì mình đã giúp rồi.
p It's too late to *change* it now.|Giờ thay đổi thì quá muộn rồi.
A The tickets are sold out!|Vé bán hết rồi!
B We should have booked earlier.|Đáng lẽ mình nên đặt sớm hơn.
A I told you yesterday!|Hôm qua mình bảo rồi mà!
B I know. I should have listened.|Mình biết. Đáng lẽ mình phải nghe bạn.
h "Cry over spilt milk" nghĩa là gì?|Tiếc chuyện đã rồi|Khóc vì đói sữa|Hay nói: no use crying over spilt milk
w I know. The tickets told me.|Mình biết. Mấy cái vé kể với mình.
t Nói nhanh, {should have} thành {should've}. Đừng viết nhầm thành {should of}.
q You should have ____ me.|told|tell|telling|should have + V3
q "I regret buying it" nghĩa là?|Tôi tiếc vì đã mua nó|Tôi quên mua nó|Tôi muốn mua nó|regret + V-ing: tiếc việc đã làm
# 🚀|Khởi nghiệp|Starting a business|office
g in order to + động từ|Nói mục đích
p She *set* up her own company.|Cô ấy tự lập công ty.
p We need to *raise* some money.|Chúng ta cần gọi vốn.
p The business is *growing* fast.|Việc kinh doanh đang phát triển nhanh.
p You have to take *risks*.|Bạn phải chấp nhận rủi ro.
p We finally broke *even* this year.|Cuối cùng năm nay chúng tôi cũng hoà vốn.
A How's your new business?|Việc kinh doanh mới của bạn sao rồi?
B We broke even last month!|Tháng trước tụi mình hoà vốn rồi!
A That's amazing!|Tuyệt quá!
B It took a lot of hard work.|Phải làm việc cực lắm đó.
h "Think outside the box" nghĩa là gì?|Nghĩ sáng tạo, khác lối mòn|Nghĩ bên ngoài cái hộp|Tìm hướng giải quyết mới
w Yes, my office is a pizza.|Ừ, văn phòng của mình là cái pizza.
t {Rise} là tự tăng: {Prices rise}. {Raise} là nâng lên, gây dựng: {We raise money}.
q Prices ____ every year. (tự tăng)|rise|raise|lift|rise không có tân ngữ
q "Break even" nghĩa là gì?|Hoà vốn|Phá sản|Chia đôi|Không lời không lỗ
# 😤|Tình huống khó xử|Awkward moments|party
g I didn't mean to ...|Mình không cố ý
p I didn't *mean* to hurt you.|Mình không cố ý làm bạn tổn thương.
p It *slipped* my mind.|Mình quên khuấy mất.
p Let's agree to *disagree*.|Thôi thì mỗi người một ý vậy.
p Sorry, I didn't *catch* your name.|Xin lỗi, mình chưa nghe kịp tên bạn.
p Can we *talk* about this later?|Chuyện này nói sau được không?
A You forgot my birthday!|Bạn quên sinh nhật mình rồi!
B I'm so sorry! It slipped my mind.|Mình xin lỗi! Mình quên khuấy mất.
A It's OK. Buy me dinner.|Không sao. Đãi mình ăn tối đi.
B Deal!|Chốt luôn!
h "Put your foot in your mouth" nghĩa là gì?|Lỡ lời|Tập yoga|Nói ra điều khiến mình ngượng
w No, I only eat calendars.|Không, mình chỉ ăn lịch thôi.
t Muốn xin lỗi nhẹ nhàng, {It slipped my mind} nghe tự nhiên hơn {I forgot}.
q "It slipped my mind" nghĩa là?|Tôi quên mất|Tôi bị trượt chân|Tôi đổi ý|slip = tuột khỏi tâm trí
q I didn't mean ____ hurt you.|to|for|in|mean to do = cố ý làm
# 🧩|Suy đoán|Guessing|street
g must be / might be / can't be|Chắc là, có thể là, không thể nào là
p She *must* be tired after the trip.|Chắc cô ấy mệt sau chuyến đi.
p He *might* be at the gym.|Có thể anh ấy đang ở phòng tập.
p That *can't* be true!|Không thể nào là thật!
p They must have *missed* the bus.|Chắc họ lỡ xe buýt rồi.
p It's *likely* to rain tonight.|Tối nay có khả năng mưa.
A Why isn't Tom here yet?|Sao Tom chưa tới nhỉ?
B He might be stuck in traffic.|Chắc cậu ấy bị kẹt xe.
A He must have forgotten!|Chắc chắn cậu ấy quên rồi!
B No, look! There he is!|Không, nhìn kìa! Cậu ấy kia!
h "Out of the blue" nghĩa là gì?|Hoàn toàn bất ngờ|Hết màu xanh|Xảy ra không báo trước
w Yes, he became a traffic light.|Ừ, cậu ấy thành đèn giao thông rồi.
t Đoán là không thể nào thì dùng {can't be}, không dùng {mustn't be}.
q The lights are off. They ____ be home. (chắc không có nhà)|can't|must|should|can't be = không thể nào
q They must ____ missed the bus.|have|had|has|Đoán về quá khứ: must have + V3
# 📰|Tin tức|In the news|class
g according to + nguồn|Dẫn nguồn thông tin
p *According* to the report, prices fell.|Theo báo cáo, giá đã giảm.
p The number has *doubled* since 2020.|Con số đã tăng gấp đôi từ 2020.
p The *government* announced a new law.|Chính phủ công bố luật mới.
p Don't believe *everything* you read.|Đừng tin mọi thứ bạn đọc.
p It turned *out* to be false.|Hoá ra đó là tin sai.
A Did you hear the news?|Bạn nghe tin chưa?
B Yes, but it's fake.|Rồi, nhưng là tin giả đó.
A Really? How do you know?|Thật à? Sao bạn biết?
B Always check the source.|Luôn kiểm tra nguồn nha.
h "Hot off the press" nghĩa là gì?|Tin mới nóng hổi|Báo bị cháy|press là máy in, tin vừa ra lò
w A pigeon texted me.|Một con bồ câu nhắn tin cho mình.
t {News} có chữ s nhưng là số ít: {The news is good}.
q The news ____ good.|is|are|were|news luôn là số ít
q It turned out ____ false.|to be|being|be|turn out to be = hoá ra là
# 🧘|Áp lực và cân bằng|Work-life balance|nature
g It's worth + V-ing|Đáng để làm
p I need to take a *break*.|Mình cần nghỉ một chút.
p I'm completely *burned* out.|Mình kiệt sức hoàn toàn rồi.
p It's worth *spending* time with family.|Rất đáng dành thời gian cho gia đình.
p Learn to say *no* sometimes.|Thỉnh thoảng hãy học cách nói không.
p Don't *take* work home with you.|Đừng mang việc về nhà.
A You look exhausted.|Trông bạn kiệt sức quá.
B I've been working late all week.|Cả tuần nay mình làm khuya.
A You need a day off.|Bạn cần nghỉ một ngày.
B You're right. Work can wait.|Bạn nói đúng. Việc để sau cũng được.
h "Call it a day" nghĩa là gì?|Nghỉ, xong việc hôm nay|Gọi điện mỗi ngày|Let's call it a day = nghỉ thôi
w No, my chair needs a holiday.|Không, cái ghế của mình cần nghỉ mát.
t {Exhausted} đã là rất mệt rồi, nên nói {absolutely exhausted}, không nói {very exhausted}.
q This book is worth ____.|reading|to read|read|worth + V-ing
q "Burned out" nghĩa là gì?|Kiệt sức vì làm quá nhiều|Bị cháy nắng|Nổi giận|Nói về công việc và học tập
# 🎓|Việc học|Education|class
g not only ... but also ...|Không những mà còn
p Practice makes *perfect*.|Có công mài sắt có ngày nên kim.
p He *dropped* out of university.|Anh ấy bỏ học đại học giữa chừng.
p I'm *struggling* with grammar.|Mình đang chật vật với ngữ pháp.
p She *speaks* English fluently.|Cô ấy nói tiếng Anh trôi chảy.
p The more you *practise*, the better you get.|Càng luyện nhiều, bạn càng giỏi.
A How did you learn English?|Bạn học tiếng Anh thế nào?
B I watched films without subtitles.|Mình xem phim không phụ đề.
A Wasn't it difficult?|Không khó à?
B At first, yes. Then it got easier.|Lúc đầu thì có. Rồi dễ dần.
h "Hit the books" nghĩa là gì?|Học hành chăm chỉ|Đánh vào sách|Hay dùng trước kỳ thi
w No, the films learned me.|Không, phim học thuộc mình.
t Anh Anh: {practice} là danh từ, {practise} là động từ. Anh Mỹ viết {practice} cho cả hai.
q The more you read, ____ you learn.|the more|more|the most|the more ..., the more ...
q He speaks English ____.|fluently|fluent|fluency|Bổ nghĩa cho động từ dùng trạng từ
# 🏆|Thành công và thất bại|Success and failure|party
g manage to / succeed in|manage TO do, succeed IN doing
p I *managed* to finish on time.|Mình đã xoay xở xong đúng giờ.
p Learn from your *mistakes*.|Hãy học từ sai lầm của mình.
p She *achieved* her goal at last.|Cuối cùng cô ấy đạt được mục tiêu.
p Never *underestimate* yourself.|Đừng bao giờ đánh giá thấp bản thân.
p Hard work pays *off*.|Chăm chỉ rồi sẽ được đền đáp.
A I passed the exam!|Mình thi đậu rồi!
B Congratulations! I knew it!|Chúc mừng! Mình biết mà!
A I failed twice before.|Trước đó mình trượt hai lần.
B See? Hard work pays off.|Thấy chưa? Chăm chỉ được đền đáp mà.
h "Third time lucky" nghĩa là gì?|Lần thứ ba sẽ thành công|Có ba cơ hội|Người Mỹ nói third time's the charm
w Great! Let's fail again!|Hay quá! Mình trượt tiếp đi!
t Mắc lỗi là {make a mistake}, không phải {do a mistake}.
q I managed ____ finish.|to|in|on|manage to do
q "Hard work pays off" nghĩa là?|Chăm chỉ sẽ có kết quả|Làm nhiều được nghỉ|Trả lương trễ|pay off = được đền đáp
`,
C1: `
# 🎭|Thành ngữ đắt giá|Powerful idioms|party
g Học cả cụm, đừng dịch từng chữ|Nghĩa của idiom khác nghĩa đen
p Let's not beat around the *bush*.|Đừng nói vòng vo nữa.
p It cost an arm and a *leg*.|Nó đắt cắt cổ.
p That's just the tip of the *iceberg*.|Đó mới chỉ là phần nổi của tảng băng.
p He let the cat out of the *bag*.|Anh ấy lỡ làm lộ bí mật.
p We're all in the same *boat*.|Chúng ta đều cùng cảnh ngộ.
A Who told her about the party?|Ai kể cho cô ấy về bữa tiệc vậy?
B Tom let the cat out of the bag.|Tom lỡ miệng làm lộ rồi.
A Again?|Lại nữa à?
B He can't keep a secret!|Cậu ấy chẳng giữ được bí mật!
h "Spill the beans" nghĩa là gì?|Tiết lộ bí mật|Làm đổ đậu|Gần nghĩa với let the cat out of the bag
w Yes, the cat is driving home.|Ừ, con mèo đang lái xe về.
t Dùng một thành ngữ đúng chỗ hay hơn nhồi năm thành ngữ vào một câu.
q "Beat around the bush" nghĩa là?|Nói vòng vo|Đánh vào bụi cây|Đi dạo|Trái nghĩa: get to the point
q "It cost an arm and a leg" nghĩa là?|Rất đắt|Rất nguy hiểm|Rất đau|Nói về giá cả
# 🔄|Đảo ngữ|Inversion|class
g Never / Rarely / Not only + trợ động từ + chủ ngữ|Nhấn mạnh, trang trọng
p Never *have* I seen such a view.|Chưa bao giờ tôi thấy cảnh đẹp đến vậy.
p Rarely *does* he make mistakes.|Hiếm khi anh ấy mắc lỗi.
p Only then did I *realise* the truth.|Mãi lúc đó tôi mới nhận ra sự thật.
p *Little* did they know.|Họ đâu có ngờ.
p Not until later did we *understand*.|Mãi sau này chúng tôi mới hiểu.
A How was the concert?|Buổi hoà nhạc thế nào?
B Never have I heard such a voice!|Chưa bao giờ mình nghe giọng hát như vậy!
A That good?|Hay đến thế cơ à?
B Not only that, she played the piano!|Không chỉ thế, cô ấy còn chơi piano!
h "No sooner had I sat down..." nói về điều gì?|Vừa ngồi xuống thì có chuyện|Không bao giờ ngồi|no sooner ... than = vừa mới ... thì
w No, the piano was asleep.|Không, cây đàn đang ngủ.
t Đảo ngữ hợp với bài viết và bài phát biểu, nói chuyện thường ngày thì dùng ít thôi.
q Never ____ such a mess.|have I seen|I have seen|I saw|Never đứng đầu thì đảo trợ động từ
q Rarely ____ late.|is she|she is|does she|Động từ be thì đảo be lên trước
# 🧪|Diễn đạt thận trọng|Hedging|office
g tend to / appear to / may well|Tránh khẳng định tuyệt đối
p People *tend* to resist change.|Con người có xu hướng ngại thay đổi.
p The results *appear* to be reliable.|Kết quả có vẻ đáng tin cậy.
p This may *well* be the cause.|Đây rất có thể là nguyên nhân.
p There is little *evidence* for this.|Có rất ít bằng chứng cho điều này.
p It is *widely* believed that sleep helps.|Nhiều người tin rằng giấc ngủ có ích.
A So the plan will fail?|Vậy kế hoạch sẽ thất bại à?
B I wouldn't go that far.|Tôi không nói tới mức đó.
A But there are risks.|Nhưng vẫn có rủi ro.
B There may well be, yes.|Rất có thể là có.
h "Not exactly" thường nghĩa là gì?|Không hẳn vậy|Chính xác|Cách nói không đồng ý một cách nhẹ nhàng
w No, the risks are on holiday.|Không, rủi ro đi nghỉ mát rồi.
t Viết học thuật nên tránh {always} và {everyone}. Hãy dùng {often}, {many people}, {suggest}.
q Câu nào hợp văn học thuật nhất?|This suggests that diet matters.|This totally proves it.|Everyone knows it.|suggest nhẹ và chính xác hơn prove
q "I wouldn't go that far" nghĩa là?|Tôi không nói quá đến thế|Tôi không đi xa vậy|Tôi không quan tâm|Dùng để phản đối nhẹ nhàng
# 🎨|Tả bằng từ mạnh|Vivid adjectives|nature
g absolutely + tính từ mạnh|very big = huge, very tired = exhausted
p The view was absolutely *breathtaking*.|Khung cảnh đẹp đến nghẹt thở.
p I'm absolutely *starving*.|Mình đói cồn cào.
p The exam was a *nightmare*.|Bài thi đúng là ác mộng.
p Her speech was deeply *moving*.|Bài phát biểu của cô ấy rất xúc động.
p It's a *stunning* piece of art.|Đó là một tác phẩm tuyệt đẹp.
A How was the mountain?|Núi thế nào?
B Absolutely breathtaking!|Đẹp nghẹt thở!
A Were you tired?|Bạn có mệt không?
B Exhausted, but it was worth it.|Kiệt sức, nhưng rất đáng.
h "Starving" mạnh cỡ nào?|Đói cồn cào|Hơi đói|starving mạnh hơn very hungry
w No, the mountain carried me.|Không, ngọn núi cõng mình.
t Từ thường đi với {very}: {very tired}. Từ mạnh đi với {absolutely}: {absolutely exhausted}.
q Từ mạnh hơn của "very cold" là?|freezing|chilly|cool|very cold = freezing
q Câu nào tự nhiên?|It's absolutely huge.|It's very huge.|It's a bit huge.|huge là từ mạnh, đi với absolutely
# ⚖️|Tranh luận sắc bén|Building an argument|class
g While it is true that ..., ...|Nhượng bộ rồi phản biện
p That *argument* doesn't hold water.|Lập luận đó không vững.
p There are two *sides* to every story.|Chuyện gì cũng có hai mặt.
p The benefits *outweigh* the drawbacks.|Lợi ích lớn hơn bất lợi.
p Let me play devil's *advocate*.|Để mình thử phản biện nhé.
p That's beside the *point*.|Điều đó lạc đề rồi.
A Remote work is always better.|Làm từ xa luôn tốt hơn.
B Let me play devil's advocate.|Để mình thử phản biện nhé.
A Go ahead.|Bạn cứ nói.
B Some people feel lonely at home.|Có người thấy cô đơn khi ở nhà.
h "Sit on the fence" nghĩa là gì?|Không chọn phe nào|Ngồi chơi trên hàng rào|Giữ trung lập, chưa quyết
w Only my sofa can work.|Chỉ ghế sofa của mình làm việc được.
t {Play devil's advocate} là thử nói ý ngược lại để cùng nghĩ kỹ hơn, không phải chống đối.
q "It doesn't hold water" nghĩa là?|Lập luận không vững|Cái ly bị thủng|Trời không mưa|Nói về lý lẽ, bằng chứng
q The benefits ____ the drawbacks.|outweigh|outgo|overdo|outweigh = lớn hơn, nặng hơn
# 💡|Collocation tự nhiên|Natural collocations|office
g make / do / take / pay + danh từ|Người bản xứ luôn dùng theo cặp
p Please *pay* attention to the details.|Hãy chú ý đến chi tiết.
p We need to *reach* a decision today.|Chúng ta cần đi đến quyết định hôm nay.
p She *raised* an interesting question.|Cô ấy nêu một câu hỏi thú vị.
p It *poses* a serious threat.|Điều đó gây ra mối đe doạ nghiêm trọng.
p They *drew* the same conclusion.|Họ rút ra cùng một kết luận.
A Have you reached a decision?|Anh chị đã quyết định chưa?
B Not yet. Someone raised a concern.|Chưa. Có người nêu một lo ngại.
A About the budget?|Về ngân sách à?
B Exactly. It needs attention.|Đúng vậy. Cần để ý chuyện đó.
h Đi với "coffee", từ nào tự nhiên hơn?|strong coffee|powerful coffee|Cà phê đậm luôn là strong coffee
w No, about my new haircut.|Không, về kiểu tóc mới của tôi.
t Nhớ theo cặp: mưa to là {heavy rain}, gió mạnh là {strong wind}.
q "Mưa to" nói tự nhiên là?|heavy rain|strong rain|big rain|heavy rain, strong wind
q ____ attention, please!|Pay|Give to|Make|pay attention = chú ý
# 🎙️|Thuyết trình|Presentations|office
g Let's move on to ... / To sum up, ...|Câu dẫn dắt người nghe
p I'd like to *begin* by thanking you.|Tôi xin bắt đầu bằng lời cảm ơn.
p Let's move *on* to the next slide.|Ta chuyển sang trang tiếp theo.
p This chart *illustrates* the trend.|Biểu đồ này minh hoạ xu hướng.
p To *sum* up, sales have improved.|Tóm lại, doanh số đã cải thiện.
p I'd be *happy* to take questions.|Tôi sẵn lòng trả lời câu hỏi.
A Any questions so far?|Đến đây có câu hỏi nào không ạ?
B Could you go back one slide?|Chị lùi lại một trang được không?
A Of course. This one?|Tất nhiên. Trang này ạ?
B Yes. What does the red line show?|Vâng. Đường màu đỏ thể hiện điều gì?
h "Elephant in the room" là gì?|Vấn đề ai cũng né nói tới|Con voi trong phòng họp|Chuyện hiển nhiên nhưng không ai nhắc
w Yes. Can the slide sing?|Vâng. Trang này biết hát không?
t Dừng một nhịp sau ý quan trọng. Khoảng lặng giúp người nghe nhớ lâu hơn.
q Kết thúc bài nói, bạn dùng?|To sum up,|To begin with,|For example,|To sum up = tóm lại
q "Let's move on" nghĩa là?|Chuyển sang phần tiếp|Dọn nhà|Đứng dậy|move on = sang phần tiếp theo
# 🧠|Tâm lý|The human mind|home
g cannot help + V-ing|Không thể không làm
p I couldn't help *laughing*.|Mình không nhịn được cười.
p She jumped to *conclusions*.|Cô ấy vội vàng kết luận.
p He's in *denial* about it.|Anh ấy đang chối bỏ sự thật.
p Trust your *gut* feeling.|Hãy tin vào trực giác của bạn.
p It's all in your *mind*.|Tất cả chỉ là do bạn nghĩ thôi.
A He didn't reply. He hates me!|Anh ấy không trả lời. Anh ấy ghét mình!
B Don't jump to conclusions.|Đừng vội kết luận.
A You think he's just busy?|Bạn nghĩ anh ấy chỉ bận thôi à?
B Probably. Give it a day.|Chắc vậy. Chờ một ngày xem.
h "Sleep on it" nghĩa là gì?|Để mai rồi quyết định|Ngủ đè lên nó|Suy nghĩ qua một đêm
w Yes, he is busy hating you.|Ừ, anh ấy bận ghét bạn.
t {Gut} đọc gần như chữ gắt trong tiếng Việt, đừng đọc thành gút nhé.
q I couldn't help ____.|laughing|laugh|to laugh|can't help + V-ing
q "Jump to conclusions" nghĩa là?|Kết luận vội vàng|Nhảy lên vui mừng|Kết thúc bài nói|Khi chưa đủ thông tin
# 🌐|Công nghệ và tương lai|Technology and society|office
g will have + V3|Việc sẽ hoàn tất trước một mốc tương lai
p AI is *transforming* the way we work.|AI đang thay đổi cách chúng ta làm việc.
p This phone is state of the *art*.|Điện thoại này hiện đại bậc nhất.
p Some jobs will become *obsolete*.|Một số nghề sẽ trở nên lỗi thời.
p We must protect our *privacy*.|Chúng ta phải bảo vệ quyền riêng tư.
p It's a double-edged *sword*.|Đó là con dao hai lưỡi.
A Will robots take our jobs?|Robot sẽ lấy việc của chúng ta chứ?
B Some jobs, perhaps.|Có lẽ là một số việc.
A So what should we do?|Vậy ta nên làm gì?
B Keep learning new skills.|Không ngừng học kỹ năng mới.
h "Low battery" vui miệng nói về người thì là?|Kiệt sức, hết năng lượng|Người thấp bé|Cách nói vui: người cũng cần sạc pin
w Let's marry the robots.|Mình cưới robot đi.
t Chữ w trong {sword} là âm câm, không đọc lên.
q "A double-edged sword" nghĩa là?|Con dao hai lưỡi|Thanh kiếm quý|Vũ khí cổ|Vừa có lợi vừa có hại
q By 2030, they ____ the bridge.|will have finished|will finishing|have finish|By + mốc tương lai: will have + V3
# 🕵️|Sắc thái từ|Shades of meaning|class
g slim / skinny, curious / nosy|Cùng ý nhưng khác thái độ
p She's *curious*, not nosy.|Cô ấy tò mò ham hiểu biết, chứ không tọc mạch.
p He's *thrifty* with his money.|Anh ấy chi tiêu tiết kiệm.
p She is *confident*, not arrogant.|Cô ấy tự tin chứ không kiêu ngạo.
p The room is small but *cosy*.|Căn phòng nhỏ nhưng ấm cúng.
p He's *assertive* in meetings.|Anh ấy quyết đoán trong các cuộc họp.
A Is your new flat small?|Căn hộ mới của bạn nhỏ à?
B I prefer the word cosy!|Mình thích gọi là ấm cúng hơn!
A And your neighbour is nosy?|Còn hàng xóm thì tọc mạch à?
B Let's say she's very curious.|Cứ cho là cô ấy rất tò mò đi.
h "Bossy" là khen hay chê?|Chê: hay ra lệnh|Khen: giống sếp|bossy = thích sai bảo người khác
w No, she lives in my fridge.|Không, cô ấy sống trong tủ lạnh nhà mình.
t Chọn từ khen hay chê sẽ đổi hẳn cảm giác câu nói: {slim} là khen, {skinny} thường là chê.
q Từ nào mang nghĩa khen?|thrifty|stingy|greedy|thrifty = tiết kiệm, stingy = keo kiệt
q Từ nào mang nghĩa chê?|nosy|curious|friendly|nosy = tọc mạch
# 📝|Viết học thuật|Academic writing|class
g Furthermore / Nevertheless / Consequently|Thêm ý, tương phản, kết quả
p This essay will *examine* both views.|Bài viết này sẽ xem xét cả hai quan điểm.
p The data *clearly* shows an increase.|Dữ liệu cho thấy rõ sự gia tăng.
p *Nevertheless*, some problems remain.|Tuy nhiên, vẫn còn một số vấn đề.
p Education *plays* a vital role.|Giáo dục đóng vai trò thiết yếu.
p Further *research* is needed.|Cần nghiên cứu thêm.
A Can you check my essay?|Bạn xem giúp bài luận của mình được không?
B Sure. You used "good" ten times.|Được. Bạn dùng từ "good" mười lần.
A What should I use instead?|Vậy nên dùng từ gì thay?
B Try "beneficial" or "effective".|Thử "beneficial" hoặc "effective" xem.
h "et al." trong bài nghiên cứu nghĩa là gì?|Và các cộng sự|Và hết|Viết tắt từ tiếng Latin
w Just add more pictures of cats.|Cứ thêm nhiều hình mèo vào.
t Văn học thuật không viết tắt: {do not} thay cho {don't}, {cannot} thay cho {can't}.
q Từ nào chỉ sự tương phản?|Nevertheless|Furthermore|Consequently|Nevertheless = tuy nhiên
q Education plays a vital ____.|role|rule|roll|play a role = đóng vai trò
# 🏁|Nói như người bản xứ|Speaking like a native|street
g rút gọn và nối âm|What are you → Whatcha, going to → gonna
p *Fair* enough.|Cũng hợp lý.
p I'm not *feeling* it today.|Hôm nay mình không có hứng.
p You nailed *it*!|Bạn làm quá xuất sắc!
p It's not my cup of *tea*.|Đó không phải gu của mình.
p Long *time* no see!|Lâu rồi không gặp!
A Long time no see! How's life?|Lâu quá không gặp! Cuộc sống sao rồi?
B Can't complain. You?|Cũng ổn. Còn bạn?
A Busy, but in a good way.|Bận, nhưng bận vui.
B Let's catch up over coffee!|Đi cà phê tám chuyện nhé!
h "Spill the tea" trên mạng nghĩa là gì?|Kể chuyện hậu trường đi|Làm đổ trà|tea ở đây là chuyện để tám
w Good, I'm a busy banana.|Tốt, mình là quả chuối bận rộn.
t Nói nối âm cho tự nhiên: {nailed it} và {cup of tea} đọc liền thành một hơi.
q "It's not my cup of tea" nghĩa là?|Không phải gu của tôi|Không phải ly trà của tôi|Tôi không uống trà|Nói về sở thích
q "You nailed it!" nghĩa là gì?|Bạn làm xuất sắc!|Bạn đóng đinh rồi!|Bạn làm hỏng rồi!|Lời khen thân mật
`,
};
