using System.Security.Cryptography;
using System.Text.Json;

namespace FoodDelivery.Api.Services;

public record RestaurantIntegrationInfo(
    string ApiKey,
    Guid RestaurantId,
    string OwnerId,
    string RestaurantName
);

public static class IntegrationKeyStore
{
    private static readonly object SyncLock = new();
    private static readonly string FilePath = Path.Combine(
        AppContext.BaseDirectory,
        "App_Data",
        "restaurant-integration-keys.json"
    );

    public static RestaurantIntegrationInfo GetOrCreateForRestaurant(Guid restaurantId, string ownerId, string restaurantName, bool regenerate = false)
    {
        lock (SyncLock)
        {
            var list = LoadAllInternal();
            var existing = list.FirstOrDefault(x => x.RestaurantId == restaurantId);

            if (existing is not null && !regenerate)
                return existing;

            if (existing is not null)
                list.Remove(existing);

            var newKey = "fd_live_" + Convert.ToHexString(RandomNumberGenerator.GetBytes(16)).ToLowerInvariant();
            var created = new RestaurantIntegrationInfo(newKey, restaurantId, ownerId, restaurantName);
            list.Add(created);
            SaveAllInternal(list);
            return created;
        }
    }

    public static RestaurantIntegrationInfo? FindByApiKey(string? apiKey)
    {
        if (string.IsNullOrWhiteSpace(apiKey)) return null;
        lock (SyncLock)
        {
            return LoadAllInternal().FirstOrDefault(x =>
                string.Equals(x.ApiKey, apiKey.Trim(), StringComparison.Ordinal));
        }
    }

    private static List<RestaurantIntegrationInfo> LoadAllInternal()
    {
        try
        {
            if (!File.Exists(FilePath)) return [];
            var json = File.ReadAllText(FilePath);
            return JsonSerializer.Deserialize<List<RestaurantIntegrationInfo>>(json) ?? [];
        }
        catch
        {
            return [];
        }
    }

    private static void SaveAllInternal(List<RestaurantIntegrationInfo> list)
    {
        var dir = Path.GetDirectoryName(FilePath);
        if (!string.IsNullOrWhiteSpace(dir) && !Directory.Exists(dir))
            Directory.CreateDirectory(dir);

        var json = JsonSerializer.Serialize(list, new JsonSerializerOptions { WriteIndented = true });
        File.WriteAllText(FilePath, json);
    }
}
