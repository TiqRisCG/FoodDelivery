namespace FoodDelivery.Contracts.Restaurants;

public record CreateRestaurantRequest(
    string Name,
    string Description,
    string PhoneNumber,
    string City,
    string District,
    string FullAddress,
    decimal MinOrderAmount,
    decimal DeliveryFee,
    int EstimatedDeliveryMinutes,
    TimeOnly OpeningTime,
    TimeOnly ClosingTime,
    double? Latitude,
    double? Longitude);

public record CreateMenuCategoryRequest(
    string Name,
    int DisplayOrder);

public record CreateMenuItemRequest(
    string Name,
    string Description,
    decimal Price,
    string? ImageUrl,
    int PreparationMinutes);

public record RestaurantSummaryResponse(
    Guid Id,
    string Name,
    string Description,
    string City,
    string District,
    decimal MinOrderAmount,
    decimal DeliveryFee,
    int EstimatedDeliveryMinutes,
    TimeOnly OpeningTime,
    TimeOnly ClosingTime,
    bool IsActive);

public record MenuItemResponse(
    Guid Id,
    string Name,
    string Description,
    decimal Price,
    string? ImageUrl,
    bool IsAvailable,
    int PreparationMinutes);

public record MenuCategoryResponse(
    Guid Id,
    string Name,
    int DisplayOrder,
    List<MenuItemResponse> Items);

public record RestaurantDetailResponse(
    Guid Id,
    Guid OwnerId,
    string Name,
    string Description,
    string PhoneNumber,
    string City,
    string District,
    string FullAddress,
    double? Latitude,
    double? Longitude,
    decimal MinOrderAmount,
    decimal DeliveryFee,
    int EstimatedDeliveryMinutes,
    TimeOnly OpeningTime,
    TimeOnly ClosingTime,
    bool IsActive,
    List<MenuCategoryResponse> Categories);