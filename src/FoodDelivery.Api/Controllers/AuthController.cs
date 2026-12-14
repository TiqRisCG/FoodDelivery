using FoodDelivery.Api.Services;
using FoodDelivery.Application.Features.Identity.Login;
using FoodDelivery.Application.Features.Identity.RefreshToken;
using FoodDelivery.Application.Features.Identity.Register;
using FoodDelivery.Contracts.Identity;
using FoodDelivery.Domain.Enums;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;

namespace FoodDelivery.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AuthController(ISender sender) : ControllerBase
{
    [AllowAnonymous]
    [HttpGet("registration-settings")]
    public IActionResult GetRegistrationSettings()
    {
        return Ok(RegistrationSettingsStore.Get());
    }

    [Authorize(Roles = UserRoleNames.Admin)]
    [HttpPut("registration-settings")]
    public IActionResult UpdateRegistrationSettings([FromBody] RegistrationSettingsDto request)
    {
        var updated = RegistrationSettingsStore.Save(request);
        return Ok(updated);
    }

    [HttpPost("register")]
    public async Task<IActionResult> Register([FromBody] RegisterRequest request, CancellationToken cancellationToken)
    {
        var settings = RegistrationSettingsStore.Get();
        var requestedRole = string.IsNullOrWhiteSpace(request.Role) ? UserRoleNames.Customer : request.Role.Trim();

        if (requestedRole == UserRoleNames.Customer && !settings.AllowCustomerRegistration)
        {
            return BadRequest(new { error = "Müşteri kaydı şu anda yönetici tarafından kapatılmıştır." });
        }

        if (requestedRole == UserRoleNames.Courier && !settings.AllowCourierRegistration)
        {
            return BadRequest(new { error = "Genel kurye kaydı şu anda kapalıdır. Kurye hesapları yalnızca restoran sahipleri tarafından oluşturulabilir." });
        }

        var result = await sender.Send(
            new RegisterCommand(request.FullName, request.Email, request.Password, request.Role),
            cancellationToken);

        return result.IsSuccess ? Ok(result.Data) : BadRequest(new { error = result.Error });
    }

    [HttpPost("login")]
    public async Task<IActionResult> Login([FromBody] LoginRequest request, CancellationToken cancellationToken)
    {
        var result = await sender.Send(new LoginCommand(request.Email, request.Password), cancellationToken);
        return result.IsSuccess ? Ok(result.Data) : Unauthorized(new { error = result.Error });
    }

    [HttpPost("refresh")]
    public async Task<IActionResult> Refresh([FromBody] RefreshTokenRequest request, CancellationToken cancellationToken)
    {
        var result = await sender.Send(new RefreshTokenCommand(request.RefreshToken), cancellationToken);
        return result.IsSuccess ? Ok(result.Data) : Unauthorized(new { error = result.Error });
    }

    [Authorize]
    [HttpGet("me")]
    public IActionResult GetCurrentUser()
    {
        return Ok(new
        {
            UserId = User.FindFirstValue(ClaimTypes.NameIdentifier),
            FullName = User.FindFirstValue(ClaimTypes.Name),
            Email = User.FindFirstValue(ClaimTypes.Email),
            Role = User.FindFirstValue(ClaimTypes.Role)
        });
    }
}