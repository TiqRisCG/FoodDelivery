using FoodDelivery.Api.Services;
using FoodDelivery.Application.Common.Interfaces;
using FoodDelivery.Domain.Entities.Orders;
using FoodDelivery.Domain.Enums;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;

namespace FoodDelivery.Api.Controllers;

public record ExternalOrderWebhookRequest(
    string Platform,
    string ExternalOrderId,
    string? CustomerName,
    string? CustomerPhone,
    string? City,
    string? District,
    string? FullAddress,
    decimal SubTotal,
    string? ItemsSummary,
    string? Note
);

[ApiController]
[Route("api/integrations")]
public class ExternalOrdersController(IAppDbContext dbContext) : ControllerBase
{
    [Authorize(Roles = UserRoleNames.RestaurantOwner)]
    [HttpGet("my-key")]
    public async Task<IActionResult> GetMyIntegrationKey([FromQuery] bool regenerate = false, CancellationToken cancellationToken = default)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (string.IsNullOrWhiteSpace(userId))
            return Unauthorized(new { error = "Oturum bulunamadı." });

        var restaurant = await dbContext.Restaurants
            .AsNoTracking()
            .FirstOrDefaultAsync(r => r.OwnerId == userId, cancellationToken);

        if (restaurant is null)
            return NotFound(new { error = "Henüz kayıtlı restoranınız bulunmuyor." });

        var info = IntegrationKeyStore.GetOrCreateForRestaurant(
            restaurant.Id,
            restaurant.OwnerId,
            restaurant.Name,
            regenerate);

        return Ok(new
        {
            info.ApiKey,
            info.RestaurantId,
            info.RestaurantName
        });
    }

    [AllowAnonymous]
    [HttpPost("external-order")]
    public async Task<IActionResult> ReceiveExternalOrder(
        [FromHeader(Name = "X-Integration-Key")] string? apiKey,
        [FromBody] ExternalOrderWebhookRequest request,
        CancellationToken cancellationToken)
    {
        var integration = IntegrationKeyStore.FindByApiKey(apiKey);
        if (integration is null)
            return Unauthorized(new { error = "Geçersiz veya eksik Entegrasyon Anahtarı (X-Integration-Key)." });

        var platformName = string.IsNullOrWhiteSpace(request.Platform) ? "Dış Platform" : request.Platform.Trim();
        var extId = string.IsNullOrWhiteSpace(request.ExternalOrderId) ? Guid.NewGuid().ToString("N")[..8] : request.ExternalOrderId.Trim();
        var duplicateTag = $"[{platformName} #{extId}]";

        var alreadyExists = await dbContext.Orders
            .AsNoTracking()
            .AnyAsync(o =>
                o.RestaurantId == integration.RestaurantId &&
                o.CustomerNote != null &&
                o.CustomerNote.Contains(duplicateTag),
                cancellationToken);

        if (alreadyExists)
        {
            return Ok(new { status = "duplicate_ignored", message = $"{duplicateTag} siparişi zaten sistemde mevcut." });
        }

        var restaurant = await dbContext.Restaurants
            .FirstOrDefaultAsync(r => r.Id == integration.RestaurantId, cancellationToken);

        if (restaurant is null)
            return NotFound(new { error = "Eşleşen restoran bulunamadı." });

        var noteParts = new List<string> { duplicateTag };
        if (!string.IsNullOrWhiteSpace(request.ItemsSummary))
            noteParts.Add($"Ürünler: {request.ItemsSummary.Trim()}");
        if (!string.IsNullOrWhiteSpace(request.Note))
            noteParts.Add($"Not: {request.Note.Trim()}");

        var combinedNote = string.Join(" | ", noteParts);
        var amount = request.SubTotal > 0 ? request.SubTotal : 1m;

        var order = Order.CreatePhoneOrder(
            ownerUserId: restaurant.OwnerId,
            restaurantId: restaurant.Id,
            restaurantName: restaurant.Name,
            customerName: string.IsNullOrWhiteSpace(request.CustomerName) ? $"{platformName} Müşterisi" : request.CustomerName.Trim(),
            customerPhone: string.IsNullOrWhiteSpace(request.CustomerPhone) ? "-" : request.CustomerPhone.Trim(),
            deliveryCity: string.IsNullOrWhiteSpace(request.City) ? restaurant.City : request.City.Trim(),
            deliveryDistrict: string.IsNullOrWhiteSpace(request.District) ? restaurant.District : request.District.Trim(),
            deliveryFullAddress: string.IsNullOrWhiteSpace(request.FullAddress) ? "Adres detayına platform panelinden bakınız" : request.FullAddress.Trim(),
            subTotal: amount,
            deliveryFee: 0m,
            customerNote: combinedNote,
            receiptImageUrl: null
        );

        var ownerRegion = await dbContext.GetUserServiceRegionAsync(restaurant.OwnerId, cancellationToken);
        order.SetServiceRegion(ownerRegion);

        dbContext.Orders.Add(order);
        await dbContext.SaveChangesAsync(cancellationToken);

        return Ok(new
        {
            status = "created",
            orderId = order.Id,
            orderNumber = order.OrderNumber,
            tag = duplicateTag
        });
    }
}
