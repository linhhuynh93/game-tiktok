using System.Text;
using System.Collections.Generic;
using System.Linq;
using Unity.Profiling;
using UnityEditor.Profiling;
using UnityEditorInternal;

namespace TinySiege.EditorTools
{
    /// <summary>
    /// Automation "perf start" / "perf": frame time and garbage per frame over the last ~300 frames
    /// (ProfilerRecorder, works without opening the Profiler window).
    /// </summary>
    static class PerfProbe
    {
        const int Frames = 300;
        static ProfilerRecorder mainThread, gcAlloc, gcCount;

        public static string Start()
        {
            Stop();
            mainThread = ProfilerRecorder.StartNew(ProfilerCategory.Internal, "Main Thread", Frames);
            gcAlloc = ProfilerRecorder.StartNew(ProfilerCategory.Memory, "GC Allocated In Frame", Frames);
            gcCount = ProfilerRecorder.StartNew(ProfilerCategory.Memory, "GC Allocation In Frame Count", Frames);
            return "perf recording";
        }

        public static void Stop()
        {
            mainThread.Dispose();
            gcAlloc.Dispose();
            gcCount.Dispose();
        }

        static (double avg, double max, int n) Stats(ProfilerRecorder r)
        {
            if (!r.Valid || r.Count == 0) return (0, 0, 0);
            double sum = 0, max = 0;
            for (int i = 0; i < r.Count; i++)
            {
                double v = r.GetSample(i).Value;
                sum += v;
                if (v > max) max = v;
            }
            return (sum / r.Count, max, r.Count);
        }

        public static string Report()
        {
            var (mt, mtMax, n) = Stats(mainThread);
            var (gc, gcMax, _) = Stats(gcAlloc);
            var (cnt, cntMax, _) = Stats(gcCount);
            var sb = new StringBuilder();
            sb.Append($"perf over {n} frames: main thread avg {mt / 1e6:0.00} ms (max {mtMax / 1e6:0.00})");
            sb.Append($" | GC alloc avg {gc / 1024:0.0} KB/frame (max {gcMax / 1024:0.0}), {cnt:0} allocs/frame (max {cntMax:0})");
            return sb.ToString();
        }
    
        // ---- deep: which samples allocate (Profiler recording, aggregated by sample path)

        public static string DeepStart()
        {
            ProfilerDriver.ClearAllFrames();
            ProfilerDriver.profileEditor = true;
            ProfilerDriver.enabled = true;
            return "profiler recording (editor + play mode)";
        }

        public static string DeepReport(bool time = false, int top = 25)
        {
            ProfilerDriver.enabled = false;
            int first = ProfilerDriver.firstFrameIndex, last = ProfilerDriver.lastFrameIndex;
            if (last < 0) return "no frames";
            var gc = new Dictionary<string, double>();
            int col = time ? HierarchyFrameDataView.columnTotalTime : HierarchyFrameDataView.columnGcMemory;
            int frames = 0;
            for (int f = System.Math.Max(first, last - 120); f <= last; f++)
            {
                using var view = ProfilerDriver.GetHierarchyFrameDataView(f, 0,
                    HierarchyFrameDataView.ViewModes.MergeSamplesWithTheSameName, col, false);
                if (view == null || !view.valid) continue;
                frames++;
                var children = new List<int>();
                void Walk(int id, string path, int depth)
                {
                    children.Clear();
                    view.GetItemChildren(id, children);
                    var kids = children.ToArray();
                    double childGc = 0;
                    foreach (var c in kids) childGc += view.GetItemColumnDataAsDouble(c, col);
                    double total = view.GetItemColumnDataAsDouble(id, col);
                    double self = time ? total : total - childGc; // time: inclusive per path
                    if (self > 0 && id != view.GetRootItemID())
                    {
                        gc.TryGetValue(path, out double v);
                        gc[path] = v + self;
                    }
                    if (depth > (time ? 7 : 14)) return;
                    foreach (var c in kids) Walk(c, path + " > " + view.GetItemName(c), depth + 1);
                }
                Walk(view.GetRootItemID(), "", 0);
            }
            var sb = new StringBuilder(time ? $"inclusive ms, avg per frame over {frames} frames:\n" : $"self GC alloc, avg per frame over {frames} frames:\n");
            foreach (var kv in gc.OrderByDescending(k => k.Value).Take(top))
            {
                string path = kv.Key.Length > 170 ? "…" + kv.Key.Substring(kv.Key.Length - 170) : kv.Key;
                sb.Append(time ? $"{kv.Value / frames:0.00} ms  {path}\n" : $"{kv.Value / frames / 1024:0.00} KB  {path}\n");
            }
            return sb.ToString();
        }
    }
}
