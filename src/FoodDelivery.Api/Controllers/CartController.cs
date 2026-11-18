using FoodDelivery.Application.Features.Orders;
using FoodDelivery.Contracts.Orders;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace FoodDelivery.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class CartController(ISender mediator) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<CartResponse>> GetMyCart(CancellationToken cancellationToken)
    {
        var result = await mediator.Send(new GetMyCartQuery(), cancellationToken);
        return Ok(result);
    }

    [HttpPost("items")]
    public async Task<ActionResult<CartResponse>> AddToCart(
        [FromBody] AddToCartRequest request,
        CancellationToken cancellationToken)
    {
        var result = await mediator.Send(new AddToCartCommand(request.MenuItemId, request.Quantity), cancellationToken);
        return Ok(result);
    }

    [HttpDelete]
    public async Task<IActionResult> ClearCart(CancellationToken cancellationToken)
    {
        await mediator.Send(new ClearCartCommand(), cancellationToken);
        return NoContent();
    }
}