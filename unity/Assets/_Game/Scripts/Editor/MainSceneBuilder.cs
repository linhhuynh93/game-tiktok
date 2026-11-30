using System;
using System.IO;
using System.Reflection;
using TinySiege.Bridge;
using TinySiege.Castle;
using TinySiege.Director;
using TinySiege.Hand;
using TinySiege.UI;
using TinySiege.Units;
using TMPro;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;
using Object = UnityEngine.Object;

namespace TinySiege.EditorTools
{
    /// <summary>
    /// Builds the placeholder Main scene from code: table, camera, castle,
    /// spawn portals, unit prefab, materials and the runtime systems.
    /// Menu: Tiny Siege → Build Main Scene. Safe to re-run (overwrites the scene).
    ///
    /// World scale: 1 unit = 10 cm. Table 10 x 16 (1 m x 1.6 m), soldier ~0.5 (5 cm).
    /// </summary>
    public static class MainSceneBuilder
    {
        const string Root = "Assets/_Game";
        const string MatDir = Root + "/Art/Materials";
        const string PrefabDir = Root + "/Prefabs";
        const string ConfigDir = Root + "/Config";
        const string SceneDir = Root + "/Scenes";
        const string ScenePath = SceneDir + "/Main.unity";

        static readonly Vector3 CastlePos = new(0f, 0f, 1.5f);

        [MenuItem("Tiny Siege/Build Main Scene", priority = 1)]
        public static void Build()
        {
            if (!EditorSceneManager.SaveCurrentModifiedScenesIfUserWantsTo()) return;

            EnsureTmpEssentials();
            foreach (var d in new[] { MatDir, PrefabDir, ConfigDir, SceneDir }) Directory.CreateDirectory(d);

            var mats = new Materials();
            string balancePath = $"{ConfigDir}/UnitBalance.asset";
            string matchPath = $"{ConfigDir}/MatchConfig.asset";
            string handPath = $"{ConfigDir}/HandConfig.asset";
            LoadOrCreate<UnitBalance>(balancePath);
            LoadOrCreate<MatchConfig>(matchPath);
            LoadOrCreate<HandConfig>(handPath);
            string unitPrefabPath = BuildUnitPrefab(mats);
            AssetDatabase.SaveAssets();

            var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
            // NewScene unloads unused assets, so load references only after it.
            var balance = AssetDatabase.LoadAssetAtPath<UnitBalance>(balancePath);
            var matchConfig = AssetDatabase.LoadAssetAtPath<MatchConfig>(matchPath);
            var handConfig = AssetDatabase.LoadAssetAtPath<HandConfig>(handPath);
            var unitPrefab = AssetDatabase.LoadAssetAtPath<GameObject>(unitPrefabPath).GetComponent<Unit>();
            mats = new Materials();

            var cam = BuildCamera();
            BuildLight();
            BuildTable(mats);
            var castle = BuildCastle(mats, out var archerPoints);
            var portalA = BuildPortal("Portal_TopLeft", new Vector3(-3.2f, 0.01f, 6.2f), mats);
            var portalB = BuildPortal("Portal_BottomRight", new Vector3(3.3f, 0.01f, -2.6f), mats);

            // --- Systems ---
            var systems = new GameObject("_Systems");
            systems.AddComponent<GameBootstrap>();
            systems.AddComponent<FontProvider>();
            var bridge = systems.AddComponent<BridgeClient>();

            var unitsGo = new GameObject("Units");
            var manager = unitsGo.AddComponent<UnitManager>();
            Wire(manager, ("balance", balance), ("unitPrefab", unitPrefab), ("castle", castle), ("unitRoot", unitsGo.transform));

            var spawner = systems.AddComponent<ArmySpawner>();
            Wire(spawner, ("bridge", bridge), ("units", manager));
            var so = new SerializedObject(spawner);
            var list = so.FindProperty("portals");
            list.arraySize = 2;
            list.GetArrayElementAtIndex(0).objectReferenceValue = portalA;
            list.GetArrayElementAtIndex(1).objectReferenceValue = portalB;
            so.ApplyModifiedPropertiesWithoutUndo();

            var arrows = new GameObject("Arrows").AddComponent<ArrowSystem>();
            Wire(arrows, ("units", manager), ("arrowMaterial", mats.WoodDark));
            foreach (var point in archerPoints)
            {
                var archer = point.gameObject.AddComponent<TowerArcher>();
                Wire(archer, ("castle", castle), ("units", manager), ("arrows", arrows), ("config", matchConfig));
            }

            var match = systems.AddComponent<MatchDirector>();
            Wire(match, ("config", matchConfig), ("castle", castle), ("units", manager), ("spawner", spawner), ("arrows", arrows));

            var matchHud = systems.AddComponent<MatchHud>();
            Wire(matchHud, ("match", match));

            var shake = cam.gameObject.AddComponent<CameraShake>();
            var hand = BuildHand(mats, handConfig.restPosition);
            var rig = hand.gameObject.AddComponent<HandRig>();
            var handCtl = hand.gameObject.AddComponent<HandController>();
            Wire(handCtl, ("config", handConfig), ("rig", rig), ("units", manager), ("castle", castle),
                ("match", match), ("cameraShake", shake));

            var hud = systems.AddComponent<DebugHud>();
            Wire(hud, ("bridge", bridge), ("units", manager), ("spawner", spawner), ("match", match), ("hand", handCtl));

            EditorSceneManager.SaveScene(scene, ScenePath);
            AddSceneToBuild(ScenePath);
            ConfigurePlayer();
            TrySetPortraitGameView();

            Selection.activeGameObject = cam.gameObject;
            Debug.Log($"[TinySiege] Đã dựng scene {ScenePath}. Chạy bridge (npm run simulate) rồi bấm Play.");
        }

