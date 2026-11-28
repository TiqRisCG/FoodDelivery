import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom';
import { apiClient } from './api/client';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LanguageProvider, useLanguage } from './context/LanguageContext';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { AuthPage } from './pages/AuthPage';
import { CartPage } from './pages/CartPage';
import { CourierDashboardPage } from './pages/CourierDashboardPage';
import { OrdersPage } from './pages/OrdersPage';
import { OwnerDashboardPage } from './pages/OwnerDashboardPage';
import { RestaurantDetailPage } from './pages/RestaurantDetailPage';
import type { RestaurantDto } from './types/api';

function hasAdminRole(): boolean {
  const token = localStorage.getItem('accessToken');
  if (!token) return false;
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(atob(base64));
    const role =
      payload['http://schemas.microsoft.com/ws/2008/06/identity/claims/role'] ||
      payload['role'];
    return role === 'Admin';
  } catch {
    return false;
  }
}

function Navbar() {
  const { isAuthenticated, isOwner, isCustomer, isCourier, logout } = useAuth();
  const { lang, toggleLanguage, t } = useLanguage();
  const isAdmin = isAuthenticated && hasAdminRole();

  return (
    <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
      <div className="mx-auto max-w-5xl px-4 py-4 flex flex-wrap items-center justify-between gap-3">
        <Link to="/" className="text-xl font-bold text-orange-600">
          FoodDelivery
        </Link>
        <nav className="flex items-center gap-4">
          {isAuthenticated ? (
            <>
              {isAdmin && (
                <Link to="/admin" className="text-sm font-semibold text-orange-600 hover:text-orange-700">
                  {lang === 'tr' ? 'Yönetim Paneli' : 'Admin Panel'}
                </Link>
              )}
              {isCustomer && (
                <>
                  <Link to="/cart" className="text-sm font-medium text-gray-700 hover:text-orange-600">
                    {lang === 'tr' ? 'Sepetim' : 'My Cart'}
                  </Link>
                  <Link to="/orders" className="text-sm font-medium text-gray-700 hover:text-orange-600">
                    {lang === 'tr' ? 'Siparişlerim' : 'My Orders'}
                  </Link>
                </>
              )}
              {isOwner && (
                <Link to="/owner" className="text-sm font-medium text-gray-700 hover:text-orange-600">
                  {t('restaurantPanel')}
                </Link>
              )}
              {isCourier && (
                <Link to="/courier" className="text-sm font-medium text-gray-700 hover:text-orange-600">
                  {t('courierPanel')}
                </Link>
              )}
              <button
                type="button"
                onClick={toggleLanguage}
                className="rounded-lg border border-gray-300 px-2.5 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-100 transition"
                title={lang === 'tr' ? 'Switch to English' : 'Türkçeye Geç'}
              >
                {lang === 'tr' ? 'EN' : 'TR'}
              </button>
              <button
                onClick={logout}
                className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-100"
              >
                {t('logout')}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={toggleLanguage}
                className="rounded-lg border border-gray-300 px-2.5 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-100 transition"
                title={lang === 'tr' ? 'Switch to English' : 'Türkçeye Geç'}
              >
                {lang === 'tr' ? 'EN' : 'TR'}
              </button>
              <Link
                to="/auth"
                className="rounded-lg bg-orange-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-orange-700"
              >
                {t('loginRegister')}
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}

function AdminRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useAuth();
  if (!isAuthenticated) return <Navigate to="/auth" replace />;
  if (!hasAdminRole()) return <Navigate to="/" replace />;
  return <>{children}</>;
}

function OwnerRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated, isOwner } = useAuth();
  if (!isAuthenticated) return <Navigate to="/auth" replace />;
  if (!isOwner) return <Navigate to="/" replace />;
  return <>{children}</>;
}

function CourierRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated, isCourier } = useAuth();
  if (!isAuthenticated) return <Navigate to="/auth" replace />;
  if (!isCourier) return <Navigate to="/" replace />;
  return <>{children}</>;
}

function CustomerRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated, isCustomer, isCourier } = useAuth();
  if (!isAuthenticated) return <Navigate to="/auth" replace />;
  if (!isCustomer) return <Navigate to={isCourier ? '/courier' : '/owner'} replace />;
  return <>{children}</>;
}

