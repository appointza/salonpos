using System.Text.Json;

namespace Krios.Services.Krios
{
    /// <summary>
    /// Guest game channel for a loyalty tier. Blank tier is Bronze.
    /// Global mode only enables scratch and/or wheel; the tier channel picks which game.
    /// </summary>
    public static class GuestGameRules
    {
        public static (bool scratch, bool wheel) ForTier(string? globalMode, string? tier, string? rewardCustomerTierJson = null)
        {
            var mode = (globalMode ?? "").Trim().ToLowerInvariant();
            if (mode == "off") return (false, false);
            var allowScratch = mode is "scratch" or "both";
            var allowWheel = mode is "wheel" or "both";
            var channel = ChannelForTier(tier, rewardCustomerTierJson);
            var scratch = channel is "scratch" or "both";
            var wheel = channel is "wheel" or "both";
            return (allowScratch && scratch, allowWheel && wheel);
        }

        public static string ChannelForTier(string? tier, string? rewardCustomerTierJson)
        {
            var name = string.IsNullOrWhiteSpace(tier) ? "Bronze" : tier.Trim();
            var fromJson = ReadChannel(rewardCustomerTierJson, name);
            if (!string.IsNullOrEmpty(fromJson)) return fromJson;
            if (name.Equals("Silver", StringComparison.OrdinalIgnoreCase)) return "both";
            if (name.Equals("Gold", StringComparison.OrdinalIgnoreCase) || name.Equals("Platinum", StringComparison.OrdinalIgnoreCase))
                return "wheel";
            return "scratch";
        }

        private static string? ReadChannel(string? json, string tier)
        {
            if (string.IsNullOrWhiteSpace(json)) return null;
            try
            {
                using var doc = JsonDocument.Parse(json);
                if (!doc.RootElement.TryGetProperty("games", out var games)) return null;
                foreach (var prop in games.EnumerateObject())
                {
                    if (!prop.Name.Equals(tier, StringComparison.OrdinalIgnoreCase)) continue;
                    if (prop.Value.TryGetProperty("channel", out var channel))
                    {
                        var value = channel.GetString()?.Trim().ToLowerInvariant();
                        if (value is "scratch" or "wheel" or "both") return value;
                    }
                }
            }
            catch (JsonException)
            {
                return null;
            }
            return null;
        }
    }
}
