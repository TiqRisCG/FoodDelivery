import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { apiClient } from '../api/client';
import { useLanguage } from '../context/LanguageContext';
import { playNotificationChime } from '../utils/notificationSound';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5094/api';
const API_ORIGIN = API_BASE.replace(/\/api\/?$/, '');

interface CourierOrder {
  id: string;
  orderNumber?: string;
  restaurantId?: string;
  restaurantName?: string;
  restaurantPhone?: string;
  customerPhone?: string;
  serviceRegion?: string | null;
  status: string | number;
  subTotal?: number;
  deliveryFee?: number;
  totalAmount?: number;
  customerNote?: string;
  receiptImageUrl?: string | null;
  createdAtUtc?: string;
  deliveredAtUtc?: string | null;
  deliveryCity?: string;
  deliveryDistrict?: string;
  deliveryFullAddress?: string;
  deliveryAddress?: {
    city?: string;
    district?: string;
    fullAddress?: string;
    addressLine?: string;
  };
}

type CourierPeriodFilter = 'daily' | 'weekly' | 'monthly' | 'all';

export function CourierDashboardPage() {
  const { t, lang } = useLanguage();
  const [orders, setOrders] = useState<CourierOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [periodFilter, setPeriodFilter] = useState<CourierPeriodFilter>('daily');
  const [selectedRestaurant, setSelectedRestaurant] = useState<string>('ALL');
  const [previewReceiptUrl, setPreviewReceiptUrl] = useState<string | null>(null);

  const [soundEnabled, setSoundEnabled] = useState(true);
  const [newAlertBanner, setNewAlertBanner] = useState<string | null>(null);
  const knownPoolIdsRef = useRef<Set<string> | null>(null);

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

  const getRestaurantKey = (order: CourierOrder): string => {
    return order.restaurantId || order.restaurantName || 'UNKNOWN';
  };

  const fetchOrders = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const res = await apiClient.get<CourierOrder[]>('/Orders');
        const list = res.data ?? [];
        setOrders(list);
        setError(null);

        const matchingPoolOrders = list.filter((o) => {
          const isPool = ['Confirmed', 'Preparing'].includes(normalizeStatus(o.status));
          if (!isPool) return false;
          if (selectedRestaurant === 'ALL') return true;
          return getRestaurantKey(o) === selectedRestaurant;
        });

        const currentPoolIds = new Set(matchingPoolOrders.map((o) => o.id));

        if (knownPoolIdsRef.current !== null) {
          let hasNewPackage = false;
          currentPoolIds.forEach((id) => {
            if (!knownPoolIdsRef.current!.has(id)) {
              hasNewPackage = true;
            }
          });

          if (hasNewPackage) {
            if (soundEnabled) {
              playNotificationChime();
            }
            setNewAlertBanner(
              lang === 'tr'
                ? '🔔 Seçili dükkan/bölge havuzuna yeni teslimat paketi düştü!'
                : '🔔 New delivery package arrived in your selected zone/shop!'
            );
            setTimeout(() => setNewAlertBanner(null), 6000);
          }
        }

        knownPoolIdsRef.current = currentPoolIds;
      } catch (err: any) {
        if (!silent) {
          setError(err?.response?.data?.message || t('serverError'));
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [t, soundEnabled, lang, selectedRestaurant]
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

  const handleClaim = async (orderId: string) => {
    setActionLoadingId(orderId);
    setError(null);
    try {
      await apiClient.post(`/Orders/${orderId}/assign-courier`);
      await fetchOrders(true);
    } catch (err: any) {
      if (err?.response?.status === 403 || err?.response?.status === 401) {
        setError(
          lang === 'tr'
            ? 'Bu sipariş sizin hizmet bölgenize ait değil.'
            : t('unauthorizedError')
        );
      } else {
        setError(err?.response?.data?.message || err?.response?.data?.detail || t('serverError'));
      }
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleDeliver = async (orderId: string) => {
    setActionLoadingId(orderId);
    setError(null);
    try {
      await apiClient.post(`/Orders/${orderId}/deliver`);
      await fetchOrders(true);
    } catch (err: any) {
      if (err?.response?.status === 403) {
        setError(t('unauthorizedError'));
      } else {
        setError(err?.response?.data?.message || err?.response?.data?.detail || t('serverError'));
      }
    } finally {
      setActionLoadingId(null);
    }
  };

  // Bölgedeki tüm siparişlerden benzersiz dükkan listesi çıkar
  const availableRestaurants = useMemo(() => {
    const map = new Map<string, { key: string; name: string; poolCount: number }>();

    for (const o of orders) {
      const key = getRestaurantKey(o);
      if (key === 'UNKNOWN') continue;
      const name = o.restaurantName || 'Restoran';
      const isPool = ['Confirmed', 'Preparing'].includes(normalizeStatus(o.status));

      const existing = map.get(key);
      if (existing) {
        if (isPool) existing.poolCount += 1;
      } else {
        map.set(key, {
          key,
          name,
          poolCount: isPool ? 1 : 0,
        });
      }
    }

    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name, 'tr'));
  }, [orders]);

  // Seçili dükkan varsa siparişleri ona göre filtrele, yoksa ('ALL') tüm dükkanları göster
  const matchesRestaurantFilter = (order: CourierOrder) => {
    if (selectedRestaurant === 'ALL') return true;
    return getRestaurantKey(order) === selectedRestaurant;
  };

  const activeDeliveries = orders.filter(
    (o) => normalizeStatus(o.status) === 'OnTheWay' && matchesRestaurantFilter(o)
  );
  const allPoolPackages = orders.filter((o) =>
    ['Confirmed', 'Preparing'].includes(normalizeStatus(o.status))
  );
  const poolPackages = allPoolPackages.filter(matchesRestaurantFilter);

  const allCompletedDeliveries = orders.filter(
    (o) => normalizeStatus(o.status) === 'Delivered' && matchesRestaurantFilter(o)
  );

  const activeRegionBadge = orders.find((o) => o.serviceRegion)?.serviceRegion || null;

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const sevenDaysAgo = new Date(startOfToday);
  sevenDaysAgo.setDate(startOfToday.getDate() - 6);
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const filteredCompletedDeliveries = allCompletedDeliveries.filter((order) => {
    if (periodFilter === 'all') return true;
    const rawDate = order.deliveredAtUtc || order.createdAtUtc;
    if (!rawDate) return true;
    const d = new Date(rawDate);
    if (Number.isNaN(d.getTime())) return true;

    if (periodFilter === 'daily') return d >= startOfToday;
    if (periodFilter === 'weekly') return d >= sevenDaysAgo;
    if (periodFilter === 'monthly') return d >= startOfMonth;
    return true;
  });

  const periodTurnover = filteredCompletedDeliveries.reduce(
    (sum, o) => sum + (Number(o.totalAmount) || 0),
    0
  );

  const periodTabs: { key: CourierPeriodFilter; tr: string; en: string }[] = [
    { key: 'daily', tr: 'Günlük', en: 'Daily' },
    { key: 'weekly', tr: 'Haftalık', en: 'Weekly' },
    { key: 'monthly', tr: 'Aylık', en: 'Monthly' },
    { key: 'all', tr: 'Tümü', en: 'All' },
  ];

  const getPeriodLabel = () => {
    if (periodFilter === 'daily') return lang === 'tr' ? 'Bugün' : 'Today';
    if (periodFilter === 'weekly') return lang === 'tr' ? 'Son 7 Gün' : 'Last 7 Days';
    if (periodFilter === 'monthly') return lang === 'tr' ? 'Bu Ay' : 'This Month';
    return lang === 'tr' ? 'Tüm Zamanlar' : 'All Time';
  };

  const getRegion = (order: CourierOrder) => {
    const district = order.deliveryDistrict || order.deliveryAddress?.district || '';
    const city = order.deliveryCity || order.deliveryAddress?.city || '';
    if (district || city) return `${district}/${city}`;
    return '-';
  };

  const getAddress = (order: CourierOrder) => {
    return (
      order.deliveryFullAddress ||
      order.deliveryAddress?.fullAddress ||
      order.deliveryAddress?.addressLine ||
      '-'
    );
  };

  const resolveReceiptUrl = (url?: string | null) => {
    if (!url) return null;
    if (url.startsWith('http')) return url;
    return `${API_ORIGIN}${url}`;
  };

  const extractPhoneFromNote = (order: CourierOrder): string | null => {
    if (order.customerPhone) return order.customerPhone;
    if (!order.customerNote) return null;
    const match = order.customerNote.match(/0?5\d{2}[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}/);
    return match ? match[0].replace(/[\s-]/g, '') : null;
  };

  const selectedRestaurantName =
    selectedRestaurant === 'ALL'
      ? null
      : availableRestaurants.find((r) => r.key === selectedRestaurant)?.name || null;

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-full">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>{t('liveSyncActive')}</span>
          </div>

          {activeRegionBadge && (
            <div className="flex items-center gap-1.5 text-xs font-bold text-blue-800 bg-blue-50 border border-blue-200 px-3 py-1.5 rounded-full">
              <span>📍</span>
              <span>
                {lang === 'tr'
                  ? `Hizmet Bölgesi: ${activeRegionBadge}`
                  : `Service Zone: ${activeRegionBadge}`}
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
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
                ? '🔔 Sesli Uyarı Açık'
                : '🔔 Sound On'
              : lang === 'tr'
              ? '🔕 Ses Kapalı'
              : '🔕 Sound Off'}
          </button>

          <button
            type="button"
            onClick={() => fetchOrders(false)}
            className="text-xs font-medium text-gray-600 hover:text-orange-600 border border-gray-300 bg-white px-3 py-1.5 rounded-lg transition"
          >
            ↻ {t('refreshNow')}
          </button>
        </div>
      </div>

      {/* Dükkan / Restoran Seçim Filtresi */}
      <div className="mb-5 rounded-xl bg-white p-4 shadow-sm border border-gray-200">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <span className="text-xs font-bold uppercase tracking-wider text-gray-700">
            🏪 {lang === 'tr' ? 'Dükkan Filtresi (İsteğe Bağlı)' : 'Shop Filter (Optional)'}
          </span>
          <span className="text-xs text-gray-500">
            {selectedRestaurantName
              ? lang === 'tr'
                ? `Sadece "${selectedRestaurantName}" paketleri gösteriliyor`
                : `Showing only "${selectedRestaurantName}" packages`
              : lang === 'tr'
              ? 'Tüm dükkanların paketleri gösteriliyor'
              : 'Showing packages from all shops'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedRestaurant('ALL')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold border transition ${
              selectedRestaurant === 'ALL'
                ? 'bg-orange-600 text-white border-orange-600 shadow-sm'
                : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
            }`}
          >
            {lang === 'tr' ? 'Tüm Dükkanlar' : 'All Shops'} ({allPoolPackages.length})
          </button>

          {availableRestaurants.map((shop) => {
            const isSelected = selectedRestaurant === shop.key;
            return (
              <button
                key={shop.key}
                type="button"
                onClick={() => setSelectedRestaurant(isSelected ? 'ALL' : shop.key)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold border transition ${
                  isSelected
                    ? 'bg-orange-600 text-white border-orange-600 shadow-sm'
                    : 'bg-white text-gray-700 border-gray-300 hover:border-orange-400 hover:text-orange-600'
                }`}
              >
                <span>{shop.name}</span>
                {shop.poolCount > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                      isSelected
                        ? 'bg-white text-orange-600'
                        : 'bg-blue-100 text-blue-800'
                    }`}
                  >
                    {shop.poolCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {newAlertBanner && (
        <div className="mb-5 rounded-xl bg-blue-600 px-4 py-3 text-sm font-bold text-white shadow-md animate-bounce">
          {newAlertBanner}
        </div>
      )}

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-xl bg-gray-100 p-1 border border-gray-200">
          {periodTabs.map((tab) => {
            const active = periodFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setPeriodFilter(tab.key)}
                className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                {lang === 'tr' ? tab.tr : tab.en}
              </button>
            );
          })}
        </div>

        <span className="text-xs font-medium text-gray-500">
          {lang === 'tr'
            ? `Rapor Dönemi: ${getPeriodLabel()}`
            : `Report Period: ${getPeriodLabel()}`}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl bg-white p-5 shadow-sm border border-gray-200">
          <p className="text-xs font-semibold tracking-wider text-gray-500 uppercase">
            {t('activeDeliveriesStat')}
          </p>
          <p className="mt-2 text-3xl font-bold text-orange-600">{activeDeliveries.length}</p>
        </div>

        <div className="rounded-xl bg-white p-5 shadow-sm border border-gray-200">
          <p className="text-xs font-semibold tracking-wider text-gray-500 uppercase">
            {t('poolPackagesStat')}
          </p>
          <p className="mt-2 text-3xl font-bold text-blue-600">{poolPackages.length}</p>
        </div>

        <div className="rounded-xl bg-white p-5 shadow-sm border border-gray-200">
          <p className="text-xs font-semibold tracking-wider text-gray-500 uppercase">
            {t('completedDeliveriesStat')} ({getPeriodLabel()})
          </p>
          <p className="mt-2 text-3xl font-bold text-emerald-600">
            {filteredCompletedDeliveries.length}
          </p>
        </div>

        <div className="rounded-xl bg-gradient-to-br from-orange-50 to-white p-5 shadow-sm border border-orange-200">
          <p className="text-xs font-semibold tracking-wider text-orange-700 uppercase">
            {lang === 'tr' ? `Toplam Ciro (${getPeriodLabel()})` : `Total Turnover (${getPeriodLabel()})`}
          </p>
          <p className="mt-2 text-3xl font-bold text-orange-600">
            ₺{periodTurnover.toFixed(2)}
          </p>
        </div>
      </div>

      {error && (
        <div className="mt-6 rounded-xl bg-red-50 p-4 text-sm text-red-700 border border-red-200">
          {error}
        </div>
      )}

      {loading ? (
        <p className="mt-8 text-gray-500">{t('loading')}</p>
      ) : (
        <>
          <section className="mt-8">
            <h2 className="text-lg font-bold text-gray-900">
              {t('myActiveDeliveries')} ({activeDeliveries.length})
            </h2>

            {activeDeliveries.length === 0 ? (
              <div className="mt-3 rounded-xl bg-white p-6 text-sm text-gray-500 border border-gray-200">
                {t('noActiveDeliveries')}
              </div>
            ) : (
              <div className="mt-3 space-y-4">
                {activeDeliveries.map((order) => {
                  const receiptImg = resolveReceiptUrl(order.receiptImageUrl);
                  const collectAmount = Number(order.totalAmount) || 0;
                  const customerPhone = extractPhoneFromNote(order);

                  return (
                    <div
                      key={order.id}
                      className="rounded-xl bg-white p-5 shadow-sm border-2 border-orange-200"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-bold text-gray-900">{order.restaurantName || 'Restoran'}</h3>
                            {order.serviceRegion && (
                              <span className="rounded bg-blue-100 px-2 py-0.5 text-[11px] font-semibold text-blue-800">
                                📍 {order.serviceRegion}
                              </span>
                            )}
                            {order.orderNumber?.startsWith('TEL-') && (
                              <span className="rounded bg-purple-100 px-2 py-0.5 text-[11px] font-semibold text-purple-700">
                                📞 {lang === 'tr' ? 'Telefon Siparişi' : 'Phone Order'}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-gray-400">#{order.orderNumber || order.id.slice(0, 8)}</p>
                        </div>
                        <span className="rounded-full bg-orange-100 px-3 py-1 text-xs font-semibold text-orange-700">
                          {t('onTheWay')}
                        </span>
                      </div>

                      <div className="mt-3 text-sm text-gray-700">
                        <p>
                          <span className="font-semibold">{t('deliveryRegion')}:</span> {getRegion(order)}
                        </p>
                        <p className="mt-1 text-gray-600">{getAddress(order)}</p>
                        {order.customerNote && (
                          <p className="mt-1.5 text-xs text-amber-800 bg-amber-50 px-2.5 py-1.5 rounded border border-amber-200">
                            <span className="font-semibold">{t('customerNote')}:</span> {order.customerNote}
                          </p>
                        )}
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          {receiptImg && (
                            <button
                              type="button"
                              onClick={() => setPreviewReceiptUrl(receiptImg)}
                              className="inline-flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                            >
                              🧾 {lang === 'tr' ? 'Adisyon Fotoğrafını Büyüt' : 'View Receipt Photo'}
                            </button>
                          )}
                          {customerPhone && (
                            <a
                              href={`tel:${customerPhone}`}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                            >
                              📲 {lang === 'tr' ? `Müşteriyi Ara (${customerPhone})` : `Call Customer (${customerPhone})`}
                            </a>
                          )}
                        </div>
                      </div>

                      <div className="mt-4 pt-3 border-t border-gray-100 flex flex-wrap items-center justify-between gap-3">
                        <span className="rounded-lg bg-amber-50 border border-amber-300 px-3 py-1 text-xs font-bold text-amber-900">
                          💰 {lang === 'tr' ? 'Kapıda Tahsilat' : 'Collect at Door'}: ₺{collectAmount.toFixed(2)}
                        </span>

                        <button
                          type="button"
                          disabled={actionLoadingId === order.id}
                          onClick={() => handleDeliver(order.id)}
                          className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 transition"
                        >
                          {actionLoadingId === order.id ? t('completing') : t('markDelivered')}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="mt-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-gray-900">
                {t('readyPackagePool')} ({poolPackages.length})
                {selectedRestaurantName && (
                  <span className="ml-2 text-sm font-semibold text-orange-600">
                    — {selectedRestaurantName}
                  </span>
                )}
              </h2>

              {selectedRestaurant !== 'ALL' && (
                <button
                  type="button"
                  onClick={() => setSelectedRestaurant('ALL')}
                  className="text-xs font-semibold text-orange-600 hover:underline"
                >
                  {lang === 'tr' ? '✕ Filtreyi Temizle (Tüm Dükkanlar)' : '✕ Clear Filter'}
                </button>
              )}
            </div>

            {poolPackages.length === 0 ? (
              <div className="mt-3 rounded-xl bg-white p-6 text-sm text-gray-500 border border-gray-200">
                {selectedRestaurantName
                  ? lang === 'tr'
                    ? `"${selectedRestaurantName}" için şu anda havuzda bekleyen paket bulunmuyor.`
                    : `No ready packages in pool for "${selectedRestaurantName}".`
                  : t('noPoolPackages')}
              </div>
            ) : (
              <div className="mt-3 space-y-4">
                {poolPackages.map((order) => {
                  const statusStr = normalizeStatus(order.status);
                  const receiptImg = resolveReceiptUrl(order.receiptImageUrl);
                  const collectAmount = Number(order.totalAmount) || 0;

                  return (
                    <div
                      key={order.id}
                      className="rounded-xl bg-white p-5 shadow-sm border border-gray-200"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-bold text-gray-900">{order.restaurantName || 'Restoran'}</h3>
                            {order.serviceRegion && (
                              <span className="rounded bg-blue-100 px-2 py-0.5 text-[11px] font-semibold text-blue-800">
                                📍 {order.serviceRegion}
                              </span>
                            )}
                            {order.orderNumber?.startsWith('TEL-') && (
                              <span className="rounded bg-purple-100 px-2 py-0.5 text-[11px] font-semibold text-purple-700">
                                📞 {lang === 'tr' ? 'Telefon Siparişi' : 'Phone Order'}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-gray-400">#{order.orderNumber || order.id.slice(0, 8)}</p>
                        </div>
                        <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
                          {statusStr === 'Confirmed'
                            ? t('confirmedAvailable')
                            : t('preparingAvailable')}
                        </span>
                      </div>

                      <div className="mt-3 text-sm text-gray-700">
                        <p>
                          <span className="font-semibold">{t('deliveryRegion')}:</span> {getRegion(order)}
                        </p>
                        <p className="mt-1 text-gray-600">{getAddress(order)}</p>
                        {order.customerNote && (
                          <p className="mt-1.5 text-xs text-gray-600 bg-gray-50 px-2.5 py-1 rounded">
                            {order.customerNote}
                          </p>
                        )}
                        {receiptImg && (
                          <div className="mt-2.5">
                            <button
                              type="button"
                              onClick={() => setPreviewReceiptUrl(receiptImg)}
                              className="inline-flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                            >
                              🧾 {lang === 'tr' ? 'Adisyon Fotoğrafını Gör' : 'View Receipt Photo'}
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="mt-4 pt-3 border-t border-gray-100 flex flex-wrap items-center justify-between gap-3">
                        <span className="rounded-lg bg-amber-50 border border-amber-300 px-3 py-1 text-xs font-bold text-amber-900">
                          💰 {lang === 'tr' ? 'Kapıda Tahsilat' : 'Collect at Door'}: ₺{collectAmount.toFixed(2)}
                        </span>

                        <button
                          type="button"
                          disabled={actionLoadingId === order.id}
                          onClick={() => handleClaim(order.id)}
                          className="rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-50 transition"
                        >
                          {actionLoadingId === order.id ? t('claiming') : t('claimDelivery')}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="mt-8">
            <h2 className="text-lg font-bold text-gray-900">
              {t('completedDeliveriesTitle')} — {getPeriodLabel()} ({filteredCompletedDeliveries.length})
            </h2>

            {filteredCompletedDeliveries.length === 0 ? (
              <div className="mt-3 rounded-xl bg-white p-6 text-sm text-gray-500 border border-gray-200">
                {lang === 'tr'
                  ? `"${getPeriodLabel()}" dönemi için tamamlanmış teslimat bulunmuyor.`
                  : `No completed deliveries for "${getPeriodLabel()}".`}
              </div>
            ) : (
              <div className="mt-3 space-y-3">
                {filteredCompletedDeliveries.map((order) => {
                  const dateVal = order.deliveredAtUtc || order.createdAtUtc;
                  const amountVal = Number(order.totalAmount) || 0;
                  return (
                    <div
                      key={order.id}
                      className="rounded-xl bg-white p-4 border border-gray-200 flex flex-wrap items-center justify-between gap-2 opacity-90"
                    >
                      <div>
                        <p className="font-semibold text-gray-900">
                          {order.restaurantName || 'Restoran'}{' '}
                          <span className="text-xs font-normal text-gray-400">
                            #{order.orderNumber || order.id.slice(0, 8)}
                          </span>
                        </p>
                        <p className="text-xs text-gray-500">
                          {getRegion(order)} — {lang === 'tr' ? 'Tutar' : 'Amount'}: ₺
                          {amountVal.toFixed(2)}
                          {dateVal && (
                            <span className="ml-2 text-gray-400">
                              ({new Date(dateVal).toLocaleString(lang === 'tr' ? 'tr-TR' : 'en-US')})
                            </span>
                          )}
                        </p>
                      </div>
                      <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700">
                        {t('delivered')}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}

      {previewReceiptUrl && (
        <div
          onClick={() => setPreviewReceiptUrl(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[90vh] max-w-2xl w-full rounded-2xl bg-white p-3 shadow-2xl"
          >
            <div className="mb-2 flex items-center justify-between px-1">
              <span className="text-sm font-bold text-gray-800">
                🧾 {lang === 'tr' ? 'Adisyon / Fiş Fotoğrafı' : 'Receipt Photo'}
              </span>
              <button
                type="button"
                onClick={() => setPreviewReceiptUrl(null)}
                className="rounded-lg bg-gray-100 px-3 py-1 text-xs font-semibold text-gray-700 hover:bg-gray-200"
              >
                ✕ {lang === 'tr' ? 'Kapat' : 'Close'}
              </button>
            </div>
            <img
              src={previewReceiptUrl}
              alt="Adisyon fotoğrafı"
              className="max-h-[78vh] w-full rounded-xl object-contain bg-gray-50"
            />
          </div>
        </div>
      )}
    </main>
  );
}