        // ------------------------------------------------------------------ scene parts

        static Camera BuildCamera()
        {
            var go = new GameObject("Main Camera") { tag = "MainCamera" };
            var cam = go.AddComponent<Camera>();
            go.AddComponent<AudioListener>();
            // Eye of a person standing at the near end of the table, looking down at it.
            go.transform.position = new Vector3(0f, 7.2f, -10.5f);
            go.transform.LookAt(new Vector3(0f, 0f, 1.8f));
            cam.fieldOfView = 58f;
            cam.nearClipPlane = 0.1f;
            cam.farClipPlane = 200f;
            cam.clearFlags = CameraClearFlags.SolidColor;
            cam.backgroundColor = new Color(0.12f, 0.1f, 0.09f);
            return cam;
        }

        static void BuildLight()
        {
            var go = new GameObject("Sun");
            var light = go.AddComponent<Light>();
            light.type = LightType.Directional;
            light.intensity = 1.3f;
            light.color = new Color(1f, 0.95f, 0.88f);
            light.shadows = LightShadows.Soft;
            go.transform.rotation = Quaternion.Euler(55f, -35f, 0f);

            RenderSettings.ambientMode = AmbientMode.Trilight;
            RenderSettings.ambientSkyColor = new Color(0.55f, 0.55f, 0.6f);
            RenderSettings.ambientEquatorColor = new Color(0.4f, 0.36f, 0.32f);
            RenderSettings.ambientGroundColor = new Color(0.2f, 0.17f, 0.15f);
        }

        static void BuildTable(Materials m)
        {
            var table = Make("Table", PrimitiveType.Cube, null, new Vector3(0f, -0.2f, 1f), new Vector3(10f, 0.4f, 16f), m.Wood, keepCollider: true);
            table.isStatic = true;
            // Plank seams so the placeholder still reads as a wooden table.
            for (int i = -4; i <= 4; i++)
            {
                var seam = Make($"Seam_{i}", PrimitiveType.Cube, table.transform, Vector3.zero, Vector3.one, m.WoodDark);
                seam.transform.localPosition = new Vector3(i * 0.111f, 0.501f, 0f);
                seam.transform.localScale = new Vector3(0.002f, 0.01f, 1f);
                seam.isStatic = true;
            }
            var floor = Make("Floor", PrimitiveType.Plane, null, new Vector3(0f, -8f, 1f), new Vector3(10f, 1f, 10f), m.Floor);
            floor.isStatic = true;
        }

