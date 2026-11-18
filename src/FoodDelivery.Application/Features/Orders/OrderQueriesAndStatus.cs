using FoodDelivery.Application.Common.Interfaces;
using FoodDelivery.Contracts.Orders;
using FoodDelivery.Domain.Enums;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace FoodDelivery.Application.Features.Orders;

public record GetMyOrdersQuery : IRequest<List<OrderResponse>>;

public class GetMyOrdersQueryHandler(
    IAppDbContext dbContext,
    ICurrentUserService currentUserService)
    : IRequestHandler<GetMyOrdersQuery, List<OrderResponse>>
{
    public async Task<List<OrderResponse>> Handle(GetMyOrdersQuery request, CancellationToken cancellationToken)
    {
        var customerId = currentUserService.UserId
            ?? throw new UnauthorizedAccessException("Kullanıcı oturumu bulunamadı.");

        var orders = await dbContext.Orders
            .AsNoTracking()
            .Include(o => o.Items)
            .Where(o => o.CustomerId == customerId)
            .OrderByDescending(o => o.CreatedAtUtc)
            .ToListAsync(cancellationToken);

        return orders.Select(o => new OrderResponse(
            o.Id,
            o.OrderNumber,
            o.RestaurantId,
            o.RestaurantName,
            o.DeliveryTitle,
            o.DeliveryCity,
            o.DeliveryDistrict,
            o.DeliveryFullAddress,
            o.CustomerNote,
            o.SubTotal,
            o.DeliveryFee,
            o.TotalAmount,
            o.Status.ToString(),
            o.CreatedAtUtc,
            o.DeliveredAtUtc,
            o.Items.Select(i => new OrderItemResponse(
                i.Id,
                i.MenuItemId,
                i.MenuItemName,
                i.UnitPrice,
                i.Quantity,
                i.TotalPrice)).ToList())).ToList();
    }
}

public record UpdateOrderStatusCommand(Guid OrderId, string Status) : IRequest<OrderResponse>;

public class UpdateOrderStatusCommandHandler(
    IAppDbContext dbContext,
    ICurrentUserService currentUserService)
    : IRequestHandler<UpdateOrderStatusCommand, OrderResponse>
{
    public async Task<OrderResponse> Handle(UpdateOrderStatusCommand request, CancellationToken cancellationToken)
    {
        var userId = currentUserService.UserId
            ?? throw new UnauthorizedAccessException("Kullanıcı oturumu bulunamadı.");

        if (!Enum.TryParse<OrderStatus>(request.Status, ignoreCase: true, out var parsedStatus))
            throw new ArgumentException("Geçersiz sipariş durumu. Geçerli değerler: Pending, Confirmed, Preparing, OnTheWay, Delivered, Cancelled");

        var order = await dbContext.Orders
            .Include(o => o.Items)
            .FirstOrDefaultAsync(o => o.Id == request.OrderId, cancellationToken)
            ?? throw new KeyNotFoundException("Sipariş bulunamadı.");

        var restaurant = await dbContext.Restaurants
            .AsNoTracking()
            .FirstOrDefaultAsync(r => r.Id == order.RestaurantId, cancellationToken)
            ?? throw new KeyNotFoundException("Restoran bulunamadı.");

        if (restaurant.OwnerId != userId)
            throw new UnauthorizedAccessException("Bu siparişin durumunu güncelleme yetkiniz yok.");

        order.UpdateStatus(parsedStatus);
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
            order.Items.Select(i => new OrderItemResponse(
                i.Id,
                i.MenuItemId,
                i.MenuItemName,
                i.UnitPrice,
                i.Quantity,
                i.TotalPrice)).ToList());
    }
}