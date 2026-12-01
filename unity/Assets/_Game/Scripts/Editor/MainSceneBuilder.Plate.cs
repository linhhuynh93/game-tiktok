using System;
using System.Globalization;
using System.IO;
using System.Text;
using System.Text.RegularExpressions;
using TinySiege.Castle;
using UnityEditor;
using UnityEngine;
using Object = UnityEngine.Object;

namespace TinySiege.EditorTools
{
    /// <summary>
    /// Real-photo table (step 8). When &lt;repo&gt;/assets/table/plate.json exists, the scene uses a
    /// photo of a real table as the background, the camera is placed from an fSpy calibration and
    /// the 3D table becomes an invisible shadow catcher. Without the file the 3D table is used.
    ///
    /// fSpy setup (see assets/table/README.md): axes X = right across the table, Y = away from the
    /// viewer along the table, Z = up; origin on the table centre; reference distance in cm.
    /// </summary>
    public static partial class MainSceneBuilder
    {
        const string PlateArtDir = ArtDir + "/Plate";

        [Serializable]
        public class PlateSettings
        {
            [Tooltip("Ảnh mặt bàn, cạnh file plate.json")] public string image = "table.jpg";
            [Tooltip("File 'Export camera parameters' của fSpy")] public string camera = "table_camera.json";
            [Tooltip("Bề rộng thật của mặt bàn (cm). Có thì cả thế giới được co giãn để bàn thật = bàn game (14 đơn vị).")]
            public float tableWidthCm;
            [Tooltip("Dùng khi không có tableWidthCm: số đơn vị game cho 1 đơn vị fSpy (cm → 0.1).")]
            public float unitsPerFspyUnit = 0.1f;
            [Tooltip("Điểm trong game ứng với gốc toạ độ fSpy (mặc định: tâm mặt bàn).")]
            public float[] origin;
            [Tooltip("Hướng nắng (Euler độ) cho khớp bóng trong ảnh.")]
            public float[] lightEuler = { 58f, -30f, 0f };
            [Range(0f, 1f)] public float shadowAlpha = 0.6f;
        }

        public class FspyCamera
        {
            public Matrix4x4 cameraToWorld; // fSpy space: right-handed, Z up; camera looks along its -Z
            public float verticalFovDeg;
            public int imageWidth, imageHeight;
            public Vector2 principalPoint;
        }

        static string RepoRoot => Path.GetFullPath(Path.Combine(Application.dataPath, "../.."));
        public static string PlateDir => Path.Combine(RepoRoot, "assets/table");

        static PlateSettings LoadPlateSettings()
        {
            string path = Path.Combine(PlateDir, "plate.json");
            if (!File.Exists(path)) return null;
            var s = JsonUtility.FromJson<PlateSettings>(File.ReadAllText(path));
            if (!File.Exists(Path.Combine(PlateDir, s.image)) || !File.Exists(Path.Combine(PlateDir, s.camera)))
            {
                Debug.LogError($"[TinySiege] plate.json có nhưng thiếu {s.image} hoặc {s.camera} trong {PlateDir}; dùng bàn 3D.");
                return null;
            }
            return s;
        }

        // ------------------------------------------------------------------ fSpy I/O

        static float Num(string json, string key)
        {
            var m = Regex.Match(json, $"\"{key}\"\\s*:\\s*(-?[0-9.eE+-]+)");
            if (!m.Success) throw new FormatException($"fSpy JSON thiếu '{key}'");
            return float.Parse(m.Groups[1].Value, CultureInfo.InvariantCulture);
        }

        public static FspyCamera ParseFspy(string json)
        {
            var c = new FspyCamera
            {
                verticalFovDeg = Num(json, "verticalFieldOfView") * Mathf.Rad2Deg,
                imageWidth = (int)Num(json, "imageWidth"),
                imageHeight = (int)Num(json, "imageHeight"),
            };
            var pp = Regex.Match(json, "\"principalPoint\"\\s*:\\s*\\{[^}]*\\}");
            if (pp.Success) c.principalPoint = new Vector2(Num(pp.Value, "x"), Num(pp.Value, "y"));
            int at = json.IndexOf("\"cameraTransform\"", StringComparison.Ordinal);
            if (at < 0) throw new FormatException("fSpy JSON thiếu 'cameraTransform'");
            var nums = Regex.Matches(json.Substring(at), "-?[0-9]+(\\.[0-9]+)?([eE][-+]?[0-9]+)?");
            if (nums.Count < 16) throw new FormatException("cameraTransform không đủ 16 số");
            var m4 = new Matrix4x4();
            for (int i = 0; i < 16; i++) m4[i / 4, i % 4] = float.Parse(nums[i].Value, CultureInfo.InvariantCulture);
            c.cameraToWorld = m4;
            return c;
        }

