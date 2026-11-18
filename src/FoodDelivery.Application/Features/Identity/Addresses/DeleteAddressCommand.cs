using FoodDelivery.Application.Common.Interfaces;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace FoodDelivery.Application.Features.Identity.Addresses;

public record DeleteAddressCommand(Guid AddressId) : IRequest<bool>;

public class DeleteAddressHandler(
    IAppDbContext dbContext,
    ICurrentUserService currentUser) : IRequestHandler<DeleteAddressCommand, bool>
{
    public async Task<bool> Handle(DeleteAddressCommand request, CancellationToken cancellationToken)
    {
        var userId = currentUser.UserId
            ?? throw new UnauthorizedAccessException("Kullanıcı oturumu bulunamadı.");

        var address = await dbContext.UserAddresses
            .FirstOrDefaultAsync(x => x.Id == request.AddressId && x.UserId == userId && !x.IsDeleted, cancellationToken)
            ?? throw new KeyNotFoundException("Adres bulunamadı.");

        address.IsDeleted = true;
        address.UpdatedAtUtc = DateTime.UtcNow;

        if (address.IsDefault)
        {
            address.UnsetDefault();
            var nextDefault = await dbContext.UserAddresses
                .Where(x => x.UserId == userId && x.Id != address.Id && !x.IsDeleted)
                .OrderByDescending(x => x.CreatedAtUtc)
                .FirstOrDefaultAsync(cancellationToken);

            nextDefault?.SetDefault();
        }

        await dbContext.SaveChangesAsync(cancellationToken);
        return true;
    }
}