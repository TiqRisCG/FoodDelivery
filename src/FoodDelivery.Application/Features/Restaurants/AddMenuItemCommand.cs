using FoodDelivery.Application.Common.Interfaces;
using FoodDelivery.Contracts.Restaurants;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace FoodDelivery.Application.Features.Restaurants;

public record AddMenuItemCommand(
    Guid RestaurantId,
    Guid CategoryId,
    string Name,
    string Description,
    decimal Price,
    string? ImageUrl,
    int PreparationMinutes) : IRequest<MenuItemResponse>;

public class AddMenuItemCommandHandler(
    IAppDbContext dbContext,
    ICurrentUserService currentUserService)
    : IRequestHandler<AddMenuItemCommand, MenuItemResponse>
{
    public async Task<MenuItemResponse> Handle(
        AddMenuItemCommand request,
        CancellationToken cancellationToken)
    {
        var userId = currentUserService.UserId
            ?? throw new UnauthorizedAccessException("Kullanıcı oturumu bulunamadı.");

        var category = await dbContext.MenuCategories
            .Include(c => c.Restaurant)
            .FirstOrDefaultAsync(c => c.Id == request.CategoryId && c.RestaurantId == request.RestaurantId, cancellationToken)
            ?? throw new KeyNotFoundException("Menü kategorisi bulunamadı.");

        if (category.Restaurant.OwnerId != userId)
            throw new UnauthorizedAccessException("Bu menüye ürün ekleme yetkiniz yok.");

        var item = category.AddItem(
            request.Name,
            request.Description,
            request.Price,
            request.ImageUrl,
            request.PreparationMinutes);

        dbContext.MenuItems.Add(item);
        await dbContext.SaveChangesAsync(cancellationToken);

        return new MenuItemResponse(
            item.Id,
            item.Name,
            item.Description,
            item.Price,
            item.ImageUrl,
            item.IsAvailable,
            item.PreparationMinutes);
    }
}