        static CastleController BuildCastle(Materials m, out Transform[] archerPoints)
        {
            var root = new GameObject("Castle");
            root.transform.position = CastlePos;
            // Meshes live under Visual so the castle can shake/collapse without moving the root.
            var t = new GameObject("Visual").transform;
            t.SetParent(root.transform, false);
            archerPoints = new Transform[4];

            Make("Base", PrimitiveType.Cylinder, t, new Vector3(0f, 0.06f, 0f), new Vector3(2.6f, 0.06f, 2.6f), m.StoneDark);
            // Curtain walls (square 2 x 2).
            Make("Wall_N", PrimitiveType.Cube, t, new Vector3(0f, 0.4f, 1f), new Vector3(2f, 0.7f, 0.16f), m.Stone);
            Make("Wall_S", PrimitiveType.Cube, t, new Vector3(0f, 0.4f, -1f), new Vector3(2f, 0.7f, 0.16f), m.Stone);
            Make("Wall_E", PrimitiveType.Cube, t, new Vector3(1f, 0.4f, 0f), new Vector3(0.16f, 0.7f, 2f), m.Stone);
            Make("Wall_W", PrimitiveType.Cube, t, new Vector3(-1f, 0.4f, 0f), new Vector3(0.16f, 0.7f, 2f), m.Stone);
            Make("Gate", PrimitiveType.Cube, t, new Vector3(0f, 0.25f, -1.02f), new Vector3(0.45f, 0.45f, 0.06f), m.WoodDark);
            // Corner towers with roofs.
            for (int i = 0; i < 4; i++)
            {
                float x = (i % 2 == 0) ? -1f : 1f, z = (i < 2) ? -1f : 1f;
                Make($"Tower_{i}", PrimitiveType.Cylinder, t, new Vector3(x, 0.55f, z), new Vector3(0.42f, 0.55f, 0.42f), m.Stone);
                Make($"TowerRoof_{i}", PrimitiveType.Cylinder, t, new Vector3(x, 1.16f, z), new Vector3(0.5f, 0.06f, 0.5f), m.Roof);
                var archer = new GameObject($"Archer_{i}").transform;
                archer.SetParent(t, false);
                archer.localPosition = new Vector3(x, 1.3f, z);
                archerPoints[i] = archer;
            }
            // Keep + flag.
            Make("Keep", PrimitiveType.Cube, t, new Vector3(0f, 0.75f, 0.15f), new Vector3(0.9f, 1.5f, 0.9f), m.Stone);
            Make("KeepRoof", PrimitiveType.Cube, t, new Vector3(0f, 1.55f, 0.15f), new Vector3(1f, 0.1f, 1f), m.Roof);
            Make("FlagPole", PrimitiveType.Cylinder, t, new Vector3(0f, 1.95f, 0.15f), new Vector3(0.03f, 0.4f, 0.03f), m.WoodDark);
            Make("Flag", PrimitiveType.Cube, t, new Vector3(0.18f, 2.2f, 0.15f), new Vector3(0.34f, 0.2f, 0.02f), m.Flag);

            var castle = root.AddComponent<CastleController>();
            Wire(castle, ("visual", t));
            return castle;
        }

        static SpawnPortal BuildPortal(string name, Vector3 pos, Materials m)
        {
            var go = Make(name, PrimitiveType.Cylinder, null, pos, new Vector3(1.7f, 0.005f, 1.1f), m.Portal);
            var ring = Make("Ring", PrimitiveType.Cylinder, go.transform, new Vector3(0f, -0.5f, 0f), new Vector3(1.12f, 0.5f, 1.12f), m.PortalRing);
            ring.transform.localPosition = new Vector3(0f, -0.2f, 0f);
            return go.AddComponent<SpawnPortal>();
        }

        // ------------------------------------------------------------------ hand

