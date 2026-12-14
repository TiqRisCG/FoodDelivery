import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiClient } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { SERVICE_REGIONS } from '../constants/regions';

interface RegistrationSettings {
  allowCustomerRegistration: boolean;
  allowCourierRegistration: boolean;
}

function getRoleFromStoredToken(): string | null {
  const token = localStorage.getItem('accessToken');
  if (!token) return null;
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(atob(base64));
    return (
      payload['http://schemas.microsoft.com/ws/2008/06/identity/claims/role'] ||
      payload['role'] ||
      null
    );
  } catch {
    return null;
  }
}

export function AuthPage() {
  const [isLogin, setIsLogin] = useState(true);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('RestaurantOwner');
  const [serviceRegion, setServiceRegion] = useState<string>(SERVICE_REGIONS[0]);
  const [regSettings, setRegSettings] = useState<RegistrationSettings>({
    allowCustomerRegistration: false,
    allowCourierRegistration: false,
  });
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const { login, register } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    apiClient
      .get<RegistrationSettings>('/Auth/registration-settings')
      .then((res) => {
        if (!res.data) return;
        setRegSettings(res.data);

        const availableRoles: string[] = [];
        if (res.data.allowCustomerRegistration) availableRoles.push('Customer');
        availableRoles.push('RestaurantOwner');
        if (res.data.allowCourierRegistration) availableRoles.push('Courier');

        if (!availableRoles.includes(role)) {
          setRole(availableRoles[0] ?? 'RestaurantOwner');
        }
      })
      .catch(() => {
        setRole('RestaurantOwner');
      });
  }, []);

  const needsRegion = role === 'Courier' || role === 'RestaurantOwner';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);
    setLoading(true);

    try {
      if (isLogin) {
        await login({ email, password });

        const resolvedRole = getRoleFromStoredToken();
        if (resolvedRole === 'Admin') {
          navigate('/admin');
        } else if (resolvedRole === 'Courier') {
          navigate('/courier');
        } else if (resolvedRole === 'RestaurantOwner') {
          navigate('/owner');
        } else {
          navigate('/');
        }
      } else {
        await register({
          fullName,
          email,
          password,
          role,
          ...(needsRegion ? { serviceRegion } : {}),
        } as any);

        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
        setIsLogin(true);
        setPassword('');
        setSuccessMessage(
          'Kaydınız başarıyla alındı. Yönetici onayından sonra giriş yapabilirsiniz.'
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'İşlem başarısız.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-md rounded-xl bg-white p-8 shadow-sm border border-gray-200">
        <h1 className="text-2xl font-bold text-gray-900 text-center">
          {isLogin ? 'Giriş Yap' : 'Kayıt Ol'}
        </h1>
        <p className="mt-1 text-sm text-gray-500 text-center">
          FoodDelivery hesabınıza devam edin
        </p>

        {successMessage && (
          <div className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800 border border-emerald-200">
            {successMessage}
          </div>
        )}

        {error && (
          <div className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700 border border-red-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {!isLogin && (
            <>
              <div>
                <label className="block text-sm font-medium text-gray-700">
                  Ad Soyad
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none"
                  placeholder="Görkem Kılıç"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700">
                  Hesap Türü
                </label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none bg-white"
                >
                  {regSettings.allowCustomerRegistration && (
                    <option value="Customer">Müşteri</option>
                  )}
                  <option value="RestaurantOwner">Restoran Sahibi</option>
                  {regSettings.allowCourierRegistration && (
                    <option value="Courier">Kurye</option>
                  )}
                </select>
              </div>

              {needsRegion && (
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Hizmet Bölgesi
                  </label>
                  <select
                    value={serviceRegion}
                    onChange={(e) => setServiceRegion(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none bg-white"
                  >
                    {SERVICE_REGIONS.map((region) => (
                      <option key={region} value={region}>
                        {region}
                      </option>
                    ))}
                  </select>
                  <p className="mt-1 text-xs text-gray-500">
                    Yalnızca seçtiğiniz bölgedeki siparişlerle eşleşirsiniz.
                  </p>
                </div>
              )}
            </>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700">
              E-posta
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none"
              placeholder="ornek@mail.com"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">
              Şifre
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none"
              placeholder="••••••••"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-orange-600 py-2.5 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-50"
          >
            {loading ? 'İşleniyor...' : isLogin ? 'Giriş Yap' : 'Hesap Oluştur'}
          </button>
        </form>

        <div className="mt-5 text-center text-sm text-gray-600">
          {isLogin ? 'Hesabınız yok mu?' : 'Zaten hesabınız var mı?'}{' '}
          <button
            type="button"
            onClick={() => {
              setIsLogin(!isLogin);
              setError(null);
              setSuccessMessage(null);
            }}
            className="font-semibold text-orange-600 hover:underline"
          >
            {isLogin ? 'Kayıt Ol' : 'Giriş Yap'}
          </button>
        </div>
      </div>
    </div>
  );
}
