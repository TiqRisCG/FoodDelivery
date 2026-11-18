using FluentValidation;
using FoodDelivery.Application.Common.Interfaces;
using FoodDelivery.Contracts.Identity;
using FoodDelivery.Domain.Entities.Identity;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace FoodDelivery.Application.Features.Identity.Addresses;

public record CreateAddressCommand(
    string Title,
    string City,
    string District,
    string FullAddress,
    double? Latitude,
    double? Longitude,
    bool IsDefault) : IRequest<AddressResponse>;

public class CreateAddressValidator : AbstractValidator<CreateAddressCommand>
{
    public CreateAddressValidator()
    {
        RuleFor(x => x.Title).NotEmpty().MaximumLength(50);
        RuleFor(x => x.City).NotEmpty().MaximumLength(100);
        RuleFor(x => x.District).NotEmpty().MaximumLength(100);
        RuleFor(x => x.FullAddress).NotEmpty().MaximumLength(500);
    }
}

public class CreateAddressHandler(
    IAppDbContext dbContext,
    ICurrentUserService currentUser) : IRequestHandler<CreateAddressCommand, AddressResponse>
{
    public async Task<AddressResponse> Handle(CreateAddressCommand request, CancellationToken cancellationToken)
    {
        var userId = currentUser.UserId
            ?? throw new UnauthorizedAccessException("Kullanıcı oturumu bulunamadı.");

        var existingAddresses = await dbContext.UserAddresses
            .Where(x => x.UserId == userId && !x.IsDeleted)
            .ToListAsync(cancellationToken);

        var makeDefault = request.IsDefault || existingAddresses.Count == 0;

        if (makeDefault)
        {
            foreach (var addr in existingAddresses.Where(a => a.IsDefault))
            {
                addr.UnsetDefault();
            }
        }

        var address = new UserAddress(
            userId,
            request.Title.Trim(),
            request.City.Trim(),
            request.District.Trim(),
            request.FullAddress.Trim(),
            makeDefault,
            request.Latitude,
            request.Longitude);

        dbContext.UserAddresses.Add(address);
        await dbContext.SaveChangesAsync(cancellationToken);

        return new AddressResponse(
            address.Id,
            address.Title,
            address.City,
            address.District,
            address.FullAddress,
            address.Latitude,
            address.Longitude,
            address.IsDefault);
    }
}