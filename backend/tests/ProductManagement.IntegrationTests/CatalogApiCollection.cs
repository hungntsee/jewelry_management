using Xunit;

namespace ProductManagement.IntegrationTests;

[CollectionDefinition(nameof(CatalogApiCollection))]
public sealed class CatalogApiCollection : ICollectionFixture<ApiFixture>;
