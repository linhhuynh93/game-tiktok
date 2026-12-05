using System;
using System.IO;
using System.Text;
using UnityEditor;
using UnityEditor.Build.Reporting;
using UnityEngine;

namespace TinySiege.EditorTools
{
    /// <summary>
    /// Builds a ready-to-run folder: the game + scenarios/ + assets/audio/ next to it + the bridge
    /// (Node.js) + start scripts. Output: &lt;repo&gt;/Builds/&lt;Platform&gt;/TinySiegeLive/.
    /// Menu Tiny Siege → Build Windows / Build macOS, or automation "player win|mac".
    /// </summary>
    public static class PlayerBuilder
    {
        const string Scene = "Assets/_Game/Scenes/Main.unity";
        const string ProductFolder = "TinySiegeLive";

        static string Repo => Path.GetFullPath(Path.Combine(Application.dataPath, "../.."));

        [MenuItem("Tiny Siege/Build Windows")]
        public static void BuildWindowsMenu() => Debug.Log(Build(BuildTarget.StandaloneWindows64));

        [MenuItem("Tiny Siege/Build macOS")]
        public static void BuildMacMenu() => Debug.Log(Build(BuildTarget.StandaloneOSX));

        public static string Build(BuildTarget target)
        {
            bool win = target == BuildTarget.StandaloneWindows64;
            var group = BuildPipeline.GetBuildTargetGroup(target);
            if (!BuildPipeline.IsBuildTargetSupported(group, target))
                return $"ERROR chưa cài module build cho {target} (Unity Hub → Add modules), hoặc cần mở lại Unity sau khi cài";

            // macOS refuses to build an app that uses the Microphone without saying why (mic ducking, F11).
            if (string.IsNullOrEmpty(PlayerSettings.iOS.microphoneUsageDescription))
            {
                PlayerSettings.iOS.microphoneUsageDescription = "Nghe giọng người trực để vặn nhỏ nhạc và tạm dừng bàn tay khi bạn nói (phím F11).";
                AssetDatabase.SaveAssets();
            }

            string outDir = Path.Combine(Repo, "Builds", win ? "Windows" : "macOS", ProductFolder);
            if (Directory.Exists(outDir)) Directory.Delete(outDir, true);
            Directory.CreateDirectory(outDir);
            string exe = Path.Combine(outDir, win ? "TinySiegeLive.exe" : "Tiny Siege Live.app");

            var report = BuildPipeline.BuildPlayer(new BuildPlayerOptions
            {
                scenes = new[] { Scene },
                locationPathName = exe,
                target = target,
                targetGroup = group,
                options = BuildOptions.None,
            });
            var s = report.summary;
            if (s.result != BuildResult.Succeeded)
                return $"ERROR build {s.result}: {s.totalErrors} lỗi (xem Console)";
            if (!File.Exists(exe) && !Directory.Exists(exe))
                return $"ERROR Unity báo build xong nhưng không thấy {exe}. Có trong thư mục: " +
                       string.Join(", ", Directory.GetFileSystemEntries(outDir));

            // Debug symbols Unity puts next to the game: keep them out of what we hand out.
            foreach (var d in Directory.GetDirectories(outDir, "*_BackUpThisFolder_ButDontShipItWithYourGame"))
                Directory.Delete(d, true);
            foreach (var d in Directory.GetDirectories(outDir, "*_BurstDebugInformation_DoNotShip"))
                Directory.Delete(d, true);

            // Editable data next to the game (GamePaths looks there first).
            CopyDir(Path.Combine(Repo, "scenarios"), Path.Combine(outDir, "scenarios"));
            CopyDir(Path.Combine(Repo, "assets", "audio"), Path.Combine(outDir, "assets", "audio"));
            // The bridge, without secrets, caches or tests.
            string bridgeSrc = Path.Combine(Repo, "bridge"), bridgeDst = Path.Combine(outDir, "bridge");
            foreach (var d in new[] { "src", "config", "node_modules" })
                CopyDir(Path.Combine(bridgeSrc, d), Path.Combine(bridgeDst, d));
            foreach (var f in new[] { "package.json", "package-lock.json", "README.md" })
                if (File.Exists(Path.Combine(bridgeSrc, f))) File.Copy(Path.Combine(bridgeSrc, f), Path.Combine(bridgeDst, f));
            File.Copy(Path.Combine(Repo, ".env.example"), Path.Combine(bridgeDst, ".env.example"));
            WriteScripts(outDir, win);

            return $"build OK {target}: {outDir} ({s.totalSize / 1048576f:0} MB game, {s.totalTime.TotalSeconds:0}s)";
        }

        static void CopyDir(string src, string dst)
        {
            if (!Directory.Exists(src)) return;
            Directory.CreateDirectory(dst);
            foreach (var f in Directory.GetFiles(src))
            {
                string name = Path.GetFileName(f);
                if (name == ".DS_Store" || name == ".env" || name.EndsWith(".meta")) continue;
                File.Copy(f, Path.Combine(dst, name), true);
            }
            foreach (var d in Directory.GetDirectories(src)) CopyDir(d, Path.Combine(dst, Path.GetFileName(d)));
        }

