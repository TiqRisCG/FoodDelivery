using FoodDelivery.Application.Features.Restaurants;
using FoodDelivery.Contracts.Restaurants;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace FoodDelivery.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class RestaurantsController(ISender mediator) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<List<RestaurantSummaryResponse>>> GetRestaurants(
        [FromQuery] string? city,
        [FromQuery] string? district,
        CancellationToken cancellationToken)
    {
        var result = await mediator.Send(new GetRestaurantsQuery(city, district), cancellationToken);
        return Ok(result);
    }

    [HttpGet("my")]
    [Authorize]
    public async Task<ActionResult<List<RestaurantSummaryResponse>>> GetMyRestaurants(
        CancellationToken cancellationToken)
    {
        var result = await mediator.Send(new GetMyRestaurantsQuery(), cancellationToken);
        return Ok(result);
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<RestaurantDetailResponse>> GetRestaurantById(
        Guid id,
        CancellationToken cancellationToken)
    {
        var result = await mediator.Send(new GetRestaurantByIdQuery(id), cancellationToken);
        return Ok(result);
    }

    [HttpPost]
    [Authorize]
    public async Task<ActionResult<RestaurantSummaryResponse>> CreateRestaurant(
        [FromBody] CreateRestaurantRequest request,
        CancellationToken cancellationToken)
    {
        var command = new CreateRestaurantCommand(
            request.Name,
            request.Description,
            request.PhoneNumber,
            request.City,
            request.District,
            request.FullAddress,
            request.MinOrderAmount,
            request.DeliveryFee,
            request.EstimatedDeliveryMinutes,
            request.OpeningTime,
            request.ClosingTime,
            request.Latitude,
            request.Longitude);

        var result = await mediator.Send(command, cancellationToken);
        return Ok(result);
    }

    [HttpPost("{id:guid}/categories")]
    [Authorize]
    public async Task<ActionResult<MenuCategoryResponse>> AddCategory(
        Guid id,
        [FromBody] CreateMenuCategoryRequest request,
        CancellationToken cancellationToken)
    {
        var result = await mediator.Send(
            new AddMenuCategoryCommand(id, request.Name, request.DisplayOrder),
            cancellationToken);

        return Ok(result);
    }

    [HttpPost("{id:guid}/categories/{categoryId:guid}/items")]
    [Authorize]
    public async Task<ActionResult<MenuItemResponse>> AddItem(
        Guid id,
        Guid categoryId,
        [FromBody] CreateMenuItemRequest request,
        CancellationToken cancellationToken)
    {
        var result = await mediator.Send(
            new AddMenuItemCommand(
                id,
                categoryId,
                request.Name,
                request.Description,
                request.Price,
                request.ImageUrl,
                request.PreparationMinutes),
            cancellationToken);

        return Ok(result);
    }

    [HttpPatch("{id:guid}/items/{itemId:guid}")]
    [Authorize]
    public async Task<IActionResult> UpdateMenuItem(
        Guid id,
        Guid itemId,
        [FromBody] UpdateMenuItemRequest request,
        CancellationToken cancellationToken)
    {
        await mediator.Send(
            new UpdateMenuItemCommand(id, itemId, request.Price, request.IsAvailable),
            cancellationToken);

        return NoContent();
    }
}

public record UpdateMenuItemRequest(decimal Price, bool IsAvailable);