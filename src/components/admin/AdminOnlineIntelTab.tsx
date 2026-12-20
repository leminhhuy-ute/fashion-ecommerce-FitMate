import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  TrendingUp,
  Ruler,
  AlertTriangle,
  Tag,
  CheckCircle2,
  ExternalLink,
  X,
  ShieldAlert,
} from 'lucide-react';
import { api, formatVnd } from '../../lib/api';

interface AdminOnlineIntelTabProps {
  analytics: any;
  refreshProductsAndCloset: () => Promise<void>;
  fetchAnalytics: () => Promise<void>;
  notify: (msg: string, tone?: 'success' | 'info' | 'warning') => void;
}

export function AdminOnlineIntelTab({
  analytics,
  refreshProductsAndCloset,
  fetchAnalytics,
  notify,
}: AdminOnlineIntelTabProps) {
  const [busyId, setBusyId] = useState<string | null>(null);

  const pnl = analytics?.onlinePnl;
  const fitRmaAlerts: any[] = analytics?.fitRmaAlerts || [];
  const brokenSizeSkus: any[] = analytics?.brokenSizeSkus || [];
  const codRiskSummary = analytics?.codRiskSummary;

  const handleToggleAdvisory = async (item: any, clear = false) => {
    setBusyId(`fit-${item.productId}`);
    try {
      await api.setAdminFitAdvisory(item.productId, clear
        ? { clear: true }
        : { label: item.suggestedLabel, bias: item.fitBias }
      );
      await refreshProductsAndCloset();
      await fetchAnalytics();
      notify(
        clear
          ? `Đã gỡ cảnh báo lệch form trên ${item.sku}.`
          : `Đã bật nhãn tư vấn chọn size ngay trên trang sản phẩm ${item.sku}!`
      );
    } catch (err: any) {
      notify(err.message || 'Không thể cập nhật cảnh báo form.', 'warning');
    } finally {
      setBusyId(null);
    }
  };

  const handleTriggerClearance = async (item: any) => {
    setBusyId(`clr-${item.productId}`);
    try {
      const res = await api.triggerAdminClearance(item.productId, 20);
      await refreshProductsAndCloset();
      await fetchAnalytics();
      notify(
        `Đã đẩy ${item.sku} vào Xả lẻ size (-20% → ${formatVnd(res.product.price)}) để giải phóng vốn tồn kho!`
      );
    } catch (err: any) {
      notify(err.message || 'Không thể áp dụng Xả lẻ size.', 'warning');
    } finally {
      setBusyId(null);
    }
  };

  if (!pnl) return null;

  return (
    <div className="space-y-7">
      {/* =================================================================
          SECTION 1: TRUE ONLINE UNIT ECONOMICS / P&L WATERFALL
      ================================================================= */}
      <div className="rounded-2xl border border-[#E5E7EB] bg-white p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#F1F2F6] pb-4">
          <div>
            <h2 className="font-heading text-[20px] font-extrabold text-[#141722] flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-[#2F45C5]" />
              <span>Lợi nhuận ròng thực tế TMĐT Online (True Online P&amp;L)</span>
            </h2>
            <p className="mt-0.5 text-[13px] text-[#596070]">
              Bóc tách thực tế từng khoản chi phí ẩn của shop Online: Giá vốn, Freeship shop bù, phí thanh toán/COD, tổn thất hoàn đơn RMA và hạ tầng AI.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {codRiskSummary && (
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-bold ${
                  codRiskSummary.highRiskCodCount > 0
                    ? 'bg-red-50 text-red-700 border border-red-200'
                    : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                }`}
              >
                <ShieldAlert className="h-3.5 w-3.5" />
                {codRiskSummary.highRiskCodCount} đơn COD rủi ro cao · {codRiskSummary.mediumRiskCodCount} cần chú ý
              </span>
            )}
          </div>
        </div>

        {/* Waterfall Summary Strip */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          <div className="rounded-xl border border-[#ECEEF4] bg-[#FAF9F7] p-3.5">
            <span className="text-[11.5px] font-semibold text-[#596070]">Thực thu ròng</span>
            <p className="price-num mt-1 font-heading text-[17px] font-extrabold text-[#141722]">
              {formatVnd(pnl.collectedRevenue)}
            </p>
            <span className="text-[11px] text-[#596070]">Giảm mã -{formatVnd(pnl.voucherDiscount)}</span>
          </div>
          <div className="rounded-xl border border-[#ECEEF4] bg-[#FAF9F7] p-3.5">
            <span className="text-[11.5px] font-semibold text-[#596070]">Giá vốn (COGS)</span>
            <p className="price-num mt-1 font-heading text-[17px] font-extrabold text-[#141722]">
              -{formatVnd(pnl.cogs)}
            </p>
            <span className="text-[11px] text-[#596070]">Chi phí nhập hàng</span>
          </div>
          <div className="rounded-xl border border-[#ECEEF4] bg-[#FAF9F7] p-3.5">
            <span className="text-[11.5px] font-semibold text-[#596070]">Bù Freeship</span>
            <p className="price-num mt-1 font-heading text-[17px] font-extrabold text-amber-700">
              -{formatVnd(pnl.shippingSubsidy)}
            </p>
            <span className="text-[11px] text-[#596070]">Shop chịu cước giao</span>
          </div>
          <div className="rounded-xl border border-[#ECEEF4] bg-[#FAF9F7] p-3.5">
            <span className="text-[11.5px] font-semibold text-[#596070]">Phí TT &amp; Đóng gói</span>
            <p className="price-num mt-1 font-heading text-[17px] font-extrabold text-[#141722]">
              -{formatVnd(pnl.paymentFees + pnl.packagingCost)}
            </p>
            <span className="text-[11px] text-[#596070]">1.2–1.8% + 10K/đơn</span>
          </div>
          <div className="rounded-xl border border-[#ECEEF4] bg-[#FAF9F7] p-3.5">
            <span className="text-[11.5px] font-semibold text-[#596070]">Hoàn/Đổi RMA</span>
            <p className="price-num mt-1 font-heading text-[17px] font-extrabold text-red-600">
              -{formatVnd(pnl.rmaReverseLoss)}
            </p>
            <span className="text-[11px] text-[#596070]">Ship 2 chiều 45K/ca</span>
          </div>
          <div className="rounded-xl border border-[#ECEEF4] bg-[#FAF9F7] p-3.5">
            <span className="text-[11.5px] font-semibold text-[#596070]">Hạ tầng AI</span>
            <p className="price-num mt-1 font-heading text-[17px] font-extrabold text-[#141722]">
              -{formatVnd(pnl.aiOverhead)}
            </p>
            <span className="text-[11px] text-[#596070]">Thử đồ &amp; Chatbot</span>
          </div>
          <div className="rounded-xl border-2 border-[#141722] bg-[#141722] p-3.5 text-white">
            <span className="text-[11.5px] font-semibold text-white/75">LÃI RÒNG THỰC</span>
            <p className="price-num mt-1 font-heading text-[18px] font-extrabold text-emerald-300">
              {formatVnd(pnl.trueNetProfit)}
            </p>
            <span className="price-num text-[11px] font-bold text-white/85">
              Biên lãi thực: {pnl.trueNetMarginPct}%
            </span>
          </div>
        </div>

        {/* Per-order P&L Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px]">
            <thead>
              <tr className="border-b border-[#E5E7EB] text-[11.5px] font-bold uppercase text-[#596070]">
                <th className="py-2.5 pr-3">Mã đơn / Khách</th>
                <th className="py-2.5 px-2.5">Rủi ro COD</th>
                <th className="py-2.5 px-2.5 text-right">Thực thu</th>
                <th className="py-2.5 px-2.5 text-right">Giá vốn</th>
                <th className="py-2.5 px-2.5 text-right">Bù ship + Phí</th>
                <th className="py-2.5 px-2.5 text-right">RMA</th>
                <th className="py-2.5 pl-2.5 text-right">Lãi ròng đơn</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F2F6]">
              {(pnl.orderPnls || []).map((row: any) => (
                <tr key={row.orderId} className="hover:bg-[#FAF9F7]">
                  <td className="py-2.5 pr-3">
                    <p className="font-bold text-[#141722]">{row.orderId}</p>
                    <p className="text-[11.5px] text-[#596070]">
                      {row.customerName} · {row.paymentMethod}
                    </p>
                  </td>
                  <td className="py-2.5 px-2.5">
                    <span
                      title={row.codRisk?.reason}
                      className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        row.codRisk?.level === 'high'
                          ? 'bg-red-50 text-red-700 border border-red-200'
                          : row.codRisk?.level === 'medium'
                          ? 'bg-amber-50 text-amber-800 border border-amber-200'
                          : 'bg-emerald-50 text-emerald-700'
                      }`}
                    >
                      {row.codRisk?.label || 'Khách uy tín'}
                    </span>
                  </td>
                  <td className="price-num py-2.5 px-2.5 text-right font-semibold text-[#141722]">
                    {formatVnd(row.collected)}
                  </td>
                  <td className="price-num py-2.5 px-2.5 text-right text-[#596070]">-{formatVnd(row.cogs)}</td>
                  <td className="price-num py-2.5 px-2.5 text-right text-amber-700">
                    -{formatVnd(row.shippingSubsidy + row.paymentFee + 10000)}
                  </td>
                  <td className="price-num py-2.5 px-2.5 text-right text-red-600">
                    {row.rmaLoss > 0 ? `-${formatVnd(row.rmaLoss)}` : '—'}
                  </td>
                  <td className="price-num py-2.5 pl-2.5 text-right font-extrabold">
                    <span className={row.netProfit >= 0 ? 'text-emerald-700' : 'text-red-600'}>
                      {row.netProfit >= 0 ? '+' : ''}
                      {formatVnd(row.netProfit)}
                    </span>
                    <span className="ml-1 text-[11px] font-semibold text-[#596070]">({row.netMarginPct}%)</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* =================================================================
          SECTION 2: CLOSED-LOOP FIT & RMA INTELLIGENCE
      ================================================================= */}
      <div className="rounded-2xl border border-[#E5E7EB] bg-white p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="font-heading text-[19px] font-extrabold text-[#141722] flex items-center gap-2">
              <Ruler className="h-5 w-5 text-[#2F45C5]" />
              <span>Phân tích Lệch Form &amp; Hoàn/Đổi Size theo SKU (Vòng lặp khép kín)</span>
            </h2>
            <p className="mt-0.5 text-[13px] text-[#596070]">
              Tổng hợp cảm nhận phom từ đánh giá Fit-Twin và phiếu đổi size RMA — bấm 1 chạm để gắn cảnh báo chọn size lên ngay trang sản phẩm.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px]">
            <thead>
              <tr className="border-b border-[#E5E7EB] text-[11.5px] font-bold uppercase text-[#596070]">
                <th className="py-2.5 pr-3">Sản phẩm</th>
                <th className="py-2.5 px-3">Review Phom (Chật / Chuẩn / Rộng)</th>
                <th className="py-2.5 px-3">Đổi size RMA</th>
                <th className="py-2.5 px-3">Chẩn đoán &amp; Nhãn đề xuất</th>
                <th className="py-2.5 pl-3 text-right">Hành động</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F2F6]">
              {fitRmaAlerts.map((item) => {
                const isBusy = busyId === `fit-${item.productId}`;
                return (
                  <tr key={item.productId} className="hover:bg-[#FAF9F7]">
                    <td className="py-3 pr-3">
                      <div className="flex items-center gap-2.5">
                        <img src={item.image} alt={item.name} className="h-11 w-9 rounded-lg object-cover bg-[#F4F4F4] shrink-0" />
                        <div className="min-w-0">
                          <Link
                            to={`/product/${item.productId}`}
                            className="inline-flex items-center gap-1 font-bold text-[#141722] hover:text-[#2F45C5]"
                          >
                            <span className="max-w-[200px] truncate">{item.name}</span>
                            <ExternalLink className="h-3 w-3 shrink-0" />
                          </Link>
                          <p className="text-[11.5px] text-[#596070]">{item.sku}</p>
                        </div>
                      </div>
                    </td>
                    <td className="price-num py-3 px-3">
                      <span className="font-bold text-amber-700">{item.tightReviews} chật</span>
                      {' · '}
                      <span className="font-bold text-emerald-700">{item.perfectReviews} chuẩn</span>
                      {' · '}
                      <span className="font-bold text-[#2F45C5]">{item.looseReviews} rộng</span>
                    </td>
                    <td className="price-num py-3 px-3 text-[#141722]">
                      {item.totalRmas > 0 ? (
                        <span>
                          <strong>{item.sizeUpRmas}</strong> tăng size · <strong>{item.sizeDownRmas}</strong> giảm size
                        </span>
                      ) : (
                        <span className="text-[#8E95A9]">0 phiếu RMA</span>
                      )}
                    </td>
                    <td className="py-3 px-3 max-w-[280px]">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                          item.fitBias === 'runs_small'
                            ? 'bg-amber-50 text-amber-800'
                            : item.fitBias === 'runs_large'
                            ? 'bg-[#EEF3FF] text-[#2F45C5]'
                            : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {item.fitBias === 'runs_small'
                          ? 'Có xu hướng form gọn'
                          : item.fitBias === 'runs_large'
                          ? 'Có xu hướng form rộng'
                          : 'Form chuẩn'}
                      </span>
                      <p className="mt-1 text-[12px] text-[#596070]">
                        {item.activeAdvisory?.label || item.suggestedLabel}
                      </p>
                    </td>
                    <td className="py-3 pl-3 text-right">
                      {item.activeAdvisory ? (
                        <div className="inline-flex items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11.5px] font-bold text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Đang hiện trên web
                          </span>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleToggleAdvisory(item, true)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#D4D4D8] text-[#596070] hover:border-red-500 hover:text-red-600 cursor-pointer"
                            title="Gỡ nhãn cảnh báo"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleToggleAdvisory(item, false)}
                          className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#141722] px-3.5 text-[12px] font-bold text-white hover:bg-[#2F45C5] transition cursor-pointer"
                        >
                          {isBusy ? 'Đang lưu...' : 'Gắn cảnh báo lên trang SP'}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* =================================================================
          SECTION 3: BROKEN-SIZE DEADSTOCK DETECTOR ("GÃY SIZE")
      ================================================================= */}
      <div className="rounded-2xl border border-[#E5E7EB] bg-white p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="font-heading text-[19px] font-extrabold text-[#141722] flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-600" />
              <span>Cảnh báo Tồn Kho &ldquo;Gãy Size&rdquo; ({brokenSizeSkus.length} SKU cần xử lý)</span>
            </h2>
            <p className="mt-0.5 text-[13px] text-[#596070]">
              Phát hiện các mẫu đã hết hoặc cạn size phổ biến (M / L / 40 / 41) nhưng vẫn còn đọng vốn ở size lẻ — bấm 1 chạm đẩy vào Xả lẻ size (-20%).
            </p>
          </div>
        </div>

        {brokenSizeSkus.length === 0 ? (
          <p className="rounded-xl bg-[#FAF9F7] p-6 text-center text-[13.5px] text-emerald-700 font-semibold">
            ✓ Tồn kho hiện tại cân bằng — chưa có SKU nào bị gãy size chủ lực M/L!
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
            {brokenSizeSkus.map((sku) => {
              const isBusy = busyId === `clr-${sku.productId}`;
              return (
                <div
                  key={sku.productId}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-[#ECEEF4] bg-[#FAF9F7] p-4"
                >
                  <div className="flex items-start gap-3">
                    <img src={sku.image} alt={sku.name} className="h-16 w-13 rounded-lg object-cover bg-white shrink-0" />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10.5px] font-extrabold ${
                            sku.severity === 'broken' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-900'
                          }`}
                        >
                          {sku.severity === 'broken'
                            ? `Gãy size: Hết ${sku.missingCoreSizes.join(', ')}`
                            : `Sắp gãy size: ${sku.lowCoreSizes.join(', ')} còn rất ít`}
                        </span>
                        {sku.isOnClearance && (
                          <span className="rounded-full bg-[#2F45C5] px-2 py-0.5 text-[10.5px] font-bold text-white">
                            Đang Xả lẻ size
                          </span>
                        )}
                      </div>
                      <Link
                        to={`/product/${sku.productId}`}
                        className="block truncate text-[14px] font-bold text-[#141722] hover:text-[#2F45C5]"
                      >
                        {sku.name}
                      </Link>
                      <p className="price-num text-[12px] text-[#596070]">
                        Tồn lẻ: <strong>{sku.totalStock} chiếc</strong> · Vốn đang đọng:{' '}
                        <strong className="text-red-700">{formatVnd(sku.deadstockCapitalVnd)}</strong>
                      </p>
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {sku.remainingSizes.map((rs: any) => (
                          <span
                            key={rs.size}
                            className="rounded-md border border-[#E5E7EB] bg-white px-2 py-0.5 text-[11px] font-bold text-[#141722]"
                          >
                            {rs.size}: {rs.stock}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-[#E5E7EB] pt-3">
                    <div className="price-num text-[13px]">
                      <span className="font-extrabold text-[#141722]">{formatVnd(sku.price)}</span>
                      {sku.originalPrice > sku.price && (
                        <span className="ml-1.5 text-[11.5px] text-[#8E95A9] line-through">
                          {formatVnd(sku.originalPrice)}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleTriggerClearance(sku)}
                      className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#2F45C5] px-3.5 text-[12px] font-bold text-white hover:bg-[#141722] transition cursor-pointer"
                    >
                      <Tag className="h-3.5 w-3.5" />
                      <span>{isBusy ? 'Đang áp...' : sku.isOnClearance ? 'Giảm tiếp -20%' : 'Đẩy Xả lẻ size (-20%)'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
