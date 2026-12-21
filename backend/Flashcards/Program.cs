using Amazon.DynamoDBv2;
using Amazon.DynamoDBv2.DataModel;
using Amazon.SimpleEmail;
using Flashcards.Configuration;
using Flashcards.Controllers.Frontpage;
using Flashcards.Controllers.KeyCrmReports;
using Flashcards.Controllers.KeyCrmReports.Services;
using Flurl.Http.Configuration;
using Flurl.Http;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddAWSLambdaHosting(LambdaEventSource.HttpApi);

// Add services to the container.
builder.Services.AddCors();
builder.Services.AddControllers();
// Learn more about configuring Swagger/OpenAPI at https://aka.ms/aspnetcore/swashbuckle
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();
builder.Services.AddResponseCaching();
builder.Services.AddMemoryCache();

builder.Services.AddSingleton<IFlurlClientFactory, PerBaseUrlFlurlClientFactory>();
builder.Services.AddAWSService<IAmazonSimpleEmailService>();
builder.Services.AddAWSService<IAmazonDynamoDB>();
builder.Services.AddScoped<IDynamoDBContext, DynamoDBContext>();

builder.Services.AddScoped<ReportEmailService>();

var jsonBinConfig = new JsonBinConfig();
builder.Configuration.Bind("JsonBin", jsonBinConfig);
builder.Services.AddSingleton(jsonBinConfig);
builder.Services.AddScoped<JsonBinConnector>();

var keyCrmConfig = new KeyCrmConfig();
builder.Configuration.Bind("KeyCrm", keyCrmConfig);
builder.Services.AddSingleton(keyCrmConfig);
builder.Services.AddScoped<KeyCrmConnector>();

var app = builder.Build();

// Configure the HTTP request pipeline.
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseCors(x => x
    .AllowAnyMethod()
    .AllowAnyHeader()
    .SetIsOriginAllowed(origin => true) // allow any origin
    .AllowCredentials()); // allow credentials

//app.UseHttpsRedirection();
// Do not expose upstream error bodies, URLs, or credentials to the browser.
app.Use(async (context, next) =>
{
    try { await next(context); }
    catch (Exception error) when (context.Request.Path.StartsWithSegments("/keycrm"))
    {
        var status = error switch
        {
            KeyCrmAuthenticationException => 401,
            FlurlHttpException http when http.StatusCode == 401 => 401,
            FlurlHttpException http when http.StatusCode == 403 => 403,
            ArgumentException => 400,
            FormatException => 400,
            _ => 502
        };
        var message = status switch
        {
            401 => "CRM session expired. Please sign in again.",
            403 => "Your CRM account does not have access to this report.",
            400 => "Select a valid category and date range.",
            _ => "The CRM report could not be loaded. Please retry."
        };
        app.Logger.LogWarning("CRM request failed: {ErrorType}, HTTP {Status}", error.GetType().Name, status);
        context.Response.StatusCode = status;
        context.Response.Headers.CacheControl = "no-store";
        await context.Response.WriteAsJsonAsync(new { message });
    }
});
app.UseResponseCaching();

app.UseAuthorization();

app.MapControllers();
app.MapGet("/healthz", () => Results.Ok(new { status = "ok" }));

app.Run();
