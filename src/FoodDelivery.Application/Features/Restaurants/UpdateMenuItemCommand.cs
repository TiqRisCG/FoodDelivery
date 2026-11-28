using FoodDelivery.Application.Common.Interfaces;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace FoodDelivery.Application.Features.Restaurants;

public record UpdateMenuItemCommand(
    Guid RestaurantId,
    Guid ItemId,
    decimal Price,
    bool IsAvailable) : IRequest<Unit>;

public class UpdateMenuItemCommandHandler(
    IAppDbContext dbContext,
    ICurrentUserService currentUserService)
    : IRequestHandler<UpdateMenuItemCommand, Unit>
{
    public async Task<Unit> Handle(UpdateMenuItemCommand request, CancellationToken cancellationToken)
    {
        var userId = currentUserService.UserId
            ?? throw new UnauthorizedAccessException("Kullanıcı oturumu bulunamadı.");

        var restaurant = await dbContext.Restaurants
            .FirstOrDefaultAsync(r => r.Id == request.RestaurantId, cancellationToken)
            ?? throw new KeyNotFoundException("Restoran bulunamadı.");

        if (restaurant.OwnerId != userId)
            throw new UnauthorizedAccessException("Bu restoran üzerinde işlem yapma yetkiniz bulunmuyor.");

        var menuItem = await dbContext.MenuItems
            .FirstOrDefaultAsync(m => m.Id == request.ItemId, cancellationToken)
            ?? throw new KeyNotFoundException("Menü ürünü bulunamadı.");

        var belongsToRestaurant = await dbContext.MenuCategories
            .AnyAsync(c => c.Id == menuItem.MenuCategoryId && c.RestaurantId == request.RestaurantId, cancellationToken);

        if (!belongsToRestaurant)
            throw new UnauthorizedAccessException("Bu ürün seçili restorana ait değil.");

        if (request.Price <= 0)
            throw new ArgumentException("Ürün fiyatı 0'dan büyük olmalıdır.");

        menuItem.Update(
            menuItem.Name,
            menuItem.Description,
            request.Price,
            menuItem.ImageUrl,
            menuItem.PreparationMinutes,
            request.IsAvailable);

        await dbContext.SaveChangesAsync(cancellationToken);
        return Unit.Value;
    }
}