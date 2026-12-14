using FoodDelivery.Domain.Enums;
using FoodDelivery.Infrastructure.Identity;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;

namespace FoodDelivery.Api.Controllers;

public record CreateCourierByOwnerRequest(
    string FullName,
    string Email,
    string Password
);

[ApiController]
[Route("api/owner/couriers")]
[Authorize(Roles = UserRoleNames.RestaurantOwner)]
public class OwnerCouriersController(UserManager<AppUser> userManager) : ControllerBase
{
    private static string BuildOwnerTag(Guid ownerId) => $"OWNER:{ownerId}";

    private async Task<AppUser?> GetCurrentOwnerAsync()
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (string.IsNullOrWhiteSpace(userId)) return null;
        return await userManager.FindByIdAsync(userId);
    }

    [HttpGet]
    public async Task<IActionResult> GetMyShopCouriers()
    {
        var owner = await GetCurrentOwnerAsync();
        if (owner is null)
            return Unauthorized(new { error = "Oturum bulunamadı." });

        var ownerTag = BuildOwnerTag(owner.Id);

        var shopUsers = await userManager.Users
            .Where(u => u.ServiceRegion == ownerTag)
            .OrderByDescending(u => u.CreatedAtUtc)
            .ToListAsync();

        var result = new List<object>();
        foreach (var user in shopUsers)
        {
            var roles = await userManager.GetRolesAsync(user);
            if (!roles.Contains(UserRoleNames.Courier)) continue;

            result.Add(new
            {
                user.Id,
                user.FullName,
                user.Email,
                ServiceRegion = "Dükkana Özel Kurye",
                user.IsActive,
                user.CreatedAtUtc
            });
        }

        return Ok(result);
    }

    [HttpPost]
    public async Task<IActionResult> CreateCourier([FromBody] CreateCourierByOwnerRequest request)
    {
        var owner = await GetCurrentOwnerAsync();
        if (owner is null)
            return Unauthorized(new { error = "Oturum bulunamadı." });

        if (string.IsNullOrWhiteSpace(request.FullName) ||
            string.IsNullOrWhiteSpace(request.Email) ||
            string.IsNullOrWhiteSpace(request.Password))
        {
            return BadRequest(new { error = "Ad soyad, e-posta ve şifre zorunludur." });
        }

        var existing = await userManager.FindByEmailAsync(request.Email.Trim());
        if (existing is not null)
        {
            return BadRequest(new { error = "Bu e-posta adresi zaten sistemde kayıtlı. Kurye için farklı bir e-posta girin." });
        }

        var courier = new AppUser
        {
            UserName = request.Email.Trim(),
            Email = request.Email.Trim(),
            FullName = request.FullName.Trim(),
            ServiceRegion = BuildOwnerTag(owner.Id),
            EmailConfirmed = true,
            IsActive = true
        };

        var createResult = await userManager.CreateAsync(courier, request.Password);
        if (!createResult.Succeeded)
        {
            var errors = string.Join(", ", createResult.Errors.Select(e => e.Description));
            return BadRequest(new { error = errors });
        }

        await userManager.AddToRoleAsync(courier, UserRoleNames.Courier);

        return Ok(new
        {
            message = $"{courier.FullName} dükkana özel kurye olarak oluşturuldu ve aktif edildi."
        });
    }

    [HttpPut("{id:guid}/toggle-status")]
    public async Task<IActionResult> ToggleCourierStatus(Guid id)
    {
        var owner = await GetCurrentOwnerAsync();
        if (owner is null)
            return Unauthorized(new { error = "Yetkisiz işlem." });

        var ownerTag = BuildOwnerTag(owner.Id);
        var courier = await userManager.FindByIdAsync(id.ToString());
        if (courier is null || courier.ServiceRegion != ownerTag)
            return NotFound(new { error = "Kurye bulunamadı veya dükkanınıza ait değil." });

        var roles = await userManager.GetRolesAsync(courier);
        if (!roles.Contains(UserRoleNames.Courier))
            return BadRequest(new { error = "Yalnızca kurye hesapları üzerinde işlem yapılabilir." });

        courier.IsActive = !courier.IsActive;
        await userManager.UpdateAsync(courier);

        var statusText = courier.IsActive ? "aktif edildi" : "pasife alındı";
        return Ok(new { message = $"{courier.FullName} kurye hesabı {statusText}." });
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> DeleteCourier(Guid id)
    {
        var owner = await GetCurrentOwnerAsync();
        if (owner is null)
            return Unauthorized(new { error = "Yetkisiz işlem." });

        var ownerTag = BuildOwnerTag(owner.Id);
        var courier = await userManager.FindByIdAsync(id.ToString());
        if (courier is null || courier.ServiceRegion != ownerTag)
            return NotFound(new { error = "Kurye bulunamadı veya dükkanınıza ait değil." });

        var roles = await userManager.GetRolesAsync(courier);
        if (!roles.Contains(UserRoleNames.Courier))
            return BadRequest(new { error = "Yalnızca kurye hesapları silinebilir." });

        await userManager.DeleteAsync(courier);
        return Ok(new { message = $"{courier.FullName} kurye hesabı silindi." });
    }
}
