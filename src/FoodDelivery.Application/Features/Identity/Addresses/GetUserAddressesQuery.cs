using FoodDelivery.Application.Common.Interfaces;
using FoodDelivery.Contracts.Identity;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace FoodDelivery.Application.Features.Identity.Addresses;

public record GetUserAddressesQuery : IRequest<List<AddressResponse>>;

public class GetUserAddressesHandler(
    IAppDbContext dbContext,
    ICurrentUserService currentUser) : IRequestHandler<GetUserAddressesQuery, List<AddressResponse>>
{
    public async Task<List<AddressResponse>> Handle(GetUserAddressesQuery request, CancellationToken cancellationToken)
    {
        var userId = currentUser.UserId
            ?? throw new UnauthorizedAccessException("Kullanıcı oturumu bulunamadı.");

        return await dbContext.UserAddresses
            .AsNoTracking()
            .Where(x => x.UserId == userId && !x.IsDeleted)
            .OrderByDescending(x => x.IsDefault)
            .ThenByDescending(x => x.CreatedAtUtc)
            .Select(x => new AddressResponse(
                x.Id,
                x.Title,
                x.City,
                x.District,
                x.FullAddress,
                x.Latitude,
                x.Longitude,
                x.IsDefault))
            .ToListAsync(cancellationToken);
    }
}