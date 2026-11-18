using FoodDelivery.Domain.Entities.Orders;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace FoodDelivery.Infrastructure.Persistence.Configurations;

public class OrderItemConfiguration : IEntityTypeConfiguration<OrderItem>
{
    public void Configure(EntityTypeBuilder<OrderItem> builder)
    {
        builder.ToTable("OrderItems");

        builder.HasKey(i => i.Id);

        builder.Property(i => i.MenuItemName)
            .IsRequired()
            .HasMaxLength(150);

        builder.Property(i => i.UnitPrice)
            .HasPrecision(10, 2);

        builder.Ignore(i => i.TotalPrice);
    }
}