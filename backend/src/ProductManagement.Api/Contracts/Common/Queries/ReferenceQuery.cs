namespace ProductManagement.Api.Contracts.Common.Queries;

public sealed class ReferenceQuery : PageQuery
{
    public bool ActiveOnly { get; init; } = true;
}
