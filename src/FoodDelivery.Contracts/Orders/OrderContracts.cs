namespace FoodDelivery.Contracts.Orders;

public record AddToCartRequest(
    Guid MenuItemId,
    int Quantity);

public record UpdateCartItemRequest(
    int Quantity);

public record CartItemResponse(
    Guid Id,
    Guid MenuItemId,
    string MenuItemName,
    decimal UnitPrice,
    int Quantity,
    decimal TotalPrice);

public record CartResponse(
    Guid? CartId,
    Guid? RestaurantId,
    string? RestaurantName,
    decimal SubTotal,
    decimal DeliveryFee,
    decimal MinOrderAmount,
    bool IsMinOrderReached,
    List<CartItemResponse> Items);

public record PlaceOrderRequest(
    Guid AddressId,
    string? CustomerNote);

public record UpdateOrderStatusRequest(
    string Status);

public record OrderItemResponse(
    Guid Id,
    Guid MenuItemId,
    string MenuItemName,
    decimal UnitPrice,
    int Quantity,
    decimal TotalPrice);

public record OrderResponse(
    Guid Id,
    string OrderNumber,
    Guid RestaurantId,
    string RestaurantName,
    string DeliveryTitle,
    string DeliveryCity,
    string DeliveryDistrict,
    string DeliveryFullAddress,
    string? CustomerNote,
    decimal SubTotal,
    decimal DeliveryFee,
    decimal TotalAmount,
    string Status,
    DateTime CreatedAtUtc,
    DateTime? DeliveredAtUtc,
    List<OrderItemResponse> Items,
    string? ReceiptImageUrl = null,
    string? ServiceRegion = null);