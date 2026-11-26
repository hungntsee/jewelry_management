using System.Text.Json;
using ProductManagement.Api.Contracts.Common.Responses;
using ProductManagement.Api.Contracts.ProductImages.Responses;
using ProductManagement.Api.Contracts.Variants.Responses;

namespace ProductManagement.Api.Contracts.Products.Responses;

public sealed record ProductDetailResponse(
    Guid Id,
    string ProductCode,
    string Name,
    string? Description,
    JsonElement Information,
    LookupResponse Category,
    IReadOnlyList<LookupResponse> Materials,
    IReadOnlyList<LookupResponse> Collections,
    IReadOnlyList<VariantResponse> Variants,
    IReadOnlyList<ImageResponse> Images,
    bool IsVisible,
    bool IsAvailable,
    long Version,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt);
