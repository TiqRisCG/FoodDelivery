using FluentValidation;
using FoodDelivery.Application.Common.Interfaces;
using FoodDelivery.Application.Common.Models;
using FoodDelivery.Contracts.Identity;
using FoodDelivery.Domain.Enums;
using MediatR;

namespace FoodDelivery.Application.Features.Identity.Register;

public record RegisterCommand(
    string FullName,
    string Email,
    string Password,
    string Role
) : IRequest<Result<AuthResponse>>;

public class RegisterCommandValidator : AbstractValidator<RegisterCommand>
{
    private static readonly string[] AllowedPublicRoles =
        [UserRoleNames.Customer, UserRoleNames.RestaurantOwner, UserRoleNames.Courier];

    public RegisterCommandValidator()
    {
        RuleFor(x => x.FullName).NotEmpty().MinimumLength(2).MaximumLength(100);
        RuleFor(x => x.Email).NotEmpty().EmailAddress();
        RuleFor(x => x.Password).NotEmpty().MinimumLength(6);
        RuleFor(x => x.Role)
            .Must(role => AllowedPublicRoles.Contains(role))
            .WithMessage("Role must be Customer, RestaurantOwner, or Courier.");
    }
}

public class RegisterCommandHandler(IIdentityService identityService)
    : IRequestHandler<RegisterCommand, Result<AuthResponse>>
{
    public async Task<Result<AuthResponse>> Handle(RegisterCommand request, CancellationToken cancellationToken)
    {
        var dto = new RegisterRequest(request.FullName, request.Email, request.Password, request.Role);
        return await identityService.RegisterAsync(dto, cancellationToken);
    }
}
