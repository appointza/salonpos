namespace Krios.Services.Krios
{
    /// <summary>Salon wall clock (IST). Stored visit times and "today" use this, not UTC.</summary>
    public static class SalonClock
    {
        public static readonly TimeZoneInfo Zone = TimeZoneInfo.FindSystemTimeZoneById("Asia/Kolkata");

        public static DateTime Now() => TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, Zone);

        public static string Stamp() => Now().ToString("yyyy-MM-dd HH:mm");
    }
}
