/**
 * The FitMate story, as told on the About page. Plain data and no imports, so the server can read the same facts.
 * Every text has a Vietnamese and an English version.
 */
export const brandStory = {
  founded: { year: 2023, month: 7, city: { vi: 'TP.HCM', en: 'Ho Chi Minh City' } },

  intro: {
    title: { vi: 'Bắt đầu từ một chiếc áo mặc không vừa', en: 'It began with a shirt that didn’t fit' },
    body: {
      vi: 'Hè 2023, Huy đặt một chiếc sơ mi Oxford trên mạng để đi phỏng vấn. Áo rộng vai 4 cm, tay dài che nửa bàn tay, mà shop không cho đổi. FitMate ra đời từ cái áo đó.',
      en: 'In the summer of 2023, Huy ordered an Oxford shirt online for a job interview. It was 4 cm too wide at the shoulders, the sleeves came halfway down the hands, and the shop would not swap it. FitMate came out of that shirt.',
    },
  },

  /** What the shirt of the opening story measured, next to what Huy needed (cm). Size M of `product` has that shoulder. */
  firstShirt: { product: 'prod-03', shirt: { shoulder: 51, sleeve: 64 }, wearer: { shoulder: 47, sleeve: 58 } },

  milestones: [
    {
      id: 'size-m',
      year: 2023,
      month: 7,
      title: { vi: 'Size M của ai đó', en: 'Somebody else’s size M' },
      body: {
        vi: 'Huy cao 1m68, trước giờ mua áo toàn lấy size M. Chiếc Oxford cũng ghi M, nhưng là M theo bảng size của một xưởng khác. Huy nhắn xin đổi, shop trả lời đúng một câu: “Dạ bên em không đổi ạ.” Huy xắn tay áo, vẫn mặc đi phỏng vấn, và suốt buổi chỉ lo kéo lại vai áo. Cái áo nằm trong tủ suốt hai tháng.',
        en: 'At 1.68 m, Huy had always bought size M. The Oxford said M too, but by another factory’s chart. A request to swap it got one line back: “Sorry, no exchanges.” So Huy rolled up the sleeves, wore it to the interview anyway and spent the whole hour pulling the shoulders back up. The shirt stayed in the wardrobe for two months.',
      },
    },
    {
      id: 'survey',
      year: 2023,
      month: 9,
      title: { vi: 'Hỏi 420 người cùng một câu', en: 'One question, 420 people' },
      body: {
        vi: 'Huy rủ Vy, bạn cùng lớp biết cắt may, đi hỏi 420 sinh viên và nhân viên trẻ ở TP.HCM: trong tủ bạn có món nào mua trên mạng mà chưa mặc lần nào không? 286 người nói có, nhiều món còn nguyên tem. Phần lớn vì sai size, số còn lại vì không biết mặc với gì.',
        en: 'Huy and Vy, a classmate who could sew, asked 420 students and young workers in Ho Chi Minh City whether they owned anything bought online and never worn. 286 said yes, and many pieces still had their tags on. Most had the wrong size. The rest did not know what to wear it with.',
      },
      survey: { asked: 420, unworn: 286 },
    },
    {
      id: 'market',
      year: 2023,
      month: 11,
      title: { vi: 'Ba mươi chiếc áo ở chợ phiên', en: 'Thirty shirts at a weekend market' },
      body: {
        vi: 'Vy đo lại chiếc sơ mi rộng từng mảnh một, sửa rập rồi may 30 chiếc. Chiếc nào cũng được đo tay, số vai, ngực và dài áo viết bút bi lên mác giấy. Tấm bìa treo trước quầy ghi hai chữ FitMate: fit là vừa vặn, mate là bạn. Hai ngày cuối tuần bán hết sạch, rồi 9 người quay lại đổi size.',
        en: 'Vy measured the bad shirt piece by piece, corrected the pattern and sewed 30 new ones. Each was measured by hand, with shoulder, chest and length written on a paper tag. The cardboard sign on their market stall said FitMate: fit as in the right size, mate as in friend. The shirts sold out in one weekend, and nine people came back for another size.',
      },
    },
    {
      id: 'website',
      year: 2024,
      month: 3,
      title: { vi: 'Mở web, không mở cửa hàng', en: 'A website, not a storefront' },
      body: {
        vi: 'Thuê một mặt bằng tốn ngang tiền may 600 chiếc áo, nên FitMate chọn bán hẳn trên mạng. Đô, bạn của Huy, vào làm người thứ ba. Tối nào ba người cũng ngồi chung một bàn, và trang web đầu tiên xong sau sáu tuần. Món nào cũng có bảng số đo, số lượng còn lại của từng size và gợi ý món mặc cùng. Đơn đầu tiên đến sau hai ngày, từ một bạn ở Cần Thơ.',
        en: 'Rent for one storefront would have paid for 600 shirts, so FitMate went online only. Đô, a friend of Huy’s, joined as the third person. The three of them shared one table every evening, and six weeks later the first site was done. Every item came with its measurements, the stock left in each size and pieces to wear it with. The first order arrived two days later, from Cần Thơ.',
      },
    },
    {
      id: 'lines',
      year: 2024,
      month: 10,
      title: { vi: 'Tủ đồ chia thành năm ngăn', en: 'One wardrobe, five drawers' },
      body: {
        vi: 'Khách hỏi thêm quần, rồi áo khoác, rồi giày. Để tủ đồ khỏi lộn xộn, FitMate xếp mọi thứ vào năm dòng, mỗi dòng cho một dịp mặc. Dòng nữ Atelier ra sau cùng, Vy tự tay vẽ những mẫu đầu tiên.',
        en: 'Customers asked for trousers, then jackets, then shoes. To keep the wardrobe tidy, FitMate sorted everything into five lines, one for each kind of day. Atelier, the womenswear, came last, and Vy drew its first designs by hand.',
      },
    },
    {
      id: 'warehouse',
      year: 2025,
      month: 4,
      title: { vi: 'Thùng hàng chiếm hết chỗ ngủ', en: 'No room left to sleep' },
      body: {
        vi: 'Phòng trọ của Huy chật kín thùng carton, nên FitMate thuê một nhà kho ở TP.HCM. Kho mới nhưng vẫn ba người: Huy nhập hàng, Vy đo lại từng size, Đô đóng gói, và đơn nào cũng phải qua hai người soát. Cũng từ tháng này, khách mặc không vừa chỉ cần báo trong 15 ngày. Shipper mang size mới đến tận nhà và lấy size cũ về, không tính phí.',
        en: 'Cartons filled Huy’s rented room, so FitMate took a warehouse in Ho Chi Minh City. New warehouse, same three people: Huy brings the stock in, Vy measures every size and Đô packs, and two of them check every order. From that month on, anyone whose order did not fit had 15 days to say so. A courier brings the new size and takes the old one back, free of charge.',
      },
    },
    {
      id: 'fitting-team',
      year: 2025,
      month: 8,
      title: { vi: 'Sáu chiếc quần bị trả lại', en: 'Six pairs of trousers sent back' },
      body: {
        vi: 'Trước khi lên kệ, Vy mặc thử sáu chiếc quần mới và trả lại cả sáu, vì chiếc nào cũng quét đất. Từ hôm đó FitMate có thêm một luật: món nào cũng phải qua đủ ba người mặc thử, Vy 1m60, Huy 1m68 và Đô 1m86.',
        en: 'Vy tried on six new pairs of trousers before they went on sale and sent back all six, because every one swept the floor. Since that day there is one more rule: all three try on everything. Vy is 1.60 m, Huy 1.68 m and Đô 1.86 m.',
      },
    },
    {
      id: 'fitclub',
      year: 2025,
      month: 11,
      title: { vi: 'FitClub, hội của khách quen', en: 'FitClub, for people who come back' },
      body: {
        vi: 'Cứ 10.000đ được 1 FitPoint. Đổi ngay 100 điểm thì được voucher 30.000đ, để dành tới 350 điểm thì được 150.000đ. Nhưng thứ hội viên dùng nhiều nhất là phần đánh giá: người mua trước ghi chiều cao, cân nặng và mặc vừa hay không, người sau cứ thế chọn size. FitClub hiện có hơn 3.000 người.',
        en: 'Every 10.000đ earns 1 FitPoint. Swap 100 points for a 30.000đ voucher, or save up 350 for one worth 150.000đ. What members use most, though, is the reviews: earlier buyers note their height, weight and how an item fits, and later ones pick a size from that. FitClub now has more than 3,000 people.',
      },
    },
    {
      id: 'studio',
      year: 2026,
      month: 6,
      title: { vi: 'Phòng thử đồ không cần rèm', en: 'A fitting room without a curtain' },
      body: {
        vi: 'Vẫn ba người đó tự làm phần AI cho web. FitMate Studio mở với ba công cụ: phối đồ bằng AI, thử đồ lên ảnh của chính bạn và xoay món đồ 3D. Vẫn phân vân thì gửi bạn bè một mã QR để họ bình chọn giúp.',
        en: 'The same three people built the AI for the site themselves. FitMate Studio opened with three tools: an AI stylist, try-on with your own photo and items you can turn in 3D. Still unsure? Send friends a QR code and let them vote.',
      },
    },
    {
      id: 'today',
      year: 2026,
      month: 12,
      title: { vi: 'Lần này thì vừa', en: 'This time it fits' },
      body: {
        vi: 'FitMate giờ có hơn 120 mẫu đồ, hơn 9.000 đơn đã giao, và vẫn đúng ba người làm. Chiếc sơ mi rộng năm đó vẫn treo ở cửa kho. Mẫu Oxford đang bán được sửa từ rập của nó: size M, vai đúng 47 cm. Lần này Huy mặc vừa.',
        en: 'FitMate now has more than 120 designs, over 9,000 delivered orders and still just three people. The shirt that did not fit still hangs by the warehouse door. The Oxford on sale today was corrected from its pattern: size M, 47 cm at the shoulders. This time it fits Huy.',
      },
    },
  ],

  /** The five lines, by the brand name products carry in the catalogue. */
  lines: [
    { brand: 'FITMATE ESSENTIALS', name: 'Essentials', body: { vi: 'Áo thun, áo polo', en: 'Tees and polos' } },
    { brand: 'FITMATE SMART', name: 'Smart', body: { vi: 'Sơ mi, quần âu đi làm', en: 'Clothes for work' } },
    { brand: 'FITMATE URBAN', name: 'Urban', body: { vi: 'Hoodie, đồ phom rộng', en: 'Hoodies and loose fits' } },
    { brand: 'FITMATE ATELIER', name: 'Atelier', body: { vi: 'Đồ nữ thanh lịch', en: 'Elegant womenswear' } },
    { brand: 'FITMATE MOVE', name: 'Move', body: { vi: 'Giày, balo, mũ, túi', en: 'Shoes, bags and caps' } },
  ],

  /** What FitClub points are worth, in VND. The amounts the shop really gives are set in server/index.mjs. */
  fitClub: {
    spendPerPoint: 10000,
    vouchers: [
      { points: 100, value: 30000 },
      { points: 200, value: 75000 },
      { points: 350, value: 150000 },
    ],
  },

  /** Year by year. `orders` counts every order delivered so far; `swaps` is how many of 100 orders were swapped for another size. */
  growth: {
    title: { vi: 'Shop lớn lên, số đơn đổi size nhỏ lại', en: 'The shop grew, the size swaps shrank' },
    body: {
      vi: 'Cứ 100 đơn giao đi thì bao nhiêu đơn phải đổi vì sai size? Tuần nào FitMate cũng nhìn con số này đầu tiên. Trên thước dưới đây, mỗi đơn đổi là 1 cm.',
      en: 'Out of every 100 orders, how many are swapped for another size? It is the first number FitMate looks at each week. On the tape below, each swap is 1 cm.',
    },
    years: [
      { year: 2023, size: 'XS', people: 2, designs: 1, orders: 30, swaps: 30 },
      { year: 2024, size: 'S', people: 3, designs: 64, orders: 900, swaps: 19 },
      { year: 2025, size: 'M', people: 3, designs: 97, orders: 3800, swaps: 11 },
      { year: 2026, size: 'L', people: 3, designs: 122, orders: 9000, swaps: 6 },
    ],
  },

  /** What happens to an item before it is sold and shipped. The order is the real order of work. */
  making: {
    title: { vi: 'Từ cuộn vải tới cửa nhà bạn', en: 'From a roll of fabric to your door' },
    steps: [
      {
        id: 'fabric',
        title: { vi: 'Giặt thử vải', en: 'Wash the fabric' },
        body: { vi: 'Mỗi loại vải được giặt máy 10 lần. Co quá 3% hoặc phai màu thì loại ngay.', en: 'Every fabric goes through the machine 10 times. If it shrinks more than 3% or fades, it is out.' },
      },
      {
        id: 'pattern',
        title: { vi: 'Ra rập, may mẫu', en: 'Cut and sew a sample' },
        body: { vi: 'Vy vẽ rập size M và may một chiếc mẫu, rồi mới nhảy lên L, XL và xuống S.', en: 'Vy draws the size M pattern and sews one sample, then grades it up to L and XL and down to S.' },
      },
      {
        id: 'try-on',
        title: { vi: 'Mặc thử', en: 'Try it on' },
        body: { vi: 'Cả ba mặc vào rồi đi, ngồi, giơ tay. Chê chỗ nào thì sửa chỗ đó.', en: 'All three put it on, walk, sit and raise their arms. Whatever they complain about gets fixed.' },
      },
      {
        id: 'measure',
        title: { vi: 'Đo lại từng size', en: 'Measure every size' },
        body: { vi: 'Hàng về kho được đo tay thêm một lần. Số trên web là số đo của món đồ thật.', en: 'Stock is measured by hand once more at the warehouse. The numbers on the site come from the real item.' },
      },
      {
        id: 'pack',
        title: { vi: 'Soát và đóng gói', en: 'Check and pack' },
        body: { vi: 'Một người nhặt hàng, một người soát lại món và size. Lệch là mở ra làm lại.', en: 'One person picks, another checks the item and the size. Any mismatch and the box is reopened.' },
      },
    ],
  },

  fittingTeam: {
    title: { vi: 'Món nào cũng có ba người mặc thử', en: 'Three people try on everything first' },
    body: {
      vi: 'Người thiết kế, người bán và người đóng gói cũng là người mặc thử. Ba vóc dáng khác nhau, cả ba cùng lắc đầu thì rập vẽ lại từ đầu.',
      en: 'The people who design, sell and pack the clothes also try them on. They have three very different bodies. If all three shake their heads, the pattern starts over.',
    },
    people: [
      {
        id: 'huy',
        name: 'Huy',
        heightCm: 168,
        job: { vi: 'Mặc thử sơ mi và quần âu', en: 'Tries on shirts and trousers' },
        body: {
          vi: 'Huy mặc sơ mi ngồi làm sổ sách tám tiếng rồi nhờ Đô chụp lại lưng áo. Nhăn thì đổi vải. Dòng Smart đã đổi vải hai lần như vậy.',
          en: 'Huy does the books in a shirt for eight hours, then has Đô photograph the back. If it is creased, the fabric goes. The Smart line has changed fabric twice this way.',
        },
        wears: ['prod-05', 'prod-77', 'prod-106'],
      },
      {
        id: 'vy',
        name: 'Vy',
        heightCm: 160,
        job: { vi: 'Mặc thử đồ nữ', en: 'Tries on womenswear' },
        body: {
          vi: 'Vy hỏi vì sao đồ nữ đẹp cứ dừng ở size M. Hai người kia im lặng. Giờ mẫu nào của dòng Atelier cũng có đủ từ S đến XL.',
          en: 'Vy asked why nice womenswear always stops at M. The other two went quiet. Now every Atelier design comes in S to XL.',
        },
        wears: ['prod-40', 'prod-75', 'prod-110', 'prod-04'],
      },
      {
        id: 'do',
        name: 'Đô',
        heightCm: 186,
        job: { vi: 'Mặc thử áo khoác và đồ rộng', en: 'Tries on jackets and loose fits' },
        body: {
          vi: 'Áo khoác nào lên người Đô cũng thành tay lỡ. Sau một buổi chiều Đô đứng dang tay cho Vy đo, cả dàn áo khoác Urban được nối thêm 4 cm tay áo.',
          en: 'Every jacket turned into three-quarter sleeves on Đô. After one afternoon of standing with arms out while Vy measured, every Urban jacket gained 4 cm of sleeve.',
        },
        wears: ['prod-58', 'prod-73', 'prod-107'],
      },
    ],
  },

  rules: {
    title: { vi: 'Năm điều dán trên tường kho', en: 'Five rules on the warehouse wall' },
    body: {
      vi: 'FitMate chỉ có một việc: giúp bạn mua đúng món ngay từ lần đầu. Năm điều này nhắc cả ba không quên.',
      en: 'FitMate has one job: help you buy the right thing the first time. These five rules keep all three from forgetting it.',
    },
    items: [
      { id: 'measured', title: { vi: 'Chưa đo thì chưa bán', en: 'Not measured, not sold' }, body: { vi: 'Áo, quần, giày lên web đều có số đo bằng cm, không chỉ có chữ S, M, L.', en: 'Clothes and shoes on the site have measurements in cm, not just a letter.' } },
      { id: 'stock', title: { vi: 'Còn bao nhiêu nói bấy nhiêu', en: 'Say how many are left' }, body: { vi: 'Trang sản phẩm ghi số lượng còn lại của từng size.', en: 'The product page shows the stock left in each size.' } },
      { id: 'open-first', title: { vi: 'Xem hàng rồi mới trả tiền', en: 'Look first, pay after' }, body: { vi: 'Bạn mở gói kiểm tra khi nhận, ưng rồi mới thanh toán.', en: 'Open the parcel at the door and pay once you are happy with it.' } },
      { id: 'swap', title: { vi: 'Không vừa thì đổi tận nhà', en: 'Wrong size? We come to you' }, body: { vi: 'Đổi size miễn phí trong 15 ngày, món cũ chỉ cần còn tem mác và chưa giặt.', en: 'Free size swaps for 15 days, as long as the item is unwashed and still has its tags.' } },
      { id: 'guest', title: { vi: 'Không bắt tạo tài khoản', en: 'No account needed' }, body: { vi: 'Khách mua lần đầu vẫn đặt hàng và tra đơn được như hội viên.', en: 'First-time buyers can order and track a parcel just like members.' } },
    ],
  },

  /** Everyone at FitMate. `role` lists all the jobs of one person, separated by commas. */
  team: {
    title: { vi: 'Đội ngũ, ghi như mác áo', en: 'The team, written like care labels' },
    body: { vi: 'Cả FitMate chỉ có ba người. Ai cũng xây dựng website và AI, rồi ôm thêm việc riêng.', en: 'FitMate is just three people. All of them build the website and the AI, and each has other jobs on top.' },
    people: [
      { id: 'huy', name: 'Huy', role: { vi: 'Xây dựng website và AI, điều hành, nhập hàng, sổ sách, chăm sóc khách hàng', en: 'Website and AI, running the place, buying, accounts, customer care' }, size: 'M', madeOf: { vi: '70% cà phê sữa, 30% bảng tính', en: '70% milk coffee, 30% spreadsheets' }, care: { vi: 'Không gọi trước 9 giờ sáng', en: 'Do not call before 9 am' } },
      { id: 'vy', name: 'Vy', role: { vi: 'Xây dựng website và AI, thiết kế, ra rập, chụp ảnh sản phẩm, viết nội dung', en: 'Website and AI, design, patterns, product photos, writing' }, size: 'S', madeOf: { vi: '80% cotton, 20% tỉ mỉ', en: '80% cotton, 20% precision' }, care: { vi: 'Không bắt chuyện lúc đang cắt vải', en: 'Do not chat while cutting' } },
      { id: 'do', name: 'Đô', role: { vi: 'Xây dựng website và AI, quay dựng video, quản lý kho, đóng gói', en: 'Website and AI, video, warehouse, packing' }, size: 'XL', madeOf: { vi: '50% mì gói, 50% mã nguồn', en: '50% instant noodles, 50% code' }, care: { vi: 'Phơi ở nơi có wifi', en: 'Dry where there is wifi' } },
    ],
  },

  next: {
    year: 2027,
    title: { vi: 'Thước vẫn còn dài', en: 'Plenty of tape left' },
    body: {
      vi: 'Năm 2027 FitMate muốn làm hai việc: lên lai quần miễn phí cho khách ở TP.HCM, và nhận lại quần áo cũ để tái chế vải. Việc của bạn thì dễ hơn, chỉ cần tìm một món mặc vừa.',
      en: 'In 2027 FitMate wants to do two things: hem trousers for free for customers in Ho Chi Minh City, and take back old clothes so the fabric can be recycled. Your part is easier. Just find something that fits.',
    },
  },
};
