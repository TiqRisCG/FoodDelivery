namespace FoodDelivery.Contracts.Reviews;

public record CreateReviewRequest(
    Guid OrderId,
    int Rating,
    string? Comment
);

public record ReviewDto(
    Guid Id,
    Guid OrderId,
    Guid CustomerId,
    int Rating,
    string? Comment,
    DateTime CreatedAtUtc
);

public record RestaurantReviewsSummaryDto(
    Guid RestaurantId,
    double AverageRating,
    int TotalReviews,
    IReadOnlyList<ReviewDto> Reviews
);