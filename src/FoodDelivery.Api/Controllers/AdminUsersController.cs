using FoodDelivery.Domain.Enums;
using FoodDelivery.Infrastructure.Identity;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;

namespace FoodDelivery.Api.Controllers;

public record CreateUserByAdminRequest(
    string FullName,
    string Email,
    string Password,
    string Role,
    string? ServiceRegion = null
);

public record UpdateUserRegionRequest(string? ServiceRegion);

[ApiController]
[Route("api/admin/users")]
[Authorize(Roles = UserRoleNames.Admin)]
public class AdminUsersController(UserManager<AppUser> userManager) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetAllUsers()
    {
        var users = await userManager.Users
            .OrderByDescending(u => u.CreatedAtUtc)
            .ToListAsync();

        var result = new List<object>();
        foreach (var user in users)
        {
            var roles = await userManager.GetRolesAsync(user);
            var role = roles.FirstOrDefault() ?? "Customer";

            if (role == UserRoleNames.Admin) continue;

            result.Add(new
            {
                user.Id,
                user.FullName,
                user.Email,
                Role = role,
                user.ServiceRegion,
                user.IsActive,
                user.CreatedAtUtc
            });
        }

        return Ok(result);
    }

    [HttpPost]
    public async Task<IActionResult> CreateUser([FromBody] CreateUserByAdminRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.FullName) ||
            string.IsNullOrWhiteSpace(request.Email) ||
            string.IsNullOrWhiteSpace(request.Password))
        {
            return BadRequest(new { error = "Ad soyad, e-posta ve şifre zorunludur." });
        }

        var allowedRoles = new[] { UserRoleNames.RestaurantOwner, UserRoleNames.Courier, UserRoleNames.Customer };
        if (!allowedRoles.Contains(request.Role))
        {
            return BadRequest(new { error = "Geçersiz rol seçimi." });
        }

        if ((request.Role == UserRoleNames.Courier || request.Role == UserRoleNames.RestaurantOwner) &&
            string.IsNullOrWhiteSpace(request.ServiceRegion))
        {
            return BadRequest(new { error = "Kurye ve Restoran hesapları için hizmet bölgesi seçilmelidir." });
        }

        var existing = await userManager.FindByEmailAsync(request.Email.Trim());
        if (existing is not null)
        {
            return BadRequest(new { error = "Bu e-posta adresi zaten sistemde kayıtlı." });
        }

        var user = new AppUser
        {
            UserName = request.Email.Trim(),
            Email = request.Email.Trim(),
            FullName = request.FullName.Trim(),
            ServiceRegion = string.IsNullOrWhiteSpace(request.ServiceRegion) ? null : request.ServiceRegion.Trim(),
            EmailConfirmed = true,
            IsActive = true
        };

        var createResult = await userManager.CreateAsync(user, request.Password);
        if (!createResult.Succeeded)
        {
            var errors = string.Join(", ", createResult.Errors.Select(e => e.Description));
            return BadRequest(new { error = errors });
        }

        await userManager.AddToRoleAsync(user, request.Role);

        return Ok(new { message = $"{user.FullName} hesabı oluşturuldu ve aktif edildi." });
    }

    [HttpPut("{id:guid}/region")]
    public async Task<IActionResult> UpdateUserRegion(Guid id, [FromBody] UpdateUserRegionRequest request)
    {
        var user = await userManager.FindByIdAsync(id.ToString());
        if (user is null)
            return NotFound(new { error = "Kullanıcı bulunamadı." });

        user.ServiceRegion = string.IsNullOrWhiteSpace(request.ServiceRegion) ? null : request.ServiceRegion.Trim();
        await userManager.UpdateAsync(user);

        return Ok(new { message = $"{user.FullName} hizmet bölgesi güncellendi: {user.ServiceRegion ?? "Tanımsız"}" });
    }

    [HttpPut("{id:guid}/approve")]
    public async Task<IActionResult> ApproveUser(Guid id)
    {
        var user = await userManager.FindByIdAsync(id.ToString());
        if (user is null)
            return NotFound(new { error = "Kullanıcı bulunamadı." });

        user.IsActive = true;
        await userManager.UpdateAsync(user);

        return Ok(new { message = $"{user.FullName} hesabı onaylandı." });
    }

    [HttpPut("{id:guid}/toggle-status")]
    public async Task<IActionResult> ToggleUserStatus(Guid id)
    {
        var currentUserId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (currentUserId == id.ToString())
            return BadRequest(new { error = "Kendi yönetici hesabınızı pasife alamazsınız." });

        var user = await userManager.FindByIdAsync(id.ToString());
        if (user is null)
            return NotFound(new { error = "Kullanıcı bulunamadı." });

        user.IsActive = !user.IsActive;
        await userManager.UpdateAsync(user);

        var statusText = user.IsActive ? "aktif edildi" : "pasife alındı";
        return Ok(new { message = $"{user.FullName} hesabı {statusText}." });
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> DeleteUser(Guid id)
    {
        var currentUserId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (currentUserId == id.ToString())
            return BadRequest(new { error = "Kendi yönetici hesabınızı silemezsiniz." });

        var user = await userManager.FindByIdAsync(id.ToString());
        if (user is null)
            return NotFound(new { error = "Kullanıcı bulunamadı." });

        await userManager.DeleteAsync(user);
        return Ok(new { message = $"{user.FullName} hesabı kalıcı olarak silindi." });
    }
}