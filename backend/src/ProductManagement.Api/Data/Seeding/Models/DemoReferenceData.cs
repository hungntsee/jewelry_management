namespace ProductManagement.Api.Data.Seeding.Models;

internal sealed record DemoReferenceData(
    Guid Id,
    string Name,
    string? Image = null);
