namespace ProductManagement.Api.Domain.Entities;

public sealed class Currency
{
    public string Code { get; set; } = "";
    public short Slot { get; set; }
    public short DecimalPlaces { get; set; }
}
