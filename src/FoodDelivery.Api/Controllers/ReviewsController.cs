using System.Security.Claims;
using FoodDelivery.Application.Features.Reviews;
using FoodDelivery.Contracts.Reviews;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace FoodDelivery.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ReviewsController : ControllerBase
{
    private readonly ISender _sender;

    public ReviewsController(ISender sender)
    {
        _sender = sender;
    }

    [HttpPost]
    [Authorize]
    public async Task<ActionResult<ReviewDto>> CreateReview(
        [FromBody] CreateReviewRequest request,
        CancellationToken cancellationToken)
    {
        var userId = GetCurrentUserId();
        var result = await _sender.Send(
            new CreateReviewCommand(userId, request.OrderId, request.Rating, request.Comment),
            cancellationToken);

        return Ok(result);
    }

    [HttpGet("restaurant/{restaurantId:guid}")]
    [AllowAnonymous]
    public async Task<ActionResult<RestaurantReviewsSummaryDto>> GetRestaurantReviews(
        Guid restaurantId,
        CancellationToken cancellationToken)
    {
        var result = await _sender.Send(
            new GetRestaurantReviewsQuery(restaurantId),
            cancellationToken);

        return Ok(result);
    }

    private Guid GetCurrentUserId()
    {
        var claimValue = User.FindFirstValue(ClaimTypes.NameIdentifier)
            ?? User.FindFirstValue("sub")
            ?? throw new UnauthorizedAccessException("Kullanıcı kimliği doğrulanamadı.");

        return Guid.Parse(claimValue);
    }
}