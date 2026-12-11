using Krios.Models.Krios;
using Microsoft.Extensions.Caching.Memory;

namespace Krios.Services.Krios;

/// <summary>Invalidates in-memory public bootstrap entries after admin catalogue changes.</summary>
public static class PublicBootstrapCache
{
  public static void EvictForSlug(IMemoryCache cache, string? slug, IEnumerable<long> locationIds)
  {
    var keySlug = PublicSalonService.Slugify(slug ?? "");
    if (string.IsNullOrEmpty(keySlug)) return;
    cache.Remove($"public-bootstrap:{keySlug}:0");
    foreach (var locId in locationIds.Distinct())
      cache.Remove($"public-bootstrap:{keySlug}:{locId}");
  }

  public static async Task EvictForOrgAsync(
    IMemoryCache cache,
    LocationService locationService,
    long orgId,
    string? slug)
  {
    if (orgId <= 0) return;
    var locs = await locationService.Select(new LocationSelectReq { orgId = orgId });
    var ids = locs.Select(l => l.locationId > 0 ? l.locationId : l.id).Where(x => x > 0).ToList();
    EvictForSlug(cache, slug, ids);
  }
}