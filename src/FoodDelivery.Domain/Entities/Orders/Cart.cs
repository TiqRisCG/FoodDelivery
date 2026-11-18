using FoodDelivery.Domain.Common;

namespace FoodDelivery.Domain.Entities.Orders;

public class Cart : BaseEntity
{
    private readonly List<CartItem> _items = [];

    public Guid CustomerId { get; private set; }
    public Guid RestaurantId { get; private set; }

    public IReadOnlyCollection<CartItem> Items => _items.AsReadOnly();
    public decimal SubTotal => _items.Sum(i => i.UnitPrice * i.Quantity);

    private Cart() { }

    public static Cart Create(Guid customerId, Guid restaurantId)
    {
        if (customerId == Guid.Empty)
            throw new ArgumentException("Müşteri kimliği geçersiz.", nameof(customerId));

        if (restaurantId == Guid.Empty)
            throw new ArgumentException("Restoran kimliği geçersiz.", nameof(restaurantId));

        return new Cart
        {
            Id = Guid.CreateVersion7(),
            CustomerId = customerId,
            RestaurantId = restaurantId
        };
    }

    public CartItem AddOrUpdateItem(Guid menuItemId, string menuItemName, decimal unitPrice, int quantity)
    {
        if (quantity <= 0)
            throw new ArgumentException("Ürün adedi en az 1 olmalıdır.", nameof(quantity));

        var existingItem = _items.FirstOrDefault(i => i.MenuItemId == menuItemId);
        if (existingItem is not null)
        {
            existingItem.UpdateQuantity(existingItem.Quantity + quantity, unitPrice);
            return existingItem;
        }

        var newItem = CartItem.Create(Id, menuItemId, menuItemName, unitPrice, quantity);
        _items.Add(newItem);
        return newItem;
    }

    public void UpdateItemQuantity(Guid menuItemId, int quantity)
    {
        var existingItem = _items.FirstOrDefault(i => i.MenuItemId == menuItemId)
            ?? throw new KeyNotFoundException("Sepette bu ürün bulunamadı.");

        if (quantity <= 0)
        {
            _items.Remove(existingItem);
            return;
        }

        existingItem.UpdateQuantity(quantity, existingItem.UnitPrice);
    }

    public void Clear() => _items.Clear();
}