FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /source
COPY global.json ProductManagement.sln ./
COPY .config/ .config/
COPY src/ProductManagement.Api/ProductManagement.Api.csproj src/ProductManagement.Api/
COPY tests/ProductManagement.IntegrationTests/ProductManagement.IntegrationTests.csproj tests/ProductManagement.IntegrationTests/
RUN dotnet restore ProductManagement.sln
COPY src/ProductManagement.Api/ src/ProductManagement.Api/
COPY tests/ProductManagement.IntegrationTests/ tests/ProductManagement.IntegrationTests/
RUN dotnet build ProductManagement.sln -c Release --no-restore

FROM build AS tests
ENTRYPOINT ["dotnet", "test", "ProductManagement.sln", "--configuration", "Release", "--no-build", "--no-restore", "--logger", "console;verbosity=normal"]

FROM build AS publish
RUN dotnet publish src/ProductManagement.Api/ProductManagement.Api.csproj -c Release --no-build --no-restore -o /app

FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS api
WORKDIR /app
COPY --from=publish /app .
USER app
EXPOSE 8080
ENTRYPOINT ["dotnet", "ProductManagement.Api.dll"]
