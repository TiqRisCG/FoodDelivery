namespace FoodDelivery.Domain.Enums;

public enum OrderStatus
{
    Pending = 1,      // Sipariş alındı, restoran onayı bekliyor
    Confirmed = 2,    // Restoran onayladı
    Preparing = 3,    // Hazırlanıyor
    OnTheWay = 4,     // Kurye yola çıktı
    Delivered = 5,    // Teslim edildi
    Cancelled = 6     // İptal edildi
}