using Microsoft.Extensions.Caching.Memory;

namespace Krios.Utils
{
  public class LoginRateLimiter
  {
    private const int MaxFailures = 8;
    private static readonly TimeSpan Window = TimeSpan.FromMinutes(15);

    private readonly IMemoryCache _cache;

    public LoginRateLimiter(IMemoryCache cache)
    {
      _cache = cache;
    }

    private static string Key(string ip, string identifier) =>
      $"login-fail:{ip}:{identifier.Trim().ToLowerInvariant()}";

    public void CheckAllowed(string ip, string identifier)
    {
      if (string.IsNullOrWhiteSpace(identifier)) return;
      var key = Key(ip, identifier);
      if (_cache.TryGetValue(key, out int fails) && fails >= MaxFailures)
        throw new AppException(AppException.ErrorCodes.InvalidCredential, "Too many failed attempts. Try again later.");
    }

    public void RecordFailure(string ip, string identifier)
    {
      if (string.IsNullOrWhiteSpace(identifier)) return;
      var key = Key(ip, identifier);
      var fails = _cache.TryGetValue(key, out int n) ? n + 1 : 1;
      _cache.Set(key, fails, Window);
    }

    public void Clear(string ip, string identifier)
    {
      _cache.Remove(Key(ip, identifier));
    }
  }
}