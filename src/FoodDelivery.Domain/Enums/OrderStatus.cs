namespace FoodDelivery.Domain.Enums;

public enum OrderStatus
{
    Pending = 0,
    Confirmed = 1,
    Preparing = 2,
    Ready = 3,
    AssignedToCourier = 4,
    PickedUp = 5,
    OnTheWay = 6,
    Delivered = 7,
    Cancelled = 8,
    Rejected = 9
}
