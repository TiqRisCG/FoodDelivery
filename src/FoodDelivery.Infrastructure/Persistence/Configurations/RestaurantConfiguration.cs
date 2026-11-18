using FoodDelivery.Domain.Entities.Restaurants;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace FoodDelivery.Infrastructure.Persistence.Configurations;

public class RestaurantConfiguration : IEntityTypeConfiguration<Restaurant>
{
    public void Configure(EntityTypeBuilder<Restaurant> builder)
    {
        builder.ToTable("Restaurants");

        builder.HasKey(r => r.Id);

        builder.Property(r => r.Name)
            .IsRequired()
            .HasMaxLength(150);

        builder.Property(r => r.Description)
            .HasMaxLength(500);

        builder.Property(r => r.PhoneNumber)
            .IsRequired()
            .HasMaxLength(20);

        builder.Property(r => r.City)
            .IsRequired()
            .HasMaxLength(100);

        builder.Property(r => r.District)
            .IsRequired()
            .HasMaxLength(100);

        builder.Property(r => r.FullAddress)
            .IsRequired()
            .HasMaxLength(500);

        builder.Property(r => r.MinOrderAmount)
            .HasPrecision(10, 2);

        builder.Property(r => r.DeliveryFee)
            .HasPrecision(10, 2);

        builder.HasIndex(r => new { r.City, r.District, r.IsActive });
        builder.HasIndex(r => r.OwnerId);

        builder.HasMany(r => r.Categories)
            .WithOne(c => c.Restaurant)
            .HasForeignKey(c => c.RestaurantId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Navigation(r => r.Categories)
            .UsePropertyAccessMode(PropertyAccessMode.Field);
    }
}