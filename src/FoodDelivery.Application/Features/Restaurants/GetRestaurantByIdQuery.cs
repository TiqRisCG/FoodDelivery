using FoodDelivery.Application.Common.Interfaces;
using FoodDelivery.Contracts.Restaurants;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace FoodDelivery.Application.Features.Restaurants;

public record GetRestaurantByIdQuery(Guid RestaurantId) : IRequest<RestaurantDetailResponse>;

public class GetRestaurantByIdQueryHandler(IAppDbContext dbContext)
    : IRequestHandler<GetRestaurantByIdQuery, RestaurantDetailResponse>
{
    public async Task<RestaurantDetailResponse> Handle(
        GetRestaurantByIdQuery request,
        CancellationToken cancellationToken)
    {
        var restaurant = await dbContext.Restaurants
            .AsNoTracking()
            .Include(r => r.Categories)
                .ThenInclude(c => c.Items)
            .FirstOrDefaultAsync(r => r.Id == request.RestaurantId, cancellationToken)
            ?? throw new KeyNotFoundException("Restoran bulunamadı.");

        var categories = restaurant.Categories
            .OrderBy(c => c.DisplayOrder)
            .Select(c => new MenuCategoryResponse(
                c.Id,
                c.Name,
                c.DisplayOrder,
                c.Items
                    .OrderBy(i => i.Name)
                    .Select(i => new MenuItemResponse(
                        i.Id,
                        i.Name,
                        i.Description,
                        i.Price,
                        i.ImageUrl,
                        i.IsAvailable,
                        i.PreparationMinutes))
                    .ToList()))
            .ToList();

        return new RestaurantDetailResponse(
            restaurant.Id,
            restaurant.OwnerId,
            restaurant.Name,
            restaurant.Description,
            restaurant.PhoneNumber,
            restaurant.City,
            restaurant.District,
            restaurant.FullAddress,
            restaurant.Latitude,
            restaurant.Longitude,
            restaurant.MinOrderAmount,
            restaurant.DeliveryFee,
            restaurant.EstimatedDeliveryMinutes,
            restaurant.OpeningTime,
            restaurant.ClosingTime,
            restaurant.IsActive,
            categories);
    }
}