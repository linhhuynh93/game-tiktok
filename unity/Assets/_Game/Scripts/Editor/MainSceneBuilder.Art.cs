using System.Collections.Generic;
using System.IO;
using System.Linq;
using TinySiege.Castle;
using TinySiege.Units;
using TMPro;
using UnityEditor;
using UnityEditor.Animations;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;
using Object = UnityEngine.Object;

namespace TinySiege.EditorTools
{
    /// <summary>
    /// Art pass of the scene builder: room HDRI, PBR wood table, post-processing,
    /// Kenney castle kit, decor, animated unit variants, arrows, portal/hand shaders.
    /// All downloaded art is CC0 (see Assets/_Game/Art/CREDITS.md).
    /// </summary>
    public static partial class MainSceneBuilder
    {
        const string ArtDir = Root + "/Art";
        const string KitDir = ArtDir + "/Kenney/CastleKit";
        const string CharDir = ArtDir + "/Kenney/MiniCharacters";
        const string EnvDir = ArtDir + "/Environment";
        const string ShaderDir = ArtDir + "/Shaders";

        const float UnitHeight = 0.7f;    // soldier height in world units (7 cm)
        const float CastleCell = 1.0f;    // one castle-kit cell in world units (castle ≈ 3 x 3)
        const float DecorCell = 0.95f;
        const float WatchtowerCell = 1.0f;       // hexagon tower width
        const float WatchtowerX = 3.4f;           // distance from the castle's centre line
        const float WatchtowerDz = -0.4f;         // a little in front of the castle (toward the camera)
        const float WatchtowerFloorOffset = 0.14f;  // stand a bit proud of the parapet so viewers see who it is

        // ------------------------------------------------------------------ import

        /// <summary>Art copied in before ArtImportSettings existed keeps stale settings: reimport once.</summary>
        static void EnsureArtImported()
        {
            var knight = AssetImporter.GetAtPath($"{CharDir}/character-knight.fbx") as ModelImporter;
            var hdr = AssetImporter.GetAtPath($"{EnvDir}/poly_haven_studio_4k.hdr") as TextureImporter;
            bool stale = (knight != null && knight.animationType != ModelImporterAnimationType.Generic) ||
                         (hdr != null && hdr.mipmapEnabled);
            if (!stale) return;
            Debug.Log("[TinySiege] Re-import art với thiết lập mới...");
            foreach (var guid in AssetDatabase.FindAssets("", new[] { KitDir, CharDir, EnvDir }))
            {
                var path = AssetDatabase.GUIDToAssetPath(guid);
                if (!AssetDatabase.IsValidFolder(path)) AssetDatabase.ImportAsset(path, ImportAssetOptions.ForceUpdate);
            }
        }

        // ------------------------------------------------------------------ materials

        static Material Mat(string name, string shaderName)
        {
            string path = $"{MatDir}/{name}.mat";
            var shader = Shader.Find(shaderName);
            if (shader == null) Debug.LogError($"[TinySiege] Không thấy shader '{shaderName}'");
            var m = AssetDatabase.LoadAssetAtPath<Material>(path);
            if (m == null)
            {
                m = new Material(shader) { name = name };
                AssetDatabase.CreateAsset(m, path);
            }
            else if (shader != null && m.shader != shader) m.shader = shader;
            EditorUtility.SetDirty(m);
            return m;
        }

        static Material AtlasMaterial(string name, string texturePath, float smoothness)
        {
            var m = Mat(name, "Universal Render Pipeline/Lit");
            m.SetTexture("_BaseMap", AssetDatabase.LoadAssetAtPath<Texture2D>(texturePath));
            m.SetColor("_BaseColor", Color.white);
            m.SetFloat("_Smoothness", smoothness);
            m.SetFloat("_Metallic", 0f);
            m.enableInstancing = true;
            return m;
        }

        static Material WoodTableMaterial()
        {
            var m = Mat("WoodTable", "Universal Render Pipeline/Lit");
            m.SetTexture("_BaseMap", AssetDatabase.LoadAssetAtPath<Texture2D>($"{EnvDir}/wood_table_001_diff_2k.jpg"));
            m.SetColor("_BaseColor", new Color(0.78f, 0.72f, 0.68f)); // a touch darker, like the walnut table in the reference
            m.SetTexture("_BumpMap", AssetDatabase.LoadAssetAtPath<Texture2D>($"{EnvDir}/wood_table_001_nor_gl_2k.jpg"));
            m.SetFloat("_BumpScale", 0.6f);
            m.EnableKeyword("_NORMALMAP");
            var smooth = SmoothnessFromRoughness($"{EnvDir}/wood_table_001_rough_2k.jpg", $"{EnvDir}/wood_table_001_smooth_2k.png");
            if (smooth != null)
            {
                m.SetTexture("_MetallicGlossMap", smooth);
                m.EnableKeyword("_METALLICSPECGLOSSMAP");
            }
            m.SetFloat("_Smoothness", 0.8f); // scales the map's smoothness
            m.SetFloat("_Metallic", 0f);
            // Table top is 1.4 m x 2.2 m; one texture repeat ≈ 1 m.
            m.SetTextureScale("_BaseMap", new Vector2(1.4f, 2.2f));
            return m;
        }

