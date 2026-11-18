using FoodDelivery.Domain.Entities.Orders;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace FoodDelivery.Infrastructure.Persistence.Configurations;

public class OrderConfiguration : IEntityTypeConfiguration<Order>
{
    public void Configure(EntityTypeBuilder<Order> builder)
    {
        builder.ToTable("Orders");

        builder.HasKey(o => o.Id);

        builder.Property(o => o.OrderNumber)
            .IsRequired()
            .HasMaxLength(30);

        builder.HasIndex(o => o.OrderNumber).IsUnique();
        builder.HasIndex(o => new { o.CustomerId, o.Status });
        builder.HasIndex(o => new { o.RestaurantId, o.Status });

        builder.Property(o => o.RestaurantName)
            .IsRequired()
            .HasMaxLength(150);

        builder.Property(o => o.DeliveryTitle)
            .IsRequired()
            .HasMaxLength(100);

        builder.Property(o => o.DeliveryCity)
            .IsRequired()
            .HasMaxLength(100);

        builder.Property(o => o.DeliveryDistrict)
            .IsRequired()
            .HasMaxLength(100);

        builder.Property(o => o.DeliveryFullAddress)
            .IsRequired()
            .HasMaxLength(500);

        builder.Property(o => o.CustomerNote)
            .HasMaxLength(500);

        builder.Property(o => o.SubTotal).HasPrecision(10, 2);
        builder.Property(o => o.DeliveryFee).HasPrecision(10, 2);
        builder.Property(o => o.TotalAmount).HasPrecision(10, 2);

        builder.Property(o => o.Status)
            .HasConversion<string>()
            .HasMaxLength(30);

        builder.HasMany(o => o.Items)
            .WithOne(i => i.Order)
            .HasForeignKey(i => i.OrderId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Navigation(o => o.Items)
            .UsePropertyAccessMode(PropertyAccessMode.Field);
    }
}
