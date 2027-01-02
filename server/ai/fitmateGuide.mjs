// What the chat knows about FitMate itself: the brand, every tool on the site and how to use it.
// Each answer describes something a shopper can really do today. When a page changes, change its answer here too.

import { brandStory } from '../data/brandStory.mjs';
import { affiliateProgram, CLICK_DAYS } from '../services/affiliate.mjs';
import { canSendEmail } from '../services/mailer.mjs';

const money = (n) => `${Number(n).toLocaleString('vi-VN')}đ`;
const HOTLINE = '1900 27 27 37';

const CATEGORY_NAMES = { top: 'áo', outerwear: 'áo khoác', bottom: 'quần', footwear: 'giày', accessory: 'phụ kiện' };

/** What is on sale right now, counted from the live catalogue. */
function range(products) {
  const live = products.filter((p) => p.inStock);
  if (!live.length) return '';
  const kinds = Object.entries(CATEGORY_NAMES)
    .map(([category, label]) => [live.filter((p) => p.category === category).length, label])
    .filter(([count]) => count > 0)
    .map(([count, label]) => `${count} mẫu ${label}`);
  const prices = live.map((p) => p.price);
  return `Shop đang có ${kinds.join(', ')} cho nam và nữ, giá từ **${money(Math.min(...prices))}** đến **${money(Math.max(...prices))}**.`;
}

/** The opening of a milestone, short enough for a chat bubble. */
const firstSentences = (milestone) => milestone.body.vi.match(/[^.!?]+(?:\.(?=\d)[^.!?]+)*[.!?]+/g).slice(0, 2).join('').trim();

// General facts about the fabrics in the catalogue, for "linen với cotton khác nhau thế nào"
const FABRICS = [
  ['cotton', 'Cotton', 'mềm, thấm mồ hôi, dễ giặt, hợp mặc hằng ngày; vải dày thì lâu khô hơn'],
  ['linen|vải lanh', 'Linen', 'thoáng và nhanh khô nhất, hợp ngày nóng; dễ nhăn và hơi thô tay lúc mới mặc'],
  ['denim', 'Denim', 'dày, bền, đứng phom; nóng hơn vải mỏng khi mặc trời oi'],
  ['kaki|twill', 'Kaki (twill)', 'dày dặn, giữ phom, trông lịch sự hơn denim; ít thoáng hơn linen'],
  ['polyester', 'Polyester', 'nhẹ, ít nhăn, nhanh khô; thấm mồ hôi kém nên dễ bí khi trời nóng'],
  ['bamboo|sợi tre', 'Bamboo', 'mềm, mịn, thoáng; thường được pha với sợi khác để bền và ít nhăn hơn'],
  ['nỉ', 'Nỉ', 'dày, mềm, giữ ấm tốt, hợp ngày se lạnh; lâu khô'],
  ['len', 'Len', 'giữ ấm tốt, co giãn; cần giặt nhẹ tay để không bai hoặc xù'],
  ['tuyết mưa', 'Tuyết mưa', 'mặt vải mịn, rũ nhẹ, ít nhăn, hợp quần tây đi làm'],
];
const FABRIC = `(?<!\\p{L})(?:${FABRICS.map(([names]) => names).join('|')})(?!\\p{L})`;
const COMPARES = '(?:khác|so sánh|hơn|nên chọn|(?:loại|cái|vải) nào)';
// Two different fabrics in one sentence, with a comparing word before or after them
const ASKS_FABRICS = new RegExp(
  `${COMPARES}[^|]*(${FABRIC})[^|]{0,40}(?!\\1)${FABRIC}|(${FABRIC})[^|]{0,40}(?!\\2)${FABRIC}[^|]*${COMPARES}`, 'u');

function describeFabrics(asked = '') {
  const named = FABRICS.filter(([names]) => new RegExp(`(?<!\\p{L})(?:${names})(?!\\p{L})`, 'u').test(asked));
  const lines = (named.length > 1 ? named : FABRICS).map(([, name, facts]) => `• **${name}**: ${facts}.`);
  const has = (name) => named.some((fabric) => fabric[1] === name);
  const pick = /nóng|hè|mát|oi/.test(asked) && has('Linen') ? '\nTrời nóng thì **linen** mát hơn. Ngại vải nhăn thì bạn chọn linen pha.'
    : /lạnh|đông|ấm/.test(asked) && has('Len') && has('Nỉ') ? '\nCần giữ ấm thì cả hai đều hợp: **len** gọn và lịch sự hơn, **nỉ** thoải mái và dễ giặt hơn.' : '';
  return `${lines.join('\n')}${pick}\nChất liệu cụ thể của từng mẫu ghi ở trang sản phẩm.`;
}