        /// <summary>URP Lit wants smoothness in alpha; Poly Haven ships roughness. Convert once.</summary>
        static Texture2D SmoothnessFromRoughness(string roughPath, string outPath)
        {
            if (!File.Exists(outPath))
            {
                if (!File.Exists(roughPath)) return null;
                var src = new Texture2D(2, 2);
                src.LoadImage(File.ReadAllBytes(roughPath));
                var px = src.GetPixels32();
                for (int i = 0; i < px.Length; i++) px[i] = new Color32(0, 0, 0, (byte)(255 - px[i].r));
                var dst = new Texture2D(src.width, src.height, TextureFormat.RGBA32, false);
                dst.SetPixels32(px);
                File.WriteAllBytes(outPath, dst.EncodeToPNG());
                Object.DestroyImmediate(src);
                Object.DestroyImmediate(dst);
                AssetDatabase.ImportAsset(outPath);
            }
            return AssetDatabase.LoadAssetAtPath<Texture2D>(outPath);
        }

        static Material HandMaterial()
        {
            var m = Mat("HandQuest", "TinySiege/HandSkin");
            // A thin rim, not a glowing pole: the forearm is long and Bloom amplifies HDR edges.
            m.SetFloat("_OutlineIntensity", 1.3f);
            m.SetFloat("_OutlineWidth", 0.012f);
            m.SetFloat("_RimIntensity", 0.9f);
            return m;
        }

        /// <summary>Unlit bar colours: back, green, yellow, red.</summary>
        static Material[] HealthBarMaterials()
        {
            Material M(string name, Color c)
            {
                var m = Mat(name, "Universal Render Pipeline/Unlit");
                m.SetColor("_BaseColor", c);
                m.enableInstancing = true;
                return m;
            }
            return new[]
            {
                M("HealthBarBack", new Color(0.04f, 0.03f, 0.03f)),
                M("HealthBarGreen", new Color(0.3f, 1.0f, 0.35f)),
                M("HealthBarYellow", new Color(1.0f, 0.8f, 0.15f)),
                M("HealthBarRed", new Color(1.0f, 0.2f, 0.15f)),
            };
        }

        static Material PortalMaterial() => Mat("PortalSwirl", "TinySiege/Portal");

        // ------------------------------------------------------------------ environment

        /// <summary>Room HDRI as background + ambient light, plus a reflection probe for the varnished wood.</summary>
        static void BuildEnvironment(Camera cam)
        {
            var hdr = AssetDatabase.LoadAssetAtPath<Texture2D>($"{EnvDir}/poly_haven_studio_4k.hdr");
            var sky = Mat("RoomSky", "Skybox/Panoramic");
            sky.SetTexture("_MainTex", hdr);
            sky.SetFloat("_Mapping", 1f);
            sky.EnableKeyword("_MAPPING_LATITUDE_LONGITUDE_LAYOUT");
            sky.DisableKeyword("_MAPPING_6_FRAMES_LAYOUT");
            sky.SetFloat("_ImageType", 0f);
            sky.SetFloat("_Exposure", 0.85f);
            sky.SetFloat("_Rotation", 200f);

            RenderSettings.skybox = sky;
            RenderSettings.ambientMode = AmbientMode.Skybox;
            RenderSettings.ambientIntensity = 1f;
            RenderSettings.defaultReflectionMode = DefaultReflectionMode.Skybox;
            RenderSettings.reflectionIntensity = 1f;
            cam.clearFlags = CameraClearFlags.Skybox;

            var probeGo = new GameObject("ReflectionProbe");
            probeGo.transform.position = new Vector3(0f, 3f, 2f);
            var probe = probeGo.AddComponent<ReflectionProbe>();
            probe.mode = ReflectionProbeMode.Realtime;
            probe.refreshMode = ReflectionProbeRefreshMode.OnAwake;
            probe.timeSlicingMode = ReflectionProbeTimeSlicingMode.NoTimeSlicing;
            probe.size = new Vector3(60f, 40f, 70f);
            probe.resolution = 256;
            probe.hdr = true;

            DynamicGI.UpdateEnvironment();
        }

