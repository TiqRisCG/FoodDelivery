import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiClient } from '../api/client';
import type { AddressDto, CartDto } from '../types/api';

export function CartPage() {
  const [cart, setCart] = useState<CartDto | null>(null);
  const [addresses, setAddresses] = useState<AddressDto[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState('');
  const [customerNote, setCustomerNote] = useState('');

  // Yeni adres ekleme formu state'leri
  const [showNewAddressForm, setShowNewAddressForm] = useState(false);
  const [title, setTitle] = useState('Ev');
  const [city, setCity] = useState('İstanbul');
  const [district, setDistrict] = useState('Kadıköy');
  const [fullAddress, setFullAddress] = useState('');
  const [savingAddress, setSavingAddress] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [cartRes, addrRes] = await Promise.all([
        apiClient.get<CartDto>('/Cart'),
        apiClient.get<AddressDto[]>('/Addresses'),
      ]);
      setCart(cartRes.data);
      setAddresses(addrRes.data);

      if (addrRes.data.length > 0) {
        const defaultAddr = addrRes.data.find((a) => a.isDefault) ?? addrRes.data[0];
        setSelectedAddressId(defaultAddr.id);
      } else {
        setShowNewAddressForm(true);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Veriler yüklenemedi.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateAddress = async (e: FormEvent) => {
    e.preventDefault();
    setSavingAddress(true);
    setError(null);

    try {
      const res = await apiClient.post<AddressDto>('/Addresses', {
        title: title.trim() || 'Ev',
        city: city.trim(),
        district: district.trim(),
        fullAddress: fullAddress.trim(),
        latitude: null,
        longitude: null,
        isDefault: addresses.length === 0,
      });

      const updated = [...addresses, res.data];
      setAddresses(updated);
      setSelectedAddressId(res.data.id);
      setFullAddress('');
      setShowNewAddressForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Adres kaydedilemedi.');
    } finally {
      setSavingAddress(false);
    }
  };

  const handleClearCart = async () => {
    try {
      await apiClient.delete('/Cart');
      setCart(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sepet temizlenemedi.');
    }
  };

  const handlePlaceOrder = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedAddressId) {
      setError('Lütfen önce bir teslimat adresi seçin veya ekleyin.');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      await apiClient.post('/Orders', {
        addressId: selectedAddressId,
        customerNote: customerNote.trim() || null,
      });
      navigate('/orders');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sipariş oluşturulamadı.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div className="mx-auto max-w-3xl px-4 py-8 text-gray-600">Sepet yükleniyor...</div>;
  }

  const items = cart?.items ?? [];

  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Sepetim</h1>
        {items.length > 0 && (
          <button
            onClick={handleClearCart}
            className="text-sm text-red-600 hover:underline"
          >
            Sepeti Temizle
          </button>
        )}
      </div>

      {error && (
        <div className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700 border border-red-200">
          {error}
        </div>
      )}

      {items.length === 0 ? (
        <div className="mt-6 rounded-xl bg-white p-8 text-center shadow-sm border border-gray-200">
          <p className="text-gray-600">Sepetinizde henüz ürün bulunmuyor.</p>
          <Link
            to="/"
            className="mt-4 inline-block rounded-lg bg-orange-600 px-4 py-2 text-sm font-medium text-white hover:bg-orange-700"
          >
            Restoranları Keşfet
          </Link>
        </div>
      ) : (
        <div className="mt-6 space-y-6">
          {/* Sepet Ürünleri */}
          <div className="rounded-xl bg-white p-6 shadow-sm border border-gray-200 divide-y divide-gray-100">
            {items.map((item, idx) => (
              <div key={item.id ?? idx} className="py-3 flex items-center justify-between">
                <div>
                  <p className="font-medium text-gray-900">
                    {item.menuItemName ?? item.name ?? 'Ürün'}
                  </p>
                  <p className="text-sm text-gray-500">Adet: {item.quantity}</p>
                </div>
                <p className="font-semibold text-gray-900">
                  ₺{item.totalPrice ?? (item.unitPrice ?? item.price ?? 0) * item.quantity}
                </p>
              </div>
            ))}
            <div className="pt-4 flex items-center justify-between font-bold text-lg text-gray-900">
              <span>Toplam</span>
              <span>₺{cart?.totalAmount ?? cart?.subTotal ?? 0}</span>
            </div>
          </div>

          {/* Adres Seçimi & Ekleme */}
          <div className="rounded-xl bg-white p-6 shadow-sm border border-gray-200 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-gray-900">Teslimat Adresi</h2>
              <button
                type="button"
                onClick={() => setShowNewAddressForm(!showNewAddressForm)}
                className="text-sm font-medium text-orange-600 hover:underline"
              >
                {showNewAddressForm ? 'Vazgeç' : '+ Yeni Adres Ekle'}
              </button>
            </div>

            {addresses.length > 0 && (
              <select
                value={selectedAddressId}
                onChange={(e) => setSelectedAddressId(e.target.value)}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm bg-white focus:border-orange-500 focus:outline-none"
              >
                {addresses.map((addr) => (
                  <option key={addr.id} value={addr.id}>
                    {addr.title} — {addr.fullAddress} ({addr.district}/{addr.city})
                  </option>
                ))}
              </select>
            )}

            {showNewAddressForm && (
              <form
                onSubmit={handleCreateAddress}
                className="rounded-lg bg-gray-50 p-4 border border-gray-200 space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-700">Adres Başlığı</label>
                    <input
                      type="text"
                      required
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Ev / İş"
                      className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700">İl</label>
                    <input
                      type="text"
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="İstanbul"
                      className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700">İlçe</label>
                    <input
                      type="text"
                      required
                      value={district}
                      onChange={(e) => setDistrict(e.target.value)}
                      placeholder="Kadıköy"
                      className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm bg-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-700">Açık Adres</label>
                  <input
                    type="text"
                    required
                    value={fullAddress}
                    onChange={(e) => setFullAddress(e.target.value)}
                    placeholder="Moda Cad. No:6 Kat:4 D:10"
                    className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm bg-white"
                  />
                </div>

                <button
                  type="submit"
                  disabled={savingAddress}
                  className="rounded-lg bg-gray-900 px-4 py-2 text-xs font-semibold text-white hover:bg-gray-800 disabled:opacity-50"
                >
                  {savingAddress ? 'Kaydediliyor...' : 'Adresi Kaydet ve Seç'}
                </button>
              </form>
            )}
          </div>

          {/* Sipariş Onayı */}
          <form
            onSubmit={handlePlaceOrder}
            className="rounded-xl bg-white p-6 shadow-sm border border-gray-200 space-y-4"
          >
            <div>
              <label className="block text-sm font-medium text-gray-700">
                Sipariş Notu (Opsiyonel)
              </label>
              <textarea
                rows={2}
                value={customerNote}
                onChange={(e) => setCustomerNote(e.target.value)}
                placeholder="Zile basmayın, kapıya bırakın vb."
                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || !selectedAddressId}
              className="w-full rounded-lg bg-orange-600 py-2.5 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-50"
            >
              {submitting ? 'Sipariş Oluşturuluyor...' : 'Siparişi Onayla'}
            </button>
          </form>
        </div>
      )}
    </main>
  );
}