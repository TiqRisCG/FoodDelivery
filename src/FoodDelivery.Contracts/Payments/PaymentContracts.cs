namespace FoodDelivery.Contracts.Payments;

public record CreatePaymentRequest(
    Guid OrderId,
    string Method // "CreditCard", "CashOnDelivery", "OnlineWallet"
);

public record PaymentDto(
    Guid Id,
    Guid OrderId,
    decimal Amount,
    string Method,
    string Status,
    string? TransactionReference,
    DateTime? PaidAtUtc
);