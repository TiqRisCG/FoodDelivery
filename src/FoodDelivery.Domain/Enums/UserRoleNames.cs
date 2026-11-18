namespace FoodDelivery.Domain.Enums;

public static class UserRoleNames
{
    public const string Admin = "Admin";
    public const string Customer = "Customer";
    public const string RestaurantOwner = "RestaurantOwner";
    public const string Courier = "Courier";

    public static readonly string[] All = [Admin, Customer, RestaurantOwner, Courier];
}
