using FoodDelivery.Domain.Common;

namespace FoodDelivery.Domain.Entities.Reviews;

public class Review : BaseEntity
{
    public Guid OrderId { get; private set; }
    public Guid CustomerId { get; private set; }
    public Guid RestaurantId { get; private set; }
    public int Rating { get; private set; }
    public string? Comment { get; private set; }

    private Review() { }

    public static Review Create(
        Guid orderId,
        Guid customerId,
        Guid restaurantId,
        int rating,
        string? comment)
    {
        if (rating is < 1 or > 5)
            throw new ArgumentOutOfRangeException(nameof(rating), "Puan 1 ile 5 arasında olmalıdır.");

        return new Review
        {
            OrderId = orderId,
            CustomerId = customerId,
            RestaurantId = restaurantId,
            Rating = rating,
            Comment = comment?.Trim()
        };
    }
}