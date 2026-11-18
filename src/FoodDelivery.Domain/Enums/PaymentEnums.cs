namespace FoodDelivery.Domain.Enums;

public enum PaymentMethod
{
    CreditCard = 1,
    CashOnDelivery = 2,
    OnlineWallet = 3
}

public enum PaymentStatus
{
    Pending = 1,
    Paid = 2,
    Failed = 3,
    Refunded = 4
}