        /// <summary>Same layout as fSpy's "Export camera parameters" (only the fields we read, plus a few for humans).</summary>
        public static string WriteFspy(FspyCamera c)
        {
            string F(float v) => v.ToString("R", CultureInfo.InvariantCulture);
            var sb = new StringBuilder();
            sb.Append("{\n  \"principalPoint\": { \"x\": ").Append(F(c.principalPoint.x)).Append(", \"y\": ").Append(F(c.principalPoint.y)).Append(" },\n");
            sb.Append("  \"cameraTransform\": { \"rows\": [");
            for (int r = 0; r < 4; r++)
                sb.Append(r == 0 ? "" : ", ").Append($"[{F(c.cameraToWorld[r, 0])}, {F(c.cameraToWorld[r, 1])}, {F(c.cameraToWorld[r, 2])}, {F(c.cameraToWorld[r, 3])}]");
            sb.Append("] },\n");
            float aspect = (float)c.imageWidth / c.imageHeight;
            float h = 2f * Mathf.Atan(Mathf.Tan(c.verticalFovDeg * 0.5f * Mathf.Deg2Rad) * aspect);
            sb.Append("  \"horizontalFieldOfView\": ").Append(F(h)).Append(",\n");
            sb.Append("  \"verticalFieldOfView\": ").Append(F(c.verticalFovDeg * Mathf.Deg2Rad)).Append(",\n");
            sb.Append("  \"imageWidth\": ").Append(c.imageWidth).Append(",\n  \"imageHeight\": ").Append(c.imageHeight).Append("\n}\n");
            return sb.ToString();
        }

        // fSpy (X right, Y away, Z up; right-handed) <-> Unity (X right, Y up, Z away; left-handed).
        static Vector3 FromFspy(Vector3 v) => new(v.x, v.z, v.y);
        static Vector3 ToFspy(Vector3 v) => new(v.x, v.z, v.y);

        static float PlateScale(PlateSettings s) => s.tableWidthCm > 0f ? TableArea.width / s.tableWidthCm : s.unitsPerFspyUnit;

        static Vector3 PlateOrigin(PlateSettings s) =>
            s.origin != null && s.origin.Length == 3 ? new Vector3(s.origin[0], s.origin[1], s.origin[2])
                                                     : new Vector3(TableArea.center.x, 0f, TableArea.center.y);

        public static void CameraFromFspy(FspyCamera c, Vector3 origin, float scale, out Vector3 position, out Quaternion rotation)
        {
            var m = c.cameraToWorld;
            Vector3 up = FromFspy(m.GetColumn(1));
            Vector3 back = FromFspy(m.GetColumn(2));
            position = origin + FromFspy(m.GetColumn(3)) * scale;
            rotation = Quaternion.LookRotation(-back, up);
        }

        /// <summary>Test helper: the fSpy calibration a camera at this pose would produce.</summary>
        public static FspyCamera FspyFromCamera(Camera cam, int width, int height, Vector3 origin, float scale)
        {
            var t = cam.transform;
            var m = Matrix4x4.identity;
            m.SetColumn(0, ToFspy(t.right));
            m.SetColumn(1, ToFspy(t.up));
            m.SetColumn(2, ToFspy(-t.forward));
            var p = ToFspy((t.position - origin) / scale);
            m.SetColumn(3, new Vector4(p.x, p.y, p.z, 1f));
            return new FspyCamera { cameraToWorld = m, verticalFovDeg = cam.fieldOfView, imageWidth = width, imageHeight = height };
        }

        // ------------------------------------------------------------------ scene

