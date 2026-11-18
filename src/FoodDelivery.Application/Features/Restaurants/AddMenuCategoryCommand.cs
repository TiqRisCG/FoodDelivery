using FoodDelivery.Application.Common.Interfaces;
using FoodDelivery.Contracts.Restaurants;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace FoodDelivery.Application.Features.Restaurants;

public record AddMenuCategoryCommand(
    Guid RestaurantId,
    string Name,
    int DisplayOrder) : IRequest<MenuCategoryResponse>;

public class AddMenuCategoryCommandHandler(
    IAppDbContext dbContext,
    ICurrentUserService currentUserService)
    : IRequestHandler<AddMenuCategoryCommand, MenuCategoryResponse>
{
    public async Task<MenuCategoryResponse> Handle(
        AddMenuCategoryCommand request,
        CancellationToken cancellationToken)
    {
        var userId = currentUserService.UserId
            ?? throw new UnauthorizedAccessException("Kullanıcı oturumu bulunamadı.");

        var restaurant = await dbContext.Restaurants
            .Include(r => r.Categories)
            .FirstOrDefaultAsync(r => r.Id == request.RestaurantId, cancellationToken)
            ?? throw new KeyNotFoundException("Restoran bulunamadı.");

        if (restaurant.OwnerId != userId)
            throw new UnauthorizedAccessException("Bu restorana kategori ekleme yetkiniz yok.");

        var category = restaurant.AddCategory(request.Name, request.DisplayOrder);
        dbContext.MenuCategories.Add(category);
        await dbContext.SaveChangesAsync(cancellationToken);

        return new MenuCategoryResponse(category.Id, category.Name, category.DisplayOrder, []);
    }
}