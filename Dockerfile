# 1. Build Aşaması
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /app

# Proje dosyalarını kopyala ve bağımlılıkları yükle
COPY src/FoodDelivery.Api/*.csproj ./src/FoodDelivery.Api/
COPY src/FoodDelivery.Application/*.csproj ./src/FoodDelivery.Application/
COPY src/FoodDelivery.Contracts/*.csproj ./src/FoodDelivery.Contracts/
COPY src/FoodDelivery.Domain/*.csproj ./src/FoodDelivery.Domain/
COPY src/FoodDelivery.Infrastructure/*.csproj ./src/FoodDelivery.Infrastructure/
RUN dotnet restore src/FoodDelivery.Api/FoodDelivery.Api.csproj

# Tüm kaynak kodları kopyala ve yayınla
COPY src/ ./src/
WORKDIR /app/src/FoodDelivery.Api
RUN dotnet publish -c Release -o /out

# 2. Çalıştırma (Runtime) Aşaması
FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=build /out .

# Sunucunun atadığı dinamik portu dinle
ENV ASPNETCORE_URLS=http://0.0.0.0:8080
EXPOSE 8080

ENTRYPOINT ["dotnet", "FoodDelivery.Api.dll"]
