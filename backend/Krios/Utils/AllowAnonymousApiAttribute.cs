namespace Krios.Utils
{
  /// <summary>Marker for middleware — public controller actions (handled via Public controller).</summary>
  [AttributeUsage(AttributeTargets.Class | AttributeTargets.Method)]
  public sealed class AllowAnonymousApiAttribute : Attribute
  {
  }
}