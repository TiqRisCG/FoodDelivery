using FoodDelivery.Domain.Common;

namespace FoodDelivery.Domain.Entities.Orders;

public class OrderItem : BaseEntity
{
    public Guid OrderId { get; private set; }
    public Guid MenuItemId { get; private set; }
    public string MenuItemName { get; private set; } = string.Empty;
    public decimal UnitPrice { get; private set; }
    public int Quantity { get; private set; }
    public decimal TotalPrice => UnitPrice * Quantity;

    public Order Order { get; private set; } = null!;

    private OrderItem() { }

    internal static OrderItem Create(Guid orderId, Guid menuItemId, string menuItemName, decimal unitPrice, int quantity)
    {
        return new OrderItem
        {
            Id = Guid.CreateVersion7(),
            OrderId = orderId,
            MenuItemId = menuItemId,
            MenuItemName = menuItemName,
            UnitPrice = unitPrice,
            Quantity = quantity
        };
    }
}