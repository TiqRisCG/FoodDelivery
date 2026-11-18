using FoodDelivery.Domain.Entities.Identity;
using Microsoft.EntityFrameworkCore;

namespace FoodDelivery.Application.Common.Interfaces;

public interface IAppDbContext
{
    DbSet<RefreshToken> RefreshTokens { get; }
    DbSet<UserAddress> UserAddresses { get; }
    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
}