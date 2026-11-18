using FoodDelivery.Application.Common.Interfaces;
using FoodDelivery.Contracts.Restaurants;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace FoodDelivery.Application.Features.Restaurants;

public record GetRestaurantsQuery(string? City, string? District) : IRequest<List<RestaurantSummaryResponse>>;

public class GetRestaurantsQueryHandler(IAppDbContext dbContext)
    : IRequestHandler<GetRestaurantsQuery, List<RestaurantSummaryResponse>>
{
    public async Task<List<RestaurantSummaryResponse>> Handle(
        GetRestaurantsQuery request,
        CancellationToken cancellationToken)
    {
        var query = dbContext.Restaurants
            .AsNoTracking()
            .Where(r => r.IsActive);

        if (!string.IsNullOrWhiteSpace(request.City))
            query = query.Where(r => r.City.ToLower() == request.City.Trim().ToLower());

        if (!string.IsNullOrWhiteSpace(request.District))
            query = query.Where(r => r.District.ToLower() == request.District.Trim().ToLower());

        return await query
            .OrderBy(r => r.Name)
            .Select(r => new RestaurantSummaryResponse(
                r.Id,
                r.Name,
                r.Description,
                r.City,
                r.District,
                r.MinOrderAmount,
                r.DeliveryFee,
                r.EstimatedDeliveryMinutes,
                r.OpeningTime,
                r.ClosingTime,
                r.IsActive))
            .ToListAsync(cancellationToken);
    }
}