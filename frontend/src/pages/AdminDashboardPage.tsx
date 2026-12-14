import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { apiClient } from '../api/client';
import { SERVICE_REGIONS } from '../constants/regions';

interface ManagedUser {
  id: string;
  fullName: string;
  email: string;
  role: string;
  serviceRegion?: string | null;
  isActive: boolean;
  createdAtUtc: string;
}

interface RegistrationSettings {
  allowCustomerRegistration: boolean;
  allowCourierRegistration: boolean;
}

type AdminTab = 'pending' | 'RestaurantOwner' | 'Courier' | 'Customer';

export function AdminDashboardPage() {
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<AdminTab>('pending');
  const [searchQuery, setSearchQuery] = useState('');
  const [actionId, setActionId] = useState<string | null>(null);

  // Kayıt Ayarları (Müşteri & Kurye Kayıt Açma/Kapama)
  const [regSettings, setRegSettings] = useState<RegistrationSettings>({
    allowCustomerRegistration: false,
    allowCourierRegistration: false,
  });
  const [savingSettings, setSavingSettings] = useState(false);

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newFullName, setNewFullName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<'RestaurantOwner' | 'Courier' | 'Customer'>('RestaurantOwner');
  const [newRegion, setNewRegion] = useState<string>(SERVICE_REGIONS[0]);
  const [creating, setCreating] = useState(false);

  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [usersRes, settingsRes] = await Promise.all([
        apiClient.get<ManagedUser[]>('/admin/users'),
        apiClient.get<RegistrationSettings>('/Auth/registration-settings').catch(() => ({
          data: { allowCustomerRegistration: false, allowCourierRegistration: false },
        })),
      ]);
      setUsers(usersRes.data ?? []);
      if (settingsRes.data) {
        setRegSettings(settingsRes.data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kullanıcı listesi yüklenemedi.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleToggleRegistrationSetting = async (key: keyof RegistrationSettings) => {
    const updated: RegistrationSettings = {
      ...regSettings,
      [key]: !regSettings[key],
    };

    setSavingSettings(true);
    setError(null);
    setMessage(null);
    try {
      const res = await apiClient.put<RegistrationSettings>('/Auth/registration-settings', updated);
      setRegSettings(res.data ?? updated);
      const label = key === 'allowCustomerRegistration' ? 'Müşteri kaydı' : 'Kurye kaydı';
      const stateText = updated[key] ? 'AKTİF edildi' : 'PASİFE alındı';
      setMessage(`${label} ${stateText}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kayıt ayarı güncellenemedi.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleCreateUser = async (e: FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setError(null);
    setMessage(null);

    const needsRegion = newRole === 'Courier' || newRole === 'RestaurantOwner';

    try {
      await apiClient.post('/admin/users', {
        fullName: newFullName,
        email: newEmail,
        password: newPassword,
        role: newRole,
        serviceRegion: needsRegion ? newRegion : null,
      });

      setMessage(`${newFullName} (${translateRole(newRole)}) hesabı başarıyla oluşturuldu.`);
      setNewFullName('');
      setNewEmail('');
      setNewPassword('');
      setShowCreateForm(false);
      setActiveTab(newRole);
      await fetchUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Hesap oluşturulamadı.');
    } finally {
      setCreating(false);
    }
  };

  const handleRegionChange = async (user: ManagedUser, serviceRegion: string) => {
    setActionId(user.id);
    setError(null);
    setMessage(null);
    try {
      await apiClient.put(`/admin/users/${user.id}/region`, {
        serviceRegion: serviceRegion || null,
      });
      setMessage(`${user.fullName} bölgesi "${serviceRegion || 'Tanımsız'}" olarak güncellendi.`);
      await fetchUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Bölge güncellenemedi.');
    } finally {
      setActionId(null);
    }
  };

  const handleApprove = async (user: ManagedUser) => {
    setActionId(user.id);
    setError(null);
    setMessage(null);
    try {
      await apiClient.put(`/admin/users/${user.id}/approve`);
      setMessage(`${user.fullName} (${translateRole(user.role)}) hesabı onaylandı.`);
      await fetchUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Onaylama başarısız.');
    } finally {
      setActionId(null);
    }
  };

  const handleToggleStatus = async (user: ManagedUser) => {
    setActionId(user.id);
    setError(null);
    setMessage(null);
    try {
      await apiClient.put(`/admin/users/${user.id}/toggle-status`);
      setMessage(
        user.isActive
          ? `${user.fullName} hesabı askıya alındı (pasif).`
          : `${user.fullName} hesabı tekrar aktif edildi.`
      );
      await fetchUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Durum güncellenemedi.');
    } finally {
      setActionId(null);
    }
  };

  const handleDelete = async (user: ManagedUser) => {
    const confirmed = window.confirm(
      `${user.fullName} (${user.email}) hesabını kalıcı olarak silmek istediğinize emin misiniz?`
    );
    if (!confirmed) return;

    setActionId(user.id);
    setError(null);
    setMessage(null);
    try {
      await apiClient.delete(`/admin/users/${user.id}`);
      setMessage(`${user.fullName} hesabı silindi.`);
      await fetchUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Silme işlemi başarısız.');
    } finally {
      setActionId(null);
    }
  };

  const translateRole = (role: string) => {
    if (role === 'RestaurantOwner') return 'Restoran Sahibi';
    if (role === 'Courier') return 'Kurye';
    if (role === 'Customer') return 'Müşteri';
    return role;
  };

  const pendingCount = users.filter((u) => !u.isActive).length;
  const ownerCount = users.filter((u) => u.role === 'RestaurantOwner').length;
  const courierCount = users.filter((u) => u.role === 'Courier').length;
  const customerCount = users.filter((u) => u.role === 'Customer').length;

  const filteredUsers = users.filter((u) => {
    const matchesTab =
      activeTab === 'pending' ? !u.isActive : u.role === activeTab;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      u.fullName.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      (u.serviceRegion ?? '').toLowerCase().includes(q);
    return matchesTab && matchesSearch;
  });

  const tabs: { key: AdminTab; label: string; count: number }[] = [
    { key: 'pending', label: 'Onay Bekleyenler', count: pendingCount },
    { key: 'RestaurantOwner', label: 'Restoran Sahipleri', count: ownerCount },
    { key: 'Courier', label: 'Kuryeler', count: courierCount },
    { key: 'Customer', label: 'Müşteriler', count: customerCount },
  ];

  const showNewRegionInput = newRole === 'Courier' || newRole === 'RestaurantOwner';

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Sistem Yönetim Paneli</h1>
          <p className="text-sm text-gray-500">
            Restoran sahipleri, kuryeler, hizmet bölgeleri ve müşterileri yönetin
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setShowCreateForm(!showCreateForm);
              setError(null);
              setMessage(null);
            }}
            className="rounded-lg bg-orange-600 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-700 transition"
          >
            {showCreateForm ? '✕ Formu Kapat' : '+ Yeni Hesap Ekle'}
          </button>

          <button
            type="button"
            onClick={fetchUsers}
            className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 transition"
          >
            ↻ Yenile
          </button>
        </div>
      </div>

      {/* Kayıt Ekranı Rol İzinleri (Müşteri & Kurye Kaydı Açma / Kapama) */}
      <section className="mt-5 rounded-xl bg-white p-5 shadow-sm border border-gray-200">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-bold text-gray-900">
              Kayıt Ekranı Rol Ayarları (/auth)
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Pasife alınan hesap türleri kayıt sayfasında gizlenir; restoran sahipleri kendi panellerinden kurye eklemeye devam edebilir.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={savingSettings}
              onClick={() => handleToggleRegistrationSetting('allowCustomerRegistration')}
              className={`flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold transition disabled:opacity-50 ${
                regSettings.allowCustomerRegistration
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                  : 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
              }`}
            >
              <span>
                {regSettings.allowCustomerRegistration
                  ? '✓ Müşteri Kaydı: AKTİF'
                  : '✕ Müşteri Kaydı: PASİF'}
              </span>
            </button>

            <button
              type="button"
              disabled={savingSettings}
              onClick={() => handleToggleRegistrationSetting('allowCourierRegistration')}
              className={`flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold transition disabled:opacity-50 ${
                regSettings.allowCourierRegistration
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                  : 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
              }`}
            >
              <span>
                {regSettings.allowCourierRegistration
                  ? '✓ Genel Kurye Kaydı: AKTİF'
                  : '✕ Genel Kurye Kaydı: PASİF'}
              </span>
            </button>
          </div>
        </div>
      </section>

      {showCreateForm && (
        <form
          onSubmit={handleCreateUser}
          className="mt-5 rounded-xl bg-white p-6 shadow-sm border-2 border-orange-200"
        >
          <h2 className="text-base font-bold text-gray-900">
            Yeni Hesap Oluştur (Doğrudan Onaylı)
          </h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Eklediğiniz hesap onay beklemeden hemen sisteme giriş yapabilir.
          </p>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <label className="block text-xs font-semibold text-gray-700">
                Hesap Türü
              </label>
              <select
                value={newRole}
                onChange={(e) =>
                  setNewRole(e.target.value as 'RestaurantOwner' | 'Courier' | 'Customer')
                }
                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm bg-white focus:border-orange-500 focus:outline-none"
              >
                <option value="RestaurantOwner">Restoran Sahibi</option>
                <option value="Courier">Kurye</option>
                <option value="Customer">Müşteri</option>
              </select>
            </div>

            {showNewRegionInput && (
              <div>
                <label className="block text-xs font-semibold text-gray-700">
                  Hizmet Bölgesi
                </label>
                <select
                  value={newRegion}
                  onChange={(e) => setNewRegion(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm bg-white focus:border-orange-500 focus:outline-none"
                >
                  {SERVICE_REGIONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-gray-700">
                Ad Soyad / İşletme Adı
              </label>
              <input
                type="text"
                required
                value={newFullName}
                onChange={(e) => setNewFullName(e.target.value)}
                placeholder="Örn: Kebapçı Mehmet"
                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700">
                E-posta
              </label>
              <input
                type="email"
                required
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="ornek@mail.com"
                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700">
                Şifre (En az 6 karakter)
              </label>
              <input
                type="text"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Geçici şifre"
                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-4 flex justify-end">
            <button
              type="submit"
              disabled={creating}
              className="rounded-lg bg-emerald-600 px-5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {creating ? 'Oluşturuluyor...' : '✓ Hesabı Oluştur ve Aktif Et'}
            </button>
          </div>
        </form>
      )}

      {message && (
        <div className="mt-4 rounded-xl bg-emerald-50 p-3.5 text-sm text-emerald-800 border border-emerald-200">
          {message}
        </div>
      )}

      {error && (
        <div className="mt-4 rounded-xl bg-red-50 p-3.5 text-sm text-red-700 border border-red-200">
          {error}
        </div>
      )}

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5 rounded-xl bg-gray-100 p-1 border border-gray-200">
          {tabs.map((tab) => {
            const isSelected = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                  isSelected
                    ? 'bg-white text-gray-900 shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                    tab.key === 'pending' && tab.count > 0
                      ? 'bg-orange-600 text-white'
                      : 'bg-gray-200 text-gray-700'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="İsim, e-posta veya bölge ara..."
          className="w-full sm:w-64 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm focus:border-orange-500 focus:outline-none"
        />
      </div>

      {loading ? (
        <p className="mt-8 text-sm text-gray-500">Yükleniyor...</p>
      ) : filteredUsers.length === 0 ? (
        <div className="mt-6 rounded-xl bg-white p-8 text-center text-sm text-gray-500 border border-gray-200">
          Bu kategoride kayıtlı kullanıcı bulunmuyor.
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          {filteredUsers.map((u) => {
            const hasRegionRole = u.role === 'Courier' || u.role === 'RestaurantOwner';

            return (
              <div
                key={u.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-white p-5 shadow-sm border border-gray-200"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-bold text-gray-900">{u.fullName}</h3>
                    <span className="rounded-full bg-orange-100 px-2.5 py-0.5 text-xs font-semibold text-orange-800">
                      {translateRole(u.role)}
                    </span>
                    {hasRegionRole && (
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          u.serviceRegion
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-red-100 text-red-700'
                        }`}
                      >
                        📍 {u.serviceRegion || 'Bölge Atanmamış'}
                      </span>
                    )}
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        u.isActive
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {u.isActive ? 'Aktif' : 'Onay Bekliyor / Pasif'}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-gray-600">{u.email}</p>
                  <p className="mt-0.5 text-xs text-gray-400">
                    Kayıt: {new Date(u.createdAtUtc).toLocaleString('tr-TR')}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {hasRegionRole && (
                    <select
                      disabled={actionId === u.id}
                      value={u.serviceRegion ?? ''}
                      onChange={(e) => handleRegionChange(u, e.target.value)}
                      className="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-2 text-xs font-semibold text-blue-900 focus:outline-none"
                    >
                      <option value="">Bölge Seçin...</option>
                      {SERVICE_REGIONS.map((region) => (
                        <option key={region} value={region}>
                          {region}
                        </option>
                      ))}
                    </select>
                  )}

                  {!u.isActive ? (
                    <button
                      type="button"
                      disabled={actionId === u.id}
                      onClick={() => handleApprove(u)}
                      className="rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                    >
                      ✓ Onayla / Aktif Et
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={actionId === u.id}
                      onClick={() => handleToggleStatus(u)}
                      className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-50"
                    >
                      ⏸ Pasife Al
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={actionId === u.id}
                    onClick={() => handleDelete(u)}
                    className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                  >
                    🗑 Sil
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}