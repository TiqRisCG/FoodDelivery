using FoodDelivery.Application.Common.Interfaces;
using FoodDelivery.Contracts.Orders;
using FoodDelivery.Domain.Entities.Orders;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace FoodDelivery.Application.Features.Orders;

public record PlaceOrderCommand(Guid AddressId, string? CustomerNote) : IRequest<OrderResponse>;

public class PlaceOrderCommandHandler(
    IAppDbContext dbContext,
    ICurrentUserService currentUserService)
    : IRequestHandler<PlaceOrderCommand, OrderResponse>
{
    public async Task<OrderResponse> Handle(PlaceOrderCommand request, CancellationToken cancellationToken)
    {
        var customerId = currentUserService.UserId
            ?? throw new UnauthorizedAccessException("Kullanıcı oturumu bulunamadı.");

        var cart = await dbContext.Carts
            .Include(c => c.Items)
            .FirstOrDefaultAsync(c => c.CustomerId == customerId, cancellationToken)
            ?? throw new InvalidOperationException("Sepetiniz boş.");

        if (cart.Items.Count == 0)
            throw new InvalidOperationException("Sepetinizde ürün bulunmuyor.");

        var restaurant = await dbContext.Restaurants
            .FirstOrDefaultAsync(r => r.Id == cart.RestaurantId, cancellationToken)
            ?? throw new KeyNotFoundException("Restoran bulunamadı.");

        if (!restaurant.IsActive)
            throw new InvalidOperationException("Restoran şu anda hizmet vermiyor.");

        // Sepetteki ürünlerin güncel stok (IsAvailable) durumunu doğrula
        var menuItemIds = cart.Items.Select(i => i.MenuItemId).Distinct().ToList();
        var menuItems = await dbContext.MenuItems
            .AsNoTracking()
            .Where(m => menuItemIds.Contains(m.Id))
            .ToListAsync(cancellationToken);

        var unavailableItem = menuItems.FirstOrDefault(m => !m.IsAvailable);
        if (unavailableItem is not null)
        {
            throw new InvalidOperationException(
                $"Sepetinizdeki '{unavailableItem.Name}' ürünü tükendiği için sipariş tamamlanamıyor. Lütfen ürünü sepetten çıkarın.");
        }

        if (cart.SubTotal < restaurant.MinOrderAmount)
            throw new InvalidOperationException($"Minimum sipariş tutarı ({restaurant.MinOrderAmount:C2}) karşılanmadı.");

        var address = await dbContext.UserAddresses
            .FirstOrDefaultAsync(a => a.Id == request.AddressId && a.UserId == customerId, cancellationToken)
            ?? throw new KeyNotFoundException("Teslimat adresi bulunamadı.");

        var order = Order.Create(
            customerId,
            restaurant.Id,
            restaurant.Name,
            address.Title,
            address.City,
            address.District,
            address.FullAddress,
            0m,
            request.CustomerNote,
            cart.Items.Select(i => (i.MenuItemId, i.MenuItemName, i.UnitPrice, i.Quantity)));

        var ownerRegion = await dbContext.GetUserServiceRegionAsync(restaurant.OwnerId, cancellationToken);
        order.SetServiceRegion(ownerRegion);

        dbContext.Orders.Add(order);
        foreach (var orderItem in order.Items)
            dbContext.OrderItems.Add(orderItem);

        // Sipariş kesinleştiği için sepeti temizle
        dbContext.CartItems.RemoveRange(cart.Items);
        dbContext.Carts.Remove(cart);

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
                i.TotalPrice)).ToList(),
            order.ReceiptImageUrl,
            order.ServiceRegion);
    }
}