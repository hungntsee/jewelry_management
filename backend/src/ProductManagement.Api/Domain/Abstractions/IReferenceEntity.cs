namespace ProductManagement.Api.Domain.Abstractions;

public interface IReferenceEntity
{
    Guid Id { get; set; }
    string Name { get; set; }
    bool IsActive { get; set; }
    long Version { get; set; }
}