        /// <summary>Applies the photo mode to the camera, light and table. Returns false when not configured.</summary>
        static bool ApplyPlate(PlateSettings s, Camera cam, GameObject table, Light sun)
        {
            var fspy = ParseFspy(File.ReadAllText(Path.Combine(PlateDir, s.camera)));
            if (fspy.principalPoint.sqrMagnitude > 1e-4f)
                Debug.LogWarning("[TinySiege] fSpy principal point không ở giữa ảnh; bỏ qua (để mặc định 'Image midpoint' trong fSpy).");
            CameraFromFspy(fspy, PlateOrigin(s), PlateScale(s), out var pos, out var rot);
            cam.transform.SetPositionAndRotation(pos, rot);
            cam.fieldOfView = fspy.verticalFovDeg;

            // Photo → project asset (re-copied on every build so edits in assets/table show up).
            Directory.CreateDirectory(PlateArtDir);
            string ext = Path.GetExtension(s.image);
            string texPath = $"{PlateArtDir}/TablePhoto{ext}";
            File.Copy(Path.Combine(PlateDir, s.image), texPath, true);
            AssetDatabase.ImportAsset(texPath, ImportAssetOptions.ForceUpdate);
            var ti = (TextureImporter)AssetImporter.GetAtPath(texPath);
            ti.maxTextureSize = 4096;
            ti.mipmapEnabled = false;
            ti.wrapMode = TextureWrapMode.Clamp;
            ti.textureCompression = TextureImporterCompression.CompressedHQ;
            ti.npotScale = TextureImporterNPOTScale.None;
            ti.SaveAndReimport();
            var tex = AssetDatabase.LoadAssetAtPath<Texture2D>(texPath);

            var plateMat = Mat("TablePhoto", "Universal Render Pipeline/Unlit");
            plateMat.SetTexture("_BaseMap", tex);
            plateMat.SetColor("_BaseColor", Color.white);
            plateMat.renderQueue = 1000; // Background: everything draws over it
            var quad = GameObject.CreatePrimitive(PrimitiveType.Quad);
            quad.name = "TablePhoto";
            Object.DestroyImmediate(quad.GetComponent<Collider>());
            quad.transform.SetParent(cam.transform, false);
            var r = quad.GetComponent<MeshRenderer>();
            r.sharedMaterial = plateMat;
            r.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
            r.receiveShadows = false;
            var plate = cam.gameObject.AddComponent<TablePlate>();
            var so = new SerializedObject(plate);
            so.FindProperty("quad").objectReferenceValue = r;
            so.FindProperty("photoVerticalFov").floatValue = fspy.verticalFovDeg;
            so.FindProperty("photoAspect").floatValue = (float)fspy.imageWidth / fspy.imageHeight;
            so.ApplyModifiedPropertiesWithoutUndo();
            cam.clearFlags = CameraClearFlags.SolidColor;
            cam.backgroundColor = Color.black;

            // Table: keep collider and size for gameplay, show only the shadows cast on it.
            var catcher = Mat("ShadowCatcher", "TinySiege/ShadowCatcher");
            var c = new Color(0.06f, 0.035f, 0.02f, s.shadowAlpha);
            catcher.SetColor("_ShadowColor", c);
            table.GetComponent<Renderer>().sharedMaterial = catcher;
            table.GetComponent<Renderer>().shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;

            if (s.lightEuler != null && s.lightEuler.Length == 3)
                sun.transform.rotation = Quaternion.Euler(s.lightEuler[0], s.lightEuler[1], s.lightEuler[2]);
            Debug.Log($"[TinySiege] Bàn thật: camera {pos} fov {fspy.verticalFovDeg:0.0}°, ảnh {fspy.imageWidth}x{fspy.imageHeight}");
            return true;
        }

        // ------------------------------------------------------------------ synthetic test

        /// <summary>
        /// Writes a fake "real table" into assets/table/: a render of the 3D table alone from a
        /// slightly different camera, its fSpy-format calibration and plate.json. Building the scene
        /// afterwards must line the game up with the picture. Returns a summary.
        /// </summary>
        public static string WriteSyntheticPlate(int width, int height, Vector3 camOffset, float fov)
        {
            var cam = Camera.main;
            if (cam == null) return "ERROR no camera";
            var keepPos = cam.transform.position; var keepRot = cam.transform.rotation; float keepFov = cam.fieldOfView;
            var hidden = new System.Collections.Generic.List<GameObject>();
            foreach (var go in UnityEngine.SceneManagement.SceneManager.GetActiveScene().GetRootGameObjects())
                if (go.activeSelf && go.name != "Table" && go != cam.gameObject && go.GetComponent<Light>() == null
                    && go.GetComponent<ReflectionProbe>() == null && go.name != "PostFX")
                { go.SetActive(false); hidden.Add(go); }
            try
            {
                var target = new Vector3(0f, 0f, 6f);
                cam.transform.position = keepPos + camOffset;
                cam.transform.LookAt(target);
                cam.fieldOfView = fov;
                var rt = new RenderTexture(width, height, 24);
                cam.targetTexture = rt;
                cam.Render();
                cam.targetTexture = null;
                RenderTexture.active = rt;
                var tex = new Texture2D(width, height, TextureFormat.RGB24, false);
                tex.ReadPixels(new Rect(0, 0, width, height), 0, 0);
                tex.Apply();
                RenderTexture.active = null;
                Directory.CreateDirectory(PlateDir);
                File.WriteAllBytes(Path.Combine(PlateDir, "table.jpg"), tex.EncodeToJPG(92));
                Object.DestroyImmediate(tex);
                rt.Release(); Object.DestroyImmediate(rt);

                var s = new PlateSettings { tableWidthCm = 140f };
                var fspy = FspyFromCamera(cam, width, height, PlateOrigin(s), PlateScale(s));
                File.WriteAllText(Path.Combine(PlateDir, "table_camera.json"), WriteFspy(fspy));
                File.WriteAllText(Path.Combine(PlateDir, "plate.json"), JsonUtility.ToJson(s, true));
                return $"synthetic plate {width}x{height} cam={cam.transform.position} fov={fov} → {PlateDir}";
            }
            finally
            {
                foreach (var go in hidden) go.SetActive(true);
                cam.transform.SetPositionAndRotation(keepPos, keepRot);
                cam.fieldOfView = keepFov;
            }
        }
    }
}
