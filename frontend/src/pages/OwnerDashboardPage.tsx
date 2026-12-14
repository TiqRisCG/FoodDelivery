import { useEffect, useRef, useState, type FormEvent } from 'react';
import { apiClient } from '../api/client';
import { useLanguage } from '../context/LanguageContext';
import type { OrderDto, RestaurantDetailDto, RestaurantDto } from '../types/api';
import { playNotificationChime } from '../utils/notificationSound';

const ORDER_STATUS_OPTIONS = [
  { value: 'Pending', tr: 'Beklemede', en: 'Pending' },
  { value: 'Confirmed', tr: 'Onaylandı', en: 'Confirmed' },
  { value: 'Preparing', tr: 'Hazırlanıyor', en: 'Preparing' },
  { value: 'OnTheWay', tr: 'Yolda', en: 'On The Way' },
  { value: 'Delivered', tr: 'Teslim Edildi', en: 'Delivered' },
  { value: 'Cancelled', tr: 'İptal Edildi', en: 'Cancelled' },
];

type OrderPeriodFilter = 'daily' | 'weekly' | 'monthly' | 'all';

interface OwnerCourierDto {
  id: string;
  fullName: string;
  email: string;
  serviceRegion?: string | null;
  isActive: boolean;
  createdAtUtc: string;
}

