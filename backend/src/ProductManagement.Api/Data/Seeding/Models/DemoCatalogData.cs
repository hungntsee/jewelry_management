namespace ProductManagement.Api.Data.Seeding.Models;

internal sealed record DemoCatalogData(
    List<DemoReferenceData> Categories,
    List<DemoReferenceData> Materials,
    List<DemoReferenceData> Collections,
    List<DemoProductData> Products);
