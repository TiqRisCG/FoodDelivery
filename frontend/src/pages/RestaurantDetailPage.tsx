import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiClient } from '../api/client';
import { useAuth } from '../context/AuthContext';
import type { RestaurantDetailDto, RestaurantReviewsSummaryDto } from '../types/api';

export function RestaurantDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { isAuthenticated, isOwner } = useAuth();
  const navigate = useNavigate();

  const [restaurant, setRestaurant] = useState<RestaurantDetailDto | null>(null);
  const [reviewsSummary, setReviewsSummary] = useState<RestaurantReviewsSummaryDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [addingItemId, setAddingItemId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;

    Promise.all([
      apiClient.get<RestaurantDetailDto>(`/Restaurants/${id}`),
      apiClient
        .get<RestaurantReviewsSummaryDto>(`/Reviews/restaurant/${id}`)
        .catch(() => null),
    ])
      .then(([restRes, revRes]) => {
        setRestaurant(restRes.data);
        if (revRes) setReviewsSummary(revRes.data);
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id]);

  const handleAddToCart = async (
    menuItemId: string,
    itemName: string,
    isAvailable: boolean
  ) => {
    if (!isAvailable) return;

    if (!isAuthenticated) {
      navigate('/auth');
      return;
    }

    setAddingItemId(menuItemId);
    setFeedback(null);
    setError(null);

    try {
      await apiClient.post('/Cart/items', { menuItemId, quantity: 1 });
      setFeedback(`"${itemName}" sepete eklendi.`);
    } catch (err: any) {
      setError(
        err?.response?.data?.message ||
          err?.response?.data?.detail ||
          (err instanceof Error ? err.message : 'Sepete eklenemedi.')
      );
    } finally {
      setAddingItemId(null);
    }
  };

  if (loading) {
    return <div className="mx-auto max-w-5xl px-4 py-8 text-gray-600">Menü yükleniyor...</div>;
  }

  if (!restaurant) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-8 text-red-600">
        {error || 'Restoran bulunamadı.'}
      </div>
    );
  }

  const totalReviews =
    reviewsSummary?.totalReviews ??
    reviewsSummary?.reviewCount ??
    reviewsSummary?.reviews?.length ??
    0;

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <Link to="/" className="text-sm text-orange-600 hover:underline">
        ← Restoranlara Dön
      </Link>

      <div className="mt-4 rounded-xl bg-white p-6 shadow-sm border border-gray-200">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-gray-900">{restaurant.name}</h1>
              {reviewsSummary && totalReviews > 0 && (
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-sm font-semibold text-amber-800">
                  ★ {reviewsSummary.averageRating.toFixed(1)} ({totalReviews})
                </span>
              )}
            </div>
            {restaurant.description && (
              <p className="mt-1 text-gray-600">{restaurant.description}</p>
            )}
            <p className="mt-2 text-sm text-gray-500">
              {[restaurant.district, restaurant.city].filter(Boolean).join(', ')}
            </p>
          </div>
          <div className="text-right text-sm text-gray-600 space-y-1">
            <div>
              Min. Sipariş: ₺{restaurant.minOrderAmount ?? restaurant.minimumOrderAmount ?? 0}
            </div>
            {restaurant.deliveryFee !== undefined && (
              <div>Teslimat Ücreti: ₺{restaurant.deliveryFee}</div>
            )}
            {restaurant.estimatedDeliveryMinutes && (
              <div>Tahmini Süre: {restaurant.estimatedDeliveryMinutes} dk</div>
            )}
          </div>
        </div>
      </div>

      {feedback && (
        <div className="mt-4 flex items-center justify-between rounded-lg bg-green-50 p-3 text-sm text-green-800 border border-green-200">
          <span>{feedback}</span>
          <Link to="/cart" className="font-semibold underline">
            Sepete Git →
          </Link>
        </div>
      )}

      {error && (
        <div className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700 border border-red-200">
          {error}
        </div>
      )}

      <div className="mt-8 space-y-8">
        {(!restaurant.categories || restaurant.categories.length === 0) && (
          <p className="text-gray-500">Bu restorana henüz menü eklenmemiş.</p>
        )}

        {restaurant.categories?.map((category) => (
          <section key={category.id}>
            <h2 className="text-lg font-bold text-gray-900 border-b border-gray-200 pb-2">
              {category.name}
            </h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {category.items?.map((item) => {
                const isAvailable = (item as any).isAvailable ?? true;

                return (
                  <div
                    key={item.id}
                    className={`flex items-center justify-between rounded-xl p-4 shadow-sm border transition ${
                      isAvailable
                        ? 'bg-white border-gray-200'
                        : 'bg-gray-50 border-gray-200 opacity-65'
                    }`}
                  >
                    <div className="pr-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold text-gray-900">{item.name}</h3>
                        {!isAvailable && (
                          <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-700">
                            Tükendi
                          </span>
                        )}
                      </div>
                      {item.description && (
                        <p className="mt-1 text-sm text-gray-500">{item.description}</p>
                      )}
                      <p
                        className={`mt-2 font-semibold ${
                          isAvailable ? 'text-orange-600' : 'text-gray-400 line-through'
                        }`}
                      >
                        ₺{item.price}
                      </p>
                    </div>
                    {!isOwner && (
                      <button
                        type="button"
                        onClick={() => handleAddToCart(item.id, item.name, isAvailable)}
                        disabled={!isAvailable || addingItemId === item.id}
                        className={`shrink-0 rounded-lg px-3.5 py-2 text-sm font-medium transition ${
                          !isAvailable
                            ? 'bg-gray-200 text-gray-500 cursor-not-allowed'
                            : 'bg-orange-600 text-white hover:bg-orange-700 disabled:opacity-50'
                        }`}
                      >
                        {!isAvailable
                          ? 'Tükendi'
                          : addingItemId === item.id
                          ? 'Ekleniyor...'
                          : '+ Sepete Ekle'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      {/* Müşteri Değerlendirmeleri */}
      <section className="mt-12">
        <h2 className="text-lg font-bold text-gray-900 border-b border-gray-200 pb-2">
          Müşteri Değerlendirmeleri {totalReviews > 0 && `(${totalReviews})`}
        </h2>

        {!reviewsSummary || reviewsSummary.reviews.length === 0 ? (
          <p className="mt-4 text-sm text-gray-500">Bu restoran için henüz yorum yapılmamış.</p>
        ) : (
          <div className="mt-4 space-y-3">
            {reviewsSummary.reviews.map((rev) => (
              <div
                key={rev.id}
                className="rounded-xl bg-white p-4 shadow-sm border border-gray-200"
              >
                <div className="flex items-center justify-between">
                  <span className="font-medium text-sm text-gray-900">
                    {rev.userFullName ?? rev.customerName ?? 'Müşteri'}
                  </span>
                  <span className="text-sm font-semibold text-amber-600">
                    {'★'.repeat(rev.rating)}
                    {'☆'.repeat(Math.max(0, 5 - rev.rating))}
                  </span>
                </div>
                {rev.comment && <p className="mt-1.5 text-sm text-gray-600">{rev.comment}</p>}
                <p className="mt-1 text-xs text-gray-400">
                  {new Date(rev.createdAtUtc).toLocaleDateString('tr-TR')}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}