export function OwnerDashboardPage() {
  const { lang } = useLanguage();
  const [restaurants, setRestaurants] = useState<RestaurantDto[]>([]);
  const [selectedRestaurantId, setSelectedRestaurantId] = useState('');
  const [selectedRestaurant, setSelectedRestaurant] = useState<RestaurantDetailDto | null>(null);
  const [orders, setOrders] = useState<OrderDto[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Dönem Filtresi (Günlük / Haftalık / Aylık / Tümü)
  const [periodFilter, setPeriodFilter] = useState<OrderPeriodFilter>('daily');

  // Canlı Bildirim & Sesli Uyarı
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [newOrderBanner, setNewOrderBanner] = useState<string | null>(null);
  const knownOrderIdsRef = useRef<Set<string> | null>(null);

  // Yeni Restoran Formu (Yalnızca restoranı olmayan hesaplarda görünür)
  const [showNewRestaurant, setShowNewRestaurant] = useState(false);
  const [restName, setRestName] = useState('');
  const [restDesc, setRestDesc] = useState('');
  const [phone, setPhone] = useState('02165550000');
  const [city, setCity] = useState('İstanbul');
  const [district, setDistrict] = useState('Kadıköy');
  const [fullAddress, setFullAddress] = useState('');
  const [minOrder, setMinOrder] = useState(150);
  const [deliveryFee, setDeliveryFee] = useState(20);
  const [estMinutes, setEstMinutes] = useState(30);
  const [openingTime, setOpeningTime] = useState('09:00:00');
  const [closingTime, setClosingTime] = useState('23:00:00');

  // Telefon Siparişi Formu (Fotoğraf + Hızlı Bilgi)
  const [showPhoneOrderForm, setShowPhoneOrderForm] = useState(true);
  const [phoneCustName, setPhoneCustName] = useState('');
  const [phoneCustPhone, setPhoneCustPhone] = useState('');
  const [phoneCity, setPhoneCity] = useState('');
  const [phoneDistrict, setPhoneDistrict] = useState('');
  const [phoneFullAddress, setPhoneFullAddress] = useState('');
  const [phoneSubTotal, setPhoneSubTotal] = useState<string>('');
  const [phoneNote, setPhoneNote] = useState('');
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);
  const [sendingPhoneOrder, setSendingPhoneOrder] = useState(false);

  // Kuryelerim Yönetimi (Restoran Sahibinin Kendi Bölgesine Kilitli Kuryeler)
  const [showCourierManagement, setShowCourierManagement] = useState(false);
  const [myCouriers, setMyCouriers] = useState<OwnerCourierDto[]>([]);
  const [loadingCouriers, setLoadingCouriers] = useState(false);
  const [courierFullName, setCourierFullName] = useState('');
  const [courierEmail, setCourierEmail] = useState('');
  const [courierPassword, setCourierPassword] = useState('');
  const [creatingCourier, setCreatingCourier] = useState(false);
  const [courierActionId, setCourierActionId] = useState<string | null>(null);

  // Menü Yönetimi (Kategori & Ürün Ekleme / Düzenleme) Açılır/Kapanır Kontrolü
  const [showMenuManagement, setShowMenuManagement] = useState(false);

  // Yeni Kategori Formu
  const [catName, setCatName] = useState('');
  const [displayOrder, setDisplayOrder] = useState(1);

  // Yeni Ürün Formu
  const [targetCategoryId, setTargetCategoryId] = useState('');
  const [itemName, setItemName] = useState('');
  const [itemDesc, setItemDesc] = useState('');
  const [itemPrice, setItemPrice] = useState(100);
  const [prepMinutes, setPrepMinutes] = useState(15);

  // Mevcut Menü Ürünleri Düzenleme State'leri
  const [editedPrices, setEditedPrices] = useState<Record<string, string>>({});
  const [updatingItemId, setUpdatingItemId] = useState<string | null>(null);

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

  const getStatusLabel = (status: string | number) => {
    const normalized = normalizeStatus(status);
    const found = ORDER_STATUS_OPTIONS.find((opt) => opt.value === normalized);
    if (!found) return normalized;
    return lang === 'tr' ? found.tr : found.en;
  };

  const loadMyCouriers = async () => {
    setLoadingCouriers(true);
    try {
      const res = await apiClient.get<OwnerCourierDto[]>('/owner/couriers');
      setMyCouriers(res.data ?? []);
    } catch {
      // Kurye listesi yüklenemezse sessiz geç
    } finally {
      setLoadingCouriers(false);
    }
  };

  const syncOrders = async (notifyOnNew = false) => {
    try {
      const ordRes = await apiClient.get<OrderDto[]>('/Orders');
      const list = ordRes.data ?? [];
      setOrders(list);

      const currentIds = new Set(list.map((o) => o.id));
      if (notifyOnNew && knownOrderIdsRef.current !== null) {
        let hasNew = false;
        currentIds.forEach((id) => {
          if (!knownOrderIdsRef.current!.has(id)) {
            hasNew = true;
          }
        });

        if (hasNew) {
          if (soundEnabled) {
            playNotificationChime();
          }
          setNewOrderBanner(
            lang === 'tr'
              ? '🔔 Restoranınıza yeni bir sipariş geldi!'
              : '🔔 A new order has arrived for your restaurant!'
          );
          setTimeout(() => setNewOrderBanner(null), 6000);
        }
      }
      knownOrderIdsRef.current = currentIds;
    } catch {
      // Arka plan senkronizasyon hatalarını sessizce geç
    }
  };

  const loadInitialData = async () => {
    setLoading(true);
    try {
      const [restRes, ordRes] = await Promise.all([
        apiClient.get<RestaurantDto[]>('/Restaurants/my'),
        apiClient.get<OrderDto[]>('/Orders').catch(() => ({ data: [] as OrderDto[] })),
      ]);
      setRestaurants(restRes.data);
      setOrders(ordRes.data);
      knownOrderIdsRef.current = new Set((ordRes.data ?? []).map((o) => o.id));

      if (restRes.data.length > 0) {
        const myRest = restRes.data[0];
        setSelectedRestaurantId(myRest.id);
        setPhoneCity(myRest.city || 'İstanbul');
        setPhoneDistrict(myRest.district || '');
        setShowNewRestaurant(false);
        await loadMyCouriers();
      } else {
        setShowNewRestaurant(true);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : lang === 'tr'
          ? 'Veriler yüklenemedi.'
          : 'Failed to load data.'
      );
    } finally {
      setLoading(false);
    }
  };

  const loadRestaurantDetail = async (id: string) => {
    if (!id) return;
    try {
      const res = await apiClient.get<RestaurantDetailDto>(`/Restaurants/${id}`);
      setSelectedRestaurant(res.data);
      setPhoneCity(res.data.city || 'İstanbul');
      setPhoneDistrict(res.data.district || '');

      const priceMap: Record<string, string> = {};
      res.data.categories?.forEach((cat) => {
        cat.items?.forEach((item) => {
          priceMap[item.id] = String(item.price);
        });
      });
      setEditedPrices(priceMap);

      if (res.data.categories?.length > 0) {
        setTargetCategoryId((prev) => prev || res.data.categories[0].id);
      } else {
        setTargetCategoryId('');
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : lang === 'tr'
          ? 'Restoran detayı alınamadı.'
          : 'Failed to load restaurant details.'
      );
    }
  };

  useEffect(() => {
    loadInitialData();
  }, []);

  useEffect(() => {
    if (selectedRestaurantId) {
      loadRestaurantDetail(selectedRestaurantId);
    }
  }, [selectedRestaurantId]);

  useEffect(() => {
    const interval = setInterval(() => {
      syncOrders(true);
    }, 10000);
    return () => clearInterval(interval);
  }, [soundEnabled, lang]);

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    if (next) {
      playNotificationChime();
    }
  };

  const handleCreateCourier = async (e: FormEvent) => {
    e.preventDefault();
    setCreatingCourier(true);
    setError(null);
    setFeedback(null);

    try {
      const res = await apiClient.post('/owner/couriers', {
        fullName: courierFullName.trim(),
        email: courierEmail.trim(),
        password: courierPassword,
      });
      setFeedback(
        res.data?.message ||
          (lang === 'tr'
            ? `${courierFullName} kurye hesabı oluşturuldu.`
            : `Courier ${courierFullName} created.`)
      );
      setCourierFullName('');
      setCourierEmail('');
      setCourierPassword('');
      await loadMyCouriers();
    } catch (err: any) {
      setError(
        err?.response?.data?.error ||
          err?.response?.data?.message ||
          (lang === 'tr' ? 'Kurye hesabı oluşturulamadı.' : 'Failed to create courier.')
      );
    } finally {
      setCreatingCourier(false);
    }
  };

  const handleToggleCourierStatus = async (courier: OwnerCourierDto) => {
    setCourierActionId(courier.id);
    setError(null);
    setFeedback(null);
    try {
      const res = await apiClient.put(`/owner/couriers/${courier.id}/toggle-status`);
      setFeedback(
        res.data?.message ||
          (lang === 'tr' ? 'Kurye durumu güncellendi.' : 'Courier status updated.')
      );
      await loadMyCouriers();
    } catch (err: any) {
      setError(
        err?.response?.data?.error ||
          (lang === 'tr' ? 'Kurye durumu güncellenemedi.' : 'Failed to update courier status.')
      );
    } finally {
      setCourierActionId(null);
    }
  };

  const handleDeleteCourier = async (courier: OwnerCourierDto) => {
    const confirmed = window.confirm(
      lang === 'tr'
        ? `${courier.fullName} (${courier.email}) kurye hesabını silmek istediğinize emin misiniz?`
        : `Are you sure you want to delete courier ${courier.fullName}?`
    );
    if (!confirmed) return;

    setCourierActionId(courier.id);
    setError(null);
    setFeedback(null);
    try {
      const res = await apiClient.delete(`/owner/couriers/${courier.id}`);
      setFeedback(
        res.data?.message ||
          (lang === 'tr' ? 'Kurye hesabı silindi.' : 'Courier deleted.')
      );
      await loadMyCouriers();
    } catch (err: any) {
      setError(
        err?.response?.data?.error ||
          (lang === 'tr' ? 'Kurye silinemedi.' : 'Failed to delete courier.')
      );
    } finally {
      setCourierActionId(null);
    }
  };

  const handleReceiptFileChange = (file: File | null) => {
    setReceiptFile(file);
    if (file) {
      const previewUrl = URL.createObjectURL(file);
      setReceiptPreview(previewUrl);
    } else {
      setReceiptPreview(null);
    }
  };

  const parsedSubTotal = Number(phoneSubTotal);
  const isProductAmountValid =
    phoneSubTotal.trim() !== '' && !Number.isNaN(parsedSubTotal) && parsedSubTotal > 0;

  const handleSendPhoneOrder = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedRestaurantId) return;

    if (!isProductAmountValid) {
      setError(
        lang === 'tr'
          ? 'Lütfen geçerli bir ürün tutarı girin (0 ₺’den büyük olmalıdır).'
          : 'Please enter a valid product amount (must be greater than ₺0).'
      );
      return;
    }

    if (!receiptFile && !phoneFullAddress.trim()) {
      setError(
        lang === 'tr'
          ? 'Lütfen adisyon fotoğrafı yükleyin veya teslimat adresini girin.'
          : 'Please upload a receipt photo or enter the delivery address.'
      );
      return;
    }

    setSendingPhoneOrder(true);
    setError(null);
    setFeedback(null);

    try {
      const formData = new FormData();
      formData.append('RestaurantId', selectedRestaurantId);
      formData.append('CustomerName', phoneCustName.trim() || 'Telefon Müşterisi');
      formData.append('CustomerPhone', phoneCustPhone.trim());
      formData.append('City', phoneCity.trim());
      formData.append('District', phoneDistrict.trim());
      formData.append('FullAddress', phoneFullAddress.trim());
      formData.append('SubTotal', String(parsedSubTotal));
      formData.append('Note', phoneNote.trim());
      if (receiptFile) {
        formData.append('ReceiptImage', receiptFile);
      }

      await apiClient.post('/Orders/phone-order', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      setPhoneCustName('');
      setPhoneCustPhone('');
      setPhoneFullAddress('');
      setPhoneSubTotal('');
      setPhoneNote('');
      handleReceiptFileChange(null);

      setFeedback(
        lang === 'tr'
          ? 'Telefon siparişi oluşturuldu ve doğrudan kurye havuzuna gönderildi!'
          : 'Phone order created and sent directly to the courier pool!'
      );

      await syncOrders(false);
    } catch (err: any) {
      setError(
        err?.response?.data?.message ||
          err?.response?.data?.detail ||
          (lang === 'tr' ? 'Telefon siparişi gönderilemedi.' : 'Failed to send phone order.')
      );
    } finally {
      setSendingPhoneOrder(false);
    }
  };

  const handleCreateRestaurant = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    try {
      const res = await apiClient.post<RestaurantDto>('/Restaurants', {
        name: restName.trim(),
        description: restDesc.trim() || null,
        phoneNumber: phone.trim(),
        city: city.trim(),
        district: district.trim(),
        fullAddress: fullAddress.trim(),
        minOrderAmount: Number(minOrder),
        deliveryFee: Number(deliveryFee),
        estimatedDeliveryMinutes: Number(estMinutes),
        openingTime,
        closingTime,
        latitude: null,
        longitude: null,
      });
      setRestaurants([res.data]);
      setSelectedRestaurantId(res.data.id);
      setShowNewRestaurant(false);
      setShowMenuManagement(true);
      setRestName('');
      setRestDesc('');
      setFullAddress('');
      setFeedback(
        lang === 'tr'
          ? `"${res.data.name}" restoranı oluşturuldu.`
          : `Restaurant "${res.data.name}" created.`
      );
    } catch (err: any) {
      setError(
        err?.response?.data?.detail ||
          err?.response?.data?.message ||
          (err instanceof Error
            ? err.message
            : lang === 'tr'
            ? 'Restoran oluşturulamadı.'
            : 'Failed to create restaurant.')
      );
    }
  };

  const handleAddCategory = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedRestaurantId) return;
    setError(null);
    setFeedback(null);
    try {
      await apiClient.post(`/Restaurants/${selectedRestaurantId}/categories`, {
        name: catName.trim(),
        displayOrder: Number(displayOrder),
      });
      setCatName('');
      setDisplayOrder((prev) => prev + 1);
      setFeedback(lang === 'tr' ? 'Kategori eklendi.' : 'Category added.');
      await loadRestaurantDetail(selectedRestaurantId);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : lang === 'tr'
          ? 'Kategori eklenemedi.'
          : 'Failed to add category.'
      );
    }
  };

  const handleAddItem = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedRestaurantId || !targetCategoryId) return;
    setError(null);
    setFeedback(null);
    try {
      await apiClient.post(
        `/Restaurants/${selectedRestaurantId}/categories/${targetCategoryId}/items`,
        {
          name: itemName.trim(),
          description: itemDesc.trim() || null,
          price: Number(itemPrice),
          imageUrl: null,
          preparationMinutes: Number(prepMinutes),
        }
      );
      setItemName('');
      setItemDesc('');
      setFeedback(lang === 'tr' ? 'Menü ürünü eklendi.' : 'Menu item added.');
      await loadRestaurantDetail(selectedRestaurantId);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : lang === 'tr'
          ? 'Ürün eklenemedi.'
          : 'Failed to add item.'
      );
    }
  };

  const handleUpdateMenuItem = async (
    itemId: string,
    newPrice: number,
    newIsAvailable: boolean
  ) => {
    if (!selectedRestaurantId) return;
    if (Number.isNaN(newPrice) || newPrice <= 0) {
      setError(
        lang === 'tr'
          ? 'Ürün fiyatı 0 ₺’den büyük olmalıdır.'
          : 'Item price must be greater than ₺0.'
      );
      return;
    }

    setUpdatingItemId(itemId);
    setError(null);
    setFeedback(null);
    try {
      await apiClient.patch(`/Restaurants/${selectedRestaurantId}/items/${itemId}`, {
        price: newPrice,
        isAvailable: newIsAvailable,
      });
      setFeedback(lang === 'tr' ? 'Menü ürünü güncellendi.' : 'Menu item updated.');
      await loadRestaurantDetail(selectedRestaurantId);
    } catch (err: any) {
      setError(
        err?.response?.data?.message ||
          err?.response?.data?.detail ||
          (lang === 'tr' ? 'Ürün güncellenemedi.' : 'Failed to update menu item.')
      );
    } finally {
      setUpdatingItemId(null);
    }
  };

  const handleUpdateOrderStatus = async (orderId: string, status: string) => {
    setError(null);
    setFeedback(null);
    try {
      await apiClient.patch(`/Orders/${orderId}/status`, { status });
      const label = getStatusLabel(status);
      setFeedback(
        lang === 'tr'
          ? `Sipariş durumu "${label}" olarak güncellendi.`
          : `Order status updated to "${label}".`
      );
      await syncOrders(false);
    } catch (err: any) {
      setError(
        err?.response?.data?.detail ||
          err?.response?.data?.message ||
          (err instanceof Error
            ? err.message
            : lang === 'tr'
            ? 'Sipariş durumu güncellenemedi.'
            : 'Failed to update order status.')
      );
    }
  };

  // Günlük / Haftalık / Aylık / Tümü filtreleme
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const sevenDaysAgo = new Date(startOfToday);
  sevenDaysAgo.setDate(startOfToday.getDate() - 6);
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const filteredOrders = orders.filter((order) => {
    if (periodFilter === 'all') return true;
    const orderDate = new Date(order.createdAtUtc);
    if (Number.isNaN(orderDate.getTime())) return true;

    if (periodFilter === 'daily') {
      return orderDate >= startOfToday;
    }
    if (periodFilter === 'weekly') {
      return orderDate >= sevenDaysAgo;
    }
    if (periodFilter === 'monthly') {
      return orderDate >= startOfMonth;
    }
    return true;
  });

  const deliveredOrders = filteredOrders.filter((o) => normalizeStatus(o.status) === 'Delivered');

  // Doğrudan ürün tutarları toplamı
  const totalDeliveredProductAmount = deliveredOrders.reduce(
    (sum, o) => sum + (Number((o as any).subTotal) || 0),
    0
  );

  const totalDeliveredItemCount = deliveredOrders.reduce(
    (sum, o) =>
      sum +
      (Array.isArray(o.items)
        ? o.items.reduce((itemSum, item) => itemSum + (Number(item.quantity) || 1), 0)
        : 0),
    0
  );

  const periodTabs: { key: OrderPeriodFilter; tr: string; en: string }[] = [
    { key: 'daily', tr: 'Günlük', en: 'Daily' },
    { key: 'weekly', tr: 'Haftalık', en: 'Weekly' },
    { key: 'monthly', tr: 'Aylık', en: 'Monthly' },
    { key: 'all', tr: 'Tümü', en: 'All' },
  ];

  const getPeriodSummaryLabel = () => {
    if (periodFilter === 'daily') return lang === 'tr' ? 'Bugün' : 'Today';
    if (periodFilter === 'weekly') return lang === 'tr' ? 'Son 7 Gün' : 'Last 7 Days';
    if (periodFilter === 'monthly') return lang === 'tr' ? 'Bu Ay' : 'This Month';
    return lang === 'tr' ? 'Tüm Zamanlar' : 'All Time';
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-8 text-gray-600">
        {lang === 'tr' ? 'Yönetim paneli yükleniyor...' : 'Loading dashboard...'}
      </div>
    );
  }

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 space-y-8">
      {/* Üst Başlık ve Hızlı Aksiyon Butonları */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            {lang === 'tr' ? 'Restoran Yönetim Paneli' : 'Restaurant Management Panel'}
          </h1>
          {selectedRestaurant && (
            <p className="text-sm font-semibold text-orange-600 mt-0.5">
              {selectedRestaurant.name} ({selectedRestaurant.district}/{selectedRestaurant.city})
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleToggleSound}
            className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${
              soundEnabled
                ? 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100'
                : 'bg-gray-100 text-gray-500 border-gray-300 hover:bg-gray-200'
            }`}
          >
            {soundEnabled
              ? lang === 'tr'
                ? '🔔 Ses Açık'
                : '🔔 Sound On'
              : lang === 'tr'
              ? '🔕 Ses Kapalı'
              : '🔕 Sound Off'}
          </button>

          {restaurants.length > 0 ? (
            <>
              <button
                type="button"
                onClick={() => setShowPhoneOrderForm(!showPhoneOrderForm)}
                className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 transition"
              >
                {showPhoneOrderForm
                  ? lang === 'tr'
                    ? 'Telefon Sipariş Formunu Gizle'
                    : 'Hide Phone Order Form'
                  : lang === 'tr'
                  ? '📞 + Telefon Siparişi Gir'
                  : '📞 + New Phone Order'}
              </button>

              <button
                type="button"
                onClick={() => {
                  const next = !showCourierManagement;
                  setShowCourierManagement(next);
                  if (next) loadMyCouriers();
                }}
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 transition"
              >
                {showCourierManagement
                  ? lang === 'tr'
                    ? 'Kurye Panelini Gizle'
                    : 'Hide Couriers'
                  : lang === 'tr'
                  ? `🛵 Kuryelerim (${myCouriers.length})`
                  : `🛵 My Couriers (${myCouriers.length})`}
              </button>

              <button
                type="button"
                onClick={() => setShowMenuManagement(!showMenuManagement)}
                className="rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-700 transition"
              >
                {showMenuManagement
                  ? lang === 'tr'
                    ? 'Menü Yönetimini Gizle'
                    : 'Hide Menu Management'
                  : lang === 'tr'
                  ? '📋 Menü Ekle & Düzenle'
                  : '📋 Add & Edit Menu'}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setShowNewRestaurant(!showNewRestaurant)}
              className="rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-700 transition"
            >
              {showNewRestaurant
                ? lang === 'tr'
                  ? 'Formu Kapat'
                  : 'Close Form'
                : lang === 'tr'
                ? '+ Restoranını Oluştur'
                : '+ Create Your Restaurant'}
            </button>
          )}
        </div>
      </div>

      {newOrderBanner && (
        <div className="rounded-xl bg-orange-600 px-4 py-3 text-sm font-bold text-white shadow-md animate-bounce">
          {newOrderBanner}
        </div>
      )}

      {feedback && (
        <div className="rounded-lg bg-green-50 p-3 text-sm text-green-800 border border-green-200">
          {feedback}
        </div>
      )}

      {error && (
        <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700 border border-red-200">
          {error}
        </div>
      )}

      {/* KURYELERİM YÖNETİM PANELİ (Restoran Sahibinin Kendi Bölgesine Kilitli) */}
      {restaurants.length > 0 && showCourierManagement && (
        <section className="rounded-xl bg-white p-6 shadow-sm border-2 border-blue-200 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-3">
            <div>
              <h2 className="text-lg font-bold text-gray-900">
                {lang === 'tr'
                  ? '🛵 Kuryelerim (Bölge İzoleli Kurye Yönetimi)'
                  : '🛵 My Couriers (Region-Locked Courier Management)'}
              </h2>
              <p className="text-xs text-gray-500 mt-0.5">
                {lang === 'tr'
                  ? 'Buradan eklediğiniz kuryeler otomatik olarak yalnızca sizin hizmet bölgenize atanır ve diğer bölgelerin siparişlerini görmez.'
                  : 'Couriers created here are automatically locked to your service region and cannot see orders from other regions.'}
              </p>
            </div>

            <button
              type="button"
              onClick={loadMyCouriers}
              className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50"
            >
              ↻ {lang === 'tr' ? 'Listeyi Yenile' : 'Refresh'}
            </button>
          </div>

          <form
            onSubmit={handleCreateCourier}
            className="rounded-xl bg-blue-50/60 p-4 border border-blue-200 space-y-3"
          >
            <h3 className="text-sm font-bold text-blue-950">
              {lang === 'tr' ? '+ Yeni Kurye Hesabı Ekle' : '+ Add New Courier Account'}
            </h3>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-gray-700">
                  {lang === 'tr' ? 'Kurye Ad Soyad' : 'Courier Full Name'}
                </label>
                <input
                  type="text"
                  required
                  value={courierFullName}
                  onChange={(e) => setCourierFullName(e.target.value)}
                  placeholder={lang === 'tr' ? 'Örn: Ali Yılmaz' : 'e.g. John Smith'}
                  className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700">
                  {lang === 'tr' ? 'Giriş E-postası' : 'Login Email'}
                </label>
                <input
                  type="email"
                  required
                  value={courierEmail}
                  onChange={(e) => setCourierEmail(e.target.value)}
                  placeholder="kurye@restoran.com"
                  className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700">
                  {lang === 'tr' ? 'Şifre (En az 6 karakter)' : 'Password (Min 6 chars)'}
                </label>
                <input
                  type="text"
                  required
                  minLength={6}
                  value={courierPassword}
                  onChange={(e) => setCourierPassword(e.target.value)}
                  placeholder="Geçici şifre"
                  className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={creatingCourier}
                className="rounded-lg bg-blue-600 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {creatingCourier
                  ? lang === 'tr'
                    ? 'Kurye Oluşturuluyor...'
                    : 'Creating Courier...'
                  : lang === 'tr'
                  ? '✓ Kuryeyi Oluştur ve Aktif Et'
                  : '✓ Create & Activate Courier'}
              </button>
            </div>
          </form>

          {loadingCouriers ? (
            <p className="text-xs text-gray-500">
              {lang === 'tr' ? 'Kuryeler yükleniyor...' : 'Loading couriers...'}
            </p>
          ) : myCouriers.length === 0 ? (
            <div className="rounded-lg border border-dashed border-gray-200 bg-gray-50 p-5 text-center text-xs text-gray-500">
              {lang === 'tr'
                ? 'Hizmet bölgenize tanımlı kurye bulunmuyor. Yukarıdaki formdan kendi kuryenizi ekleyebilirsiniz.'
                : 'No couriers assigned to your region yet. Add your first courier above.'}
            </div>
          ) : (
            <div className="divide-y divide-gray-100 rounded-xl border border-gray-200 bg-white">
              {myCouriers.map((c) => (
                <div
                  key={c.id}
                  className="flex flex-wrap items-center justify-between gap-3 p-4"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-gray-900">{c.fullName}</span>
                      {c.serviceRegion && (
                        <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-[11px] font-semibold text-blue-800">
                          📍 {c.serviceRegion}
                        </span>
                      )}
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          c.isActive
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {c.isActive
                          ? lang === 'tr'
                            ? 'Aktif'
                            : 'Active'
                          : lang === 'tr'
                          ? 'Pasif'
                          : 'Inactive'}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 mt-0.5">{c.email}</p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={courierActionId === c.id}
                      onClick={() => handleToggleCourierStatus(c)}
                      className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-50"
                    >
                      {c.isActive
                        ? lang === 'tr'
                          ? '⏸ Pasife Al'
                          : '⏸ Deactivate'
                        : lang === 'tr'
                        ? '▶ Aktif Et'
                        : '▶ Activate'}
                    </button>

                    <button
                      type="button"
                      disabled={courierActionId === c.id}
                      onClick={() => handleDeleteCourier(c)}
                      className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                    >
                      🗑 {lang === 'tr' ? 'Sil' : 'Delete'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TELEFON SİPARİŞİ OLUŞTUR & KURYEYE GÖNDER */}
      {restaurants.length > 0 && showPhoneOrderForm && (
        <form
          onSubmit={handleSendPhoneOrder}
          className="rounded-xl bg-white p-6 shadow-sm border-2 border-emerald-200 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-3">
            <div>
              <h2 className="text-lg font-bold text-gray-900">
                {lang === 'tr'
                  ? '📞 Telefon Siparişi Gir & Kuryeye Gönder'
                  : '📞 Enter Phone Order & Send to Courier'}
              </h2>
              <p className="text-xs text-gray-500 mt-0.5">
                {lang === 'tr'
                  ? 'Ürün tutarını girin, adisyon fotoğrafını çekin veya adres yazarak doğrudan kurye havuzuna gönderin.'
                  : 'Enter product amount, snap a receipt photo or enter address to dispatch directly to the courier pool.'}
              </p>
            </div>
            {selectedRestaurant && (
              <span className="rounded-lg bg-gray-100 px-3 py-1.5 text-sm font-semibold text-gray-800">
                {selectedRestaurant.name}
              </span>
            )}
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            {/* Sol: Hızlı Kamera / Adisyon Fotoğrafı Alanı */}
            <div className="rounded-xl border-2 border-dashed border-emerald-300 bg-emerald-50/50 p-4 flex flex-col justify-between">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                  {lang === 'tr'
                    ? '1. Seçenek: Hızlı Adisyon / Fiş Fotoğrafı'
                    : 'Option 1: Quick Receipt / Note Photo'}
                </span>
                <p className="text-xs text-gray-600 mt-1">
                  {lang === 'tr'
                    ? 'Telefondan kamerayı açıp fişin fotoğrafını çekin; kurye adres ve ürünleri fotoğraftan görür.'
                    : 'Take a photo of the receipt; the courier can read address and items directly from it.'}
                </p>

                <label className="mt-3 flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 transition">
                  <span>📷</span>
                  <span>
                    {receiptFile
                      ? lang === 'tr'
                        ? 'Fotoğrafı Değiştir'
                        : 'Change Photo'
                      : lang === 'tr'
                      ? 'Kamera Aç / Fotoğraf Seç'
                      : 'Open Camera / Choose Photo'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={(e) => handleReceiptFileChange(e.target.files?.[0] ?? null)}
                    className="hidden"
                  />
                </label>
              </div>

              {receiptPreview && (
                <div className="mt-3 relative">
                  <img
                    src={receiptPreview}
                    alt="Adisyon önizleme"
                    className="max-h-44 w-full rounded-lg object-cover border border-emerald-200"
                  />
                  <button
                    type="button"
                    onClick={() => handleReceiptFileChange(null)}
                    className="mt-1.5 text-xs font-medium text-red-600 hover:underline"
                  >
                    {lang === 'tr' ? 'Fotoğrafı Kaldır' : 'Remove Photo'}
                  </button>
                </div>
              )}
            </div>

            {/* Sağ: Müşteri & Tutar Bilgileri */}
            <div className="space-y-3">
              <span className="text-xs font-bold uppercase tracking-wider text-gray-600 block">
                {lang === 'tr'
                  ? '2. Seçenek: Müşteri & Tutar Bilgileri'
                  : 'Option 2: Customer & Amount Details'}
              </span>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-gray-700">
                    {lang === 'tr' ? 'Müşteri Adı' : 'Customer Name'}
                  </label>
                  <input
                    type="text"
                    value={phoneCustName}
                    onChange={(e) => setPhoneCustName(e.target.value)}
                    placeholder={lang === 'tr' ? 'Örn: Ahmet Bey' : 'e.g. John Doe'}
                    className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700">
                    {lang === 'tr' ? 'Telefon No' : 'Phone Number'}
                  </label>
                  <input
                    type="tel"
                    value={phoneCustPhone}
                    onChange={(e) => setPhoneCustPhone(e.target.value)}
                    placeholder="05XX XXX XX XX"
                    className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-gray-700">
                    {lang === 'tr' ? 'İl' : 'City'}
                  </label>
                  <input
                    type="text"
                    value={phoneCity}
                    onChange={(e) => setPhoneCity(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700">
                    {lang === 'tr' ? 'İlçe' : 'District'}
                  </label>
                  <input
                    type="text"
                    value={phoneDistrict}
                    onChange={(e) => setPhoneDistrict(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-orange-700">
                    {lang === 'tr' ? 'Ürün Tutarı (₺) *' : 'Product Amount (₺) *'}
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    step="0.01"
                    value={phoneSubTotal}
                    onChange={(e) => setPhoneSubTotal(e.target.value)}
                    placeholder="250"
                    className="mt-1 w-full rounded-lg border-2 border-orange-400 px-3 py-1.5 text-sm font-semibold focus:border-orange-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700">
                  {lang === 'tr'
                    ? 'Açık Adres (Fotoğraf yüklediyseniz isteğe bağlı)'
                    : 'Full Address (Optional if photo uploaded)'}
                </label>
                <input
                  type="text"
                  value={phoneFullAddress}
                  onChange={(e) => setPhoneFullAddress(e.target.value)}
                  placeholder={
                    lang === 'tr'
                      ? 'Mahalle, sokak, bina no, daire...'
                      : 'Neighborhood, street, building no...'
                  }
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700">
                  {lang === 'tr' ? 'Sipariş İçeriği / Kurye Notu' : 'Items / Courier Note'}
                </label>
                <input
                  type="text"
                  value={phoneNote}
                  onChange={(e) => setPhoneNote(e.target.value)}
                  placeholder={
                    lang === 'tr'
                      ? 'Örn: 2x Dürüm, Kapıda nakit tahsil edilecek'
                      : 'e.g. 2x Wrap, Cash on delivery'
                  }
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-gray-100">
            {!isProductAmountValid ? (
              <span className="text-xs font-medium text-orange-700">
                {lang === 'tr'
                  ? '* Siparişi kurye havuzuna göndermek için ürün tutarını giriniz.'
                  : '* Enter the product amount to dispatch the order.'}
              </span>
            ) : (
              <span />
            )}

            <button
              type="submit"
              disabled={sendingPhoneOrder || !isProductAmountValid}
              className="rounded-lg bg-emerald-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 disabled:bg-gray-300 disabled:text-gray-500 disabled:cursor-not-allowed transition"
            >
              {sendingPhoneOrder
                ? lang === 'tr'
                  ? 'Kurye Havuzuna Gönderiliyor...'
                  : 'Sending to Courier Pool...'
                : lang === 'tr'
                ? '🚀 Siparişi Kurye Havuzuna Gönder'
                : '🚀 Dispatch Order to Courier Pool'}
            </button>
          </div>
        </form>
      )}

      {/* Yeni Restoran Oluşturma Formu (Sadece henüz restoranı olmayan hesaplarda) */}
      {restaurants.length === 0 && showNewRestaurant && (
        <form
          onSubmit={handleCreateRestaurant}
          className="rounded-xl bg-white p-6 shadow-sm border border-gray-200 space-y-4"
        >
          <h2 className="text-lg font-semibold text-gray-900">
            {lang === 'tr' ? 'Restoran Bilgilerini Oluştur' : 'Create Your Restaurant Details'}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-gray-700">
                {lang === 'tr' ? 'Restoran Adı' : 'Restaurant Name'}
              </label>
              <input
                type="text"
                required
                value={restName}
                onChange={(e) => setRestName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700">
                {lang === 'tr' ? 'Telefon' : 'Phone'}
              </label>
              <input
                type="text"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-gray-700">
                {lang === 'tr' ? 'Açıklama' : 'Description'}
              </label>
              <input
                type="text"
                value={restDesc}
                onChange={(e) => setRestDesc(e.target.value)}
                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700">
                {lang === 'tr' ? 'İl' : 'City'}
              </label>
              <input
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700">
                {lang === 'tr' ? 'İlçe' : 'District'}
              </label>
              <input
                type="text"
                required
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-gray-700">
                {lang === 'tr' ? 'Açık Adres' : 'Full Address'}
              </label>
              <input
                type="text"
                required
                value={fullAddress}
                onChange={(e) => setFullAddress(e.target.value)}
                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700">
                {lang === 'tr' ? 'Min. Sipariş (₺)' : 'Min. Order (₺)'}
              </label>
              <input
                type="number"
                required
                min={0}
                value={minOrder}
                onChange={(e) => setMinOrder(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700">
                {lang === 'tr' ? 'Teslimat Ücreti (₺)' : 'Delivery Fee (₺)'}
              </label>
              <input
                type="number"
                required
                min={0}
                value={deliveryFee}
                onChange={(e) => setDeliveryFee(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700">
                {lang === 'tr' ? 'Tahmini Süre (dk)' : 'Est. Delivery (min)'}
              </label>
              <input
                type="number"
                required
                min={5}
                value={estMinutes}
                onChange={(e) => setEstMinutes(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-gray-700">
                  {lang === 'tr' ? 'Açılış' : 'Opening'}
                </label>
                <input
                  type="text"
                  required
                  value={openingTime}
                  onChange={(e) => setOpeningTime(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700">
                  {lang === 'tr' ? 'Kapanış' : 'Closing'}
                </label>
                <input
                  type="text"
                  required
                  value={closingTime}
                  onChange={(e) => setClosingTime(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
          </div>
          <button
            type="submit"
            className="rounded-lg bg-gray-900 px-5 py-2 text-sm font-semibold text-white hover:bg-gray-800"
          >
            {lang === 'tr' ? 'Restoranı Kaydet' : 'Save Restaurant'}
          </button>
        </form>
      )}

      {/* Menü Yönetimi (Açılır/Kapanır — Ekleme + Mevcut Ürün Listesi & Fiyat/Stok Güncelleme) */}
      {restaurants.length > 0 && selectedRestaurant && showMenuManagement && (
        <section className="rounded-xl bg-white p-6 shadow-sm border border-gray-200 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-100 pb-4">
            <h2 className="text-lg font-semibold text-gray-900">
              {lang === 'tr' ? 'Menü Yönetimi' : 'Menu Management'}
            </h2>
            <span className="rounded-lg bg-orange-50 border border-orange-200 px-3 py-1.5 text-sm font-semibold text-orange-700">
              {selectedRestaurant.name}
            </span>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            {/* Kategori Ekle */}
            <form onSubmit={handleAddCategory} className="space-y-3 rounded-lg bg-gray-50 p-4 border border-gray-200">
              <h3 className="font-semibold text-sm text-gray-900">
                {lang === 'tr' ? '1. Menü Kategorisi Ekle' : '1. Add Menu Category'}
              </h3>
              <div>
                <label className="block text-xs font-medium text-gray-700">
                  {lang === 'tr' ? 'Kategori Adı' : 'Category Name'}
                </label>
                <input
                  type="text"
                  required
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder={lang === 'tr' ? 'Örn: İçecekler, Tatlılar' : 'e.g. Drinks, Desserts'}
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700">
                  {lang === 'tr' ? 'Sıra No' : 'Display Order'}
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  value={displayOrder}
                  onChange={(e) => setDisplayOrder(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm bg-white"
                />
              </div>
              <button
                type="submit"
                className="rounded-lg bg-orange-600 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-700"
              >
                {lang === 'tr' ? 'Kategori Ekle' : 'Add Category'}
              </button>
            </form>

            {/* Ürün Ekle */}
            <form onSubmit={handleAddItem} className="space-y-3 rounded-lg bg-gray-50 p-4 border border-gray-200">
              <h3 className="font-semibold text-sm text-gray-900">
                {lang === 'tr' ? '2. Menü Ürünü Ekle' : '2. Add Menu Item'}
              </h3>
              <div>
                <label className="block text-xs font-medium text-gray-700">
                  {lang === 'tr' ? 'Kategori' : 'Category'}
                </label>
                <select
                  required
                  value={targetCategoryId}
                  onChange={(e) => setTargetCategoryId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm bg-white"
                >
                  {selectedRestaurant?.categories?.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700">
                  {lang === 'tr' ? 'Ürün Adı' : 'Item Name'}
                </label>
                <input
                  type="text"
                  required
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  placeholder={lang === 'tr' ? 'Örn: Ev Yapımı Limonata' : 'e.g. Homemade Lemonade'}
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700">
                  {lang === 'tr' ? 'Açıklama' : 'Description'}
                </label>
                <input
                  type="text"
                  value={itemDesc}
                  onChange={(e) => setItemDesc(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm bg-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-gray-700">
                    {lang === 'tr' ? 'Fiyat (₺)' : 'Price (₺)'}
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={itemPrice}
                    onChange={(e) => setItemPrice(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700">
                    {lang === 'tr' ? 'Hazırlama (dk)' : 'Prep Time (min)'}
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={prepMinutes}
                    onChange={(e) => setPrepMinutes(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm bg-white"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={!targetCategoryId}
                className="rounded-lg bg-orange-600 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-700 disabled:opacity-50"
              >
                {lang === 'tr' ? 'Ürünü Ekle' : 'Add Item'}
              </button>
            </form>
          </div>

          {/* 3. Mevcut Menü Ürünlerini Listele, Fiyat & Stok Güncelle */}
          <div className="border-t border-gray-100 pt-5 space-y-4">
            <h3 className="font-semibold text-sm text-gray-900">
              {lang === 'tr'
                ? '3. Mevcut Menü Ürünleri (Fiyat & Stok Yönetimi)'
                : '3. Existing Menu Items (Price & Stock Management)'}
            </h3>

            {!selectedRestaurant.categories || selectedRestaurant.categories.length === 0 ? (
              <p className="text-xs text-gray-500">
                {lang === 'tr'
                  ? 'Henüz kategori veya ürün eklenmemiş.'
                  : 'No categories or items added yet.'}
              </p>
            ) : (
              <div className="space-y-4">
                {selectedRestaurant.categories.map((category) => (
                  <div
                    key={category.id}
                    className="rounded-lg border border-gray-200 bg-gray-50/70 p-4 space-y-3"
                  >
                    <h4 className="text-xs font-bold uppercase tracking-wider text-orange-700">
                      {category.name} ({category.items?.length ?? 0})
                    </h4>

                    {!category.items || category.items.length === 0 ? (
                      <p className="text-xs text-gray-400">
                        {lang === 'tr'
                          ? 'Bu kategoride henüz ürün yok.'
                          : 'No items in this category yet.'}
                      </p>
                    ) : (
                      <div className="divide-y divide-gray-200 bg-white rounded-lg border border-gray-200">
                        {category.items.map((item) => {
                          const isAvailable = (item as any).isAvailable ?? true;
                          const draftPriceStr = editedPrices[item.id] ?? String(item.price);
                          const draftPriceNum = Number(draftPriceStr);
                          const hasPriceChanged =
                            !Number.isNaN(draftPriceNum) && draftPriceNum !== Number(item.price);
                          const isBusy = updatingItemId === item.id;

                          return (
                            <div
                              key={item.id}
                              className={`p-3 flex flex-wrap items-center justify-between gap-3 ${
                                !isAvailable ? 'opacity-60 bg-gray-50' : ''
                              }`}
                            >
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="text-sm font-semibold text-gray-900">
                                    {item.name}
                                  </span>
                                  <span
                                    className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                                      isAvailable
                                        ? 'bg-emerald-100 text-emerald-700'
                                        : 'bg-red-100 text-red-700'
                                    }`}
                                  >
                                    {isAvailable
                                      ? lang === 'tr'
                                        ? 'Stokta'
                                        : 'Available'
                                      : lang === 'tr'
                                      ? 'Tükendi'
                                      : 'Out of Stock'}
                                  </span>
                                </div>
                                {item.description && (
                                  <p className="text-xs text-gray-500 mt-0.5">{item.description}</p>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center gap-2">
                                <div className="flex items-center gap-1">
                                  <span className="text-xs font-semibold text-gray-500">₺</span>
                                  <input
                                    type="number"
                                    min={1}
                                    step="0.01"
                                    value={draftPriceStr}
                                    onChange={(e) =>
                                      setEditedPrices((prev) => ({
                                        ...prev,
                                        [item.id]: e.target.value,
                                      }))
                                    }
                                    className="w-24 rounded-lg border border-gray-300 px-2.5 py-1 text-sm font-semibold text-gray-900"
                                  />
                                </div>

                                <button
                                  type="button"
                                  disabled={isBusy || !hasPriceChanged}
                                  onClick={() =>
                                    handleUpdateMenuItem(item.id, draftPriceNum, isAvailable)
                                  }
                                  className="rounded-lg bg-orange-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-orange-700 disabled:bg-gray-200 disabled:text-gray-400 disabled:cursor-not-allowed transition"
                                >
                                  {lang === 'tr' ? 'Fiyatı Kaydet' : 'Save Price'}
                                </button>

                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    handleUpdateMenuItem(
                                      item.id,
                                      Number(item.price),
                                      !isAvailable
                                    )
                                  }
                                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                                    isAvailable
                                      ? 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                                      : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                  }`}
                                >
                                  {isAvailable
                                    ? lang === 'tr'
                                      ? 'Tükendi Yap'
                                      : 'Mark Out'
                                    : lang === 'tr'
                                    ? 'Stoka Al'
                                    : 'Restock'}
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Sipariş Durumu Yönetimi ve Günlük / Haftalık / Aylık Özet */}
      <section className="rounded-xl bg-white p-6 shadow-sm border border-gray-200 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-100 pb-4">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">
              {lang === 'tr' ? 'Sipariş Durum Yönetimi' : 'Order Status Management'}
            </h2>
            {selectedRestaurant && (
              <p className="text-xs text-gray-500 mt-0.5">
                {selectedRestaurant.name} • {getPeriodSummaryLabel()}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3.5 py-2">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700 block">
                {lang === 'tr'
                  ? `Teslim Edilen (${getPeriodSummaryLabel()})`
                  : `Delivered (${getPeriodSummaryLabel()})`}
              </span>
              <span className="text-base font-bold text-emerald-800">
                {deliveredOrders.length} {lang === 'tr' ? 'Sipariş' : 'Orders'}
                {totalDeliveredItemCount > 0 && (
                  <span className="ml-1.5 text-xs font-medium text-emerald-700">
                    ({totalDeliveredItemCount} {lang === 'tr' ? 'adet ürün' : 'items'})
                  </span>
                )}
              </span>
            </div>

            <div className="rounded-lg bg-orange-50 border border-orange-200 px-3.5 py-2">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-orange-700 block">
                {lang === 'tr'
                  ? `Ürün Tutarı (${getPeriodSummaryLabel()})`
                  : `Product Total (${getPeriodSummaryLabel()})`}
              </span>
              <span className="text-base font-bold text-orange-700">
                ₺{totalDeliveredProductAmount.toFixed(2)}
              </span>
            </div>
          </div>
        </div>

        {/* Günlük / Haftalık / Aylık / Tümü Sekmeleri */}
        <div className="flex flex-wrap items-center justify-between gap-3">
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
                      ? 'bg-orange-600 text-white shadow-sm'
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
              ? `Listelenen: ${filteredOrders.length} sipariş`
              : `Showing: ${filteredOrders.length} orders`}
          </span>
        </div>

        {filteredOrders.length === 0 ? (
          <p className="text-sm text-gray-500 py-4 text-center bg-gray-50 rounded-lg border border-dashed border-gray-200">
            {lang === 'tr'
              ? `"${getPeriodSummaryLabel()}" dönemi için görüntülenecek sipariş bulunmuyor.`
              : `No orders found for "${getPeriodSummaryLabel()}".`}
          </p>
        ) : (
          <div className="divide-y divide-gray-100">
            {filteredOrders.map((order) => {
              const currentStatus = normalizeStatus(order.status);
              const isLocked = currentStatus === 'Delivered' || currentStatus === 'Cancelled';
              const productAmount = Number((order as any).subTotal) || 0;

              return (
                <div key={order.id} className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-medium text-sm text-gray-900">
                      {order.restaurantName ??
                        (lang === 'tr'
                          ? `Sipariş #${order.id.slice(0, 8)}`
                          : `Order #${order.id.slice(0, 8)}`)}{' '}
                      —{' '}
                      <span className="text-orange-700 font-semibold">
                        {lang === 'tr' ? 'Tutar' : 'Amount'}: ₺{productAmount.toFixed(2)}
                      </span>
                    </p>
                    <p className="text-xs text-gray-500">
                      {new Date(order.createdAtUtc).toLocaleString(lang === 'tr' ? 'tr-TR' : 'en-US')}
                    </p>
                    {order.customerNote && (
                      <p className="text-xs text-gray-600 mt-0.5">{order.customerNote}</p>
                    )}
                    {Array.isArray(order.items) && order.items.length > 0 && (
                      <p className="text-xs text-gray-600 mt-1">
                        {order.items.map((i) => `${i.menuItemName} x${i.quantity}`).join(', ')}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                        currentStatus === 'Delivered'
                          ? 'bg-emerald-100 text-emerald-700'
                          : currentStatus === 'Cancelled'
                          ? 'bg-red-100 text-red-700'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {getStatusLabel(currentStatus)}
                    </span>

                    <select
                      value={currentStatus}
                      disabled={isLocked}
                      onChange={(e) => handleUpdateOrderStatus(order.id, e.target.value)}
                      className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm bg-white disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed"
                    >
                      {ORDER_STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {lang === 'tr' ? opt.tr : opt.en}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}