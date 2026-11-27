using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using ProductManagement.Api.Domain.Entities;

namespace ProductManagement.Api.Data;

public sealed class CatalogDbContext(DbContextOptions<CatalogDbContext> options) : DbContext(options)
{
    public DbSet<Product> Products => Set<Product>();
    public DbSet<ProductVariant> Variants => Set<ProductVariant>();
    public DbSet<VariantPrice> Prices => Set<VariantPrice>();
    public DbSet<Category> Categories => Set<Category>();
    public DbSet<Material> Materials => Set<Material>();
    public DbSet<Collection> Collections => Set<Collection>();
    public DbSet<Currency> Currencies => Set<Currency>();
    public DbSet<PriceType> PriceTypes => Set<PriceType>();
    public DbSet<StockAdjustment> StockAdjustments => Set<StockAdjustment>();

    protected override void OnModelCreating(ModelBuilder model)
    {
        model.Entity<Category>().ToTable("categories", table =>
        {
            table.HasCheckConstraint("ck_categories_name", "btrim(name) <> ''");
            table.HasCheckConstraint("ck_categories_version", "version > 0");
        });
        model.Entity<Material>().ToTable("materials", table =>
        {
            table.HasCheckConstraint("ck_materials_name", "btrim(name) <> ''");
            table.HasCheckConstraint("ck_materials_version", "version > 0");
        });
        model.Entity<Collection>().ToTable("collections", table => table.HasCheckConstraint("ck_collections_name", "btrim(name) <> ''"));
        model.Entity<Category>().Property(x => x.Name).HasMaxLength(100);
        model.Entity<Material>().Property(x => x.Name).HasMaxLength(100);
        model.Entity<Collection>().Property(x => x.Name).HasMaxLength(100);
        model.Entity<Collection>().Property(x => x.ImageUrl).HasMaxLength(2048);

        var product = model.Entity<Product>();
        product.ToTable("products", table =>
        {
            table.HasCheckConstraint("ck_products_code", "product_code ~ '^[A-Z0-9][A-Z0-9._-]{0,63}$'");
            table.HasCheckConstraint("ck_products_name", "btrim(name) <> ''");
            table.HasCheckConstraint("ck_products_information", "jsonb_typeof(information) = 'object'");
            table.HasCheckConstraint("ck_products_deleted_hidden", "deleted_at IS NULL OR NOT is_visible");
            table.HasCheckConstraint("ck_products_version", "version > 0");
        });
        product.Property(x => x.ProductCode).HasMaxLength(64);
        product.Property(x => x.Name).HasMaxLength(200);
        product.Property(x => x.Information).HasColumnType("jsonb");
        product.Property(x => x.Version).IsConcurrencyToken();
        product.HasIndex(x => x.ProductCode).IsUnique();
        product.HasIndex(x => new
        {
            x.CategoryId,
            x.Id
        }).HasFilter("is_visible AND deleted_at IS NULL");
        product.HasIndex(x => x.Id).HasDatabaseName("ix_products_visible_id").HasFilter("is_visible AND deleted_at IS NULL");

        var variant = model.Entity<ProductVariant>();
        variant.ToTable("product_variants", table =>
        {
            table.HasCheckConstraint("ck_variants_stock", "stock_on_hand >= 0");
            table.HasCheckConstraint("ck_variants_sku", "sku ~ '^[A-Z0-9][A-Z0-9._-]{0,63}$'");
            table.HasCheckConstraint("ck_variants_size", "btrim(size_code) <> ''");
            table.HasCheckConstraint("ck_variants_retired_stock", "deleted_at IS NULL OR stock_on_hand = 0");
        });
        variant.Property(x => x.Sku).HasMaxLength(64);
        variant.Property(x => x.SizeCode).HasMaxLength(32);
        variant.HasIndex(x => x.Sku).IsUnique();
        variant.HasIndex(x => new
        {
            x.ProductId,
            x.SizeCode
        }).IsUnique();

        var currency = model.Entity<Currency>();
        currency.ToTable("currencies", table =>
        {
            table.HasCheckConstraint("ck_currencies_slot", "slot = 2");
            table.HasCheckConstraint("ck_currencies_code", "code = 'USD'");
            table.HasCheckConstraint("ck_currencies_precision", "decimal_places BETWEEN 0 AND 4");
        });
        currency.HasKey(x => x.Code);
        currency.Property(x => x.Code).HasMaxLength(3);
        currency.HasIndex(x => x.Slot).IsUnique();
        currency.HasData(new Currency
        {
            Code = "USD",
            Slot = 2,
            DecimalPlaces = 2
        });
        var priceType = model.Entity<PriceType>();
        priceType.ToTable("price_types");
        priceType.HasKey(x => x.Code);
        priceType.Property(x => x.Code).HasMaxLength(20);
        priceType.Property(x => x.Name).HasMaxLength(60);
        priceType.HasData(new PriceType
        {
            Code = "selling",
            Name = "Selling price"
        }, new PriceType
        {
            Code = "list",
            Name = "List price"
        });

        var price = model.Entity<VariantPrice>();
        price.ToTable("variant_prices", table => table.HasCheckConstraint("ck_prices_amount", "amount > 0 AND amount < 100000000000000"));
        price.HasKey(x => new
        {
            x.VariantId,
            x.CurrencyCode,
            x.PriceTypeCode
        });
        price.Property(x => x.Amount).HasPrecision(18, 4);
        price.Property(x => x.CurrencyCode).HasMaxLength(3);
        price.Property(x => x.PriceTypeCode).HasMaxLength(20);
        price.HasOne(x => x.Variant).WithMany(x => x.Prices).HasForeignKey(x => x.VariantId);
        price.HasIndex(x => new
        {
            x.CurrencyCode,
            x.PriceTypeCode,
            x.Amount,
            x.VariantId
        });

        var materialLink = model.Entity<ProductMaterial>();
        materialLink.ToTable("product_materials");
        materialLink.HasKey(x => new
        {
            x.ProductId,
            x.MaterialId
        });
        materialLink.HasOne(x => x.Product).WithMany(x => x.Materials).HasForeignKey(x => x.ProductId);
        materialLink.HasIndex(x => new
        {
            x.MaterialId,
            x.ProductId
        });
        var collectionLink = model.Entity<ProductCollection>();
        collectionLink.ToTable("product_collections");
        collectionLink.HasKey(x => new
        {
            x.ProductId,
            x.CollectionId
        });
        collectionLink.HasIndex(x => x.ProductId).IsUnique();
        collectionLink.HasOne(x => x.Product).WithMany(x => x.Collections).HasForeignKey(x => x.ProductId);
        collectionLink.HasIndex(x => new
        {
            x.CollectionId,
            x.ProductId
        });

        var image = model.Entity<ProductImage>();
        image.ToTable("product_images", table => table.HasCheckConstraint("ck_images_order", "sort_order >= 0"));
        image.Property(x => x.AltText).HasMaxLength(200);
        image.HasIndex(x => new
        {
            x.ProductId,
            x.SortOrder
        }).IsUnique().HasDatabaseName("uq_product_images_order");
        var adjustment = model.Entity<StockAdjustment>();
        adjustment.ToTable("stock_adjustments", table =>
        {
            table.HasCheckConstraint("ck_adjustments_delta", "delta <> 0");
            table.HasCheckConstraint("ck_adjustments_quantity", "resulting_quantity >= 0");
            table.HasCheckConstraint("ck_adjustments_reason", "btrim(reason) <> ''");
        });
        adjustment.Property(x => x.Reason).HasMaxLength(250);
        adjustment.HasIndex(x => new
        {
            x.VariantId,
            x.Id
        });

        model.Entity<Category>().HasData(new Category
        {
            Id = Guid.Parse("22222222-2222-4222-8222-222222222222"),
            Name = "Rings"
        });
        model.Entity<Material>().HasData(new Material
        {
            Id = Guid.Parse("33333333-3333-4333-8333-333333333333"),
            Name = "Sterling Silver"
        });
        foreach (var entity in model.Model.GetEntityTypes())
        {
            foreach (var property in entity.GetProperties())
                property.SetColumnName(Regex.Replace(property.Name, "([a-z0-9])([A-Z])", "$1_$2").ToLowerInvariant());
            foreach (var foreignKey in entity.GetForeignKeys())
                foreignKey.DeleteBehavior = DeleteBehavior.Restrict;
        }
        model.Entity<Category>().Property(x => x.Version).IsConcurrencyToken();
        model.Entity<Material>().Property(x => x.Version).IsConcurrencyToken();
    }
}
