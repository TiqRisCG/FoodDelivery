using FoodDelivery.Domain.Common;

namespace FoodDelivery.Domain.Entities.Identity;

public class UserAddress : BaseEntity
{
    public Guid UserId { get; private set; }
    public string Title { get; private set; } = string.Empty; // Ev, İş vb.
    public string City { get; private set; } = string.Empty;
    public string District { get; private set; } = string.Empty;
    public string FullAddress { get; private set; } = string.Empty;
    public double? Latitude { get; private set; }
    public double? Longitude { get; private set; }
    public bool IsDefault { get; private set; }

    private UserAddress() { } // EF Core için

    public UserAddress(
        Guid userId,
        string title,
        string city,
        string district,
        string fullAddress,
        bool isDefault = false,
        double? latitude = null,
        double? longitude = null)
    {
        UserId = userId;
        Title = title;
        City = city;
        District = district;
        FullAddress = fullAddress;
        IsDefault = isDefault;
        Latitude = latitude;
        Longitude = longitude;
    }

    public void SetDefault() => IsDefault = true;
    public void UnsetDefault() => IsDefault = false;
}