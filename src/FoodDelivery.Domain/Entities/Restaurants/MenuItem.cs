using FoodDelivery.Domain.Common;

namespace FoodDelivery.Domain.Entities.Restaurants;

public class MenuItem : BaseEntity
{
    public Guid MenuCategoryId { get; private set; }
    public string Name { get; private set; } = string.Empty;
    public string Description { get; private set; } = string.Empty;
    public decimal Price { get; private set; }
    public string? ImageUrl { get; private set; }
    public bool IsAvailable { get; private set; }
    public int PreparationMinutes { get; private set; }

    public MenuCategory MenuCategory { get; private set; } = null!;

    private MenuItem() { }

    internal static MenuItem Create(
        Guid menuCategoryId,
        string name,
        string description,
        decimal price,
        string? imageUrl,
        int preparationMinutes)
    {
        if (string.IsNullOrWhiteSpace(name))
            throw new ArgumentException("Ürün adı boş olamaz.", nameof(name));

        if (price < 0)
            throw new ArgumentException("Ürün fiyatı negatif olamaz.", nameof(price));

        return new MenuItem
        {
            Id = Guid.CreateVersion7(),
            MenuCategoryId = menuCategoryId,
            Name = name.Trim(),
            Description = description?.Trim() ?? string.Empty,
            Price = price,
            ImageUrl = imageUrl?.Trim(),
            IsAvailable = true,
            PreparationMinutes = preparationMinutes > 0 ? preparationMinutes : 15
        };
    }

    public void Update(string name, string description, decimal price, string? imageUrl, int preparationMinutes, bool isAvailable)
    {
        if (string.IsNullOrWhiteSpace(name))
            throw new ArgumentException("Ürün adı boş olamaz.", nameof(name));

        if (price < 0)
            throw new ArgumentException("Ürün fiyatı negatif olamaz.", nameof(price));

        Name = name.Trim();
        Description = description?.Trim() ?? string.Empty;
        Price = price;
        ImageUrl = imageUrl?.Trim();
        PreparationMinutes = preparationMinutes > 0 ? preparationMinutes : 15;
        IsAvailable = isAvailable;
    }

    public void SetAvailability(bool isAvailable) => IsAvailable = isAvailable;
}