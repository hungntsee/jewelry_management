namespace ProductManagement.Api.Contracts.Common.Responses;

public sealed record LookupResponse(
    Guid Id,
    string Name);
