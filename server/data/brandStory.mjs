/**
 * The FitMate story, as told on the About page. Plain data and no imports, so the server can read the same facts.
 * Every text has a Vietnamese and an English version.
 */
export const brandStory = {
  founded: { year: 2023, month: 7, city: { vi: 'TP.HCM', en: 'Ho Chi Minh City' } },

  intro: {
    title: { vi: 'Bắt đầu từ một chiếc áo mặc không vừa', en: 'It began with a shirt that didn’t fit' },
    body: {
      vi: 'Hè 2023, Minh Quân đặt một chiếc sơ mi Oxford trên mạng để đi phỏng vấn. Áo rộng vai 4 cm, tay dài che nửa bàn tay, mà shop không cho đổi. FitMate ra đời từ cái áo đó.',
      en: 'In the summer of 2023, Minh Quân ordered an Oxford shirt online for a job interview. It was 4 cm too wide at the shoulders, the sleeves covered half his hands, and the shop would not swap it. FitMate came out of that shirt.',
    },
  },

  /** What the shirt of the opening story measured, next to what Quân needed (cm). Size M of `product` has his shoulder. */
  firstShirt: { product: 'prod-03', shirt: { shoulder: 51, sleeve: 64 }, wearer: { shoulder: 47, sleeve: 58 } },

  milestones: [
    {
      id: 'size-m',
      year: 2023,
      month: 7,
      title: { vi: 'Size M của ai đó', en: 'Somebody else’s size M' },
      body: {
        vi: 'Quân cao 1m70, trước giờ mua áo toàn lấy size M. Chiếc Oxford cũng ghi M, nhưng là M theo bảng size của một xưởng khác. Quân nhắn xin đổi, shop trả lời đúng một câu: “Dạ bên em không đổi ạ.” Quân xắn tay áo, vẫn mặc đi phỏng vấn, và trượt. Cái áo nằm trong tủ suốt hai tháng.',
        en: 'Quân is 1.70 m tall and had always bought size M. The Oxford said M too, but by another factory’s chart. He asked for a swap and got one line back: “Sorry, no exchanges.” So he rolled up the sleeves, wore it to the interview anyway and did not get the job. The shirt stayed in his wardrobe for two months.',
      },
    },
    {
      id: 'survey',
      year: 2023,
      month: 9,
      title: { vi: 'Hỏi 420 người cùng một câu', en: 'One question, 420 people' },
      body: {
        vi: 'Quân rủ Hà Vy, cô bạn cùng lớp biết cắt may, đi hỏi 420 sinh viên và nhân viên trẻ ở TP.HCM: trong tủ bạn có món nào mua trên mạng mà chưa mặc lần nào không? 286 người nói có, nhiều món còn nguyên tem. Phần lớn vì sai size, số còn lại vì không biết mặc với gì.',
        en: 'Quân and Hà Vy, a classmate who could sew, asked 420 students and young workers in Ho Chi Minh City whether they owned anything bought online and never worn. 286 said yes, and many pieces still had their tags on. Most had the wrong size. The rest did not know what to wear it with.',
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
        vi: 'Thuê một mặt bằng tốn ngang tiền may 600 chiếc áo, nên FitMate chọn bán hẳn trên mạng. Gia Bảo, bạn cùng phòng của Quân, viết trang web đầu tiên trong sáu tuần. Món nào cũng có bảng số đo, số lượng còn lại của từng size và gợi ý món mặc cùng. Đơn đầu tiên đến sau hai ngày, từ một bạn ở Cần Thơ.',
        en: 'Rent for one storefront would have paid for 600 shirts, so FitMate went online only. Gia Bảo, Quân’s roommate, wrote the first site in six weeks. Every item came with its measurements, the stock left in each size and pieces to wear it with. The first order arrived two days later, from Cần Thơ.',
      },
    },
    {
      id: 'lines',
      year: 2024,
      month: 10,
      title: { vi: 'Tủ đồ chia thành năm ngăn', en: 'One wardrobe, five drawers' },
      body: {
        vi: 'Khách hỏi thêm quần, rồi áo khoác, rồi giày. Để tủ đồ khỏi lộn xộn, FitMate xếp mọi thứ vào năm dòng, mỗi dòng cho một dịp mặc. Dòng nữ Atelier ra sau cùng, Vy tự tay vẽ những mẫu đầu tiên.',
        en: 'Customers asked for trousers, then jackets, then shoes. To keep the wardrobe tidy, FitMate sorted everything into five lines, one for each kind of day. Atelier, the womenswear, came last, and Vy drew its first designs herself.',
      },
    },
    {
      id: 'warehouse',
      year: 2025,
      month: 4,
      title: { vi: 'Thùng hàng chiếm hết chỗ ngủ', en: 'No room left to sleep' },
      body: {
        vi: 'Phòng trọ của Quân chật kín thùng carton, nên FitMate thuê một nhà kho ở TP.HCM. Thu Ngân về quản lý và đặt luật đầu tiên: đơn nào cũng phải soát hai lượt. Cũng từ tháng này, khách mặc không vừa chỉ cần báo trong 15 ngày. Shipper mang size mới đến tận nhà và lấy size cũ về, không tính phí.',
        en: 'Cartons filled Quân’s rented room, so FitMate took a warehouse in Ho Chi Minh City. Thu Ngân came to run it and set the first rule: every order gets checked twice. From that month on, anyone whose order did not fit had 15 days to say so. A courier brings the new size and takes the old one back, free of charge.',
      },
    },
    {
      id: 'fitting-team',
      year: 2025,
      month: 8,
      title: { vi: 'Sáu chiếc quần bị trả lại', en: 'Six pairs of trousers sent back' },
      body: {
        vi: 'Mây ở nhóm chăm sóc khách hàng cao 1m50. Mây thử sáu chiếc quần sắp lên kệ và trả lại cả sáu, vì chiếc nào cũng quét đất. Từ hôm đó FitMate có đội mặc thử gồm bốn nhân viên, thấp nhất 1m50, cao nhất 1m86.',
        en: 'Mây from customer care is 1.50 m tall. She tried on six pairs of trousers about to go on sale and sent back all six, because every one swept the floor. Since that day FitMate has a fitting team of four staff, from 1.50 m to 1.86 m.',
      },
    },
    {
      id: 'fitclub',
      year: 2025,
      month: 11,
      title: { vi: 'FitClub, hội của khách quen', en: 'FitClub, for people who come back' },
      body: {
        vi: 'Mua càng nhiều, điểm hoàn càng cao, từ 3% lên tới 7%. Nhưng thứ hội viên dùng nhiều nhất là phần đánh giá: người mua trước ghi chiều cao, cân nặng và mặc vừa hay không, người sau cứ thế chọn size. FitClub hiện có hơn 25.000 người.',
        en: 'The more you buy, the more points you earn, from 3% up to 7%. What members use most, though, is the reviews: earlier buyers note their height, weight and how an item fits, and later ones pick a size from that. FitClub now has more than 25,000 people.',
      },
    },
    {
      id: 'studio',
      year: 2026,
      month: 6,
      title: { vi: 'Phòng thử đồ không cần rèm', en: 'A fitting room without a curtain' },
      body: {
        vi: 'FitMate Studio mở với ba công cụ: phối đồ bằng AI, thử đồ lên ảnh của chính bạn và xoay món đồ 3D. Vẫn phân vân thì gửi bạn bè một mã QR để họ bình chọn giúp.',
        en: 'FitMate Studio opened with three tools: an AI stylist, try-on with your own photo and items you can turn in 3D. Still unsure? Send friends a QR code and let them vote.',
      },
    },
    {
      id: 'today',
      year: 2026,
      month: 12,
      title: { vi: 'Lần này thì vừa', en: 'This time it fits' },
      body: {
        vi: 'FitMate giờ có hơn 120 mẫu đồ, 34 người làm và hơn 61.000 đơn đã giao. Chiếc sơ mi rộng năm đó vẫn treo ở cửa kho. Mẫu Oxford đang bán được sửa từ rập của nó: size M, vai đúng 47 cm. Lần này Quân mặc vừa.',
        en: 'FitMate now has more than 120 designs, 34 people and over 61,000 delivered orders. The shirt that did not fit still hangs by the warehouse door. The Oxford on sale today was corrected from its pattern: size M, 47 cm at the shoulders. This time it fits Quân.',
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

  fitClub: [
    { name: 'Member', cashback: 3 },
    { name: 'Silver', cashback: 4 },
    { name: 'Gold', cashback: 5 },
    { name: 'VIP', cashback: 7 },
  ],

  /** Year by year. `orders` counts every order delivered so far; `swaps` is how many of 100 orders were swapped for another size. */
  growth: {
    title: { vi: 'Shop lớn lên, số đơn đổi size nhỏ lại', en: 'The shop grew, the size swaps shrank' },
    body: {
      vi: 'Cứ 100 đơn giao đi thì bao nhiêu đơn phải đổi vì sai size? Tuần nào FitMate cũng nhìn con số này đầu tiên. Trên thước dưới đây, mỗi đơn đổi là 1 cm.',
      en: 'Out of every 100 orders, how many are swapped for another size? It is the first number FitMate looks at each week. On the tape below, each swap is 1 cm.',
    },
    years: [
      { year: 2023, size: 'XS', people: 2, designs: 1, orders: 30, swaps: 30 },
      { year: 2024, size: 'S', people: 9, designs: 64, orders: 4200, swaps: 19 },
      { year: 2025, size: 'M', people: 21, designs: 97, orders: 26000, swaps: 11 },
      { year: 2026, size: 'L', people: 34, designs: 122, orders: 61000, swaps: 6 },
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
        body: { vi: 'Bốn người mặc vào rồi đi, ngồi, giơ tay. Chê chỗ nào thì sửa chỗ đó.', en: 'Four people put it on, walk, sit and raise their arms. Whatever they complain about gets fixed.' },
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
    title: { vi: 'Món nào cũng có bốn người mặc thử', en: 'Four people try on everything first' },
    body: {
      vi: 'Họ là nhân viên FitMate, mỗi người một vóc dáng, và được trả công để chê. Bốn người cùng lắc đầu thì rập vẽ lại từ đầu.',
      en: 'They work at FitMate, have four very different bodies and get paid to complain. If all four shake their heads, the pattern starts over.',
    },
    people: [
      {
        id: 'may',
        name: 'Mây',
        heightCm: 150,
        job: { vi: 'Chăm sóc khách hàng', en: 'Customer care' },
        body: {
          vi: 'Quần nào Mây mặc cũng dễ quét đất. Vì vậy bảng số đo quần luôn ghi chiều dài, để người 1m50 biết trước là có phải lên lai hay không.',
          en: 'Most trousers sweep the floor on Mây. That is why every trouser chart lists the length, so someone who is 1.50 m knows beforehand whether to hem.',
        },
        wears: ['prod-43', 'prod-74', 'prod-109', 'prod-117'],
      },
      {
        id: 'long',
        name: 'Long',
        heightCm: 186,
        job: { vi: 'Quay và dựng video', en: 'Video' },
        body: {
          vi: 'Áo khoác nào lên người Long cũng thành tay lỡ. Sau một buổi chiều Long đứng dang tay cho Vy đo, cả dàn áo khoác Urban được nối thêm 4 cm tay áo.',
          en: 'Every jacket turned into three-quarter sleeves on Long. After one afternoon with his arms out while Vy measured, every Urban jacket gained 4 cm of sleeve.',
        },
        wears: ['prod-58', 'prod-73', 'prod-107'],
      },
      {
        id: 'na',
        name: 'Na',
        heightCm: 160,
        job: { vi: 'Viết nội dung', en: 'Writing' },
        body: {
          vi: 'Na hỏi vì sao đồ nữ đẹp cứ dừng ở size M. Cả phòng im lặng. Giờ mẫu nào của dòng Atelier cũng có đủ từ S đến XL.',
          en: 'Na asked why nice womenswear always stops at M. The room went quiet. Now every Atelier design comes in S to XL.',
        },
        wears: ['prod-40', 'prod-75', 'prod-110', 'prod-04'],
      },
      {
        id: 'loc',
        name: 'Lộc',
        heightCm: 168,
        job: { vi: 'Kế toán, kiêm giữ thước', en: 'Accounts, and keeper of the ruler' },
        body: {
          vi: 'Lộc mặc sơ mi ngồi làm sổ sách tám tiếng rồi nhờ người chụp lại lưng áo. Nhăn thì đổi vải. Dòng Smart đã đổi vải hai lần như vậy.',
          en: 'Lộc sits at his books in a shirt for eight hours, then has someone photograph the back. If it is creased, the fabric goes. The Smart line has changed fabric twice this way.',
        },
        wears: ['prod-05', 'prod-77', 'prod-106'],
      },
    ],
  },

  rules: {
    title: { vi: 'Năm điều dán trên tường kho', en: 'Five rules on the warehouse wall' },
    body: {
      vi: 'FitMate chỉ có một việc: giúp bạn mua đúng món ngay từ lần đầu. Năm điều này nhắc cả đội không quên.',
      en: 'FitMate has one job: help you buy the right thing the first time. These five rules keep the team from forgetting it.',
    },
    items: [
      { id: 'measured', title: { vi: 'Chưa đo thì chưa bán', en: 'Not measured, not sold' }, body: { vi: 'Áo, quần, giày lên web đều có số đo bằng cm, không chỉ có chữ S, M, L.', en: 'Clothes and shoes on the site have measurements in cm, not just a letter.' } },
      { id: 'stock', title: { vi: 'Còn bao nhiêu nói bấy nhiêu', en: 'Say how many are left' }, body: { vi: 'Trang sản phẩm ghi số lượng còn lại của từng size.', en: 'The product page shows the stock left in each size.' } },
      { id: 'open-first', title: { vi: 'Xem hàng rồi mới trả tiền', en: 'Look first, pay after' }, body: { vi: 'Bạn mở gói kiểm tra khi nhận, ưng rồi mới thanh toán.', en: 'Open the parcel at the door and pay once you are happy with it.' } },
      { id: 'swap', title: { vi: 'Không vừa thì đổi tận nhà', en: 'Wrong size? We come to you' }, body: { vi: 'Đổi size miễn phí trong 15 ngày, món cũ chỉ cần còn tem mác và chưa giặt.', en: 'Free size swaps for 15 days, as long as the item is unwashed and still has its tags.' } },
      { id: 'guest', title: { vi: 'Không bắt tạo tài khoản', en: 'No account needed' }, body: { vi: 'Khách mua lần đầu vẫn đặt hàng và tra đơn được như hội viên.', en: 'First-time buyers can order and track a parcel just like members.' } },
    ],
  },

  team: {
    title: { vi: 'Đội ngũ, ghi như mác áo', en: 'The team, written like care labels' },
    body: { vi: 'Sáu trong 34 người đang làm ở FitMate.', en: 'Six of the 34 people at FitMate.' },
    people: [
      { id: 'quan', name: 'Đỗ Minh Quân', role: { vi: 'Đồng sáng lập, điều hành', en: 'Co-founder, runs the place' }, size: 'M', madeOf: { vi: '70% cà phê sữa, 30% bảng tính', en: '70% milk coffee, 30% spreadsheets' }, care: { vi: 'Không gọi trước 9 giờ sáng', en: 'Do not call before 9 am' } },
      { id: 'vy', name: 'Trần Hà Vy', role: { vi: 'Đồng sáng lập, thiết kế và ra rập', en: 'Co-founder, design and patterns' }, size: 'S', madeOf: { vi: '80% cotton, 20% bướng bỉnh', en: '80% cotton, 20% stubborn' }, care: { vi: 'Không bắt chuyện lúc đang cắt vải', en: 'Do not chat while cutting' } },
      { id: 'bao', name: 'Lê Gia Bảo', role: { vi: 'Làm web và AI', en: 'Website and AI' }, size: 'L', madeOf: { vi: '50% mì gói, 50% mã nguồn', en: '50% instant noodles, 50% code' }, care: { vi: 'Phơi ở nơi có wifi', en: 'Dry where there is wifi' } },
      { id: 'ngan', name: 'Phạm Thu Ngân', role: { vi: 'Quản lý kho', en: 'Warehouse' }, size: 'M', madeOf: { vi: '60% băng keo, 40% nước mía', en: '60% packing tape, 40% sugarcane juice' }, care: { vi: 'Không để đơn qua đêm', en: 'Do not leave orders overnight' } },
      { id: 'an', name: 'Nguyễn Khánh An', role: { vi: 'Trưởng nhóm chăm sóc khách hàng', en: 'Head of customer care' }, size: 'S', madeOf: { vi: '90% kiên nhẫn, 10% trà đào', en: '90% patience, 10% peach tea' }, care: { vi: 'Chịu được mọi nhiệt độ', en: 'Safe at any temperature' } },
      { id: 'phuc', name: 'Võ Đình Phúc', role: { vi: 'Chụp ảnh sản phẩm', en: 'Product photography' }, size: 'XL', madeOf: { vi: '65% ánh sáng, 35% trà đá', en: '65% light, 35% iced tea' }, care: { vi: 'Tránh nắng trực tiếp', en: 'Keep out of direct sun' } },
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
