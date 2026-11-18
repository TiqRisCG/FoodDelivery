using FoodDelivery.Application.Common.Interfaces;
using FoodDelivery.Contracts.Reviews;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace FoodDelivery.Application.Features.Reviews;

public record GetRestaurantReviewsQuery(Guid RestaurantId) : IRequest<RestaurantReviewsSummaryDto>;

public class GetRestaurantReviewsQueryHandler : IRequestHandler<GetRestaurantReviewsQuery, RestaurantReviewsSummaryDto>
{
    private readonly IAppDbContext _context;

public GetRestaurantReviewsQueryHandler(IAppDbContext context)
    {
        _context = context;
    }

    public async Task<RestaurantReviewsSummaryDto> Handle(GetRestaurantReviewsQuery request, CancellationToken cancellationToken)
    {
        var reviews = await _context.Reviews
            .AsNoTracking()
            .Where(r => r.RestaurantId == request.RestaurantId)
            .OrderByDescending(r => r.CreatedAtUtc)
            .Select(r => new ReviewDto(
                r.Id,
                r.OrderId,
                r.CustomerId,
                r.Rating,
                r.Comment,
                r.CreatedAtUtc))
            .ToListAsync(cancellationToken);

        var average = reviews.Count == 0
            ? 0.0
            : Math.Round(reviews.Average(r => r.Rating), 1);

        return new RestaurantReviewsSummaryDto(
            request.RestaurantId,
            average,
            reviews.Count,
            reviews);
    }
}