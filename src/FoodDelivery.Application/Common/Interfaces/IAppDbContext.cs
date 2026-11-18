using FoodDelivery.Domain.Entities.Identity;
using FoodDelivery.Domain.Entities.Restaurants;
using Microsoft.EntityFrameworkCore;

namespace FoodDelivery.Application.Common.Interfaces;

public interface IAppDbContext
{
    DbSet<RefreshToken> RefreshTokens { get; }
    DbSet<UserAddress> UserAddresses { get; }

    DbSet<Restaurant> Restaurants { get; }
    DbSet<MenuCategory> MenuCategories { get; }
    DbSet<MenuItem> MenuItems { get; }

    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
}