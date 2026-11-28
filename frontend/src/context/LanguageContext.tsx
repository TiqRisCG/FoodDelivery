import React, { createContext, useContext, useState } from 'react';

type Language = 'tr' | 'en';

const translations = {
  tr: {
    courierPanel: 'Kurye Paneli',
    restaurantPanel: 'Restoran Paneli',
    logout: 'Çıkış Yap',
    loginRegister: 'Giriş Yap / Kayıt Ol',
    activeDeliveriesStat: 'ÜZERİNİZDEKİ AKTİF TESLİMAT',
    poolPackagesStat: 'HAVUZDAKİ HAZIR PAKET',
    completedDeliveriesStat: 'TAMAMLANAN TESLİMAT',
    totalEarningsStat: 'TOPLAM KAZANÇ',
    myActiveDeliveries: 'Aktif Teslimatlarım',
    noActiveDeliveries: 'Şu anda üzerinizde aktif bir teslimat bulunmuyor. Aşağıdaki havuzdan paket alabilirsiniz.',
    readyPackagePool: 'Teslimata Hazır Paket Havuzu',
    noPoolPackages: 'Şu anda havuzda bekleyen hazır paket bulunmuyor.',
    completedDeliveriesTitle: 'Tamamlanan Teslimatlar',
    deliveryRegion: 'Teslimat Bölgesi',
    deliveryFee: 'Teslimat Ücreti',
    claimDelivery: 'Teslimatı Üstlen',
    claiming: 'Üstleniliyor...',
    markDelivered: 'Teslim Edildi Olarak İşaretle',
    completing: 'Tamamlanıyor...',
    preparingAvailable: 'Hazırlanıyor (Alınabilir)',
    confirmedAvailable: 'Onaylandı (Alınabilir)',
    onTheWay: 'Yolda',
    delivered: 'Teslim Edildi',
    restaurants: 'Restoranlar',
    discoverRestaurants: 'Bölgenizdeki en iyi restoranları keşfedin',
    filter: 'Filtrele',
    cityPlaceholder: 'İl (Örn: İstanbul)',
    districtPlaceholder: 'İlçe (Örn: Kadıköy)',
    unauthorizedError: 'Bu işlem için yetkiniz bulunmuyor.',
    serverError: 'Sunucu ile iletişim kurulurken bir hata oluştu.',
    liveSyncActive: 'Canlı Takip Aktif (10 sn)',
    refreshNow: 'Şimdi Yenile',
    loading: 'Yükleniyor...',
    customerNote: 'Müşteri Notu',
  },
  en: {
    courierPanel: 'Courier Panel',
    restaurantPanel: 'Restaurant Panel',
    logout: 'Log Out',
    loginRegister: 'Sign In / Register',
    activeDeliveriesStat: 'YOUR ACTIVE DELIVERIES',
    poolPackagesStat: 'READY PACKAGES IN POOL',
    completedDeliveriesStat: 'COMPLETED DELIVERIES',
    totalEarningsStat: 'TOTAL EARNINGS',
    myActiveDeliveries: 'My Active Deliveries',
    noActiveDeliveries: 'You currently have no active deliveries. You can claim a package from the pool below.',
    readyPackagePool: 'Ready Package Pool',
    noPoolPackages: 'There are currently no ready packages waiting in the pool.',
    completedDeliveriesTitle: 'Completed Deliveries',
    deliveryRegion: 'Delivery Area',
    deliveryFee: 'Delivery Fee',
    claimDelivery: 'Claim Delivery',
    claiming: 'Claiming...',
    markDelivered: 'Mark as Delivered',
    completing: 'Completing...',
    preparingAvailable: 'Preparing (Available)',
    confirmedAvailable: 'Confirmed (Available)',
    onTheWay: 'On The Way',
    delivered: 'Delivered',
    restaurants: 'Restaurants',
    discoverRestaurants: 'Discover the best restaurants in your area',
    filter: 'Filter',
    cityPlaceholder: 'City (e.g. Istanbul)',
    districtPlaceholder: 'District (e.g. Kadikoy)',
    unauthorizedError: 'You are not authorized for this action.',
    serverError: 'An error occurred while communicating with the server.',
    liveSyncActive: 'Live Sync Active (10s)',
    refreshNow: 'Refresh Now',
    loading: 'Loading...',
    customerNote: 'Customer Note',
  },
} as const;

export type TranslationKey = keyof typeof translations.tr;

interface LanguageContextType {
  lang: Language;
  toggleLanguage: () => void;
  t: (key: TranslationKey) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLang] = useState<Language>(() => {
    const saved = localStorage.getItem('app_lang');
    return saved === 'en' ? 'en' : 'tr';
  });

  const toggleLanguage = () => {
    setLang((prev) => {
      const next = prev === 'tr' ? 'en' : 'tr';
      localStorage.setItem('app_lang', next);
      return next;
    });
  };

  const t = (key: TranslationKey) => translations[lang][key] || key;

  return (
    <LanguageContext.Provider value={{ lang, toggleLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (!context) throw new Error('useLanguage must be used within LanguageProvider');
  return context;
};