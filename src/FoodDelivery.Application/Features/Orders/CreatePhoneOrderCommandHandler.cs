using FoodDelivery.Application.Common.Interfaces;
using FoodDelivery.Contracts.Orders;
using FoodDelivery.Domain.Entities.Orders;
using FoodDelivery.Domain.Enums;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace FoodDelivery.Application.Features.Orders;

public record CreatePhoneOrderCommand(
    Guid RestaurantId,
    string CustomerName,
    string CustomerPhone,
    string City,
    string District,
    string? FullAddress,
    decimal SubTotal,
    string? Note,
    string? ReceiptImageUrl) : IRequest<OrderResponse>;

public class CreatePhoneOrderCommandHandler(
    IAppDbContext dbContext,
    ICurrentUserService currentUserService)
    : IRequestHandler<CreatePhoneOrderCommand, OrderResponse>
{
    public async Task<OrderResponse> Handle(CreatePhoneOrderCommand request, CancellationToken cancellationToken)
    {
        var ownerUserId = currentUserService.UserId
            ?? throw new UnauthorizedAccessException("Kullanıcı oturumu bulunamadı.");

        if (currentUserService.Role != UserRoleNames.RestaurantOwner)
            throw new UnauthorizedAccessException("Bu işlem yalnızca restoran sahipleri tarafından yapılabilir.");

        if (request.SubTotal <= 0)
            throw new ArgumentException("Ürün tutarı 0'dan büyük olmalıdır.");

        var restaurant = await dbContext.Restaurants
            .FirstOrDefaultAsync(r => r.Id == request.RestaurantId, cancellationToken)
            ?? throw new KeyNotFoundException("Restoran bulunamadı.");

        if (restaurant.OwnerId != ownerUserId)
            throw new UnauthorizedAccessException("Bu restoran üzerinde işlem yapma yetkiniz bulunmuyor.");

        var order = Order.CreatePhoneOrder(
            ownerUserId: ownerUserId,
            restaurantId: restaurant.Id,
            restaurantName: restaurant.Name,
            customerName: string.IsNullOrWhiteSpace(request.CustomerName) ? "Telefon Müşterisi" : request.CustomerName,
            customerPhone: string.IsNullOrWhiteSpace(request.CustomerPhone) ? "-" : request.CustomerPhone,
            deliveryCity: string.IsNullOrWhiteSpace(request.City) ? restaurant.City : request.City,
            deliveryDistrict: string.IsNullOrWhiteSpace(request.District) ? restaurant.District : request.District,
            deliveryFullAddress: request.FullAddress ?? string.Empty,
            subTotal: request.SubTotal,
            deliveryFee: 0m,
            customerNote: request.Note,
            receiptImageUrl: request.ReceiptImageUrl
        );

        var ownerRegion = await dbContext.GetUserServiceRegionAsync(restaurant.OwnerId, cancellationToken);
        order.SetServiceRegion(ownerRegion);

        dbContext.Orders.Add(order);
        await dbContext.SaveChangesAsync(cancellationToken);

        return new OrderResponse(
            order.Id,
            order.OrderNumber,
            order.RestaurantId,
            order.RestaurantName,
            order.DeliveryTitle,
            order.DeliveryCity,
            order.DeliveryDistrict,
            order.DeliveryFullAddress,
            order.CustomerNote,
            order.SubTotal,
            order.DeliveryFee,
            order.TotalAmount,
            order.Status.ToString(),
            order.CreatedAtUtc,
            order.DeliveredAtUtc,
            [],
            order.ReceiptImageUrl,
            order.ServiceRegion);
    }
}