function HomePage() {
  const { lang, t } = useLanguage();
  const [restaurants, setRestaurants] = useState<RestaurantDto[]>([]);
  const [cityFilter, setCityFilter] = useState('');
  const [districtFilter, setDistrictFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchRestaurants = (city?: string, district?: string) => {
    setLoading(true);
    setError(null);
    apiClient
      .get<RestaurantDto[]>('/Restaurants', {
        params: {
          city: city?.trim() || undefined,
          district: district?.trim() || undefined,
        },
      })
      .then((res) => setRestaurants(res.data))
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchRestaurants();
  }, []);

  const handleFilter = (e: FormEvent) => {
    e.preventDefault();
    fetchRestaurants(cityFilter, districtFilter);
  };

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{t('restaurants')}</h1>
          <p className="mt-1 text-sm text-gray-500">{t('discoverRestaurants')}</p>
        </div>

        <form onSubmit={handleFilter} className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={cityFilter}
            onChange={(e) => setCityFilter(e.target.value)}
            placeholder={t('cityPlaceholder')}
            className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm bg-white focus:border-orange-500 focus:outline-none"
          />
          <input
            type="text"
            value={districtFilter}
            onChange={(e) => setDistrictFilter(e.target.value)}
            placeholder={t('districtPlaceholder')}
            className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm bg-white focus:border-orange-500 focus:outline-none"
          />
          <button
            type="submit"
            className="rounded-lg bg-orange-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-orange-700"
          >
            {t('filter')}
          </button>
        </form>
      </div>

      {loading && (
        <p className="mt-6 text-gray-600">
          {lang === 'tr' ? 'Yükleniyor...' : 'Loading...'}
        </p>
      )}

      {error && (
        <div className="mt-6 rounded-lg bg-red-50 p-4 text-red-700 border border-red-200">
          {error}
        </div>
      )}

      {!loading && !error && restaurants.length === 0 && (
        <p className="mt-6 text-gray-500">
          {lang === 'tr'
            ? 'Kriterlere uygun restoran bulunamadı.'
            : 'No restaurants found matching your criteria.'}
        </p>
      )}

      {!loading && !error && restaurants.length > 0 && (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {restaurants.map((r) => (
            <Link
              key={r.id}
              to={`/restaurants/${r.id}`}
              className="rounded-xl bg-white p-5 shadow-sm border border-gray-200 hover:border-orange-400 transition flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between">
                  <h2 className="font-semibold text-lg text-gray-900">{r.name}</h2>
                  {r.isOpen !== undefined && (
                    <span
                      className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                        r.isOpen
                          ? 'bg-green-100 text-green-700'
                          : 'bg-gray-100 text-gray-600'
                      }`}
                    >
                      {r.isOpen
                        ? lang === 'tr'
                          ? 'Açık'
                          : 'Open'
                        : lang === 'tr'
                          ? 'Kapalı'
                          : 'Closed'}
                    </span>
                  )}
                </div>
                {r.description && (
                  <p className="mt-2 text-sm text-gray-600">{r.description}</p>
                )}
              </div>
              <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
                <span>
                  {lang === 'tr' ? 'Min. Sipariş' : 'Min. Order'}: ₺
                  {r.minOrderAmount ?? r.minimumOrderAmount ?? 0}
                </span>
                <span className="font-medium text-orange-600">
                  {lang === 'tr' ? 'Menüyü Gör →' : 'View Menu →'}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}

export function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <BrowserRouter>
          <div className="min-h-screen bg-gray-50">
            <Navbar />
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/auth" element={<AuthPage />} />
              <Route path="/restaurants/:id" element={<RestaurantDetailPage />} />
              <Route
                path="/admin"
                element={
                  <AdminRoute>
                    <AdminDashboardPage />
                  </AdminRoute>
                }
              />
              <Route
                path="/cart"
                element={
                  <CustomerRoute>
                    <CartPage />
                  </CustomerRoute>
                }
              />
              <Route
                path="/orders"
                element={
                  <CustomerRoute>
                    <OrdersPage />
                  </CustomerRoute>
                }
              />
              <Route
                path="/owner"
                element={
                  <OwnerRoute>
                    <OwnerDashboardPage />
                  </OwnerRoute>
                }
              />
              <Route
                path="/courier"
                element={
                  <CourierRoute>
                    <CourierDashboardPage />
                  </CourierRoute>
                }
              />
            </Routes>
          </div>
        </BrowserRouter>
      </AuthProvider>
    </LanguageProvider>
  );
}

export default App;