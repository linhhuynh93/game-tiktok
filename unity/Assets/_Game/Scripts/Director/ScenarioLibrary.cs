using System.Collections.Generic;
using System.IO;
using UnityEngine;

namespace TinySiege.Director
{
    /// <summary>
    /// Loads hand scenarios from disk: every scenarios/*.json (one scenario per file) plus
    /// scenarios/_lines.json (line id → subtitle). Files starting with '_' aren't scenarios.
    /// Looks in StreamingAssets/scenarios (builds) first, then the repo's scenarios/ folder (Editor).
    /// </summary>
    public class ScenarioLibrary
    {
        public readonly List<Scenario> Scenarios = new();
        readonly Dictionary<string, string> lines = new();
        public string SourceDir { get; private set; }

        public static string FindDir()
        {
            var streaming = Path.Combine(Application.streamingAssetsPath, "scenarios");
            if (Directory.Exists(streaming)) return streaming;
            var repo = Path.GetFullPath(Path.Combine(Application.dataPath, "../../scenarios"));
            return Directory.Exists(repo) ? repo : null;
        }

        public void Load()
        {
            Scenarios.Clear();
            lines.Clear();
            SourceDir = FindDir();
            if (SourceDir == null)
            {
                Debug.LogWarning("[Director] Không tìm thấy thư mục scenarios/");
                return;
            }

            var linesPath = Path.Combine(SourceDir, "_lines.json");
            if (File.Exists(linesPath))
            {
                try
                {
                    var book = JsonUtility.FromJson<LineBook>(File.ReadAllText(linesPath));
                    foreach (var l in book.lines)
                        if (!string.IsNullOrEmpty(l.id)) lines[l.id] = l.text;
                }
                catch (System.Exception e) { Debug.LogError($"[Director] _lines.json lỗi: {e.Message}"); }
            }

            foreach (var file in Directory.GetFiles(SourceDir, "*.json"))
            {
                if (Path.GetFileName(file).StartsWith("_")) continue;
                try
                {
                    var sc = JsonUtility.FromJson<Scenario>(File.ReadAllText(file));
                    if (sc == null || string.IsNullOrEmpty(sc.id)) continue;
                    foreach (var id in sc.lines)
                        if (!lines.ContainsKey(id)) Debug.LogWarning($"[Director] {sc.id}: thiếu câu thoại '{id}' trong _lines.json");
                    Scenarios.Add(sc);
                }
                catch (System.Exception e) { Debug.LogError($"[Director] {Path.GetFileName(file)} lỗi: {e.Message}"); }
            }
            Debug.Log($"[Director] Nạp {Scenarios.Count} kịch bản, {lines.Count} câu thoại từ {SourceDir}");
        }

        public string LineText(string id) => lines.TryGetValue(id, out var t) ? t : id;
    }
}
