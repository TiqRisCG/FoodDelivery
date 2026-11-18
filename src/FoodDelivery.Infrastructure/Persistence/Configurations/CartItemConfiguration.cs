using FoodDelivery.Domain.Entities.Orders;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace FoodDelivery.Infrastructure.Persistence.Configurations;

public class CartItemConfiguration : IEntityTypeConfiguration<CartItem>
{
    public void Configure(EntityTypeBuilder<CartItem> builder)
    {
        builder.ToTable("CartItems");

        builder.HasKey(i => i.Id);

        builder.Property(i => i.MenuItemName)
            .IsRequired()
            .HasMaxLength(150);

        builder.Property(i => i.UnitPrice)
            .HasPrecision(10, 2);

        builder.HasIndex(i => new { i.CartId, i.MenuItemId }).IsUnique();
    }
}