using FoodDelivery.Domain.Entities.Identity;
using FoodDelivery.Domain.Entities.Orders;
using FoodDelivery.Domain.Entities.Restaurants;
using Microsoft.EntityFrameworkCore;
using FoodDelivery.Domain.Entities.Payments;
using FoodDelivery.Domain.Entities.Reviews;

namespace FoodDelivery.Application.Common.Interfaces;

public interface IAppDbContext
{
    DbSet<RefreshToken> RefreshTokens { get; }
    DbSet<UserAddress> UserAddresses { get; }

    DbSet<Restaurant> Restaurants { get; }
    DbSet<MenuCategory> MenuCategories { get; }
    DbSet<MenuItem> MenuItems { get; }

    DbSet<Payment> Payments { get; }

    DbSet<Review> Reviews { get; }

    DbSet<Cart> Carts { get; }
    DbSet<CartItem> CartItems { get; }
    DbSet<Order> Orders { get; }
    DbSet<OrderItem> OrderItems { get; }

    Task<string?> GetUserServiceRegionAsync(Guid userId, CancellationToken cancellationToken = default);
    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
}