using System.Text.Json;

namespace FoodDelivery.Api.Services;

public record RegistrationSettingsDto(
    bool AllowCustomerRegistration,
    bool AllowCourierRegistration
);

public static class RegistrationSettingsStore
{
    private static readonly object SyncLock = new();
    private static readonly string FilePath = Path.Combine(
        AppContext.BaseDirectory,
        "App_Data",
        "registration-settings.json"
    );

    public static RegistrationSettingsDto Get()
    {
        lock (SyncLock)
        {
            try
            {
                if (!File.Exists(FilePath))
                {
                    var defaults = new RegistrationSettingsDto(
                        AllowCustomerRegistration: false,
                        AllowCourierRegistration: false
                    );
                    SaveInternal(defaults);
                    return defaults;
                }

                var json = File.ReadAllText(FilePath);
                return JsonSerializer.Deserialize<RegistrationSettingsDto>(json)
                       ?? new RegistrationSettingsDto(false, false);
            }
            catch
            {
                return new RegistrationSettingsDto(false, false);
            }
        }
    }

    public static RegistrationSettingsDto Save(RegistrationSettingsDto settings)
    {
        lock (SyncLock)
        {
            SaveInternal(settings);
            return settings;
        }
    }

    private static void SaveInternal(RegistrationSettingsDto settings)
    {
        var dir = Path.GetDirectoryName(FilePath);
        if (!string.IsNullOrWhiteSpace(dir) && !Directory.Exists(dir))
        {
            Directory.CreateDirectory(dir);
        }

        var json = JsonSerializer.Serialize(settings, new JsonSerializerOptions { WriteIndented = true });
        File.WriteAllText(FilePath, json);
    }
}
