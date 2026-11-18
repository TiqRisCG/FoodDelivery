using FoodDelivery.Domain.Entities.Reviews;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace FoodDelivery.Infrastructure.Persistence.Configurations;

public class ReviewConfiguration : IEntityTypeConfiguration<Review>
{
    public void Configure(EntityTypeBuilder<Review> builder)
    {
        builder.ToTable("Reviews");

        builder.HasKey(r => r.Id);

        builder.Property(r => r.Rating)
            .IsRequired();

        builder.Property(r => r.Comment)
            .HasMaxLength(1000);

        // Her sipariş yalnızca bir kez değerlendirilebilir
        builder.HasIndex(r => r.OrderId)
            .IsUnique();

        builder.HasIndex(r => new { r.RestaurantId, r.CreatedAtUtc });
    }
}