        /// <summary>
        /// Placeholder giant right hand from capsules. Hand space: wrist at origin, fingers +Z,
        /// palm -Y, thumb -X. Joint names are what HandRig looks for.
        /// </summary>
        static Transform BuildHand(Materials m, Vector3 position)
        {
            var root = new GameObject("Hand").transform;
            root.position = position;
            var skin = m.HandSkin;

            // Forearm goes back (-Z) and off the right edge of the screen.
            var forearm = Bone("Forearm", root, Vector3.zero);
            forearm.localRotation = Quaternion.Euler(0f, 180f, 0f);
            Segment(forearm, 10f, 0.34f, skin);
            Make("Wrist", PrimitiveType.Sphere, root, new Vector3(0f, 0f, 0.02f), new Vector3(0.7f, 0.5f, 0.62f), skin);

            // Palm: two overlapping flattened spheres (heel + knuckle line).
            Make("Palm", PrimitiveType.Sphere, root, new Vector3(0f, 0f, 0.45f), new Vector3(0.92f, 0.32f, 1.0f), skin);
            Make("Knuckles", PrimitiveType.Sphere, root, new Vector3(0f, 0.01f, 0.8f), new Vector3(0.88f, 0.27f, 0.42f), skin);
            Bone("PalmCenter", root, new Vector3(0f, -0.16f, 0.55f));

            // name, knuckle position, phalanx lengths, radius
            Finger(root, "Index", new Vector3(-0.3f, 0.02f, 0.95f), new[] { 0.42f, 0.26f, 0.2f }, 0.085f, skin, tip: "Index_Tip");
            Finger(root, "Middle", new Vector3(-0.1f, 0.03f, 0.98f), new[] { 0.46f, 0.3f, 0.22f }, 0.088f, skin);
            Finger(root, "Ring", new Vector3(0.1f, 0.02f, 0.95f), new[] { 0.43f, 0.28f, 0.2f }, 0.083f, skin);
            Finger(root, "Pinky", new Vector3(0.28f, 0f, 0.87f), new[] { 0.33f, 0.21f, 0.18f }, 0.072f, skin);
            Finger(root, "Thumb", new Vector3(-0.4f, -0.06f, 0.22f), new[] { 0.36f, 0.3f, 0.24f }, 0.105f, skin, tip: "Thumb_Tip");
            return root;
        }

        static void Finger(Transform root, string name, Vector3 knuckle, float[] lengths, float radius, Material mat, string tip = null)
        {
            var parent = root;
            var pos = knuckle;
            Transform joint = null;
            for (int i = 0; i < lengths.Length; i++)
            {
                joint = Bone($"{name}_{i}", parent, pos);
                Segment(joint, lengths[i], radius * (1f - i * 0.08f), mat);
                parent = joint;
                pos = new Vector3(0f, 0f, lengths[i]);
            }
            Bone(tip ?? $"{name}_End", joint, new Vector3(0f, 0f, lengths[lengths.Length - 1]));
        }

        static Transform Bone(string name, Transform parent, Vector3 localPos)
        {
            var t = new GameObject(name).transform;
            t.SetParent(parent, false);
            t.localPosition = localPos;
            return t;
        }

        /// <summary>Capsule mesh running along the joint's +Z for the given length.</summary>
        static void Segment(Transform joint, float length, float radius, Material mat)
        {
            var go = Make("Mesh", PrimitiveType.Capsule, joint, new Vector3(0f, 0f, length * 0.5f),
                new Vector3(radius * 2f, (length + radius) * 0.5f, radius * 2f), mat);
            go.transform.localRotation = Quaternion.Euler(90f, 0f, 0f);
        }

        // ------------------------------------------------------------------ unit prefab

        static string BuildUnitPrefab(Materials m)
        {
            var root = new GameObject("Unit");
            var body = new GameObject("Body").transform;
            body.SetParent(root.transform, false);

            Make("Torso", PrimitiveType.Capsule, body, new Vector3(0f, 0.15f, 0f), new Vector3(0.2f, 0.15f, 0.2f), m.UnitRed);
            Make("Head", PrimitiveType.Sphere, body, new Vector3(0f, 0.38f, 0f), new Vector3(0.15f, 0.15f, 0.15f), m.Skin);
            Make("Helmet", PrimitiveType.Cube, body, new Vector3(0f, 0.45f, 0f), new Vector3(0.17f, 0.05f, 0.17f), m.Metal);
            Make("Spear", PrimitiveType.Cylinder, body, new Vector3(0.13f, 0.27f, 0.04f), new Vector3(0.022f, 0.25f, 0.022f), m.WoodDark);
            Make("Shield", PrimitiveType.Cube, body, new Vector3(-0.11f, 0.18f, 0.06f), new Vector3(0.03f, 0.17f, 0.13f), m.Metal);

            var labelGo = new GameObject("NameLabel");
            labelGo.transform.SetParent(root.transform, false);
            labelGo.transform.localPosition = new Vector3(0f, 0.75f, 0f);
            var tmp = labelGo.AddComponent<TextMeshPro>();
            tmp.text = "Tên";
            tmp.fontSize = 2.6f;
            tmp.alignment = TextAlignmentOptions.Center;
            tmp.textWrappingMode = TextWrappingModes.NoWrap;
            tmp.color = Color.white;
            tmp.rectTransform.sizeDelta = new Vector2(4f, 0.6f);
            tmp.renderer.shadowCastingMode = ShadowCastingMode.Off;

            var unit = root.AddComponent<Unit>();
            Wire(unit, ("label", tmp), ("body", body));

            string path = $"{PrefabDir}/Unit.prefab";
            PrefabUtility.SaveAsPrefabAsset(root, path);
            Object.DestroyImmediate(root);
            return path;
        }