        static void ConfigureCameraLook(Camera cam)
        {
            var data = cam.GetUniversalAdditionalCameraData();
            data.renderPostProcessing = true;
            data.antialiasing = AntialiasingMode.SubpixelMorphologicalAntiAliasing;
            data.antialiasingQuality = AntialiasingQuality.High;
            data.renderShadows = true;
        }

        /// <summary>Warm, filmic grade with a miniature (tilt-shift-like) far blur.
        /// photo: the background is a real photo, so leave its colours alone and don't blur it.</summary>
        static void BuildPostFx(bool photo = false)
        {
            string path = $"{ConfigDir}/PostFX.asset";
            var profile = AssetDatabase.LoadAssetAtPath<VolumeProfile>(path);
            if (profile == null)
            {
                profile = ScriptableObject.CreateInstance<VolumeProfile>();
                AssetDatabase.CreateAsset(profile, path);
            }
            foreach (var c in profile.components.ToArray()) Object.DestroyImmediate(c, true);
            profile.components.Clear();

            T Add<T>() where T : VolumeComponent
            {
                var c = profile.Add<T>(true);
                c.name = typeof(T).Name;
                AssetDatabase.AddObjectToAsset(c, profile);
                return c;
            }

            Add<Tonemapping>().mode.Override(photo ? TonemappingMode.None : TonemappingMode.ACES);

            var bloom = Add<Bloom>();
            bloom.threshold.Override(1.0f);
            bloom.intensity.Override(0.8f);
            bloom.scatter.Override(0.65f);
            bloom.highQualityFiltering.Override(true);

            var vignette = Add<Vignette>();
            vignette.intensity.Override(0.3f);
            vignette.smoothness.Override(0.45f);

            // Real photo: keep its colours and focus.
            if (!photo)
            {
                var color = Add<ColorAdjustments>();
                color.postExposure.Override(0.25f);
                color.contrast.Override(14f);
                color.saturation.Override(8f);

                var wb = Add<WhiteBalance>();
                wb.temperature.Override(10f);

                var dof = Add<DepthOfField>();
                dof.mode.Override(DepthOfFieldMode.Gaussian);
                // Far table edge is ~31 units away: keep it sharp (units climb up there), blur the room behind.
                dof.gaussianStart.Override(33f);
                dof.gaussianEnd.Override(70f);
                dof.gaussianMaxRadius.Override(1.4f);
                dof.highQualitySampling.Override(true);
            }

            EditorUtility.SetDirty(profile);
            AssetDatabase.SaveAssets();

            var vol = new GameObject("PostFX").AddComponent<Volume>();
            vol.isGlobal = true;
            vol.sharedProfile = profile;
        }

        // ------------------------------------------------------------------ kit helpers

        static GameObject LoadModel(string path)
        {
            var go = AssetDatabase.LoadAssetAtPath<GameObject>(path);
            if (go == null) Debug.LogError($"[TinySiege] Thiếu model {path}");
            return go;
        }

        static Transform Kit(string piece, Transform parent, Material mat, Vector3 localPos, float yaw = 0f)
        {
            var src = LoadModel($"{KitDir}/{piece}.fbx");
            if (src == null) return null;
            var go = (GameObject)Object.Instantiate(src, parent, false);
            go.name = piece;
            go.transform.localPosition = localPos;
            go.transform.localRotation = Quaternion.Euler(0f, yaw, 0f) * go.transform.localRotation;
            SetAllMaterials(go, mat);
            return go.transform;
        }

        static void SetAllMaterials(GameObject go, Material mat)
        {
            foreach (var r in go.GetComponentsInChildren<Renderer>(true))
            {
                var mats = new Material[r.sharedMaterials.Length];
                for (int i = 0; i < mats.Length; i++) mats[i] = mat;
                r.sharedMaterials = mats;
            }
        }

        static Bounds RenderBounds(GameObject go)
        {
            var rs = go.GetComponentsInChildren<Renderer>();
            if (rs.Length == 0) return new Bounds(go.transform.position, Vector3.zero);
            var b = rs[0].bounds;
            foreach (var r in rs) b.Encapsulate(r.bounds);
            return b;
        }

        /// <summary>Native size of one kit cell (the kit is modelled on a 1 m grid, whatever the import scale).</summary>
        static float KitCellNative()
        {
            var go = (GameObject)Object.Instantiate(LoadModel($"{KitDir}/tower-square-base.fbx"));
            float w = Mathf.Max(0.0001f, RenderBounds(go).size.x);
            Object.DestroyImmediate(go);
            return w;
        }

        static Transform FindDeep(Transform t, string name)
        {
            if (t.name == name) return t;
            for (int i = 0; i < t.childCount; i++)
            {
                var r = FindDeep(t.GetChild(i), name);
                if (r != null) return r;
            }
            return null;
        }

