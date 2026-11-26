namespace ProductManagement.Api.Contracts.Prices.Responses;

public sealed record PriceResponse(
    string CurrencyCode,
    string PriceTypeCode,
    decimal Amount);
