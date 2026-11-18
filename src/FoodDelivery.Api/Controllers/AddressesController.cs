using FoodDelivery.Application.Features.Identity.Addresses;
using FoodDelivery.Contracts.Identity;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace FoodDelivery.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class AddressesController(ISender mediator) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<List<AddressResponse>>> GetMyAddresses(CancellationToken cancellationToken)
    {
        var result = await mediator.Send(new GetUserAddressesQuery(), cancellationToken);
        return Ok(result);
    }

    [HttpPost]
    public async Task<ActionResult<AddressResponse>> CreateAddress(
        [FromBody] CreateAddressRequest request,
        CancellationToken cancellationToken)
    {
        var command = new CreateAddressCommand(
            request.Title,
            request.City,
            request.District,
            request.FullAddress,
            request.Latitude,
            request.Longitude,
            request.IsDefault);

        var result = await mediator.Send(command, cancellationToken);
        return Ok(result);
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> DeleteAddress(Guid id, CancellationToken cancellationToken)
    {
        await mediator.Send(new DeleteAddressCommand(id), cancellationToken);
        return NoContent();
    }
}