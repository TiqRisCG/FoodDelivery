using FoodDelivery.Application.Features.Orders;
using FoodDelivery.Contracts.Orders;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace FoodDelivery.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class OrdersController(ISender mediator) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<List<OrderResponse>>> GetMyOrders(CancellationToken cancellationToken)
    {
        var result = await mediator.Send(new GetMyOrdersQuery(), cancellationToken);
        return Ok(result);
    }

    [HttpPost]
    public async Task<ActionResult<OrderResponse>> PlaceOrder(
        [FromBody] PlaceOrderRequest request,
        CancellationToken cancellationToken)
    {
        var result = await mediator.Send(new PlaceOrderCommand(request.AddressId, request.CustomerNote), cancellationToken);
        return Ok(result);
    }

    [HttpPost("phone-order")]
    [Consumes("multipart/form-data")]
    public async Task<ActionResult<OrderResponse>> CreatePhoneOrder(
        [FromForm] PhoneOrderFormRequest request,
        [FromServices] IWebHostEnvironment env,
        CancellationToken cancellationToken)
    {
        string? imageUrl = null;

        if (request.ReceiptImage is { Length: > 0 })
        {
            var webRoot = env.WebRootPath ?? Path.Combine(env.ContentRootPath, "wwwroot");
            var uploadDir = Path.Combine(webRoot, "uploads", "phone-orders");
            Directory.CreateDirectory(uploadDir);

            var ext = Path.GetExtension(request.ReceiptImage.FileName);
            if (string.IsNullOrWhiteSpace(ext)) ext = ".jpg";

            var fileName = $"{Guid.NewGuid()}{ext}";
            var filePath = Path.Combine(uploadDir, fileName);

            await using var stream = new FileStream(filePath, FileMode.Create);
            await request.ReceiptImage.CopyToAsync(stream, cancellationToken);

            imageUrl = $"/uploads/phone-orders/{fileName}";
        }

        var command = new CreatePhoneOrderCommand(
            request.RestaurantId,
            request.CustomerName ?? string.Empty,
            request.CustomerPhone ?? string.Empty,
            request.City ?? string.Empty,
            request.District ?? string.Empty,
            request.FullAddress,
            request.SubTotal,
            request.Note,
            imageUrl);

        var result = await mediator.Send(command, cancellationToken);
        return Ok(result);
    }

    [HttpPatch("{id:guid}/status")]
    public async Task<ActionResult<OrderResponse>> UpdateStatus(
        Guid id,
        [FromBody] UpdateOrderStatusRequest request,
        CancellationToken cancellationToken)
    {
        var result = await mediator.Send(new UpdateOrderStatusCommand(id, request.Status), cancellationToken);
        return Ok(result);
    }

    [HttpPost("{id:guid}/assign-courier")]
    public async Task<ActionResult<OrderResponse>> AssignCourier(
        Guid id,
        CancellationToken cancellationToken)
    {
        var result = await mediator.Send(new AssignCourierCommand(id), cancellationToken);
        return Ok(result);
    }

    [HttpPost("{id:guid}/deliver")]
    public async Task<ActionResult<OrderResponse>> CompleteDelivery(
        Guid id,
        CancellationToken cancellationToken)
    {
        var result = await mediator.Send(new CompleteDeliveryCommand(id), cancellationToken);
        return Ok(result);
    }
}

public class PhoneOrderFormRequest
{
    public Guid RestaurantId { get; set; }
    public string? CustomerName { get; set; }
    public string? CustomerPhone { get; set; }
    public string? City { get; set; }
    public string? District { get; set; }
    public string? FullAddress { get; set; }
    public decimal SubTotal { get; set; }
    public string? Note { get; set; }
    public IFormFile? ReceiptImage { get; set; }
}