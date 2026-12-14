using FoodDelivery.Domain.Entities.Identity;
using FoodDelivery.Domain.Entities.Orders;
using FoodDelivery.Domain.Entities.Restaurants;
using FoodDelivery.Infrastructure.Identity;
using FoodDelivery.Application.Common.Interfaces;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using System.Reflection;
using FoodDelivery.Domain.Entities.Payments;
using FoodDelivery.Domain.Entities.Reviews;

namespace FoodDelivery.Infrastructure.Persistence;

public class AppDbContext(DbContextOptions<AppDbContext> options)
    : IdentityDbContext<AppUser, AppRole, Guid>(options), IAppDbContext
{
    public DbSet<UserAddress> UserAddresses => Set<UserAddress>();
    public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();

    public DbSet<Restaurant> Restaurants => Set<Restaurant>();
    public DbSet<MenuCategory> MenuCategories => Set<MenuCategory>();
    public DbSet<MenuItem> MenuItems => Set<MenuItem>();

    public DbSet<Cart> Carts => Set<Cart>();
    public DbSet<CartItem> CartItems => Set<CartItem>();
    public DbSet<Order> Orders => Set<Order>();
    public DbSet<OrderItem> OrderItems => Set<OrderItem>();

    public DbSet<Payment> Payments => Set<Payment>();
    public DbSet<Review> Reviews => Set<Review>();

    public async Task<string?> GetUserServiceRegionAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        return await Users
            .AsNoTracking()
            .Where(u => u.Id == userId)
            .Select(u => u.ServiceRegion)
            .FirstOrDefaultAsync(cancellationToken);
    }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);
        modelBuilder.ApplyConfigurationsFromAssembly(Assembly.GetExecutingAssembly());
    }
}