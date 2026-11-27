namespace ProductManagement.Api.Contracts.Collections.Responses;

public sealed record CollectionResponse(
    Guid Id,
    string Name,
    string? ImageUrl);
