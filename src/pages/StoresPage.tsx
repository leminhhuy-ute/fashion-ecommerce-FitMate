import { Link } from 'react-router-dom';
import { useApp } from '../context/AppContext';

export function StoresPage() {
  const { meta, lang } = useApp();
  const pickupAddress = meta?.checkoutPolicy?.pickupAddress;
  const vi = lang === 'vi';
  return (
    <section className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="font-heading text-3xl font-bold">{vi ? 'Nhận hàng FitMate' : 'FitMate pickup'}</h1>
      <p className="mt-4">{pickupAddress || (vi ? 'Hiện FitMate nhận đơn giao tiêu chuẩn.' : 'FitMate currently offers standard shipping.')}</p>
      {pickupAddress && (
        <p className="mt-2">{vi ? 'Chọn nhận tại cửa hàng khi đặt đơn. Vui lòng chờ xác nhận trước khi đến.' : 'Choose pickup at checkout and wait for confirmation before visiting.'}</p>
      )}
      <Link to="/shop" className="btn-primary mt-6 inline-flex">{vi ? 'Xem sản phẩm' : 'Shop now'}</Link>
    </section>
  );
}
