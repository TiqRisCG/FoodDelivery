namespace FoodDelivery.Contracts.Identity;

public record RegisterRequest(
    string FullName,
    string Email,
    string Password,
    string Role, // Customer, RestaurantOwner, Courier
    string? ServiceRegion = null
);

public record LoginRequest(
    string Email,
    string Password
);

public record RefreshTokenRequest(
    string RefreshToken
);

public record AuthResponse(
    Guid UserId,
    string FullName,
    string Email,
    string Role,
    string AccessToken,
    string RefreshToken,
    DateTime AccessTokenExpiresAtUtc
);