        // ------------------------------------------------------------------ helpers

        static GameObject Make(string name, PrimitiveType type, Transform parent, Vector3 localPos, Vector3 localScale,
            Material mat, bool keepCollider = false)
        {
            var go = GameObject.CreatePrimitive(type);
            go.name = name;
            if (parent != null) go.transform.SetParent(parent, false);
            go.transform.localPosition = localPos;
            go.transform.localScale = localScale;
            if (!keepCollider) Object.DestroyImmediate(go.GetComponent<Collider>());
            go.GetComponent<Renderer>().sharedMaterial = mat;
            return go;
        }

        static void Wire(Object target, params (string field, Object value)[] refs)
        {
            var so = new SerializedObject(target);
            foreach (var (field, value) in refs)
            {
                var p = so.FindProperty(field);
                if (p == null) { Debug.LogError($"[TinySiege] {target.GetType().Name} thiếu field '{field}'"); continue; }
                if (value == null) Debug.LogError($"[TinySiege] {target.GetType().Name}.{field} = null");
                p.objectReferenceValue = value;
            }
            so.ApplyModifiedPropertiesWithoutUndo();
        }

        static T LoadOrCreate<T>(string path) where T : ScriptableObject
        {
            var asset = AssetDatabase.LoadAssetAtPath<T>(path);
            if (asset != null) return asset;
            asset = ScriptableObject.CreateInstance<T>();
            AssetDatabase.CreateAsset(asset, path);
            AssetDatabase.SaveAssets();
            return asset;
        }

        static void EnsureTmpEssentials()
        {
            if (Resources.Load<TMP_Settings>("TMP Settings") != null) return;
            Debug.Log("[TinySiege] Import TextMesh Pro Essential Resources...");
            TMP_PackageResourceImporter.ImportResources(true, false, false);
            AssetDatabase.Refresh();
        }

        static void AddSceneToBuild(string path)
        {
            var scenes = EditorBuildSettings.scenes;
            foreach (var s in scenes)
                if (s.path == path) return;
            var list = new System.Collections.Generic.List<EditorBuildSettingsScene> { new(path, true) };
            list.AddRange(scenes);
            EditorBuildSettings.scenes = list.ToArray();
        }

        static void ConfigurePlayer()
        {
            PlayerSettings.productName = "Tiny Siege Live";
            PlayerSettings.runInBackground = true;
            PlayerSettings.fullScreenMode = FullScreenMode.Windowed;
            PlayerSettings.defaultScreenWidth = 1080;
            PlayerSettings.defaultScreenHeight = 1920;
            PlayerSettings.resizableWindow = true;
        }

