using FoodDelivery.Domain.Common;

namespace FoodDelivery.Domain.Entities.Orders;

public class CartItem : BaseEntity
{
    public Guid CartId { get; private set; }
    public Guid MenuItemId { get; private set; }
    public string MenuItemName { get; private set; } = string.Empty;
    public decimal UnitPrice { get; private set; }
    public int Quantity { get; private set; }

    public Cart Cart { get; private set; } = null!;

    private CartItem() { }

    internal static CartItem Create(Guid cartId, Guid menuItemId, string menuItemName, decimal unitPrice, int quantity)
    {
        return new CartItem
        {
            Id = Guid.CreateVersion7(),
            CartId = cartId,
            MenuItemId = menuItemId,
            MenuItemName = menuItemName,
            UnitPrice = unitPrice,
            Quantity = quantity
        };
    }

    internal void UpdateQuantity(int quantity, decimal latestUnitPrice)
    {
        Quantity = quantity;
        UnitPrice = latestUnitPrice;
    }
}