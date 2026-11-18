using FoodDelivery.Domain.Entities.Restaurants;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace FoodDelivery.Infrastructure.Persistence.Configurations;

public class MenuItemConfiguration : IEntityTypeConfiguration<MenuItem>
{
    public void Configure(EntityTypeBuilder<MenuItem> builder)
    {
        builder.ToTable("MenuItems");

        builder.HasKey(i => i.Id);

        builder.Property(i => i.Name)
            .IsRequired()
            .HasMaxLength(150);

        builder.Property(i => i.Description)
            .HasMaxLength(500);

        builder.Property(i => i.Price)
            .HasPrecision(10, 2);

        builder.Property(i => i.ImageUrl)
            .HasMaxLength(500);

        builder.HasIndex(i => new { i.MenuCategoryId, i.IsAvailable });
    }
}