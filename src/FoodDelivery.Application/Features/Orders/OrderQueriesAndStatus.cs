using FoodDelivery.Application.Common.Interfaces;
using FoodDelivery.Contracts.Orders;
using FoodDelivery.Domain.Entities.Orders;
using FoodDelivery.Domain.Enums;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace FoodDelivery.Application.Features.Orders;

internal static class OrderMapper
{
    public static OrderResponse ToResponse(Order o) => new(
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
            i.TotalPrice)).ToList(),
        o.ReceiptImageUrl,
        o.ServiceRegion);
}

public record GetMyOrdersQuery : IRequest<List<OrderResponse>>;

public class GetMyOrdersQueryHandler(
    IAppDbContext dbContext,
    ICurrentUserService currentUserService)
    : IRequestHandler<GetMyOrdersQuery, List<OrderResponse>>
{
    public async Task<List<OrderResponse>> Handle(GetMyOrdersQuery request, CancellationToken cancellationToken)
    {
        var userId = currentUserService.UserId
            ?? throw new UnauthorizedAccessException("Kullanıcı oturumu bulunamadı.");

        var role = currentUserService.Role;

        IQueryable<Order> query = dbContext.Orders
            .AsNoTracking()
            .Include(o => o.Items);

        if (role == UserRoleNames.Courier)
        {
            var courierTag = (await dbContext.GetUserServiceRegionAsync(userId, cancellationToken))?.Trim();

            if (!string.IsNullOrWhiteSpace(courierTag) &&
                courierTag.StartsWith("OWNER:", StringComparison.OrdinalIgnoreCase) &&
                Guid.TryParse(courierTag.Substring("OWNER:".Length), out var ownerId))
            {
                var shopRestaurantIds = await dbContext.Restaurants
                    .AsNoTracking()
                    .Where(r => r.OwnerId == ownerId)
                    .Select(r => r.Id)
                    .ToListAsync(cancellationToken);

                query = query.Where(o =>
                    o.CourierId == userId ||
                    (o.CourierId == null &&
                     shopRestaurantIds.Contains(o.RestaurantId) &&
                     (o.Status == OrderStatus.Confirmed || o.Status == OrderStatus.Preparing)));
            }
            else if (string.IsNullOrWhiteSpace(courierTag))
            {
                query = query.Where(o => o.CourierId == userId);
            }
            else
            {
                query = query.Where(o =>
                    o.CourierId == userId ||
                    (o.CourierId == null &&
                     (o.Status == OrderStatus.Confirmed || o.Status == OrderStatus.Preparing) &&
                     o.ServiceRegion == courierTag));
            }
        }
        else if (role == UserRoleNames.RestaurantOwner)
        {
            var ownedRestaurantIds = await dbContext.Restaurants
                .AsNoTracking()
                .Where(r => r.OwnerId == userId)
                .Select(r => r.Id)
                .ToListAsync(cancellationToken);

            query = query.Where(o => ownedRestaurantIds.Contains(o.RestaurantId));
        }
        else
        {
            query = query.Where(o => o.CustomerId == userId);
        }

        var orders = await query
            .OrderByDescending(o => o.CreatedAtUtc)
            .ToListAsync(cancellationToken);

        return orders.Select(OrderMapper.ToResponse).ToList();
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

        return OrderMapper.ToResponse(order);
    }
}

public record AssignCourierCommand(Guid OrderId) : IRequest<OrderResponse>;

public class AssignCourierCommandHandler(
    IAppDbContext dbContext,
    ICurrentUserService currentUserService)
    : IRequestHandler<AssignCourierCommand, OrderResponse>
{
    public async Task<OrderResponse> Handle(AssignCourierCommand request, CancellationToken cancellationToken)
    {
        var courierId = currentUserService.UserId
            ?? throw new UnauthorizedAccessException("Kullanıcı oturumu bulunamadı.");

        var order = await dbContext.Orders
            .Include(o => o.Items)
            .FirstOrDefaultAsync(o => o.Id == request.OrderId, cancellationToken)
            ?? throw new KeyNotFoundException("Sipariş bulunamadı.");

        var courierTag = (await dbContext.GetUserServiceRegionAsync(courierId, cancellationToken))?.Trim();

        if (!string.IsNullOrWhiteSpace(courierTag) &&
            courierTag.StartsWith("OWNER:", StringComparison.OrdinalIgnoreCase) &&
            Guid.TryParse(courierTag.Substring("OWNER:".Length), out var ownerId))
        {
            var belongsToShop = await dbContext.Restaurants
                .AsNoTracking()
                .AnyAsync(r => r.Id == order.RestaurantId && r.OwnerId == ownerId, cancellationToken);

            if (!belongsToShop)
                throw new UnauthorizedAccessException("Bu sipariş bağlı olduğunuz dükkana ait değil.");
        }
        else if (string.IsNullOrWhiteSpace(courierTag) ||
            !string.Equals(courierTag, order.ServiceRegion?.Trim(), StringComparison.OrdinalIgnoreCase))
        {
            throw new UnauthorizedAccessException("Bu sipariş sizin hizmet bölgenize ait değil.");
        }

        order.AssignCourier(courierId);
        await dbContext.SaveChangesAsync(cancellationToken);

        return OrderMapper.ToResponse(order);
    }
}

public record CompleteDeliveryCommand(Guid OrderId) : IRequest<OrderResponse>;

public class CompleteDeliveryCommandHandler(
    IAppDbContext dbContext,
    ICurrentUserService currentUserService)
    : IRequestHandler<CompleteDeliveryCommand, OrderResponse>
{
    public async Task<OrderResponse> Handle(CompleteDeliveryCommand request, CancellationToken cancellationToken)
    {
        var courierId = currentUserService.UserId
            ?? throw new UnauthorizedAccessException("Kullanıcı oturumu bulunamadı.");

        var order = await dbContext.Orders
            .Include(o => o.Items)
            .FirstOrDefaultAsync(o => o.Id == request.OrderId, cancellationToken)
            ?? throw new KeyNotFoundException("Sipariş bulunamadı.");

        order.CompleteDelivery(courierId);
        await dbContext.SaveChangesAsync(cancellationToken);

        return OrderMapper.ToResponse(order);
    }
}