        static void WriteText(string path, string text, bool crlf)
        {
            if (crlf) text = text.Replace("\r\n", "\n").Replace("\n", "\r\n");
            File.WriteAllText(path, text, new UTF8Encoding(false));
        }

        static void WriteScripts(string outDir, bool win)
        {
            if (win)
            {
                const string check = @"@echo off
chcp 65001 >nul
cd /d ""%~dp0""
where node >nul 2>nul || (echo Can cai Node.js 22 tro len: https://nodejs.org & pause & exit /b 1)
";
                WriteText(Path.Combine(outDir, "start.bat"), check + @"if not exist ""bridge\.env"" (
  copy ""bridge\.env.example"" ""bridge\.env"" >nul
  echo Da tao bridge\.env - dien TIKTOK_USERNAME [ten kenh dang live, khong co @], luu lai roi chay start.bat lan nua.
  notepad ""bridge\.env""
  exit /b 0
)
start ""Tiny Siege Bridge"" /D ""%~dp0bridge"" cmd /k node src/index.js
timeout /t 2 >nul
start """" ""%~dp0TinySiegeLive.exe""
", true);
                WriteText(Path.Combine(outDir, "start-simulate.bat"), check + @"start ""Tiny Siege Bridge (gia lap)"" /D ""%~dp0bridge"" cmd /k node src/index.js --simulate --auto --rate 2
timeout /t 2 >nul
start """" ""%~dp0TinySiegeLive.exe""
", true);
            }
            else
            {
                WriteText(Path.Combine(outDir, "start.command"), @"#!/bin/bash
cd ""$(dirname ""$0"")""
command -v node >/dev/null || { echo 'Cần cài Node.js 22+: https://nodejs.org'; read; exit 1; }
[ -f bridge/.env ] || { cp bridge/.env.example bridge/.env; echo 'Điền TIKTOK_USERNAME trong bridge/.env rồi chạy lại.'; open -e bridge/.env; exit 0; }
(cd bridge && node src/index.js) &
sleep 2
open ""Tiny Siege Live.app""
wait
", false);
            }

            string run = win ? "start.bat" : "start.command";
            WriteText(Path.Combine(outDir, "HUONG-DAN.txt"), $@"TINY SIEGE LIVE - HUONG DAN CHAY

CAN CO
- Node.js 22 tro len (https://nodejs.org). Bridge nhan comment/qua tu TikTok va doc ten nguoi xem.
- OBS de phat len TikTok.

CHAY THU (khong can live)
- {(win ? "Double-click start-simulate.bat" : "Mo Terminal: cd bridge && node src/index.js --simulate --auto, roi mo app")}: nguoi xem gia lap tu comment, tang qua.

LIVE THAT
1. Double-click {run}. Lan dau no tao bridge\.env va mo ra: dien TIKTOK_USERNAME=ten_kenh (khong co @), luu, chay lai {run}.
2. Cua so ""Tiny Siege Bridge"" phai bao da noi TikTok. Game tu noi vao bridge.
3. OBS: them nguon Window Capture / Game Capture chon cua so TinySiegeLive, canvas 1080x1920.

PHIM TAT (bam khi cua so game dang duoc chon)
- F1  : hien/an lop debug (CHU Y: lop nay lot len stream)
- F2  : doi cua so: vua man hinh <-> dung 1080x1920 (net nhat cho OBS, can man hinh doc)
- F4  : vong choi: dang chay = DUNG sau van nay (bam lai de bo) / dang dung = CHAY TIEP van moi
- F5-F10 : ban tay lam hanh dong (xem scenarios\_operator.json)
- F11 : bat/tat mic (nhac nho lai khi ban noi)
- F12 : ban tay tu dong bat/tat

SUA NOI DUNG KHONG CAN BUILD LAI
- scenarios\*.json : kich ban ban tay, cau thoai (scenarios\_lines.json), phim tat (_operator.json)
- scenarios\_operator.json : autoRestart (het van tu chay van moi, mac dinh true),
  stopAfterMatches (tu dung sau N van, 0 = chay mai den khi bam F4)
- assets\audio\lines\ : file thu am cau thoai (ten = id cau thoai, .wav/.ogg/.mp3)
- bridge\config\ : giong doc (tts.json), tu cam (banned-words.txt)

KIEM TRA NHANH (khi co loi)
- {(win ? "Mo cmd trong thu muc nay, chay: TinySiegeLive.exe -selftest selftest 25" : "Terminal: \"Tiny Siege Live.app/Contents/MacOS/Tiny Siege Live\" -selftest selftest 25")}
  Game tu chay 25 giay roi tat, ghi selftest\selftest.txt (tim thay kich ban chua, noi bridge chua, fps) va selftest.png.

DU LIEU NGUOI XEM (cap, bang xep hang)
- {(win ? @"%USERPROFILE%\AppData\LocalLow\DefaultCompany\Tiny Siege Live\viewers.json" : "~/Library/Application Support/DefaultCompany/Tiny Siege Live/viewers.json")}
", win);
        }
    }
}
