import { Link } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { formatVnd } from '../lib/api';

type PolicyKey = 'returns' | 'privacy' | 'terms';
type Section = { title: string; text?: string; items?: string[] };
type Policy = { title: string; intro: string; sections: Section[] };

const TABS: { key: PolicyKey; label: string }[] = [
  { key: 'returns', label: 'Đổi trả' },
  { key: 'privacy', label: 'Bảo mật' },
  { key: 'terms', label: 'Điều khoản' },
];

const RETURNS: Policy = {
  title: 'Chính sách đổi trả',
  intro: 'Bạn được đổi size hoặc trả hàng trong 15 ngày kể từ ngày đặt đơn, sau khi đã nhận hàng.',
  sections: [
    {
      title: 'Điều kiện đổi trả',
      items: [
        'Đơn đã giao xong và chưa quá 15 ngày kể từ ngày đặt.',
        'Sản phẩm còn nguyên tem mác, chưa giặt ủi và chưa hư hại do sử dụng.',
        'Mỗi đơn chỉ có một yêu cầu đang chờ duyệt. Yêu cầu trước xử lý xong thì bạn mới gửi được yêu cầu tiếp theo.',
      ],
    },
    {
      title: 'Cách gửi yêu cầu',
      items: [
        'Mở trang Tra cứu đơn. Nếu bạn mua không đăng nhập, hãy nhập mã đơn và số điện thoại đã đặt.',
        'Bấm "Đổi size / Trả hàng 15 ngày" ở đơn đã giao, rồi chọn sản phẩm, lý do và size mới.',
        'Nhân viên kiểm tra kho rồi duyệt hoặc từ chối. Kết quả hiện trong mục thông báo của tài khoản.',
      ],
    },
    {
      title: 'Phí và hoàn tiền',
      text: 'Đổi size được giao tận nơi miễn phí. Với hàng lỗi do sản xuất như đường may, khóa kéo hoặc lỗi vải, FitMate chịu phí vận chuyển hai chiều, hoặc hoàn tiền trong 24 đến 48 giờ làm việc sau khi kho nhận lại hàng.',
    },
    {
      title: 'Hủy đơn trước khi giao',
      text: 'Khi đơn còn ở trạng thái "Đã xác nhận", bạn tự hủy được ở trang Tra cứu đơn. Điểm và mã giảm giá đã dùng cho đơn đó sẽ được hoàn lại.',
    },
  ],
};

const PRIVACY: Policy = {
  title: 'Chính sách bảo mật',
  intro: 'Trang này cho biết FitMate lưu thông tin gì, dùng vào việc gì và gửi cho dịch vụ nào.',
  sections: [
    {
      title: 'Thông tin FitMate lưu',
      items: [
        'Tài khoản: họ tên, email, số điện thoại và mật khẩu. Mật khẩu được mã hóa một chiều, nhân viên không xem được.',
        'Đơn hàng: tên, số điện thoại, địa chỉ nhận, sản phẩm đã mua và thông tin xuất hóa đơn nếu bạn nhập.',
        'Thông tin bạn tự thêm: số đo, địa chỉ đã lưu, danh sách yêu thích, đánh giá và ảnh đánh giá.',
        'Cộng tác viên tiếp thị: thêm tài khoản ngân hàng để nhận hoa hồng.',
        'Lượt xem trang và thêm vào giỏ, để shop thống kê hiệu quả bán hàng.',
      ],
    },
    {
      title: 'Thông tin dùng để làm gì',
      text: 'FitMate dùng thông tin để giao hàng, xử lý đổi trả, gửi email về đơn hàng và tài khoản, và gợi ý size. FitMate không bán thông tin của bạn cho bên khác.',
    },
    {
      title: 'Dịch vụ bên ngoài',
      items: [
        'Google Gemini nhận nội dung bạn hỏi trợ lý AI và ảnh bạn dùng để thử đồ. FitMate không đăng ảnh thử đồ của bạn lên web.',
        'Gmail gửi email về đơn hàng, tài khoản, điểm thưởng và mật khẩu.',
        'OpenStreetMap và OpenFreeMap tìm địa chỉ và hiển thị bản đồ khi bạn chọn nơi nhận hàng.',
        'Vercel là nơi đặt máy chủ của website.',
      ],
    },
    {
      title: 'Ai xem được thông tin của bạn',
      text: 'Đơn hàng chỉ mở được bằng tài khoản đã đặt, hoặc mã đơn kèm đúng số điện thoại. Nhân viên shop xem được đơn để xử lý. Đánh giá và ảnh đánh giá hiện công khai ở trang sản phẩm.',
    },
    {
      title: 'Lưu trên trình duyệt',
      text: 'Trình duyệt của bạn lưu giỏ hàng, danh sách yêu thích, sản phẩm vừa xem và phiên đăng nhập. Xóa dữ liệu trang web trong trình duyệt thì những thông tin này cũng mất.',
    },
    {
      title: 'Sửa hoặc xóa thông tin',
      text: 'Bạn tự sửa hoặc xóa số đo và địa chỉ đã lưu trong trang Tài khoản. Vì đây là website đồ án, dữ liệu có thể được đặt lại về ban đầu bất cứ lúc nào. Bạn không nên nhập thông tin nhạy cảm hoặc mật khẩu đang dùng ở nơi khác.',
    },
  ],
};

