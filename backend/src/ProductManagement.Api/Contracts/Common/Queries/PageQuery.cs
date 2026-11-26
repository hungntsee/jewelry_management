using System.ComponentModel.DataAnnotations;

namespace ProductManagement.Api.Contracts.Common.Queries;

public class PageQuery
{
    [Range(1, 100)]
    public int Limit { get; init; } = 20;

    public Guid? Cursor { get; init; }
}