        // ------------------------------------------------------------------ castle

        static CastleController BuildKitCastle(Material kitMat, out Transform[] archerPoints)
        {
            var root = new GameObject("Castle");
            root.transform.SetPositionAndRotation(CastlePos, CastleRot);
            var visual = new GameObject("Visual").transform;
            visual.SetParent(root.transform, false);

            float u = KitCellNative();
            var kit = new GameObject("Kit").transform;
            kit.SetParent(visual, false);
            kit.localScale = Vector3.one * (CastleCell / u);
            Vector3 C(float x, float y, float z) => new Vector3(x, y, z) * u; // kit cells → native units

            // Kept low on purpose: the camera looks over the castle at attackers on its far side.
            const float baseH = 1.01f;
            var corners = new[] { new Vector2(-1, -1), new Vector2(1, -1), new Vector2(-1, 1), new Vector2(1, 1) };
            archerPoints = new Transform[corners.Length];
            for (int i = 0; i < corners.Length; i++)
            {
                var c = corners[i];
                Kit("tower-square-base", kit, kitMat, C(c.x, 0, c.y));
                Kit("tower-square-top-roof-high-windows", kit, kitMat, C(c.x, baseH, c.y));
                if (c.y > 0) Kit("flag-pennant", kit, kitMat, C(c.x, baseH + 1.08f - 0.05f, c.y), 90f);

                var archer = new GameObject($"Archer_{i}").transform;
                archer.SetParent(visual, false);
                archer.localPosition = new Vector3(c.x, baseH + 0.4f, c.y) * CastleCell;
                archerPoints[i] = archer;
            }
            // Curtain walls between towers.
            Kit("wall", kit, kitMat, C(0, 0, -1), 90f);
            Kit("wall", kit, kitMat, C(0, 0, 1), 90f);
            Kit("wall", kit, kitMat, C(-1, 0, 0));
            Kit("wall", kit, kitMat, C(1, 0, 0));
            // Keep in the middle.
            Kit("tower-square-base", kit, kitMat, C(0, 0, 0));
            Kit("tower-square-roof", kit, kitMat, C(0, baseH, 0));
            Kit("flag-wide", kit, kitMat, C(0, baseH + 1.95f, 0), 90f);
            // Gate and banners on the camera-facing side.
            Kit("gate", kit, kitMat, C(0, 0, -1.53f), 90f);
            Kit("flag-banner-long", kit, kitMat, C(-1, 0.75f, -1.53f), 90f);
            Kit("flag-banner-long", kit, kitMat, C(1, 0.75f, -1.53f), 90f);

            var castle = root.AddComponent<CastleController>();
            Wire(castle, ("visual", visual));
            return castle;
        }

        /// <summary>
        /// Two wooden watchtowers flanking the castle's front. The hand drops captured soldiers
        /// on their platforms (2 per tower): prisoners defend the castle with arrows.
        /// </summary>
        static Transform[] BuildWatchtowers(Material kitMat)
        {
            float u = KitCellNative();
            var root = new GameObject("Watchtowers").transform;
            var slots = new System.Collections.Generic.List<Transform>();
            var spots = new[] { new Vector3(-WatchtowerX, 0f, CastlePos.z + WatchtowerDz), new Vector3(WatchtowerX, 0f, CastlePos.z + WatchtowerDz) };
            for (int i = 0; i < spots.Length; i++)
            {
                var tower = new GameObject($"Watchtower_{i}").transform;
                tower.SetParent(root, false);
                tower.position = spots[i];
                var kit = new GameObject("Kit").transform;
                kit.SetParent(tower, false);
                kit.localScale = Vector3.one * (WatchtowerCell / u);

                var baseGo = Kit("tower-hexagon-base", kit, kitMat, Vector3.zero);
                float baseTop = baseGo != null ? RenderBounds(baseGo.gameObject).max.y : WatchtowerCell;
                var top = Kit("tower-hexagon-top-wood", kit, kitMat, new Vector3(0f, baseTop - tower.position.y, 0f) / (WatchtowerCell / u));
                // The wooden platform's floor: just above the stone base.
                float floor = baseTop + WatchtowerFloorOffset;

                // Two standing spots side by side, facing the far side of the table (where attackers come from).
                for (int k = 0; k < 2; k++)
                {
                    var slot = new GameObject($"PrisonerSlot_{i}_{k}").transform;
                    slot.SetParent(tower, false);
                    slot.position = new Vector3(spots[i].x + (k == 0 ? -0.17f : 0.17f), floor, spots[i].z);
                    slot.rotation = Quaternion.LookRotation(Vector3.forward);
                    slots.Add(slot);
                }
            }
            return slots.ToArray();
        }