        /// <summary>Adds a 1080x1920 size to the Game view (internal API, best effort).</summary>
        static void TrySetPortraitGameView()
        {
            try
            {
                var asm = typeof(Editor).Assembly;
                var sizesType = asm.GetType("UnityEditor.GameViewSizes");
                var singleton = typeof(ScriptableSingleton<>).MakeGenericType(sizesType);
                var instance = singleton.GetProperty("instance").GetValue(null);
                var groupType = (int)sizesType.GetProperty("currentGroupType").GetValue(instance);
                var group = sizesType.GetMethod("GetGroup").Invoke(instance, new object[] { groupType });
                var groupT = group.GetType();

                const string label = "TikTok 1080x1920";
                int count = (int)groupT.GetMethod("GetTotalCount").Invoke(group, null);
                int index = -1;
                for (int i = 0; i < count; i++)
                {
                    var size = groupT.GetMethod("GetGameViewSize").Invoke(group, new object[] { i });
                    if ((string)size.GetType().GetProperty("baseText").GetValue(size) == label) { index = i; break; }
                }
                if (index < 0)
                {
                    var sizeType = asm.GetType("UnityEditor.GameViewSize");
                    var kindType = asm.GetType("UnityEditor.GameViewSizeType");
                    var ctor = sizeType.GetConstructor(new[] { kindType, typeof(int), typeof(int), typeof(string) });
                    var fixedRes = Enum.Parse(kindType, "FixedResolution");
                    var newSize = ctor.Invoke(new[] { fixedRes, 1080, 1920, (object)label });
                    groupT.GetMethod("AddCustomSize").Invoke(group, new[] { newSize });
                    sizesType.GetMethod("SaveToHDD")?.Invoke(instance, null);
                    index = count;
                }

                var gameViewType = asm.GetType("UnityEditor.GameView");
                var gv = EditorWindow.GetWindow(gameViewType, false, null, false);
                var prop = gameViewType.GetProperty("selectedSizeIndex", BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic);
                prop?.SetValue(gv, index);
            }
            catch (Exception e)
            {
                Debug.LogWarning($"[TinySiege] Không tự đặt được Game view 1080x1920 ({e.Message}). Chọn tay ở menu tỉ lệ của tab Game.");
            }
        }

        // ------------------------------------------------------------------ materials

        class Materials
        {
            public readonly Material Wood, WoodDark, Floor, Stone, StoneDark, Roof, Flag, Portal, PortalRing, UnitRed, Skin, Metal, HandSkin;

            public Materials()
            {
                Wood = Lit("Wood", new Color(0.55f, 0.36f, 0.2f), 0.35f);
                WoodDark = Lit("WoodDark", new Color(0.3f, 0.18f, 0.09f), 0.2f);
                Floor = Lit("Floor", new Color(0.16f, 0.14f, 0.13f), 0.1f);
                Stone = Lit("Stone", new Color(0.62f, 0.6f, 0.56f), 0.15f);
                StoneDark = Lit("StoneDark", new Color(0.42f, 0.4f, 0.38f), 0.1f);
                Roof = Lit("Roof", new Color(0.45f, 0.12f, 0.1f), 0.25f);
                Flag = Lit("Flag", new Color(0.85f, 0.08f, 0.08f), 0.2f);
                UnitRed = Lit("UnitRed", new Color(0.8f, 0.12f, 0.1f), 0.3f);
                Skin = Lit("Skin", new Color(0.95f, 0.78f, 0.62f), 0.3f);
                HandSkin = Lit("HandSkin", new Color(0.93f, 0.74f, 0.6f), 0.45f);
                Metal = Lit("Metal", new Color(0.55f, 0.57f, 0.6f), 0.6f, 0.8f);
                Portal = Unlit("Portal", new Color(0.25f, 0.85f, 1f));
                PortalRing = Unlit("PortalRing", new Color(0.05f, 0.35f, 0.6f));
            }

            static Material Lit(string name, Color color, float smoothness, float metallic = 0f)
            {
                var m = GetOrCreate(name, "Universal Render Pipeline/Lit");
                m.SetColor("_BaseColor", color);
                m.SetFloat("_Smoothness", smoothness);
                m.SetFloat("_Metallic", metallic);
                m.enableInstancing = true;
                EditorUtility.SetDirty(m);
                return m;
            }

            static Material Unlit(string name, Color color)
            {
                var m = GetOrCreate(name, "Universal Render Pipeline/Unlit");
                m.SetColor("_BaseColor", color);
                EditorUtility.SetDirty(m);
                return m;
            }

            static Material GetOrCreate(string name, string shaderName)
            {
                string path = $"{MatDir}/{name}.mat";
                var m = AssetDatabase.LoadAssetAtPath<Material>(path);
                var shader = Shader.Find(shaderName);
                if (m == null)
                {
                    m = new Material(shader) { name = name };
                    AssetDatabase.CreateAsset(m, path);
                }
                else if (m.shader != shader) m.shader = shader;
                return m;
            }
        }
    }
}
