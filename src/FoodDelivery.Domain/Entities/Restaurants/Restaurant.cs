using FoodDelivery.Domain.Common;

namespace FoodDelivery.Domain.Entities.Restaurants;

public class Restaurant : BaseEntity
{
    private readonly List<MenuCategory> _categories = [];

    public Guid OwnerId { get; private set; }
    public string Name { get; private set; } = string.Empty;
    public string Description { get; private set; } = string.Empty;
    public string PhoneNumber { get; private set; } = string.Empty;
    public string City { get; private set; } = string.Empty;
    public string District { get; private set; } = string.Empty;
    public string FullAddress { get; private set; } = string.Empty;
    public double? Latitude { get; private set; }
    public double? Longitude { get; private set; }
    public decimal MinOrderAmount { get; private set; }
    public decimal DeliveryFee { get; private set; }
    public int EstimatedDeliveryMinutes { get; private set; }
    public TimeOnly OpeningTime { get; private set; }
    public TimeOnly ClosingTime { get; private set; }
    public bool IsActive { get; private set; }

    public IReadOnlyCollection<MenuCategory> Categories => _categories.AsReadOnly();

    private Restaurant() { }

    public static Restaurant Create(
        Guid ownerId,
        string name,
        string description,
        string phoneNumber,
        string city,
        string district,
        string fullAddress,
        decimal minOrderAmount,
        decimal deliveryFee,
        int estimatedDeliveryMinutes,
        TimeOnly openingTime,
        TimeOnly closingTime,
        double? latitude = null,
        double? longitude = null)
    {
        if (ownerId == Guid.Empty)
            throw new ArgumentException("Restoran sahibi geçersiz.", nameof(ownerId));

        if (string.IsNullOrWhiteSpace(name))
            throw new ArgumentException("Restoran adı boş olamaz.", nameof(name));

        if (minOrderAmount < 0)
            throw new ArgumentException("Minimum sepet tutarı negatif olamaz.", nameof(minOrderAmount));

        if (deliveryFee < 0)
            throw new ArgumentException("Teslimat ücreti negatif olamaz.", nameof(deliveryFee));

        if (estimatedDeliveryMinutes <= 0)
            throw new ArgumentException("Tahmini teslimat süresi 0'dan büyük olmalıdır.", nameof(estimatedDeliveryMinutes));

        return new Restaurant
        {
            Id = Guid.CreateVersion7(),
            OwnerId = ownerId,
            Name = name.Trim(),
            Description = description?.Trim() ?? string.Empty,
            PhoneNumber = phoneNumber.Trim(),
            City = city.Trim(),
            District = district.Trim(),
            FullAddress = fullAddress.Trim(),
            Latitude = latitude,
            Longitude = longitude,
            MinOrderAmount = minOrderAmount,
            DeliveryFee = deliveryFee,
            EstimatedDeliveryMinutes = estimatedDeliveryMinutes,
            OpeningTime = openingTime,
            ClosingTime = closingTime,
            IsActive = true
        };
    }

    public void UpdateDetails(
        string name,
        string description,
        string phoneNumber,
        string city,
        string district,
        string fullAddress,
        decimal minOrderAmount,
        decimal deliveryFee,
        int estimatedDeliveryMinutes,
        TimeOnly openingTime,
        TimeOnly closingTime,
        double? latitude = null,
        double? longitude = null)
    {
        if (string.IsNullOrWhiteSpace(name))
            throw new ArgumentException("Restoran adı boş olamaz.", nameof(name));

        Name = name.Trim();
        Description = description?.Trim() ?? string.Empty;
        PhoneNumber = phoneNumber.Trim();
        City = city.Trim();
        District = district.Trim();
        FullAddress = fullAddress.Trim();
        Latitude = latitude;
        Longitude = longitude;
        MinOrderAmount = minOrderAmount;
        DeliveryFee = deliveryFee;
        EstimatedDeliveryMinutes = estimatedDeliveryMinutes;
        OpeningTime = openingTime;
        ClosingTime = closingTime;
    }

    public void Activate() => IsActive = true;
    public void Deactivate() => IsActive = false;

    public MenuCategory AddCategory(string name, int displayOrder)
    {
        var category = MenuCategory.Create(Id, name, displayOrder);
        _categories.Add(category);
        return category;
    }
}