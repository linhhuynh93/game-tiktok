using System.IO;
using UnityEngine;

namespace TinySiege.Director
{
    /// <summary>
    /// Finds the editable data folders (scenarios/, assets/audio/...) for the Editor and for builds:
    /// - Windows/Linux build: next to the .exe (dataPath = Game_Data, so "..").
    /// - macOS build: next to the .app (dataPath = Game.app/Contents, so "../..").
    /// - Editor: the repo root (dataPath = unity/Assets, so "../..").
    /// - Last resort: StreamingAssets (copied in by the build script).
    /// </summary>
    public static class GamePaths
    {
        static string[] roots;

        static string[] Roots => roots ??= new[]
        {
            Path.GetFullPath(Path.Combine(Application.dataPath, "..")),
            Path.GetFullPath(Path.Combine(Application.dataPath, "../..")),
            Application.streamingAssetsPath,
        };

        /// <summary>Absolute path of a repo-relative file or folder; the first root that has it wins.</summary>
        public static string Resolve(string relative)
        {
            if (Path.IsPathRooted(relative)) return relative;
            foreach (var root in Roots)
            {
                var p = Path.Combine(root, relative);
                if (Directory.Exists(p) || File.Exists(p)) return Path.GetFullPath(p);
            }
            return Path.GetFullPath(Path.Combine(Roots[1], relative)); // where it would be in the repo
        }
    }
}