const terms = (shipping: string, simulated: boolean): Policy => ({
  title: 'Điều khoản sử dụng',
  intro: 'FitMate là website đồ án môn học. Khi dùng website, bạn đồng ý với các điều dưới đây.',
  sections: [
    {
      title: 'Website phục vụ học tập',
      text: 'Đơn đặt trên FitMate không được giao thật. Tên shop, hotline và email cskh@fitmate.vn chỉ để minh họa.',
    },
    {
      title: 'Tài khoản',
      items: [
        'Bạn mua hàng được mà không cần tài khoản.',
        'Mỗi email và số điện thoại chỉ đăng ký được một tài khoản.',
        'Bạn giữ kín mật khẩu của mình. FitMate có thể khóa tài khoản gian lận hoặc phá hoại website.',
      ],
    },
    {
      title: 'Giá, giao hàng và thanh toán',
      items: [
        'Giá đã hiện ở trang thanh toán là giá của đơn, gồm cả phí giao hàng và mã giảm giá.',
        shipping,
        simulated
          ? 'VNPAY và MoMo trên website là bản mô phỏng, không trừ tiền thật. Bạn đừng nhập thông tin thẻ thật.'
          : 'Bạn chọn một trong các cách thanh toán đang hiện ở trang thanh toán.',
      ],
    },
    {
      title: 'Điểm thưởng và mã giảm giá',
      text: 'Điểm được cộng khi đơn giao xong và bị thu hồi nếu đơn hoàn trả. Điểm và mã giảm giá không đổi được thành tiền mặt.',
    },
    {
      title: 'Trợ lý AI và thử đồ',
      items: [
        'Gợi ý size, phối đồ và ảnh thử đồ do AI tạo chỉ để tham khảo, có thể khác thực tế.',
        'Bạn chỉ tải lên ảnh của mình hoặc ảnh đã được người trong ảnh đồng ý.',
      ],
    },
    {
      title: 'Đánh giá sản phẩm',
      text: 'Mỗi tài khoản đánh giá mỗi sản phẩm một lần. FitMate có thể ẩn đánh giá có nội dung xúc phạm hoặc sai sự thật.',
    },
  ],
});

/** Returns, privacy and terms: what the site really does, in one layout. Keep it in step with the server's rules. */
export function PolicyPage({ page }: { page: PolicyKey }) {
  const { meta } = useApp();
  const rule = meta?.checkoutPolicy;
  const shipping = rule
    ? `Phí giao tiêu chuẩn là ${formatVnd(rule.standardShippingFee)}, miễn phí cho đơn từ ${formatVnd(rule.freeShippingThreshold)}${rule.freeInnerCityHcm ? ' và đơn giao trong nội thành TP.HCM' : ''}.`
    : 'Phí giao hàng hiện ở trang thanh toán trước khi bạn đặt.';
  const policy = page === 'returns' ? RETURNS : page === 'privacy' ? PRIVACY : terms(shipping, Boolean(rule?.sandboxPayments));

  return (
    <div className="mx-auto max-w-[820px] px-4 py-10 sm:px-6">
      <nav aria-label="Các chính sách" className="flex flex-wrap gap-2">
        {TABS.map((tab) => (
          <Link key={tab.key} to={`/${tab.key}`} aria-current={tab.key === page ? 'page' : undefined}
            className={`inline-flex min-h-11 items-center rounded-full border px-4 text-[14px] font-semibold ${
              tab.key === page ? 'border-[#141722] bg-[#141722] text-white' : 'border-[#D1D5DB] bg-white text-[#141722] hover:border-[#141722]'
            }`}>
            {tab.label}
          </Link>
        ))}
      </nav>
      <h1 className="editorial-display mt-7 text-[30px] font-extrabold text-[#141722] sm:text-[40px]">{policy.title}</h1>
      <p className="mt-2 text-[16px] leading-relaxed text-[#5C6274]">{policy.intro}</p>
      <div className="mt-8 space-y-7">
        {policy.sections.map((section) => (
          <section key={section.title}>
            <h2 className="font-heading text-[19px] font-bold text-[#141722]">{section.title}</h2>
            {section.text && <p className="mt-2 text-[15.5px] leading-relaxed text-[#3D4354]">{section.text}</p>}
            {section.items && (
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-[15.5px] leading-relaxed text-[#3D4354]">
                {section.items.map((item) => <li key={item}>{item}</li>)}
              </ul>
            )}
          </section>
        ))}
      </div>
      <p className="mt-9 border-t border-[#E5E7EB] pt-5 text-[14px] text-[#5C6274]">
        Cập nhật ngày 31/12/2026. <Link to="/orders" className="font-semibold text-[#2F45C5] hover:underline">Tra cứu đơn hàng</Link>
      </p>
    </div>
  );
}
