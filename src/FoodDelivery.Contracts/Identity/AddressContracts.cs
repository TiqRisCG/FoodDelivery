namespace FoodDelivery.Contracts.Identity;

public record CreateAddressRequest(
    string Title,
    string City,
    string District,
    string FullAddress,
    double? Latitude,
    double? Longitude,
    bool IsDefault);

public record AddressResponse(
    Guid Id,
    string Title,
    string City,
    string District,
    string FullAddress,
    double? Latitude,
    double? Longitude,
    bool IsDefault);