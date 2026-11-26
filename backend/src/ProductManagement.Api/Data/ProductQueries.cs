using Microsoft.EntityFrameworkCore;
using ProductManagement.Api.Domain.Entities;

namespace ProductManagement.Api.Data;

public static class ProductQueries
{
    public static IQueryable<Product> WithDetails(this IQueryable<Product> query) => query
        .Include(x => x.Category)
        .Include(x => x.Materials).ThenInclude(x => x.Material)
        .Include(x => x.Collections).ThenInclude(x => x.Collection)
        .Include(x => x.Variants.Where(variant => variant.DeletedAt == null)).ThenInclude(x => x.Prices)
        .Include(x => x.Images)
        .AsSplitQuery();
}
