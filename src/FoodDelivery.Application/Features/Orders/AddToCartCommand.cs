using FoodDelivery.Application.Common.Interfaces;
using FoodDelivery.Contracts.Orders;
using FoodDelivery.Domain.Entities.Orders;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace FoodDelivery.Application.Features.Orders;

public record AddToCartCommand(Guid MenuItemId, int Quantity) : IRequest<CartResponse>;

public class AddToCartCommandHandler(
    IAppDbContext dbContext,
    ICurrentUserService currentUserService,
    ISender mediator)
    : IRequestHandler<AddToCartCommand, CartResponse>
{
    public async Task<CartResponse> Handle(AddToCartCommand request, CancellationToken cancellationToken)
    {
        var customerId = currentUserService.UserId
            ?? throw new UnauthorizedAccessException("Kullanıcı oturumu bulunamadı.");

        var menuItem = await dbContext.MenuItems
            .Include(m => m.MenuCategory)
                .ThenInclude(c => c.Restaurant)
            .FirstOrDefaultAsync(m => m.Id == request.MenuItemId, cancellationToken)
            ?? throw new KeyNotFoundException("Menü ürünü bulunamadı.");

        var restaurant = menuItem.MenuCategory.Restaurant;
        if (!restaurant.IsActive || !menuItem.IsAvailable)
            throw new InvalidOperationException("Bu ürün veya restoran şu anda sipariş kabul etmiyor.");

        var cart = await dbContext.Carts
            .Include(c => c.Items)
            .FirstOrDefaultAsync(c => c.CustomerId == customerId, cancellationToken);

        if (cart is null)
        {
            cart = Cart.Create(customerId, restaurant.Id);
            var addedItem = cart.AddOrUpdateItem(menuItem.Id, menuItem.Name, menuItem.Price, request.Quantity);
            dbContext.Carts.Add(cart);
            dbContext.CartItems.Add(addedItem);
        }
        else
        {
            if (cart.Items.Count > 0 && cart.RestaurantId != restaurant.Id)
                throw new InvalidOperationException("Sepetinizde farklı bir restorana ait ürünler bulunuyor. Önce sepetinizi temizlemelisiniz.");

            var existing = cart.Items.FirstOrDefault(i => i.MenuItemId == menuItem.Id);
            var item = cart.AddOrUpdateItem(menuItem.Id, menuItem.Name, menuItem.Price, request.Quantity);

            if (existing is null)
                dbContext.CartItems.Add(item);
        }

        await dbContext.SaveChangesAsync(cancellationToken);
        return await mediator.Send(new GetMyCartQuery(), cancellationToken);
    }
}