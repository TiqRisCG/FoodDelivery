using FoodDelivery.Application.Common.Interfaces;
using FoodDelivery.Contracts.Restaurants;
using FoodDelivery.Domain.Entities.Restaurants;
using MediatR;

namespace FoodDelivery.Application.Features.Restaurants;

public record CreateRestaurantCommand(
    string Name,
    string Description,
    string PhoneNumber,
    string City,
    string District,
    string FullAddress,
    decimal MinOrderAmount,
    decimal DeliveryFee,
    int EstimatedDeliveryMinutes,
    TimeOnly OpeningTime,
    TimeOnly ClosingTime,
    double? Latitude,
    double? Longitude) : IRequest<RestaurantSummaryResponse>;

public class CreateRestaurantCommandHandler(
    IAppDbContext dbContext,
    ICurrentUserService currentUserService)
    : IRequestHandler<CreateRestaurantCommand, RestaurantSummaryResponse>
{
    public async Task<RestaurantSummaryResponse> Handle(
        CreateRestaurantCommand request,
        CancellationToken cancellationToken)
    {
        var ownerId = currentUserService.UserId
            ?? throw new UnauthorizedAccessException("Kullanıcı oturumu bulunamadı.");

        var restaurant = Restaurant.Create(
            ownerId,
            request.Name,
            request.Description,
            request.PhoneNumber,
            request.City,
            request.District,
            request.FullAddress,
            request.MinOrderAmount,
            request.DeliveryFee,
            request.EstimatedDeliveryMinutes,
            request.OpeningTime,
            request.ClosingTime,
            request.Latitude,
            request.Longitude);

        dbContext.Restaurants.Add(restaurant);
        await dbContext.SaveChangesAsync(cancellationToken);

        return new RestaurantSummaryResponse(
            restaurant.Id,
            restaurant.Name,
            restaurant.Description,
            restaurant.City,
            restaurant.District,
            restaurant.MinOrderAmount,
            restaurant.DeliveryFee,
            restaurant.EstimatedDeliveryMinutes,
            restaurant.OpeningTime,
            restaurant.ClosingTime,
            restaurant.IsActive);
    }
}