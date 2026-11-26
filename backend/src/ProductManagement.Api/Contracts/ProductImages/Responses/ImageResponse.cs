namespace ProductManagement.Api.Contracts.ProductImages.Responses;

public sealed record ImageResponse(
    Guid Id,
    string Url,
    string? AltText,
    int SortOrder);