        /// <summary>Props at the table corners (off the marching paths) so the tabletop feels like a toy diorama.</summary>
        static void BuildDecor(Material kitMat)
        {
            float u = KitCellNative();
            var root = new GameObject("Decor").transform;
            var kit = new GameObject("Kit").transform;
            kit.SetParent(root, false);
            float k = DecorCell / u;
            kit.localScale = Vector3.one * k;
            Vector3 W(float x, float z) => new Vector3(x, 0f, z) / k; // world xz → kit local

            // Far corners (outside the climb-in stretches: far edge |x| < 5.2, sides z 2.5..10.5).
            Kit("tree-large", kit, kitMat, W(-6.2f, 12.2f), 20f);
            Kit("tree-small", kit, kitMat, W(-5.6f, 12.6f), 70f);
            Kit("tree-large", kit, kitMat, W(6.2f, 12.2f), 130f);
            Kit("rocks-small", kit, kitMat, W(5.7f, 12.6f), 40f);
            // Nothing on the near half: it falls outside the portrait frame, and a parked
            // catapult there reads as an enemy siege engine.
            foreach (var t in root.GetComponentsInChildren<Transform>()) t.gameObject.isStatic = true;
        }

        // ------------------------------------------------------------------ units

        static AnimatorController BuildUnitAnimator()
        {
            string path = $"{ConfigDir}/UnitAnimator.controller";
            // Rebuild the states in place: deleting and re-creating the asset leaves prefabs that are
            // already loaded pointing at the destroyed object ("Animator does not have an AnimatorController").
            var ctrl = AssetDatabase.LoadAssetAtPath<AnimatorController>(path);
            if (ctrl == null) ctrl = AnimatorController.CreateAnimatorControllerAtPath(path);
            var oldSm = ctrl.layers[0].stateMachine;
            foreach (var st in oldSm.states.ToArray()) oldSm.RemoveState(st.state);
            var clips = AssetDatabase.LoadAllAssetsAtPath($"{CharDir}/character-knight.fbx")
                .OfType<AnimationClip>()
                .Where(c => !c.name.StartsWith("__preview__"))
                .ToList();

            AnimationClip Clip(string take)
            {
                var c = clips.FirstOrDefault(x => x.name == take) ?? clips.FirstOrDefault(x => x.name.EndsWith(take));
                if (c == null) Debug.LogError($"[TinySiege] Không thấy clip '{take}'. Có: {string.Join(", ", clips.Select(x => x.name))}");
                return c;
            }

            var sm = ctrl.layers[0].stateMachine;
            AnimatorState Add(string state, string take)
            {
                var s = sm.AddState(state);
                s.motion = Clip(take);
                s.writeDefaultValues = true;
                return s;
            }
            var walk = Add("Walk", "walk");
            Add("Attack", "attack-melee-right");
            Add("Idle", "idle");
            Add("Cheer", "emote-yes");
            Add("Fall", "fall");
            Add("Die", "die");
            sm.defaultState = walk;
            EditorUtility.SetDirty(ctrl);
            return ctrl;
        }

        // ------------------------------------------------------------------ unit prefabs

        /// <summary>
        /// Animated Kenney character with items in its hands. Items attach to the arm bones in bind pose
        /// (T-pose: hands are ~0.28 of the height out from the shoulders). Returns the prefab path.
        /// </summary>
        static string BuildCharacterPrefab(string name, string model, string rightItem, string leftItem,
            float heightScale, Material charMat, AnimatorController ctrl)
        {
            float height = UnitHeight * heightScale;
            var root = new GameObject($"Unit_{name}");
            var body = new GameObject("Body").transform;
            body.SetParent(root.transform, false);

            var m = (GameObject)Object.Instantiate(LoadModel($"{CharDir}/{model}.fbx"), body, false);
            m.name = "Model";
            SetAllMaterials(m, charMat);

            // Face +Z: a character facing +Z has its right arm on +X.
            var armR = FindDeep(m.transform, "arm-right");
            var armL = FindDeep(m.transform, "arm-left");
            if (armR != null && root.transform.InverseTransformPoint(armR.position).x < 0f)
                m.transform.localRotation = Quaternion.Euler(0f, 180f, 0f) * m.transform.localRotation;

            // Normalise height and stand on y = 0.
            var b = RenderBounds(m);
            m.transform.localScale *= height / Mathf.Max(0.0001f, b.size.y);
            b = RenderBounds(m);
            m.transform.localPosition += new Vector3(0f, -b.min.y, 0f);

            var animator = m.GetComponent<Animator>() ?? m.AddComponent<Animator>();
            animator.runtimeAnimatorController = ctrl;
            animator.applyRootMotion = false;
            animator.cullingMode = AnimatorCullingMode.CullUpdateTransforms;

            float reach = 0.28f * height;
            if (armR != null && rightItem != null) Attach(rightItem, armR, root.transform, +1, reach, charMat);
            if (armL != null && leftItem != null) Attach(leftItem, armL, root.transform, -1, reach, charMat);

            AddLabel(root.transform, height + 0.35f, 3.6f);
            var unit = root.AddComponent<Unit>();
            Wire(unit, ("label", root.GetComponentInChildren<TextMeshPro>()), ("body", body), ("animator", animator));
            return SavePrefab(root, $"{PrefabDir}/Unit_{name}.prefab");
        }

