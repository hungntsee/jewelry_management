namespace ProductManagement.Api.Contracts.Currencies.Responses;

public sealed record CurrencyResponse(
    string Code,
    short DecimalPlaces);
