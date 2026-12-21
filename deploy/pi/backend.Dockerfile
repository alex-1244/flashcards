FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY backend/Flashcards/Flashcards.csproj backend/Flashcards/
RUN dotnet restore backend/Flashcards/Flashcards.csproj
COPY backend/Flashcards/ backend/Flashcards/
RUN dotnet publish backend/Flashcards/Flashcards.csproj -c Release --no-restore -o /app/publish

FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
ENV ASPNETCORE_HTTP_PORTS=8080
COPY --from=build /app/publish .
USER $APP_UID
EXPOSE 8080
ENTRYPOINT ["dotnet", "Flashcards.dll"]
