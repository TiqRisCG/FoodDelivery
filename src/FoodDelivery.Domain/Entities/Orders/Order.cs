using FoodDelivery.Domain.Common;
using FoodDelivery.Domain.Enums;

namespace FoodDelivery.Domain.Entities.Orders;

public class Order : BaseEntity
{
    private readonly List<OrderItem> _items = [];

    public string OrderNumber { get; private set; } = string.Empty;
    public Guid CustomerId { get; private set; }
    public Guid RestaurantId { get; private set; }
    public string RestaurantName { get; private set; } = string.Empty;

    // Teslimat adresi anlık görüntüsü (Kullanıcı adresi sonradan silse/değiştirse bile korunur)
    public string DeliveryTitle { get; private set; } = string.Empty;
    public string DeliveryCity { get; private set; } = string.Empty;
    public string DeliveryDistrict { get; private set; } = string.Empty;
    public string DeliveryFullAddress { get; private set; } = string.Empty;

    public string? CustomerNote { get; private set; }
    public decimal SubTotal { get; private set; }
    public decimal DeliveryFee { get; private set; }
    public decimal TotalAmount { get; private set; }
    public OrderStatus Status { get; private set; }
    public DateTime? DeliveredAtUtc { get; private set; }

    public IReadOnlyCollection<OrderItem> Items => _items.AsReadOnly();

    private Order() { }

    public static Order Create(
        Guid customerId,
        Guid restaurantId,
        string restaurantName,
        string deliveryTitle,
        string deliveryCity,
        string deliveryDistrict,
        string deliveryFullAddress,
        decimal deliveryFee,
        string? customerNote,
        IEnumerable<(Guid MenuItemId, string Name, decimal UnitPrice, int Quantity)> items)
    {
        var itemList = items.ToList();
        if (itemList.Count == 0)
            throw new InvalidOperationException("Boş sepet ile sipariş oluşturulamaz.");

        var subTotal = itemList.Sum(i => i.UnitPrice * i.Quantity);

        var order = new Order
        {
            Id = Guid.CreateVersion7(),
            OrderNumber = $"FD-{DateTime.UtcNow:yyyyMMdd}-{Random.Shared.Next(1000, 9999)}",
            CustomerId = customerId,
            RestaurantId = restaurantId,
            RestaurantName = restaurantName,
            DeliveryTitle = deliveryTitle,
            DeliveryCity = deliveryCity,
            DeliveryDistrict = deliveryDistrict,
            DeliveryFullAddress = deliveryFullAddress,
            CustomerNote = customerNote?.Trim(),
            SubTotal = subTotal,
            DeliveryFee = deliveryFee,
            TotalAmount = subTotal + deliveryFee,
            Status = OrderStatus.Pending
        };

        foreach (var item in itemList)
        {
            order._items.Add(OrderItem.Create(order.Id, item.MenuItemId, item.Name, item.UnitPrice, item.Quantity));
        }

        return order;
    }

    public void UpdateStatus(OrderStatus newStatus)
    {
        if (Status is OrderStatus.Delivered or OrderStatus.Cancelled)
            throw new InvalidOperationException("Teslim edilmiş veya iptal edilmiş bir siparişin durumu değiştirilemez.");

        if (newStatus == OrderStatus.Delivered)
            DeliveredAtUtc = DateTime.UtcNow;

        Status = newStatus;
    }
}