namespace ProductManagement.Api.Contracts.Common.Responses;

public sealed record ApiResponse<T>(T Data);
