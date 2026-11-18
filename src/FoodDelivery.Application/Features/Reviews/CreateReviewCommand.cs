using FoodDelivery.Application.Common.Interfaces;
using FoodDelivery.Contracts.Reviews;
using FoodDelivery.Domain.Entities.Reviews;
using FoodDelivery.Domain.Enums;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace FoodDelivery.Application.Features.Reviews;

public record CreateReviewCommand(
    Guid CustomerId,
    Guid OrderId,
    int Rating,
    string? Comment
) : IRequest<ReviewDto>;

public class CreateReviewCommandHandler : IRequestHandler<CreateReviewCommand, ReviewDto>
{
  private readonly IAppDbContext _context;

public CreateReviewCommandHandler(IAppDbContext context)
    {
        _context = context;
    }

    public async Task<ReviewDto> Handle(CreateReviewCommand request, CancellationToken cancellationToken)
    {
        var order = await _context.Orders
            .FirstOrDefaultAsync(o => o.Id == request.OrderId, cancellationToken)
            ?? throw new KeyNotFoundException("Sipariş bulunamadı.");

        if (order.CustomerId != request.CustomerId)
            throw new UnauthorizedAccessException("Bu siparişi değerlendirme yetkiniz yok.");

        if (order.Status != OrderStatus.Delivered)
            throw new InvalidOperationException("Yalnızca teslim edilmiş (Delivered) siparişler değerlendirilebilir.");

        var alreadyReviewed = await _context.Reviews
            .AnyAsync(r => r.OrderId == request.OrderId, cancellationToken);

        if (alreadyReviewed)
            throw new InvalidOperationException("Bu sipariş zaten değerlendirilmiş.");

        var review = Review.Create(
            order.Id,
            request.CustomerId,
            order.RestaurantId,
            request.Rating,
            request.Comment);

        _context.Reviews.Add(review);
        await _context.SaveChangesAsync(cancellationToken);

        return new ReviewDto(
            review.Id,
            review.OrderId,
            review.CustomerId,
            review.Rating,
            review.Comment,
            review.CreatedAtUtc);
    }
}