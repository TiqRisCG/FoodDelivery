using FoodDelivery.Domain.Common;
using FoodDelivery.Domain.Enums;

namespace FoodDelivery.Domain.Entities.Payments;

public class Payment : BaseEntity
{
    public Guid OrderId { get; private set; }
    public Guid CustomerId { get; private set; }
    public decimal Amount { get; private set; }
    public PaymentMethod Method { get; private set; }
    public PaymentStatus Status { get; private set; }
    public string? TransactionReference { get; private set; }
    public DateTime? PaidAtUtc { get; private set; }

    private Payment() { }

    public static Payment Create(
        Guid orderId,
        Guid customerId,
        decimal amount,
        PaymentMethod method)
    {
        if (amount <= 0)
            throw new ArgumentException("Ödeme tutarı sıfırdan büyük olmalıdır.", nameof(amount));

        var payment = new Payment
        {
            OrderId = orderId,
            CustomerId = customerId,
            Amount = amount,
            Method = method,
            Status = method == PaymentMethod.CashOnDelivery
                ? PaymentStatus.Pending
                : PaymentStatus.Paid,
            TransactionReference = method == PaymentMethod.CashOnDelivery
                ? null
                : $"TXN-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..8].ToUpperInvariant()}",
            PaidAtUtc = method == PaymentMethod.CashOnDelivery
                ? null
                : DateTime.UtcNow
        };

        return payment;
    }

    public void MarkAsPaid(string? transactionReference = null)
    {
        if (Status == PaymentStatus.Paid)
            throw new InvalidOperationException("Bu ödeme zaten tamamlanmış.");

        Status = PaymentStatus.Paid;
        TransactionReference = transactionReference ?? $"TXN-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..8].ToUpperInvariant()}";
        PaidAtUtc = DateTime.UtcNow;
    }

    public void Refund()
    {
        if (Status != PaymentStatus.Paid)
            throw new InvalidOperationException("Yalnızca tamamlanmış ödemeler iade edilebilir.");

        Status = PaymentStatus.Refunded;
    }
}