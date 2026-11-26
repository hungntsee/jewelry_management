namespace ProductManagement.Api.Contracts.Common.Responses;

public sealed record PageResult<T>(
    IReadOnlyList<T> Items,
    int PageSize,
    Guid? NextCursor,
    bool HasMore)
{
    public PageResult<TResult> Map<TResult>(Func<T, TResult> selector) => new(
        Items.Select(selector).ToList(),
        PageSize,
        NextCursor,
        HasMore);
}
