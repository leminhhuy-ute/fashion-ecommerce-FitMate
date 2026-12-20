import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Package, RefreshCw, ArrowRight, User, Truck } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import { OrderTrackingSection } from '../components/checkout/OrderTrackingSection';
import type { Order } from '../types';

/**
 * Dedicated Unified Order Lookup & 15-Day Doorstep Exchange (RMA) Hub (/orders)
 * Eliminates the broken /orders link and lets both guests and members track, cancel, print VAT invoices,
 * or request 15-day size swaps without scrolling past the Checkout cart form.
 */
export function OrdersPage() {
  const {
    user,
    orders,
    openAuthModal,
    refreshAll,
    refreshProductsAndCloset,
    notify,
    lang,
  } = useApp();
  const vi = lang === 'vi';
  const [placedOrder, setPlacedOrder] = useState<Order | null>(null);

  const handleAddOrderToCloset = async (orderId: string) => {
    if (!user) {
      openAuthModal('login');
      notify('Vui lòng đăng nhập FitClub để đồng bộ đơn đã mua vào Tủ đồ cá nhân.', 'info');
      return;
    }
    await api.addOrderToCloset(orderId);
    await refreshProductsAndCloset();
    if (placedOrder?.id === orderId) {
      setPlacedOrder((prev) => (prev ? { ...prev, addedToCloset: true } : prev));
    }
    notify('Đã lưu các món đã mua vào Tủ đồ của bạn!');
  };

  const handleFitFeedback = async (orderId: string, fit: 'tight' | 'perfect' | 'loose') => {
    if (!user) {
      openAuthModal('login');
      notify('Vui lòng đăng nhập tài khoản để lưu phản hồi độ vừa vặn.', 'info');
      return;
    }
    await api.updateOrder(orderId, {
      fitFeedback: {
        rating: 5,
        fit,
        comment: fit === 'perfect' ? 'Vừa chuẩn theo bảng size.' : fit === 'tight' ? 'Hơi ôm.' : 'Rộng thoải mái.',
      },
    });
    await refreshProductsAndCloset();
    notify('Đã ghi nhận phản hồi kích cỡ!');
  };

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6 lg:px-8 space-y-6 pb-20">
      <div className="flex flex-col justify-between gap-4 border-b border-[#E5E7EB] pb-5 md:flex-row md:items-end">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.14em] text-[#2F45C5]">
            <Truck className="h-4 w-4" />
            <span>{vi ? 'FITMATE ONLINE D2C · HỖ TRỢ SAU MUA' : 'FITMATE ONLINE D2C · POST-PURCHASE'}</span>
          </div>
          <h1 className="editorial-display text-[28px] sm:text-[34px] font-extrabold text-[#141722]">
            {vi ? 'Tra Cứu Đơn Hàng & Đổi Size 15 Ngày' : 'Order Tracking & 15-Day Exchange'}
          </h1>
          <p className="text-[14.5px] text-[#596070] max-w-2xl">
            {vi
              ? 'Theo dõi hành trình giao nhận, in hóa đơn VAT, hủy đơn trước khi đóng gói hoặc đăng ký đổi size tận nhà miễn phí trong 15 ngày.'
              : 'Track delivery milestones, print VAT invoices, cancel before packing, or request free 15-day doorstep size exchanges.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {user ? (
            <Link
              to="/account?tab=fitclub"
              className="btn-secondary inline-flex items-center gap-1.5 px-4 text-[13px]"
            >
              <User className="h-4 w-4" />
              <span>{vi ? 'FitClub & Đổi quà' : 'FitClub & Rewards'}</span>
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              className="btn-secondary inline-flex items-center gap-1.5 px-4 text-[13px] cursor-pointer"
            >
              <User className="h-4 w-4" />
              <span>{vi ? 'Đăng nhập xem lịch sử đơn' : 'Sign in for order history'}</span>
            </button>
          )}
          <Link
            to="/shop"
            className="btn-primary inline-flex items-center gap-1.5 px-4 text-[13px]"
          >
            <span>{vi ? 'Tiếp tục mua sắm' : 'Continue Shopping'}</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      {/* Quick Policy Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-[13px]">
        <div className="flex items-center gap-3 rounded-xl border border-[#E6E8EF] bg-[#FAFAFB] px-4 py-3">
          <Package className="h-4 w-4 shrink-0 text-[#141722]" />
          <span className="text-[#4B5563]">
            <strong className="text-[#141722]">Đồng kiểm COD:</strong> Mở kiểm tra đúng màu &amp; size trước khi trả tiền.
          </span>
        </div>
        <div className="flex items-center gap-3 rounded-xl border border-[#E6E8EF] bg-[#FAFAFB] px-4 py-3">
          <RefreshCw className="h-4 w-4 shrink-0 text-[#141722]" />
          <span className="text-[#4B5563]">
            <strong className="text-[#141722]">Đổi size tận nhà 15 ngày:</strong> Shipper thu hồi &amp; giao size mới tận cửa.
          </span>
        </div>
        <div className="flex items-center gap-3 rounded-xl border border-[#E6E8EF] bg-[#FAFAFB] px-4 py-3">
          <Truck className="h-4 w-4 shrink-0 text-[#141722]" />
          <span className="text-[#4B5563]">
            <strong className="text-[#141722]">Hỗ trợ 8:30–22:00:</strong> Hotline 1900.2727.37 hoặc Chat trực tuyến.
          </span>
        </div>
      </div>

      {/* Unified Live Tracking, Cancellation, VAT Invoice & 15-Day RMA Component */}
      <OrderTrackingSection
        user={user}
        orders={orders}
        placedOrder={placedOrder}
        setPlacedOrder={setPlacedOrder}
        openAuthModal={openAuthModal}
        refreshAll={refreshAll}
        handleAddOrderToCloset={handleAddOrderToCloset}
        handleFitFeedback={handleFitFeedback}
        notify={notify}
      />
    </div>
  );
}
