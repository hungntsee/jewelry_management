using System.Text.Json;

namespace ProductManagement.Api.Data.Seeding.Models;

internal sealed record DemoProductData(
    Guid Id,
    string ProductCode,
    string Name,
    string Description,
    Guid CategoryId,
    List<Guid> MaterialIds,
    List<Guid> CollectionIds,
    JsonElement Information,
    bool IsVisible,
    string Image,
    List<DemoVariantData> Variants);