// `ask` is matched against what the shopper typed and its normalised form.
// `instead` lists the intents this answer takes the place of, so "hủy đơn hàng thế nào" is not met with a request to sign in.
const TOPICS = [
  {
    key: 'intro',
    general: true,
    ask: /giới thiệu.{0,20}(fitmate|shop|web|trang|cửa hàng|thương hiệu|dự án|bên (mình|bạn))|(fitmate|shop|web|website|trang này|thương hiệu|bên (mình|bạn)|dự án)( này| mình| bạn)?((?<!slogan.{0,12}) là gì| là shop gì| là web gì| làm gì| chuyên (về )?gì| (có )?bán (những |đồ )?gì| có gì)|(biết|kể|nói).{0,12} về (fitmate|shop|web)/,
    instead: ['store_info', 'product_search'],
    links: [['Câu chuyện FitMate', '/about'], ['Xem sản phẩm', '/shop']],
    chips: ['FitMate có những chức năng gì?', 'Vì sao nên mua ở FitMate?', 'Bộ sưu tập có gì?'],
    answer: ({ products }) =>
      `**FitMate** là shop thời trang nam nữ bán hoàn toàn trực tuyến, với tinh thần "Phối đúng gu – Đẹp theo cách bạn". Shop giúp bạn giải quyết hai chuyện hay gặp khi mua đồ qua mạng: mặc không vừa, và mua về không biết phối với gì.\n• ${range(products)}\n• Mỗi mẫu có bảng size, số lượng còn của từng size và gợi ý món mặc cùng.\n• Có công cụ phối đồ AI, thử đồ lên ảnh và xem đồ 3D để bạn xem trước khi đặt.\n• Nhận hàng chưa vừa thì đổi size tận nhà trong 15 ngày.`,
  },
  {
    key: 'features',
    general: true,
    ask: /(chức năng|tính năng|tiện ích|công cụ|dịch vụ)|(web|website|trang|fitmate|shop|app).{0,12}(làm được|giúp được|hỗ trợ).{0,10}gì|(hướng dẫn|cách) (sử dụng|dùng|xài) (web|website|trang|fitmate|app)/,
    instead: ['store_info', 'product_search'],
    links: [['Phối đồ AI', '/stylist'], ['Thử đồ lên ảnh', '/fitting-room?mode=ai-photo'], ['Xem đồ 3D', '/3d-view']],
    chips: ['Phối đồ AI dùng thế nào?', 'Thử đồ lên ảnh thế nào?', 'FitClub có lợi gì?'],
    answer: () =>
      'FitMate có đủ công cụ từ lúc chọn đồ đến sau khi nhận hàng:\n• **Phối đồ AI**: chọn dịp, phong cách và ngân sách để có sẵn vài bộ còn hàng.\n• **Thử đồ lên ảnh**: ghép quần áo lên ảnh của bạn hoặc ảnh người mẫu.\n• **Xem đồ 3D**: xoay món đồ để xem mặt trước, mặt sau.\n• **Chọn size**: nhập chiều cao, cân nặng ở trang sản phẩm, hoặc hỏi mình ngay tại đây.\n• **Tìm kiếm và so sánh**: gõ câu tự nhiên như "áo polo nam dưới 400k", so sánh tối đa 3 mẫu.\n• **Hỏi ý kiến bạn bè**: gửi link hoặc mã QR để bạn bè góp ý bộ đồ.\n• **Đơn hàng**: theo dõi, đổi địa chỉ, hủy đơn và đổi size trong 15 ngày.\n• **FitClub**: tích điểm, đổi voucher, giới thiệu bạn bè và tiếp thị liên kết.\nBạn muốn biết kỹ phần nào thì hỏi mình nhé.',
  },
  {
    key: 'why',
    ask: /uy tín|đáng tin|tin tưởng được|lừa đảo|chính hãng|hàng (giả|nhái|fake|auth)|(vì sao|tại sao|sao).{0,12}(nên )?(chọn|mua).{0,12}(fitmate|shop|ở đây)|(điểm mạnh|ưu điểm|nổi bật|khác biệt).{0,25}(fitmate|shop|web)|(fitmate|shop|web).{0,20}(điểm mạnh|ưu điểm|khác biệt|có gì (hay|đặc biệt|nổi bật|khác))|khác gì.{0,12}(shop|web|chỗ|nơi) khác/,
    instead: ['compare_products', 'store_info', 'product_search', 'collections_new'],
    links: [['Câu chuyện FitMate', '/about'], ['Giao nhận và đổi trả', '/stores']],
    chips: ['Chính sách đổi trả', 'Phí ship bao nhiêu?', 'FitMate có những chức năng gì?'],
    answer: () =>
      'Bạn yên tâm mua ở FitMate vì mọi thứ đều xem và kiểm tra được trước khi trả tiền:\n• Mỗi mẫu ghi rõ chất liệu, bảng size và số lượng còn của từng size.\n• Bạn thử đồ lên ảnh, xem 3D và phối sẵn cả bộ trước khi đặt.\n• Trả tiền khi nhận hàng, được mở kiểm tra đúng màu và size trước khi trả tiền.\n• Đổi size tận nhà trong 15 ngày; lỗi do sản xuất thì FitMate chịu phí vận chuyển hai chiều.\n• Đánh giá của khách đã mua được đánh dấu riêng để bạn tham khảo.\nFitMate chỉ bán đồ mang thương hiệu FITMATE.',
  },
  {
    key: 'bot',
    ask: /(bạn|em|bot|chatbot|trợ lý|ad|shop) (là ai|tên (là )?gì|là (người|robot|bot|ai|máy))|(bạn|em|bot|chatbot|trợ lý)( này)? (có thể )?(giúp|làm|biết|hỗ trợ|tư vấn)( mình| tôi)?( được)? (những )?gì|(bạn|em|shop|đây).{0,12}(phải|là) (là )?(người thật|robot|bot|ai(?!\p{L}))|đang (nói chuyện|chat) với (ai|người|bot|máy)/u,
    instead: ['store_info'],
    links: [],
    chips: ['FitMate có những chức năng gì?', 'Tư vấn size giúp mình', 'Gợi ý phối đồ đi làm dưới 900k'],
    answer: () =>
      `Mình là trợ lý AI của FitMate. Mình giúp bạn:\n• Tìm sản phẩm theo loại, màu, size và ngân sách, kèm tồn kho hiện tại.\n• Chọn size theo chiều cao, cân nặng và phối đồ theo dịp hoặc theo ảnh bạn gửi.\n• Tra cứu đơn hàng của bạn, giải thích phí ship, đổi trả, thanh toán và ưu đãi.\n• Hướng dẫn mọi chức năng trên web FitMate.\nNếu bạn muốn nói chuyện với nhân viên, gọi **${HOTLINE}** (08:30–22:00).`,
  },
  {
    key: 'stylist',
    ask: /phối đồ (bằng |với |tự động |thông minh )?ai(?!\p{L})|ai (tự )?phối đồ|ai stylist|stylist|(trang|mục|công cụ|chức năng|tính năng|phần) phối đồ|fitmate studio|(?<!\p{L})studio|phối đồ (dùng|sử dụng|hoạt động)/u,
    instead: ['outfit_styling', 'product_search', 'compare_products'],
    links: [['Mở Phối đồ AI', '/stylist']],
    chips: ['Gợi ý phối đồ đi làm dưới 900k', 'Thử đồ lên ảnh thế nào?', 'Tủ đồ cá nhân là gì?'],
    answer: () =>
      '**Phối đồ AI** ghép sẵn cả bộ từ những món còn hàng:\n1. Mở trang Phối đồ AI, chọn đồ nam hoặc nữ, dịp mặc và phong cách.\n2. Kéo ngân sách, bỏ màu bạn không thích, hoặc gõ thẳng điều bạn muốn như "nam đi học 500k".\n3. Xem các bộ gợi ý, đổi từng món chưa ưng rồi thêm cả bộ vào giỏ.\nBạn đăng nhập thì phối được cùng đồ đang có trong tủ và lưu bộ ưng ý. Bạn cũng có thể nói dịp và ngân sách ngay đây, mình phối luôn.',
  },
  {
    key: 'tryon',
    ask: /thử (đồ|quần áo|áo|quần|trang phục|đầm|váy).{0,20}(ảo|online|trực tuyến|ảnh|hình|web|ai(?!\p{L}))|(phòng|cách|chức năng|tính năng|công cụ|muốn|trang|cho) thử đồ|thử đồ (thế nào|sao|như|được|ở)|mặc thử|ướm thử|ghép (ảnh|hình|đồ|quần áo)|thử lên (ảnh|người|hình)|(?<!\p{L})(try[ -]?on|ar)(?!\p{L})/u,
    instead: ['outfit_styling', 'product_search', 'stock_price'],
    links: [['Mở phòng thử đồ', '/fitting-room?mode=ai-photo']],
    chips: ['Ảnh của mình có bị đăng lên không?', 'Xem đồ 3D thế nào?', 'Hỏi ý kiến bạn bè thế nào?'],
    answer: () =>
      '**Thử đồ lên ảnh** giúp bạn xem bộ đồ trông thế nào khi mặc:\n1. Mở phòng thử đồ, chọn ảnh người mẫu có sẵn hoặc tải ảnh của bạn lên. Ảnh chụp một mình, rõ, đứng thẳng, thấy cả người thì đẹp nhất.\n2. Chọn áo, áo khoác, quần, giày hoặc phụ kiện.\n3. Bấm **Ghép ảnh**, đợi một chút rồi kéo thanh trượt để so ảnh trước và sau. Bạn tải ảnh về hoặc gửi bạn bè góp ý được.\nẢnh ghép để xem phong cách và màu sắc; còn vừa hay không thì bạn dựa vào bảng size nhé. Dưới mỗi mẫu mình gợi ý cũng có nút **Ghép ảnh** để thử nhanh.',
  },
  {
    key: 'view3d',
    ask: /(?<![\p{L}\p{N}])3d(?![\p{L}\p{N}])|xoay 360|360 độ|360°/u,
    instead: ['product_search', 'outfit_styling'],
    links: [['Mở Xem đồ 3D', '/3d-view']],
    chips: ['Thử đồ lên ảnh thế nào?', 'Phối đồ AI dùng thế nào?'],
    answer: () =>
      '**Xem đồ 3D** cho bạn xoay món đồ để xem đủ các góc trước khi mua. Bạn mở trang Xem đồ 3D, tìm theo tên, màu hoặc mã sản phẩm, rồi kéo để xoay. Ưng thì bấm **Chọn size & mua** ngay tại đó. Trang này để xem món đồ; muốn xem trên người thì bạn dùng phòng thử đồ.',
  },
  {
    key: 'sizetool',
    ask: /(xem|có|tìm) bảng (size|số đo)|bảng (size|số đo) (ở đâu|đâu)|(công cụ|chức năng|tính năng).{0,10}size|(cách|tự) đo (size|số đo|người)|fit ?finder/,
    instead: ['size_advice', 'product_search'],
    links: [['Chọn sản phẩm để xem size', '/shop']],
    chips: ['Nam 1m72 65kg mặc size nào?', 'Không vừa thì đổi thế nào?'],
    answer: () =>
      'Mỗi trang sản phẩm đều có bảng số đo riêng và nút **Gợi ý size**: bạn nhập chiều cao, cân nặng, dáng người và sở thích mặc ôm hay rộng để xem size hợp. Bạn lưu số đo trong tài khoản thì lần sau không cần nhập lại. Hoặc bạn gửi mình chiều cao, cân nặng và mẫu đang xem, mình tra bảng size giúp luôn.',
  },
  {
    key: 'search',
    ask: /(cách|làm sao|hướng dẫn).{0,12}(tìm kiếm|tìm sản phẩm|tìm đồ|lọc)|(chức năng|tính năng|công cụ) (tìm kiếm|lọc)|(thanh|ô) tìm kiếm|bộ lọc/,
    instead: ['product_search'],
    links: [['Mở cửa hàng', '/shop']],
    chips: ['Tìm áo polo nam dưới 400k', 'So sánh sản phẩm ở đâu?'],
    answer: () =>
      'Bạn bấm biểu tượng tìm kiếm trên đầu trang và gõ như đang nói chuyện, ví dụ "áo polo nam dưới 400k" hoặc "quần jeans nữ màu đen". Ở trang cửa hàng, bạn lọc thêm theo loại đồ, màu, size và giá. Nhanh nhất là nói cho mình loại đồ, size và ngân sách, mình lọc đúng mẫu còn hàng.',
  },
  {
    key: 'fabrics',
    ask: ASKS_FABRICS,
    instead: ['compare_products', 'material_info', 'product_search', 'outfit_styling'],
    links: [['Mở cửa hàng', '/shop']],
    chips: ['Tìm áo sơ mi nam dưới 400k', 'Cách giặt và bảo quản đồ?'],
    answer: ({ asked }) => describeFabrics(asked),
  },
  {
    key: 'compare',
    ask: /(cách|chức năng|tính năng|công cụ|hướng dẫn|nút) so sánh|so sánh.{0,20}(ở đâu|kiểu gì|bằng cách nào|thế nào)|so sánh (tối đa|được mấy|được bao nhiêu)/,
    instead: ['compare_products', 'product_search'],
    links: [['Chọn mẫu để so sánh', '/shop']],
    chips: ['Tìm áo sơ mi nam dưới 400k'],
    answer: () =>
      'Bạn bấm nút so sánh trên từng sản phẩm để ghim, tối đa **3 mẫu** cùng lúc, rồi mở bảng so sánh để xem giá, chất liệu và phom cạnh nhau. Bạn cũng có thể hỏi mình tìm mẫu rồi nhắn "so sánh 2 mẫu trên", mình phân tích và nói nên chọn mẫu nào.',
  },
  {
    key: 'buying',
    ask: /(cách|làm sao|hướng dẫn|muốn|quy trình|các bước).{0,14}(đặt hàng|mua hàng|đặt mua|đặt đồ|order)|(đặt hàng|mua hàng|đặt mua) (thế nào|như thế nào|ra sao|sao|kiểu gì|ở đâu)|(đặt|mua).{0,20}(không cần|cần|phải|có cần).{0,10}(tài khoản|đăng ký|đăng nhập)/,
    instead: ['order_lookup', 'store_info', 'product_search'],
    links: [['Mở cửa hàng', '/shop'], ['Tới thanh toán', '/checkout']],
    chips: ['Có những cách thanh toán nào?', 'Phí ship bao nhiêu?', 'Theo dõi đơn hàng ở đâu?'],
    answer: ({ payments }) =>
      `Đặt hàng ở FitMate chỉ mất vài bước, **không bắt buộc có tài khoản**:\n1. Mở sản phẩm, chọn màu và size rồi bấm **Thêm vào giỏ**.\n2. Mở giỏ hàng và bấm thanh toán, điền tên, số điện thoại và địa chỉ nhận.\n3. Nhập mã giảm giá nếu có, chọn cách trả tiền: ${payments.join(', ')}.\n4. Bấm **Hoàn tất đặt hàng** và giữ lại mã đơn (dạng FM-...) để theo dõi.\nĐăng nhập trước khi mua thì bạn được tích điểm và xem lại đơn dễ hơn.`,
  },
  {
    key: 'changeorder',
    ask: /(hủy|huỷ) (đơn|hàng|đặt)|(muốn|cách) (hủy|huỷ)|(đổi|sửa|thay|nhầm|sai) địa chỉ/,
    instead: ['order_lookup', 'store_info', 'return_policy', 'product_search'],
    links: [['Mở đơn hàng', '/orders']],
    chips: ['Theo dõi đơn hàng ở đâu?', 'Chính sách đổi trả'],
    answer: () =>
      `Bạn tự hủy đơn hoặc đổi địa chỉ nhận được khi đơn còn ở trạng thái **Đã xác nhận**:\n1. Mở trang Đơn hàng. Bạn mua không đăng nhập thì nhập mã đơn và số điện thoại.\n2. Chọn **Hủy đơn hàng** hoặc phần đổi địa chỉ, rồi xác nhận.\nĐơn đã sang đóng gói hoặc đang giao thì bạn gọi **${HOTLINE}** (08:30–22:00) để nhân viên hỗ trợ.`,
  },
  {
    key: 'track',
    ask: /(cách|làm sao|hướng dẫn|chỗ|xem).{0,14}(theo dõi|tra cứu|kiểm tra|xem) đơn|(theo dõi|tra cứu|kiểm tra|xem lại) đơn( hàng)?( đã đặt)?( của mình)? (ở đâu|thế nào|như thế nào|sao|kiểu gì|bằng)/,
    instead: ['order_lookup', 'store_info', 'product_search'],
    links: [['Tra cứu đơn hàng', '/orders']],
    chips: ['Hủy đơn hàng thế nào?', 'Giao hàng mất bao lâu?'],
    answer: () =>
      'Bạn mở trang **Tra cứu đơn** để xem đơn đang ở bước nào: xác nhận, đóng gói, đang giao hay đã giao. Đã đăng nhập thì mọi đơn hiện sẵn; mua không đăng nhập thì nhập mã đơn (FM-...) và số điện thoại nhận hàng. Bạn cũng có thể gửi mã đơn kèm số điện thoại cho mình tra ngay tại đây.',
  },
  {
    key: 'exchange',
    ask: /(cách|làm sao|hướng dẫn|thủ tục|quy trình|các bước|muốn|đăng ký|yêu cầu).{0,14}(đổi (size|trả|hàng|màu)|trả hàng)|(đổi (size|trả|hàng)|trả hàng) (thế nào|như thế nào|ra sao|kiểu gì|ở đâu|làm sao)|(không|chưa) vừa.{0,12}(sao|thế nào|đổi)/,
    instead: ['return_policy', 'size_advice', 'product_search', 'order_lookup', 'store_info'],
    links: [['Đăng ký đổi size', '/orders'], ['Chính sách đổi trả', '/returns']],
    chips: ['Theo dõi đơn hàng ở đâu?', 'Tư vấn size giúp mình'],
    answer: () =>
      'Bạn đổi size tận nhà trong **15 ngày kể từ ngày đặt**, không cần tới cửa hàng:\n1. Khi đã nhận hàng, mở trang Đơn hàng, chọn đơn và bấm **Đổi size / Trả hàng 15 ngày**.\n2. Chọn món cần đổi, lý do và size mới, rồi gửi yêu cầu.\n3. FitMate kiểm tra kho và xác nhận, shipper tới lấy món cũ và giao size mới.\nMón đổi cần còn tem mác và chưa giặt. Lỗi do sản xuất thì FitMate chịu phí vận chuyển hai chiều hoặc hoàn tiền trong 24–48 giờ làm việc sau khi nhận lại hàng.',
  },
  {
    key: 'fitclub',
    ask: /(fitclub|thành viên|hội viên).{0,25}(là gì|gì|lợi|quyền|hạng|thế nào|sao|đăng ký|miễn phí)|(đăng ký|tạo|mở|lập) (tài khoản|thành viên|fitclub|hội viên)|(cách|làm sao).{0,10}(đăng ký|đăng nhập)|quyền lợi (thành viên|hội viên)|hạng (thành viên|hội viên|bạc|vàng|vip)/,
    instead: ['promotions', 'store_info', 'product_search'],
    links: [['Tài khoản FitClub', '/account']],
    chips: ['Điểm FitPoint dùng thế nào?', 'Mã giới thiệu bạn bè là gì?', 'Ưu đãi hiện có gì?'],
    answer: ({ vouchers }) => {
      const welcome = vouchers.find((v) => v.code === 'FITCLUB50K');
      return `**FitClub** là chương trình thành viên miễn phí của FitMate. Bạn bấm **Đăng nhập / FitClub** trên đầu trang, đăng ký bằng họ tên, email, số điện thoại và mật khẩu. Thành viên được:\n${
        welcome ? `• Dùng mã **FITCLUB50K** giảm ${money(welcome.value)} cho đơn từ ${money(welcome.minSubtotal)}.\n` : ''
      }• Tích FitPoint sau mỗi đơn giao thành công và đổi ra voucher.\n• Có mã giới thiệu riêng để rủ bạn bè.\n• Lưu số đo, địa chỉ, tủ đồ, bộ phối và danh sách yêu thích.\n• Nhận báo khi size bạn chờ có hàng lại.`;
    },
  },
  {
    key: 'points',
    ask: /fit ?point|tích điểm|điểm (thưởng|tích lũy|tích luỹ)|đổi (điểm|quà)|(dùng|xài|tiêu) điểm/,
    instead: ['promotions', 'product_search', 'return_policy'],
    links: [['Xem điểm và đổi quà', '/account']],
    chips: ['Mã giới thiệu bạn bè là gì?', 'Ưu đãi hiện có gì?'],
    answer: () =>
      '**FitPoint** là điểm thưởng của thành viên FitClub:\n• Mỗi **10.000đ** trong đơn được 1 điểm, cộng khi đơn giao thành công.\n• Khi thanh toán, 1 điểm trừ **100đ**, tối đa 20% tiền hàng.\n• Hoặc đổi voucher trong tài khoản: 100 điểm lấy mã giảm **30.000đ** (đơn từ 199.000đ), 200 điểm lấy **75.000đ** (đơn từ 399.000đ), 350 điểm lấy **150.000đ** (đơn từ 599.000đ). Mã dùng một lần trong 90 ngày.\n• Từ 250 điểm, bạn được gói quà miễn phí.',
  },
  {
    key: 'referral',
    ask: /mã giới thiệu|giới thiệu (cho )?(bạn bè|bạn mình|người quen|người khác)|(rủ|mời) bạn|referral/,
    instead: ['promotions', 'product_search'],
    links: [['Lấy mã giới thiệu', '/account']],
    chips: ['Điểm FitPoint dùng thế nào?', 'Tiếp thị liên kết là gì?'],
    answer: () =>
      'Mỗi thành viên FitClub có một **mã giới thiệu** (dạng REF-...) trong mục Tài khoản. Bạn bè nhập mã đó khi thanh toán **đơn đầu tiên** thì được giảm **50.000đ**; khi đơn giao thành công, bạn được cộng **500 FitPoint**. Bạn không tự dùng mã của chính mình được.',
  },
  {
    key: 'affiliate',
    ask: /tiếp thị liên kết|affiliate|hoa hồng|cộng tác viên|(?<!\p{L})ctv(?!\p{L})|kiếm tiền|bán hàng (cùng|cho|với) (fitmate|shop)/u,
    instead: ['promotions', 'store_info', 'product_search'],
    links: [['Mở Tiếp thị liên kết', '/affiliate']],
    chips: ['Mã giới thiệu bạn bè là gì?', 'FitMate có những chức năng gì?'],
    answer: ({ db }) => {
      const s = affiliateProgram(db).settings;
      if (!s.enabled) return 'Chương trình **Tiếp thị liên kết** của FitMate đang tạm dừng nhận đăng ký. Trong lúc đó bạn vẫn dùng được mã giới thiệu bạn bè trong mục Tài khoản.';
      const rates = Object.entries(s.rates).filter(([key]) => CATEGORY_NAMES[key]).map(([key, pct]) => `${CATEGORY_NAMES[key]} ${String(pct).replace('.', ',')}%`);
      return `**Tiếp thị liên kết**: bạn chia sẻ link sản phẩm và nhận hoa hồng khi có người mua qua link.\n• Hoa hồng: ${rates.join(', ')}, tối đa ${money(s.maxPerOrder)} mỗi đơn.\n• Đơn được tính khi người mua đặt trong ${CLICK_DAYS} ngày sau khi bấm link.\n• Rút từ **${money(s.minPayout)}** về tài khoản ngân hàng.\nBạn đăng nhập, mở trang Tiếp thị liên kết, điền kênh chia sẻ và tài khoản nhận tiền. FitMate duyệt xong là lấy link ngay tại đó.`;
    },
  },
  {
    key: 'password',
    ask: /(quên|đổi|đặt lại|khôi phục|lấy lại|mất) (mật khẩu|pass)|(không|ko) (đăng nhập|vào) được/,
    instead: ['store_info', 'product_search'],
    links: [['Mở tài khoản', '/account']],
    chips: ['FitClub có lợi gì?', 'Theo dõi đơn hàng ở đâu?'],
    answer: () =>
      `Đang đăng nhập thì bạn đổi mật khẩu trong Tài khoản, mục **Hồ sơ & Đổi mật khẩu**. ${
        canSendEmail()
          ? 'Quên mật khẩu thì bạn mở cửa sổ đăng nhập, bấm **Quên mật khẩu** và nhập email hoặc số điện thoại đã đăng ký; link đặt lại sẽ gửi tới email của bạn.'
          : `Quên mật khẩu thì bạn gọi **${HOTLINE}** (08:30–22:00) để nhân viên hỗ trợ đặt lại.`
      } Bạn đừng gửi mật khẩu vào khung chat này nhé.`,
  },
  {
    key: 'closet',
    ask: /tủ đồ|my closet|(lưu|thêm) (quần áo|đồ) (của mình|đang có|sẵn có|cá nhân)|sổ tay phối đồ|lưu bộ (phối|đồ)/,
    instead: ['outfit_styling', 'product_search', 'compare_products'],
    links: [['Mở Phối đồ AI', '/stylist']],
    chips: ['Phối đồ AI dùng thế nào?', 'Thử đồ lên ảnh thế nào?'],
    answer: () =>
      '**Tủ đồ** là nơi lưu những món bạn đang có để phối cùng hàng của shop. Bạn đăng nhập, mở Phối đồ AI rồi thêm quần, áo hoặc giày hay mặc; món mua ở FitMate cũng thêm được từ trang Đơn hàng. Khi phối, bạn chọn món trong tủ để FitMate chỉ gợi ý phần còn thiếu, đỡ phải mua cả bộ. Bộ ưng ý lưu vào Sổ Tay Phối Đồ trong tài khoản.',
  },
  {
    key: 'share',
    ask: /(hỏi|xin|lấy) ý kiến|(bạn bè|người khác|mọi người) (góp ý|bình chọn|chọn giúp|vote)|góp ý (bộ|đồ)|bình chọn|chia sẻ (bộ|đồ|outfit)|mã qr.{0,15}(bộ|đồ|bạn bè)/,
    instead: ['outfit_styling', 'product_search', 'compare_products', 'payment_policy'],
    links: [['Phối bộ để chia sẻ', '/stylist']],
    chips: ['Phối đồ AI dùng thế nào?', 'Thử đồ lên ảnh thế nào?'],
    answer: () =>
      'Bạn phân vân thì gửi bộ đồ cho bạn bè góp ý. Ở Phối đồ AI hoặc phòng thử đồ, bấm nút chia sẻ để lấy **link và mã QR**: chia sẻ một bộ để xin nhận xét, hoặc hai bộ để bạn bè chọn bộ đẹp hơn. Người nhận mở link là bình chọn và viết góp ý được, không cần tài khoản, và kết quả cập nhật ngay cho bạn.',
  },
  {
    key: 'wishlist',
    ask: /yêu thích|wishlist|lưu (sản phẩm|mẫu)|(sản phẩm|mẫu|đồ).{0,10}(vừa|đã) xem/,
    instead: ['product_search', 'stock_price'],
    links: [['Mở danh sách yêu thích', '/account']],
    chips: ['Hết size thì báo lại thế nào?', 'So sánh sản phẩm ở đâu?'],
    answer: () =>
      'Bạn bấm hình trái tim trên sản phẩm để lưu vào **Danh sách yêu thích**, rồi mở lại bằng biểu tượng trái tim trên đầu trang. Trong Tài khoản, mục **Yêu thích & Vừa xem** còn giữ các mẫu bạn xem gần đây.',
  },
  {
    key: 'restock',
    ask: /(báo|thông báo|nhắc).{0,20}(có hàng|hàng về|về hàng|có size|khi về|khi có)|báo hàng|(khi nào|bao giờ).{0,12}(có hàng|về hàng|hàng về|có lại)|hết (hàng|size).{0,20}(sao|báo|thế nào)/,
    instead: ['store_info', 'product_search', 'stock_price', 'collections_new'],
    links: [['Mở cửa hàng', '/shop']],
    chips: ['Tìm mẫu tương tự còn hàng'],
    answer: () =>
      'Shop chưa hẹn trước ngày hàng về, nhưng bạn nhờ web báo được: đăng nhập, mở sản phẩm, bấm vào size đang hết rồi chọn **Báo hàng về**. Khi đúng màu và size đó có lại, bạn nhận thông báo ở biểu tượng chuông. Cần mặc sớm thì bạn cho mình tên mẫu, mình tìm mẫu tương tự còn hàng.',
  },
  {
    key: 'gift',
    ask: /gói quà|hộp quà|thiệp|hóa đơn|hoá đơn|(?<!\p{L})vat(?!\p{L})/u,
    instead: ['product_search', 'order_lookup'],
    links: [['Tới thanh toán', '/checkout']],
    chips: ['Đặt hàng thế nào?', 'Điểm FitPoint dùng thế nào?'],
    answer: () =>
      'Ở bước thanh toán có phần **Gói quà và hóa đơn**:\n• Hộp quà cứng kèm ruy băng và thiệp, phí **25.000đ**, miễn phí khi bạn có từ 250 FitPoint. Phiếu giao không in giá.\n• Hóa đơn VAT công ty: bạn bật mục này và điền thông tin công ty.\nSau khi đặt, bạn in hoặc lưu hóa đơn PDF ở trang Đơn hàng.',
  },
  {
    key: 'reviews',
    ask: /(xem|đọc|viết|gửi|có|cách) (đánh giá|review|nhận xét|feedback)|(đánh giá|review|feedback) (ở đâu|thế nào|của khách|sản phẩm)/,
    instead: ['product_search', 'stock_price'],
    links: [['Mở cửa hàng', '/shop']],
    chips: ['Vì sao nên mua ở FitMate?', 'Tư vấn size giúp mình'],
    answer: () =>
      'Đánh giá nằm ở cuối mỗi trang sản phẩm, có số sao, size đã mua và cảm nhận mặc chật, vừa hay rộng để bạn chọn size chuẩn hơn. Bạn đăng nhập là viết được một đánh giá cho mỗi mẫu, kèm tối đa 3 ảnh. Người đã nhận hàng có nhãn đã mua.',
  },
  {
    key: 'app',
    ask: /(có |tải |cài )(app|ứng dụng)|(app|ứng dụng) (điện thoại|di động|fitmate)|(ch ?play|app store)|(dùng|mua|xem).{0,12}(trên|bằng) điện thoại/,
    instead: ['product_search', 'store_info'],
    links: [],
    chips: ['FitMate có những chức năng gì?', 'Đặt hàng thế nào?'],
    answer: () => 'FitMate chạy thẳng trên trình duyệt, chưa có ứng dụng riêng để cài. Bạn mở web bằng điện thoại là xem hàng, phối đồ, thử đồ lên ảnh và đặt hàng được như trên máy tính.',
  },
  {
    key: 'project',
    ask: /đồ án|dự án.{0,12}(của ai|do ai|học tập|sinh viên|trường)|ai (đã )?(làm|tạo|xây dựng|phát triển|thiết kế)( ra)?( nên)? (web|trang|fitmate|shop|dự án)|(web|shop|fitmate|cửa hàng|trang).{0,10}(có thật|thật không|thật hay)/,
    instead: ['store_info', 'product_search'],
    links: [['Câu chuyện FitMate', '/about']],
    chips: ['FitMate có những chức năng gì?', 'FitMate là gì?'],
    answer: () => 'FitMate là dự án học tập xây dựng một shop thời trang trực tuyến hoàn chỉnh, nên câu chuyện thương hiệu mang tính minh họa. Các chức năng trên web thì bạn dùng được ngay: tìm đồ, chọn size, phối đồ AI, thử đồ lên ảnh, xem 3D, đặt và theo dõi đơn. Cách thanh toán nào ghi "mô phỏng" hoặc "mã mẫu" thì không trừ tiền thật.',
  },
  {
    key: 'story',
    ask: /lịch sử|hình thành|thành lập|ra đời|câu chuyện.{0,15}(fitmate|shop|thương hiệu)|cột mốc|(quá trình|chặng đường).{0,12}phát triển|có từ (khi nào|bao giờ|năm nào)|kể.{0,10}câu chuyện/,
    instead: ['store_info', 'product_search', 'collections_new'],
    links: [['Đọc câu chuyện đầy đủ', '/about']],
    chips: ['Ai sáng lập FitMate?', 'FitMate làm ra một món đồ thế nào?', 'FitMate có những chức năng gì?'],
    answer: () => {
      const told = ['survey', 'market', 'website', 'warehouse', 'studio'].map((id) => brandStory.milestones.find((m) => m.id === id)).filter(Boolean);
      return `${brandStory.intro.body.vi}\n${told.map((m) => `• **${m.month}/${m.year}, ${m.title.vi}**: ${m.survey ? `trong ${m.survey.asked} người được hỏi, ${m.survey.unworn} người có món mua trên mạng mà chưa mặc lần nào` : firstSentences(m)}`).join('\n')}`;
    },
  },
  {
    key: 'name',
    ask: /(tên|chữ) (của )?(fitmate|shop|thương hiệu).{0,12}(nghĩa|là|từ đâu)|fitmate (có )?nghĩa|ý nghĩa.{0,12}(fitmate|tên)|slogan|khẩu hiệu|châm ngôn/,
    instead: ['store_info', 'product_search'],
    links: [['Câu chuyện FitMate', '/about']],
    chips: ['FitMate ra đời thế nào?', 'FitMate có những chức năng gì?'],
    answer: () => 'Khẩu hiệu của FitMate là **"Phối đúng gu – Đẹp theo cách bạn"**. Tên FitMate ghép từ "fit" là vừa vặn và "mate" là bạn: một người bạn giúp bạn mặc vừa.',
  },
  {
    key: 'kol',
    ask: /(?<!\p{L})(kols?|kocs?|influencer|người nổi tiếng|đại sứ|gương mặt đại diện)(?!\p{L})/u,
    instead: ['store_info', 'product_search', 'promotions'],
    links: [['Mở Tiếp thị liên kết', '/affiliate']],
    chips: ['Tiếp thị liên kết là gì?', 'FitMate ra đời thế nào?'],
    answer: () => 'FitMate hiện chưa có KOL hay đại sứ thương hiệu. Nếu bạn làm nội dung và muốn giới thiệu đồ FitMate, bạn đăng ký **Tiếp thị liên kết** để lấy link và nhận hoa hồng cho đơn mua qua link.',
  },
  {
    key: 'team',
    ask: /sáng lập|(chủ|giám đốc|ceo) (của )?(fitmate|shop)|đội ngũ|(bao nhiêu|mấy) (nhân viên|người làm)|(fitmate|shop).{0,10}(lớn không|quy mô)|quy mô/,
    instead: ['store_info', 'product_search', 'stock_price'],
    links: [['Gặp đội ngũ FitMate', '/about']],
    chips: ['FitMate ra đời thế nào?', 'FitMate làm ra một món đồ thế nào?'],
    answer: () => {
      const { team, growth, fittingTeam } = brandStory;
      const now = growth.years.at(-1);
      const testers = fittingTeam.people.map((p) => `${p.name} cao ${p.heightCm}cm`).join(', ');
      return `Huy và Vy lập ra FitMate năm ${brandStory.founded.year}, Đô tham gia năm 2024. Đội ngũ hiện có **${now.people} người**, mỗi người đảm nhận nhiều việc:\n${team.people.map((p) => `• **${p.name}**: ${p.role.vi[0].toLowerCase()}${p.role.vi.slice(1)}`).join('\n')}\nCả đội cũng tự mặc thử đồ trước khi bán (${testers}). Đến nay FitMate đã giao hơn ${now.orders.toLocaleString('vi-VN')} đơn.`;
    },
  },
  {
    key: 'making',
    ask: /(quy trình|cách).{0,12}(sản xuất|làm ra|may|kiểm tra (hàng|chất lượng))|làm ra (một )?(món|sản phẩm|cái|chiếc)|(chất lượng|kiểm định).{0,15}(thế nào|ra sao|đảm bảo|có tốt|tốt không)|sản xuất (ở đâu|thế nào)|đội mặc thử/,
    instead: ['store_info', 'product_search', 'material_info'],
    links: [['Xem cách làm một món đồ', '/about']],
    chips: ['Vì sao nên mua ở FitMate?', 'Chính sách đổi trả'],
    answer: () => `Một món đồ FitMate đi qua ${brandStory.making.steps.length} bước trước khi tới tay bạn:\n${brandStory.making.steps.map((step, i) => `${i + 1}. **${step.title.vi}**: ${step.body.vi}`).join('\n')}`,
  },
  {
    key: 'mission',
    ask: /sứ mệnh|tầm nhìn|giá trị cốt lõi|cam kết (của|với khách)|nguyên tắc|(kế hoạch|dự định|định hướng|tương lai).{0,15}(fitmate|shop|sắp tới|tới)|(fitmate|shop).{0,10}(kế hoạch|dự định|định hướng)/,
    instead: ['store_info', 'product_search'],
    links: [['Đọc câu chuyện FitMate', '/about']],
    chips: ['FitMate ra đời thế nào?', 'Vì sao nên mua ở FitMate?'],
    answer: () => `${brandStory.rules.body.vi.split('. ')[0]}. Shop giữ ${brandStory.rules.items.length} điều:\n${brandStory.rules.items.map((r) => `• **${r.title.vi}**: ${r.body.vi}`).join('\n')}\nSắp tới: ${brandStory.next.body.vi.split('. ')[0]}.`,
  },
  {
    key: 'care',
    ask: /(cách|bảo quản|hướng dẫn).{0,12}(giặt|bảo quản|ủi|quần áo)|(giặt|ủi|bảo quản) (sao|thế nào|như thế nào|máy|tay|được|ra sao)|(ra|phai) màu|xù lông|bai (dão|nhão)/,
    instead: ['product_search', 'material_info', 'return_policy'],
    links: [],
    chips: ['Mẫu này chất liệu gì?', 'Chính sách đổi trả'],
    answer: () =>
      'Để đồ bền màu và giữ phom, bạn lộn trái, giặt nước lạnh ở chế độ nhẹ, tách đồ trắng với đồ màu và phơi nơi râm mát. Đồ len, dạ và da lộn thì nên giặt tay nhẹ hoặc mang ra tiệm. Trên áo có nhãn hướng dẫn riêng thì bạn làm theo nhãn. Món còn muốn đổi size thì đừng giặt trước nhé, vì hàng đổi cần còn tem mác và chưa giặt.',
  },
  {
    key: 'language',
    ask: /tiếng anh|english|(đổi|chuyển|chọn) ngôn ngữ/,
    instead: ['product_search'],
    links: [],
    chips: ['FitMate có những chức năng gì?'],
    answer: () => 'Hiện web FitMate chỉ có **tiếng Việt**. Bản tiếng Anh chưa dịch xong nên shop chưa mở.',
  },
  {
    key: 'privacy',
    ask: /(ảnh|hình|thông tin|dữ liệu|số đo|số điện thoại).{0,25}(bị (lộ|đăng|lưu|dùng)|an toàn|bảo mật|riêng tư|xóa|xoá)|(bảo mật|quyền riêng tư|an toàn).{0,15}(thông tin|dữ liệu|ảnh|cá nhân)/,
    instead: ['outfit_styling', 'product_search', 'store_info'],
    links: [['Chính sách bảo mật', '/privacy'], ['Mở tài khoản', '/account']],
    chips: ['Thử đồ lên ảnh thế nào?'],
    answer: () =>
      `Ảnh bạn tải lên chỉ dùng để ghép đồ: ảnh được gửi tới dịch vụ AI của Google để xử lý, và FitMate không đăng ảnh lên web. Người khác chỉ thấy khi bạn tự gửi link chia sẻ. Đơn hàng chỉ xem được bằng tài khoản đã đặt, hoặc mã đơn kèm đúng số điện thoại. Số đo và địa chỉ đã lưu thì bạn tự sửa hoặc xóa trong tài khoản. Cần xóa thêm dữ liệu, bạn gọi **${HOTLINE}**.`,
  },
];

// "fitmate co nhung chuc nang gi": many shoppers type without accents
const plain = (text) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
for (const t of TOPICS) t.askPlain = new RegExp(plain(t.ask.source), t.ask.flags);

/** The guide topics a message asks about, most specific first. */
export function guideTopics(rawText, normText) {
  const typed = String(rawText).toLowerCase().normalize('NFC');
  const unaccented = !/[^\x00-\x7F]/.test(typed);
  const text = `${typed} | ${normText}`;
  const found = TOPICS.filter((t) => t.ask.test(text) || (unaccented && t.askPlain.test(typed)));
  // "Chức năng phối đồ AI" is about that tool, not a request for the whole list
  const specific = found.filter((t) => !t.general);
  // "So sánh linen với cotton thế nào" asks about the fabrics, not the compare button
  const wanted = specific.some((t) => t.key === 'fabrics') ? specific.filter((t) => t.key !== 'compare') : specific;
  return (wanted.length ? wanted : found).slice(0, 2);
}

/** Everything above as plain facts, for a question no single topic covers. */
export const guideHandbook = (ctx) => TOPICS.map((t) => t.answer(ctx)).join('\n\n');
