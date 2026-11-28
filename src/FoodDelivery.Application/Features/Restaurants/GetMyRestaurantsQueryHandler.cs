using FoodDelivery.Application.Common.Interfaces;
using FoodDelivery.Contracts.Restaurants;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace FoodDelivery.Application.Features.Restaurants;

public record GetMyRestaurantsQuery : IRequest<List<RestaurantSummaryResponse>>;

public class GetMyRestaurantsQueryHandler(
    IAppDbContext dbContext,
    ICurrentUserService currentUserService)
    : IRequestHandler<GetMyRestaurantsQuery, List<RestaurantSummaryResponse>>
{
    public async Task<List<RestaurantSummaryResponse>> Handle(
        GetMyRestaurantsQuery request,
        CancellationToken cancellationToken)
    {
        var userId = currentUserService.UserId
            ?? throw new UnauthorizedAccessException("Kullanıcı oturumu bulunamadı.");

        return await dbContext.Restaurants
            .AsNoTracking()
            .Where(r => r.OwnerId == userId)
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