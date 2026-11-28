import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { apiClient } from '../api/client';
import { useLanguage } from '../context/LanguageContext';
import type { OrderDto } from '../types/api';
import { playNotificationChime } from '../utils/notificationSound';

const ORDER_STEPS = [
  { key: 'Pending', tr: 'Beklemede', en: 'Pending' },
  { key: 'Confirmed', tr: 'Onaylandı', en: 'Confirmed' },
  { key: 'Preparing', tr: 'Hazırlanıyor', en: 'Preparing' },
  { key: 'OnTheWay', tr: 'Yolda', en: 'On The Way' },
  { key: 'Delivered', tr: 'Teslim Edildi', en: 'Delivered' },
];

export function OrdersPage() {
  const { lang } = useLanguage();
  const [orders, setOrders] = useState<OrderDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Canlı durum değişikliği bildirimi
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const knownStatusesRef = useRef<Record<string, string> | null>(null);

  // Değerlendirme / Yorum State'leri
  const [reviewingOrderId, setReviewingOrderId] = useState<string | null>(null);
  const [rating, setRating] = useState<number>(5);
  const [comment, setComment] = useState<string>('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewedOrderIds, setReviewedOrderIds] = useState<Set<string>>(new Set());
  const [reviewFeedback, setReviewFeedback] = useState<string | null>(null);

  const normalizeStatus = (status: string | number): string => {
    if (typeof status === 'number') {
      const map: Record<number, string> = {
        0: 'Pending',
        1: 'Confirmed',
        2: 'Preparing',
        3: 'OnTheWay',
        4: 'Delivered',
        5: 'Cancelled',
      };
      return map[status] ?? String(status);
    }
    return status;
  };

  const getStatusLabel = (status: string) => {
    if (status === 'Cancelled') return lang === 'tr' ? 'İptal Edildi' : 'Cancelled';
    const found = ORDER_STEPS.find((s) => s.key === status);
    if (!found) return status;
    return lang === 'tr' ? found.tr : found.en;
  };

  const fetchOrders = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const res = await apiClient.get<OrderDto[]>('/Orders');
        const list = res.data ?? [];
        setOrders(list);
        setError(null);

        const nextMap: Record<string, string> = {};
        let changedOrderText: string | null = null;

        list.forEach((o) => {
          const st = normalizeStatus(o.status);
          nextMap[o.id] = st;

          if (
            silent &&
            knownStatusesRef.current &&
            knownStatusesRef.current[o.id] &&
            knownStatusesRef.current[o.id] !== st
          ) {
            const restTitle = o.restaurantName || `#${o.id.slice(0, 8)}`;
            changedOrderText =
              lang === 'tr'
                ? `🔔 ${restTitle} siparişinizin durumu "${getStatusLabel(st)}" olarak güncellendi!`
                : `🔔 Your order from ${restTitle} is now "${getStatusLabel(st)}"!`;
          }
        });

        if (changedOrderText) {
          if (soundEnabled) {
            playNotificationChime();
          }
          setStatusBanner(changedOrderText);
          setTimeout(() => setStatusBanner(null), 7000);
        }

        knownStatusesRef.current = nextMap;
      } catch (err) {
        if (!silent) {
          setError(
            err instanceof Error
              ? err.message
              : lang === 'tr'
              ? 'Siparişler yüklenemedi.'
              : 'Failed to load orders.'
          );
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [lang, soundEnabled]
  );

  useEffect(() => {
    fetchOrders(false);
    const interval = setInterval(() => {
      fetchOrders(true);
    }, 10000);
    return () => clearInterval(interval);
  }, [fetchOrders]);

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    if (next) {
      playNotificationChime();
    }
  };

  const handleOpenReview = (orderId: string) => {
    setReviewingOrderId(orderId);
    setRating(5);
    setComment('');
    setReviewFeedback(null);
    setError(null);
  };

  const handleSubmitReview = async (e: FormEvent, order: OrderDto) => {
    e.preventDefault();
    setSubmittingReview(true);
    setError(null);

    try {
      await apiClient.post('/Reviews', {
        orderId: order.id,
        rating,
        comment: comment.trim() || null,
      });

      setReviewedOrderIds((prev) => new Set(prev).add(order.id));
      setReviewingOrderId(null);
      setComment('');
      setReviewFeedback(
        lang === 'tr'
          ? 'Değerlendirmeniz kaydedildi, teşekkür ederiz!'
          : 'Your review has been submitted, thank you!'
      );
    } catch (err: any) {
      setError(
        err?.response?.data?.message ||
          err?.response?.data?.detail ||
          (lang === 'tr' ? 'Değerlendirme gönderilemedi.' : 'Failed to submit review.')
      );
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <main className="mx-auto max-w-4xl px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            {lang === 'tr' ? 'Siparişlerim' : 'My Orders'}
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            {lang === 'tr'
              ? 'Aktif ve geçmiş siparişlerinizi anlık takip edin'
              : 'Track your active and past orders in real time'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleToggleSound}
            className={`text-xs font-semibold px-3 py-1.5 rounded-lg border transition ${
              soundEnabled
                ? 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100'
                : 'bg-gray-100 text-gray-500 border-gray-300 hover:bg-gray-200'
            }`}
          >
            {soundEnabled
              ? lang === 'tr'
                ? '🔔 Bildirim Sesi Açık'
                : '🔔 Sound On'
              : lang === 'tr'
              ? '🔕 Ses Kapalı'
              : '🔕 Sound Off'}
          </button>

          <div className="flex items-center gap-2 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-full">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>{lang === 'tr' ? 'Canlı Takip (10 sn)' : 'Live Sync (10s)'}</span>
          </div>

          <button
            type="button"
            onClick={() => fetchOrders(false)}
            className="text-xs font-medium text-gray-600 hover:text-orange-600 border border-gray-300 bg-white px-3 py-1.5 rounded-lg transition"
          >
            ↻ {lang === 'tr' ? 'Yenile' : 'Refresh'}
          </button>
        </div>
      </div>

      {statusBanner && (
        <div className="mt-5 rounded-xl bg-orange-600 px-4 py-3 text-sm font-bold text-white shadow-md animate-bounce">
          {statusBanner}
        </div>
      )}

      {reviewFeedback && (
        <div className="mt-5 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800 border border-emerald-200">
          {reviewFeedback}
        </div>
      )}

      {loading && (
        <p className="mt-6 text-gray-600">
          {lang === 'tr' ? 'Siparişler yükleniyor...' : 'Loading orders...'}
        </p>
      )}

      {error && (
        <div className="mt-6 rounded-lg bg-red-50 p-4 text-sm text-red-700 border border-red-200">
          {error}
        </div>
      )}

      {!loading && !error && orders.length === 0 && (
        <div className="mt-6 rounded-xl bg-white p-8 text-center border border-gray-200">
          <p className="text-gray-600">
            {lang === 'tr'
              ? 'Henüz vermiş olduğunuz bir sipariş bulunmuyor.'
              : 'You have not placed any orders yet.'}
          </p>
          <Link
            to="/"
            className="mt-4 inline-block rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-700"
          >
            {lang === 'tr' ? 'Restoranları Keşfet' : 'Explore Restaurants'}
          </Link>
        </div>
      )}

      {!loading && !error && orders.length > 0 && (
        <div className="mt-6 space-y-5">
          {orders.map((order) => {
            const currentStatus = normalizeStatus(order.status);
            const isCancelled = currentStatus === 'Cancelled';
            const isDelivered = currentStatus === 'Delivered';
            const isActive = !isCancelled && !isDelivered;
            const currentStepIndex = ORDER_STEPS.findIndex((s) => s.key === currentStatus);
            const isAlreadyReviewed = reviewedOrderIds.has(order.id);
            const isReviewFormOpen = reviewingOrderId === order.id;

            return (
              <div
                key={order.id}
                className={`rounded-xl bg-white p-6 shadow-sm space-y-4 transition ${
                  isActive ? 'border-2 border-orange-300' : 'border border-gray-200'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-gray-100 pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="font-bold text-lg text-gray-900">
                        {order.restaurantName ||
                          (lang === 'tr'
                            ? `Sipariş #${order.id.slice(0, 8)}`
                            : `Order #${order.id.slice(0, 8)}`)}
                      </h2>
                      {isActive && (
                        <span className="rounded bg-orange-50 border border-orange-200 px-2 py-0.5 text-[11px] font-semibold text-orange-700">
                          {lang === 'tr' ? 'Aktif Sipariş' : 'Active'}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-500">
                      {new Date(order.createdAtUtc).toLocaleString(
                        lang === 'tr' ? 'tr-TR' : 'en-US'
                      )}
                    </p>
                  </div>

                  <div className="text-right">
                    <span
                      className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${
                        isDelivered
                          ? 'bg-emerald-100 text-emerald-700'
                          : isCancelled
                          ? 'bg-red-100 text-red-700'
                          : currentStatus === 'OnTheWay'
                          ? 'bg-orange-100 text-orange-700'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {getStatusLabel(currentStatus)}
                    </span>
                    <p className="mt-1 font-bold text-gray-900">
                      ₺{Number(order.totalAmount).toFixed(2)}
                    </p>
                  </div>
                </div>

                {/* Görsel Sipariş Aşama Çubuğu */}
                {!isCancelled && (
                  <div className="py-2">
                    <div className="grid grid-cols-5 gap-1.5">
                      {ORDER_STEPS.map((step, idx) => {
                        const completed = idx <= currentStepIndex;
                        return (
                          <div key={step.key} className="flex flex-col items-center">
                            <div
                              className={`h-2 w-full rounded-full transition-colors ${
                                completed ? 'bg-orange-500' : 'bg-gray-200'
                              }`}
                            />
                            <span
                              className={`mt-1.5 text-[11px] font-medium text-center ${
                                completed ? 'text-orange-700 font-semibold' : 'text-gray-400'
                              }`}
                            >
                              {lang === 'tr' ? step.tr : step.en}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Sipariş Ürünleri & Tutar Kırılımı */}
                {Array.isArray(order.items) && order.items.length > 0 && (
                  <div className="rounded-lg bg-gray-50 p-3.5 space-y-1.5 text-sm">
                    {order.items.map((item, idx) => (
                      <div key={idx} className="flex items-center justify-between text-gray-700">
                        <span>
                          {item.menuItemName}{' '}
                          <span className="text-xs text-gray-500">x{item.quantity}</span>
                        </span>
                        <span className="font-medium">
                          ₺{(Number(item.unitPrice ?? 0) * Number(item.quantity)).toFixed(2)}
                        </span>
                      </div>
                    ))}
                    {(order as any).deliveryFee !== undefined && (
                      <div className="pt-1.5 mt-1.5 border-t border-gray-200 flex items-center justify-between text-xs text-gray-500">
                        <span>{lang === 'tr' ? 'Teslimat Ücreti' : 'Delivery Fee'}</span>
                        <span>₺{Number((order as any).deliveryFee).toFixed(2)}</span>
                      </div>
                    )}
                  </div>
                )}

                {order.customerNote && (
                  <p className="text-xs text-gray-600">
                    <span className="font-semibold">
                      {lang === 'tr' ? 'Sipariş Notu:' : 'Order Note:'}
                    </span>{' '}
                    {order.customerNote}
                  </p>
                )}

                {/* Teslim Edilen Siparişi Değerlendirme Bölümü */}
                {isDelivered && (
                  <div className="pt-2 border-t border-gray-100">
                    {isAlreadyReviewed ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                        ✓ {lang === 'tr' ? 'Bu sipariş değerlendirildi' : 'Order reviewed'}
                      </span>
                    ) : !isReviewFormOpen ? (
                      <button
                        type="button"
                        onClick={() => handleOpenReview(order.id)}
                        className="rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 transition"
                      >
                        ★ {lang === 'tr' ? 'Siparişi Değerlendir' : 'Rate & Review Order'}
                      </button>
                    ) : (
                      <form
                        onSubmit={(e) => handleSubmitReview(e, order)}
                        className="mt-2 rounded-xl bg-amber-50/70 border border-amber-200 p-4 space-y-3"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-gray-800">
                            {lang === 'tr' ? 'Puanınız:' : 'Your Rating:'}
                          </span>
                          <div className="flex items-center gap-1">
                            {[1, 2, 3, 4, 5].map((star) => (
                              <button
                                key={star}
                                type="button"
                                onClick={() => setRating(star)}
                                className={`text-xl leading-none transition ${
                                  star <= rating ? 'text-amber-500' : 'text-gray-300'
                                }`}
                              >
                                ★
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <textarea
                            rows={2}
                            value={comment}
                            onChange={(e) => setComment(e.target.value)}
                            placeholder={
                              lang === 'tr'
                                ? 'Lezzet ve teslimat hızı nasıldı? (İsteğe bağlı)'
                                : 'How was the food and delivery speed? (Optional)'
                            }
                            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs focus:border-orange-500 focus:outline-none"
                          />
                        </div>

                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setReviewingOrderId(null)}
                            className="rounded-lg px-3 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-200"
                          >
                            {lang === 'tr' ? 'Vazgeç' : 'Cancel'}
                          </button>
                          <button
                            type="submit"
                            disabled={submittingReview}
                            className="rounded-lg bg-orange-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-orange-700 disabled:opacity-50"
                          >
                            {submittingReview
                              ? lang === 'tr'
                                ? 'Gönderiliyor...'
                                : 'Submitting...'
                              : lang === 'tr'
                              ? 'Yorumu Gönder'
                              : 'Submit Review'}
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}