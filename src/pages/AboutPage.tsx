import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CollectionRail } from '../components/home/CollectionRail';
import { ExchangePromise } from '../components/home/ExchangePromise';
import { cutout, DISPLAY, GUTTER, PILL } from '../components/home/homeArt';

const TOOLS = [
  {
    to: '/stylist',
    photo: 'prod-62',
    background: '#FFC4D3',
    titleVi: 'Phối đồ AI',
    titleEn: 'AI stylist',
    descVi: 'Chọn dịp, phong cách và ngân sách. FitMate ghép sẵn vài bộ từ những món còn hàng.',
    descEn: 'Pick an occasion, a style and a budget. FitMate builds outfits from items in stock.',
  },
  {
    to: '/fitting-room?mode=ai-photo',
    photo: 'model-60-2',
    background: '#A9E5CF',
    titleVi: 'Thử lên ảnh',
    titleEn: 'Photo try-on',
    descVi: 'Tải một tấm ảnh của bạn lên để xem bộ đồ trông thế nào khi mặc.',
    descEn: 'Upload a photo of yourself and see the outfit on you.',
  },
  {
    to: '/3d-view',
    photo: 'prod-107',
    background: '#C5D5FF',
    titleVi: 'Xem đồ 3D',
    titleEn: '3D view',
    descVi: 'Kéo để xoay món đồ và xem đủ mặt trước, mặt sau trước khi mua.',
    descEn: 'Drag to turn an item and see its front and back before you buy.',
  },
];

/** Same color blocks and typefaces as the homepage. */
export function AboutPage() {
  const { lang, products } = useApp();
  const vi = lang === 'vi';

  return (
    <div className="-mb-20 bg-white text-[#141722]">
      <section className="overflow-hidden bg-[#8FC1FF]">
        <div className="grid lg:min-h-[36vw] lg:grid-cols-5">
          <div className={`flex flex-col justify-center py-14 lg:col-span-3 lg:py-[4vw] ${GUTTER}`}>
            <h1 className="text-[12vw] leading-[1.02] sm:text-[92px] lg:text-[7.4vw]" style={DISPLAY}>
              {vi ? 'Mua đúng món,' : 'Buy the right'}
              <br />
              {vi ? 'mặc được nhiều' : 'piece, wear it more'}
            </h1>
            <p className="mt-6 max-w-[52ch] text-[17px] leading-relaxed [text-wrap:pretty] lg:text-[clamp(17px,1.15vw,28px)]">
              {vi
                ? 'FitMate là shop thời trang nam nữ bán hoàn toàn trực tuyến. Shop giúp bạn chọn đúng size và biết món mới mặc được với gì trước khi đặt hàng.'
                : 'FitMate is an online-only fashion shop. We help you find your size and see what a new piece goes with before you order.'}
            </p>
            <div className="mt-8">
              <Link to="/shop" data-snow className={`${PILL} bg-[#141722] text-white hover:bg-[#2F45C5]`}>
                {vi ? 'Xem sản phẩm' : 'Shop now'}
              </Link>
            </div>
          </div>
          <div className="relative h-[92vw] sm:h-[560px] lg:col-span-2 lg:h-auto" aria-hidden="true">
            <img src={cutout('model-27-2')} alt="" className="absolute bottom-0 left-[4%] h-[82%] max-w-none" />
            <img src={cutout('model-50-1')} alt="" className="absolute bottom-0 right-[6%] h-[94%] max-w-none" />
          </div>
        </div>
      </section>

      <section className={`grid gap-x-10 gap-y-6 py-16 lg:grid-cols-5 lg:py-24 ${GUTTER}`}>
        <h2 className="text-[44px] leading-[1.05] sm:text-[64px] lg:col-span-2 lg:text-[4.6vw]" style={DISPLAY}>
          {vi ? 'Vì sao có FitMate' : 'Why FitMate'}
        </h2>
        <div className="max-w-[62ch] space-y-5 text-[17px] leading-relaxed [text-wrap:pretty] lg:col-span-3 lg:text-[clamp(17px,1.15vw,28px)]">
          <p>
            {vi
              ? 'Mua quần áo qua mạng hay gặp hai chuyện: mặc không vừa, hoặc vừa nhưng không biết phối với gì nên để đó.'
              : 'Buying clothes online often goes wrong in two ways: the size is off, or it fits but goes with nothing you own.'}
          </p>
          <p>
            {vi
              ? 'Vì vậy mỗi sản phẩm ở FitMate có bảng số đo, số lượng còn lại của từng size và gợi ý món mặc cùng. Nếu nhận hàng vẫn chưa vừa, bạn đổi size tại nhà.'
              : 'So every FitMate product lists its measurements, the stock left in each size and pieces to wear it with. If it still does not fit, you swap the size from home.'}
          </p>
        </div>
      </section>

      <section className="grid lg:grid-cols-3">
        {TOOLS.map((tool) => (
          <Link
            key={tool.to}
            to={tool.to}
            className={`group flex flex-col overflow-hidden pt-9 lg:pt-[2.4vw] ${GUTTER}`}
            style={{ background: tool.background }}
          >
            <h2 className="flex items-center gap-3 text-[44px] leading-none lg:text-[3.4vw]" style={DISPLAY}>
              {vi ? tool.titleVi : tool.titleEn}
              <ArrowRight className="h-[0.7em] w-[0.7em] transition-transform group-hover:translate-x-1 motion-reduce:transition-none" strokeWidth={2.8} />
            </h2>
            <p className="mt-3 max-w-[38ch] text-[16px] font-medium leading-snug [text-wrap:pretty] lg:text-[clamp(16px,1vw,24px)]">
              {vi ? tool.descVi : tool.descEn}
            </p>
            <div className="mt-6 flex h-[280px] items-end justify-center lg:h-[24vw]">
              <img
                src={cutout(tool.photo)}
                alt=""
                loading="lazy"
                className={`max-w-full object-contain transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none ${
                  tool.photo.startsWith('model') ? 'h-full origin-bottom' : 'mb-[8%] h-[82%]'
                }`}
              />
            </div>
          </Link>
        ))}
      </section>

      <CollectionRail vi={vi} products={products} />

      <ExchangePromise vi={vi} aboutLink={false} />
    </div>
  );
}