        /// <summary>Weapon / shield / bow in a hand. side: +1 right hand, -1 left hand.</summary>
        static void Attach(string item, Transform arm, Transform root, int side, float reach, Material mat)
        {
            var go = Object.Instantiate(LoadModel($"{CharDir}/{item}.fbx"), arm, false);
            go.name = item;
            SetAllMaterials(go, mat);
            var hand = arm.position + root.right * (reach * side);
            if (item.StartsWith("shield"))
            {
                go.transform.rotation = root.rotation * Quaternion.Euler(0f, 90f * side, 0f); // face outward
                go.transform.position = hand - root.right * (reach * 0.1f * side) + root.forward * 0.02f;
            }
            else if (item.Contains("bow"))
            {
                go.transform.rotation = root.rotation * Quaternion.Euler(0f, 90f, 0f); // held upright, string toward the body
                go.transform.position = hand;
            }
            else
            {
                go.transform.rotation = root.rotation * Quaternion.Euler(90f, 0f, 0f); // blade (+Y) points forward
                go.transform.position = hand;
                if (item.Contains("spear")) go.transform.position -= root.forward * (RenderBounds(go).size.z * 0.35f);
            }
        }

        /// <summary>Which way the Kenney kit's +X ends up after Unity's FBX axis conversion (+1 or -1).
        /// Siege engines face +X in the source files; the knight's right arm (source -X) tells us the mapping.</summary>
        static float KitXSign()
        {
            var go = (GameObject)Object.Instantiate(LoadModel($"{CharDir}/character-knight.fbx"));
            var arm = FindDeep(go.transform, "arm-right");
            float sign = arm != null && go.transform.InverseTransformPoint(arm.position).x > 0f ? -1f : 1f;
            Object.DestroyImmediate(go);
            return sign;
        }

        /// <summary>Siege engine from the castle kit, turned to drive along +Z and sized by its length.</summary>
        static string BuildSiegePrefab(string name, string piece, float length, float labelHeight, Material kitMat, float kitXSign)
        {
            var root = new GameObject($"Unit_{name}");
            var body = new GameObject("Body").transform;
            body.SetParent(root.transform, false);

            var m = (GameObject)Object.Instantiate(LoadModel($"{KitDir}/{piece}.fbx"), body, false);
            m.name = "Model";
            SetAllMaterials(m, kitMat);
            // Source front is +X → after import it's (kitXSign)·X; turn that to +Z.
            m.transform.localRotation = Quaternion.Euler(0f, kitXSign > 0f ? -90f : 90f, 0f) * m.transform.localRotation;

            var b = RenderBounds(m);
            m.transform.localScale *= length / Mathf.Max(0.0001f, Mathf.Max(b.size.x, b.size.z));
            b = RenderBounds(m);
            m.transform.localPosition += new Vector3(-b.center.x, -b.min.y, -b.center.z);
            foreach (var r in m.GetComponentsInChildren<Renderer>()) r.shadowCastingMode = ShadowCastingMode.On;

            AddLabel(root.transform, labelHeight, 4.2f);
            var unit = root.AddComponent<Unit>();
            Wire(unit, ("label", root.GetComponentInChildren<TextMeshPro>()), ("body", body));
            return SavePrefab(root, $"{PrefabDir}/Unit_{name}.prefab");
        }

        static void AddLabel(Transform root, float height, float fontSize)
        {
            var labelGo = new GameObject("NameLabel");
            labelGo.transform.SetParent(root, false);
            labelGo.transform.localPosition = new Vector3(0f, height, 0f);
            var tmp = labelGo.AddComponent<TextMeshPro>();
            tmp.text = "Tên";
            tmp.fontSize = fontSize;
            tmp.alignment = TextAlignmentOptions.Center;
            tmp.textWrappingMode = TextWrappingModes.NoWrap;
            tmp.color = Color.white;
            tmp.rectTransform.sizeDelta = new Vector2(5f, 0.7f);
            tmp.renderer.shadowCastingMode = ShadowCastingMode.Off;
        }

