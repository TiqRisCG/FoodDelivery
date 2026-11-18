using FoodDelivery.Domain.Common;

namespace FoodDelivery.Domain.Entities.Restaurants;

public class MenuCategory : BaseEntity
{
    private readonly List<MenuItem> _items = [];

    public Guid RestaurantId { get; private set; }
    public string Name { get; private set; } = string.Empty;
    public int DisplayOrder { get; private set; }

    public Restaurant Restaurant { get; private set; } = null!;
    public IReadOnlyCollection<MenuItem> Items => _items.AsReadOnly();

    private MenuCategory() { }

    internal static MenuCategory Create(Guid restaurantId, string name, int displayOrder)
    {
        if (string.IsNullOrWhiteSpace(name))
            throw new ArgumentException("Kategori adı boş olamaz.", nameof(name));

        return new MenuCategory
        {
            Id = Guid.CreateVersion7(),
            RestaurantId = restaurantId,
            Name = name.Trim(),
            DisplayOrder = displayOrder
        };
    }

    public void Update(string name, int displayOrder)
    {
        if (string.IsNullOrWhiteSpace(name))
            throw new ArgumentException("Kategori adı boş olamaz.", nameof(name));

        Name = name.Trim();
        DisplayOrder = displayOrder;
    }

    public MenuItem AddItem(string name, string description, decimal price, string? imageUrl = null, int preparationMinutes = 15)
    {
        var item = MenuItem.Create(Id, name, description, price, imageUrl, preparationMinutes);
        _items.Add(item);
        return item;
    }
}