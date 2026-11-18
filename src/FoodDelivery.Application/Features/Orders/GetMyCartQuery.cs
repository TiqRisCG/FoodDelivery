using FoodDelivery.Application.Common.Interfaces;
using FoodDelivery.Contracts.Orders;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace FoodDelivery.Application.Features.Orders;

public record GetMyCartQuery : IRequest<CartResponse>;

public class GetMyCartQueryHandler(
    IAppDbContext dbContext,
    ICurrentUserService currentUserService)
    : IRequestHandler<GetMyCartQuery, CartResponse>
{
    public async Task<CartResponse> Handle(GetMyCartQuery request, CancellationToken cancellationToken)
    {
        var customerId = currentUserService.UserId
            ?? throw new UnauthorizedAccessException("Kullanıcı oturumu bulunamadı.");

        var cart = await dbContext.Carts
            .AsNoTracking()
            .Include(c => c.Items)
            .FirstOrDefaultAsync(c => c.CustomerId == customerId, cancellationToken);

        if (cart is null || cart.Items.Count == 0)
            return new CartResponse(null, null, null, 0, 0, 0, false, []);

        var restaurant = await dbContext.Restaurants
            .AsNoTracking()
            .FirstOrDefaultAsync(r => r.Id == cart.RestaurantId, cancellationToken);

        var items = cart.Items.Select(i => new CartItemResponse(
            i.Id,
            i.MenuItemId,
            i.MenuItemName,
            i.UnitPrice,
            i.Quantity,
            i.UnitPrice * i.Quantity)).ToList();

        var subTotal = items.Sum(i => i.TotalPrice);
        var minOrder = restaurant?.MinOrderAmount ?? 0;

        return new CartResponse(
            cart.Id,
            cart.RestaurantId,
            restaurant?.Name,
            subTotal,
            restaurant?.DeliveryFee ?? 0,
            minOrder,
            subTotal >= minOrder,
            items);
    }
}