        static string SavePrefab(GameObject root, string path)
        {
            PrefabUtility.SaveAsPrefabAsset(root, path);
            Object.DestroyImmediate(root);
            return path;
        }

        // ------------------------------------------------------------------ unit types & army rules

        /// <summary>Prefab paths per unit type id (built before the scene is created).</summary>
        static Dictionary<string, string[]> BuildArmyPrefabs(Material charMat, Material kitMat, AnimatorController ctrl)
        {
            float xs = KitXSign();
            return new Dictionary<string, string[]>
            {
                ["Footman"] = new[]
                {
                    BuildCharacterPrefab("Footman_Raider", "character-raider", "weapon-sword", null, 1f, charMat, ctrl),
                    BuildCharacterPrefab("Footman_Knight", "character-knight", "weapon-sword", "shield-round", 1f, charMat, ctrl),
                },
                ["Spearman"] = new[] { BuildCharacterPrefab("Spearman", "character-soldier", "weapon-spear", null, 1f, charMat, ctrl) },
                ["ShieldKnight"] = new[] { BuildCharacterPrefab("ShieldKnight", "character-knight", "weapon-sword", "shield-rectangle", 1.2f, charMat, ctrl) },
                ["Archer"] = new[] { BuildCharacterPrefab("Archer", "character-soldier", null, "weapon-bow", 1f, charMat, ctrl) },
                ["Catapult"] = new[] { BuildSiegePrefab("Catapult", "siege-catapult", 1.6f, 1.7f, kitMat, xs) },
                ["Ram"] = new[] { BuildSiegePrefab("Ram", "siege-ram", 1.8f, 1.5f, kitMat, xs) },
                ["Trebuchet"] = new[] { BuildSiegePrefab("Trebuchet", "siege-trebuchet", 2.4f, 2.9f, kitMat, xs) },
            };
        }

        /// <summary>
        /// Unit type assets: stats are written only when an asset is first created (so Inspector tuning
        /// survives rebuilds); prefab references are refreshed every build.
        /// </summary>
        static Dictionary<string, UnitTypeDef> BuildUnitTypes(Dictionary<string, string[]> prefabPaths)
        {
            Directory.CreateDirectory($"{ConfigDir}/Units");
            var types = new Dictionary<string, UnitTypeDef>();

            UnitTypeDef Type(string id, System.Action<UnitTypeDef> defaults)
            {
                string path = $"{ConfigDir}/Units/{id}.asset";
                var t = AssetDatabase.LoadAssetAtPath<UnitTypeDef>(path);
                if (t == null)
                {
                    t = ScriptableObject.CreateInstance<UnitTypeDef>();
                    defaults(t);
                    AssetDatabase.CreateAsset(t, path);
                }
                t.prefabs = prefabPaths[id].Select(p => AssetDatabase.LoadAssetAtPath<GameObject>(p).GetComponent<Unit>()).ToArray();
                EditorUtility.SetDirty(t);
                types[id] = t;
                return t;
            }

            Type("Footman", t => { t.displayName = "Bộ binh"; t.hp = 20; t.moveSpeed = 1.2f; t.damage = 1; t.attackIntervalSec = 1.5f; });
            Type("Spearman", t => { t.displayName = "Lính giáo"; t.hp = 15; t.moveSpeed = 1.6f; t.damage = 1; t.attackIntervalSec = 1.1f; });
            Type("ShieldKnight", t => { t.displayName = "Hiệp sĩ khiên"; t.hp = 60; t.moveSpeed = 0.9f; t.damage = 3; t.attackIntervalSec = 1.6f; });
            Type("Archer", t =>
            {
                t.displayName = "Cung thủ"; t.hp = 15; t.moveSpeed = 1.1f; t.damage = 2; t.attackIntervalSec = 2.2f;
                t.attackRange = 3.2f; t.projectile = ProjectileKind.Arrow; t.projectileSpeed = 9f; t.projectileArc = 1.0f;
            });
            void Siege(UnitTypeDef t)
            {
                t.entry = UnitEntry.SiegeGate; t.handCanGrab = false; t.isSiege = true; t.wheeled = true;
            }
            Type("Catapult", t =>
            {
                t.displayName = "Máy bắn đá"; t.hp = 400; t.moveSpeed = 0.6f; t.damage = 60; t.attackIntervalSec = 3.5f;
                t.attackRange = 4.8f; t.projectile = ProjectileKind.Boulder; t.projectileSpeed = 6f; t.projectileArc = 3f;
                t.attackMotion = AttackMotion.Recoil; Siege(t);
            });
            Type("Ram", t =>
            {
                t.displayName = "Xe phá thành"; t.hp = 800; t.moveSpeed = 0.7f; t.damage = 60; t.attackIntervalSec = 2.5f;
                t.attackMotion = AttackMotion.Lunge; Siege(t);
            });
            Type("Trebuchet", t =>
            {
                t.displayName = "Máy bắn đá lớn"; t.hp = 1500; t.moveSpeed = 0.45f; t.damage = 200; t.attackIntervalSec = 5f;
                t.attackRange = 6.2f; t.projectile = ProjectileKind.Boulder; t.projectileSpeed = 6f; t.projectileArc = 4.5f;
                t.attackMotion = AttackMotion.Recoil; Siege(t);
            });
            return types;
        }

