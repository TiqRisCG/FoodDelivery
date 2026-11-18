using FoodDelivery.Domain.Entities.Identity;
using FoodDelivery.Domain.Entities.Orders;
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

    DbSet<Cart> Carts { get; }
    DbSet<CartItem> CartItems { get; }
    DbSet<Order> Orders { get; }
    DbSet<OrderItem> OrderItems { get; }

    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
}