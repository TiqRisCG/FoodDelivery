using FoodDelivery.Application.Common.Interfaces;
using FoodDelivery.Contracts.Payments;
using FoodDelivery.Domain.Entities.Payments;
using FoodDelivery.Domain.Enums;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace FoodDelivery.Application.Features.Payments;

public record CreatePaymentCommand(
    Guid CustomerId,
    Guid OrderId,
    string Method
) : IRequest<PaymentDto>;

public class CreatePaymentCommandHandler : IRequestHandler<CreatePaymentCommand, PaymentDto>
{
    private readonly IAppDbContext _context;

public CreatePaymentCommandHandler(IAppDbContext context)
    {
        _context = context;
    }

    public async Task<PaymentDto> Handle(CreatePaymentCommand request, CancellationToken cancellationToken)
    {
        if (!Enum.TryParse<PaymentMethod>(request.Method, ignoreCase: true, out var paymentMethod))
            throw new ArgumentException("Geçersiz ödeme yöntemi. Geçerli değerler: CreditCard, CashOnDelivery, OnlineWallet");

        var order = await _context.Orders
            .FirstOrDefaultAsync(o => o.Id == request.OrderId, cancellationToken)
            ?? throw new KeyNotFoundException("Sipariş bulunamadı.");

        if (order.CustomerId != request.CustomerId)
            throw new UnauthorizedAccessException("Bu sipariş için ödeme yapma yetkiniz yok.");

        if (order.Status == OrderStatus.Cancelled)
            throw new InvalidOperationException("İptal edilmiş bir sipariş için ödeme yapılamaz.");

        var existingPayment = await _context.Payments
            .AnyAsync(p => p.OrderId == request.OrderId, cancellationToken);

        if (existingPayment)
            throw new InvalidOperationException("Bu sipariş için zaten bir ödeme kaydı mevcut.");

        var payment = Payment.Create(
            order.Id,
            request.CustomerId,
            order.TotalAmount,
            paymentMethod);

        _context.Payments.Add(payment);
        await _context.SaveChangesAsync(cancellationToken);

        return new PaymentDto(
            payment.Id,
            payment.OrderId,
            payment.Amount,
            payment.Method.ToString(),
            payment.Status.ToString(),
            payment.TransactionReference,
            payment.PaidAtUtc);
    }
}