        /// <summary>Default interaction → army mapping (only written when the asset is first created).</summary>
        static ArmyRules BuildArmyRules(Dictionary<string, UnitTypeDef> types)
        {
            string path = $"{ConfigDir}/ArmyRules.asset";
            var rules = AssetDatabase.LoadAssetAtPath<ArmyRules>(path);

            SpawnGrant G(string id, int baseCount, int max, float perCoin = 0f, int perItem = 0) =>
                new() { type = types[id], baseCount = baseCount, max = max, perCoin = perCoin, perGiftItem = perItem };

            if (rules != null)
            {
                // Assets made before "lính báo thù" existed: add the default grant, keep everything else.
                if (rules.onHandHit == null || rules.onHandHit.Count == 0)
                {
                    rules.onHandHit = new List<SpawnGrant> { G("Spearman", 1, 1) };
                    EditorUtility.SetDirty(rules);
                    AssetDatabase.SaveAssetIfDirty(rules);
                }
                return rules;
            }

            rules = ScriptableObject.CreateInstance<ArmyRules>();
            rules.onJoin = new List<SpawnGrant> { G("Footman", 1, 1) };
            rules.likesPerReward = 20;
            rules.onLikeReward = new List<SpawnGrant> { G("Spearman", 1, 1) };
            rules.onFollow = new List<SpawnGrant> { G("ShieldKnight", 1, 1) };
            rules.onShare = new List<SpawnGrant> { G("Archer", 3, 3) };
            rules.onHandHit = new List<SpawnGrant> { G("Spearman", 1, 1) };
            rules.giftTiers = new List<GiftTier>
            {
                new() { label = "Quà nhỏ", minCoinsPerGift = 0, grants = new List<SpawnGrant>
                    { G("Footman", 1, 12, perCoin: 0.4f), G("Archer", 1, 8, perCoin: 0.2f) } },
                new() { label = "Máy bắn đá", minCoinsPerGift = 10, grants = new List<SpawnGrant>
                    { G("Catapult", 0, 3, perItem: 1), G("Footman", 2, 2) } },
                new() { label = "Xe phá thành", minCoinsPerGift = 100, grants = new List<SpawnGrant>
                    { G("Ram", 0, 2, perItem: 1), G("ShieldKnight", 4, 4) } },
                new() { label = "Máy bắn đá lớn", minCoinsPerGift = 1000, grants = new List<SpawnGrant>
                    { G("Trebuchet", 1, 1), G("Ram", 1, 1), G("ShieldKnight", 6, 6) } },
            };
            AssetDatabase.CreateAsset(rules, path);
            return rules;
        }

        /// <summary>Kenney arrow, re-oriented so its long axis is +Z (ArrowSystem flies along +Z).</summary>
        static string BuildArrowPrefab(Material charMat)
        {
            var root = new GameObject("Arrow");
            var model = (GameObject)Object.Instantiate(LoadModel($"{CharDir}/weapon-arrow.fbx"), root.transform, false);
            SetAllMaterials(model, charMat);
            var size = RenderBounds(model).size;
            if (size.y >= size.x && size.y >= size.z) model.transform.localRotation = Quaternion.Euler(90f, 0f, 0f);
            else if (size.x >= size.z) model.transform.localRotation = Quaternion.Euler(0f, -90f, 0f);
            var b = RenderBounds(model);
            model.transform.localScale *= 0.42f / Mathf.Max(0.0001f, b.size.z);
            b = RenderBounds(model);
            model.transform.localPosition -= b.center; // pivot in the middle
            string path = $"{PrefabDir}/Arrow.prefab";
            PrefabUtility.SaveAsPrefabAsset(root, path);
            Object.DestroyImmediate(root);
            return path;
        }

        static void WireArray(Object target, string field, Object[] values)
        {
            var so = new SerializedObject(target);
            var p = so.FindProperty(field);
            p.arraySize = values.Length;
            for (int i = 0; i < values.Length; i++) p.GetArrayElementAtIndex(i).objectReferenceValue = values[i];
            so.ApplyModifiedPropertiesWithoutUndo();
        }
    }
}
