using System;
using System.IO;
using System.Linq;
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
    /// Builds the Main scene from code: camera, light, table, castle, portals,
    /// hand, units and the runtime systems (art pass in MainSceneBuilder.Art.cs).
    /// Menu: Tiny Siege → Build Main Scene. Safe to re-run (overwrites the scene).
    ///
    /// World scale: 1 unit = 10 cm. Table 10 x 16 (1 m x 1.6 m), soldier ~0.5 (5 cm).
    /// </summary>
    public static partial class MainSceneBuilder
    {
        const string Root = "Assets/_Game";
        const string MatDir = Root + "/Art/Materials";
        const string PrefabDir = Root + "/Prefabs";
        const string ConfigDir = Root + "/Config";
        const string SceneDir = Root + "/Scenes";
        const string ScenePath = SceneDir + "/Main.unity";

        // Castle sits centred horizontally in the lower half of the screen (near the hand);
        // its gate (built on local -Z) faces the far edge where attackers climb in.
        // Low in the frame (near edge of the view is z ≈ -9.7) so the battlefield in front of it is long.
        static readonly Vector3 CastlePos = new(0f, 0f, -5.4f);
        // Table top 1.4 m x 2.2 m (14 x 22 units): x -7..7, z -9..13.
        static readonly Rect TableArea = new(-7f, -9f, 14f, 22f);
        static readonly Quaternion CastleRot = Quaternion.Euler(0f, 180f, 0f);

        [MenuItem("Tiny Siege/Build Main Scene", priority = 1)]
        public static void Build()
        {
            if (!EditorSceneManager.SaveCurrentModifiedScenesIfUserWantsTo()) return;
            BuildUnattended();
        }

        /// <summary>Build without the save-changes dialog (the scene is generated anyway).
        /// Used by EditorAutomation.</summary>
        public static void BuildUnattended()
        {

            EnsureTmpEssentials();
            EnsureArtImported();
            foreach (var d in new[] { MatDir, PrefabDir, ConfigDir, SceneDir }) Directory.CreateDirectory(d);

            var mats = new Materials();
            var charMat = AtlasMaterial("KenneyCharacters", $"{CharDir}/Textures/colormap.png", 0.25f);
            var kitMat = AtlasMaterial("KenneyCastle", $"{KitDir}/Textures/colormap.png", 0.2f);
            var unitAnimator = BuildUnitAnimator();
            var armyPrefabPaths = BuildArmyPrefabs(charMat, kitMat, unitAnimator);
            string arrowPath = BuildArrowPrefab(charMat);
            string balancePath = $"{ConfigDir}/UnitBalance.asset";
            string matchPath = $"{ConfigDir}/MatchConfig.asset";
            string handPath = $"{ConfigDir}/HandConfig.asset";
            LoadOrCreate<UnitBalance>(balancePath);
            LoadOrCreate<MatchConfig>(matchPath);
            LoadOrCreate<HandConfig>(handPath);
            AssetDatabase.SaveAssets();

            var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
            // NewScene unloads unused assets, so load references only after it.
            var balance = AssetDatabase.LoadAssetAtPath<UnitBalance>(balancePath);
            var matchConfig = AssetDatabase.LoadAssetAtPath<MatchConfig>(matchPath);
            var handConfig = AssetDatabase.LoadAssetAtPath<HandConfig>(handPath);
            var unitTypes = BuildUnitTypes(armyPrefabPaths);
            var armyRules = BuildArmyRules(unitTypes);
            var arrowPrefab = AssetDatabase.LoadAssetAtPath<GameObject>(arrowPath);
            mats = new Materials();
            kitMat = AssetDatabase.LoadAssetAtPath<Material>($"{MatDir}/KenneyCastle.mat");

            var plate = LoadPlateSettings();
            var cam = BuildCamera();
            ConfigureCameraLook(cam);
            var sun = BuildLight();
            BuildEnvironment(cam);
            BuildPostFx(photo: plate != null);
            var table = BuildTable(WoodTableMaterial());
            // Step 8: real-photo table when assets/table/plate.json exists.
            if (plate != null) ApplyPlate(plate, cam, table, sun);
            var castle = BuildKitCastle(kitMat, out var archerPoints);
            BuildDecor(kitMat);
            var prisonerSlots = BuildWatchtowers(kitMat);
            // Attackers climb onto the table from underneath: far edge + upper halves of the side edges.
            // (Table top spans x -5..5, z -7..9.) Portals are kept in code for the "share opens a portal" idea.
            // Corners are left free for decor (trees/rocks).
            var edgeFar = BuildEdgeSpawn("Edge_Far", new Vector3(0f, 0f, TableArea.yMax), 0f, 5.2f);
            var edgeLeft = BuildEdgeSpawn("Edge_Left", new Vector3(TableArea.xMin, 0f, 6.5f), -90f, 4f);
            var edgeRight = BuildEdgeSpawn("Edge_Right", new Vector3(TableArea.xMax, 0f, 6.5f), 90f, 4f);
            // Siege engines are too heavy to climb: they roll out of a swirling gate at the far middle.
            var siegeGate = BuildPortal("SiegeGate", new Vector3(0f, 0.01f, 10.8f), PortalMaterial(), new Vector3(3.4f, 0.004f, 1.9f));

            // --- Systems ---
            var systems = new GameObject("_Systems");
            systems.AddComponent<GameBootstrap>();
            var fonts = systems.AddComponent<FontProvider>();
            var overlayShader = AssetDatabase.LoadAssetAtPath<Shader>("Assets/TextMesh Pro/Shaders/TMP_SDF Overlay.shader");
            Wire(fonts, ("labelShader", overlayShader));
            WireArray(fonts, "keepShaderVariants", new Object[]
            {
                VariantKeeper("TMP_Overlay_Underlay", overlayShader),
                VariantKeeper("TMP_SDF_Underlay", Shader.Find("TextMeshPro/Distance Field")),
            });
            var bridge = systems.AddComponent<BridgeClient>();

            var unitsGo = new GameObject("Units");
            var manager = unitsGo.AddComponent<UnitManager>();
            var arrows = new GameObject("Projectiles").AddComponent<ArrowSystem>();
            Wire(arrows, ("units", manager), ("castle", castle), ("arrowMaterial", mats.WoodDark), ("arrowPrefab", arrowPrefab),
                ("boulderMaterial", mats.StoneDark));
            var bars = HealthBarMaterials();
            Wire(manager, ("balance", balance), ("castle", castle), ("projectiles", arrows), ("unitRoot", unitsGo.transform),
                ("barBack", bars[0]), ("barGreen", bars[1]), ("barYellow", bars[2]), ("barRed", bars[3]));
            var mso = new SerializedObject(manager);
            mso.FindProperty("tableArea").rectValue = TableArea;
            mso.ApplyModifiedPropertiesWithoutUndo();

            var spawner = systems.AddComponent<ArmySpawner>();
            Wire(spawner, ("bridge", bridge), ("units", manager), ("rules", armyRules));
            // Far edge listed twice: most of the infantry comes straight at the castle.
            WireArray(spawner, "portals", new Object[] { edgeFar, edgeLeft, edgeFar, edgeRight });
            WireArray(spawner, "siegeGates", new Object[] { siegeGate });
            foreach (var point in archerPoints)
            {
                var archer = point.gameObject.AddComponent<TowerArcher>();
                Wire(archer, ("castle", castle), ("units", manager), ("arrows", arrows), ("config", matchConfig));
            }

            // Step 7: captured soldiers defend from the watchtowers.
            var prisoners = systems.AddComponent<PrisonerTowers>();
            Wire(prisoners, ("units", manager), ("arrows", arrows), ("castle", castle), ("config", matchConfig));
            WireArray(prisoners, "slots", prisonerSlots);

            var match = systems.AddComponent<MatchDirector>();
            Wire(match, ("config", matchConfig), ("castle", castle), ("units", manager), ("spawner", spawner), ("arrows", arrows),
                ("prisoners", prisoners));

            var shake = cam.gameObject.AddComponent<CameraShake>();
            var hand = BuildHandModel(HandMaterial(), handConfig.restPosition, out var bindYaw, out var bindPitch)
                ?? BuildHand(HandMaterial(), handConfig.restPosition);
            var rig = hand.gameObject.AddComponent<HandRig>();
            var rigSo = new SerializedObject(rig);
            rigSo.FindProperty("bindThumbYaw").floatValue = bindYaw;
            rigSo.FindProperty("bindThumbPitch").floatValue = bindPitch;
            rigSo.ApplyModifiedPropertiesWithoutUndo();
            rig.BakeBindPose();
            var handCtl = hand.gameObject.AddComponent<HandController>();
            Wire(handCtl, ("config", handConfig), ("rig", rig), ("units", manager), ("castle", castle),
                ("match", match), ("cameraShake", shake), ("prisoners", prisoners));

            // Step 6: the director drives the hand from scenarios/*.json.
            var directorConfig = LoadOrCreate<DirectorConfig>($"{ConfigDir}/DirectorConfig.asset");
            var speech = systems.AddComponent<SpeechBubble>();
            Wire(speech, ("anchor", hand));
            var vfx = systems.AddComponent<HandVfx>();
            var pm = Mat("VfxParticle", "Universal Render Pipeline/Particles/Unlit");
            pm.SetTexture("_BaseMap", AssetDatabase.GetBuiltinExtraResource<Texture2D>("Default-Particle.psd"));
            pm.SetFloat("_Surface", 1f);
            pm.SetFloat("_SrcBlend", (float)BlendMode.SrcAlpha);
            pm.SetFloat("_DstBlend", (float)BlendMode.OneMinusSrcAlpha);
            pm.SetFloat("_ZWrite", 0f);
            pm.EnableKeyword("_SURFACE_TYPE_TRANSPARENT");
            pm.renderQueue = 3000;
            Wire(vfx, ("particleMaterial", pm), ("cameraShake", shake));
            // Step 9: voice + sound effects.
            var voice = BuildAudio(systems, bridge, handCtl, match, castle, manager);
            var director = systems.AddComponent<HandDirector>();
            Wire(director, ("config", directorConfig), ("bridge", bridge), ("hand", handCtl), ("units", manager),
                ("match", match), ("speech", speech), ("vfx", vfx), ("voice", voice));

            // Being picked on by the hand earns "revenge" units.
            var revenge = systems.AddComponent<HandRevenge>();
            Wire(revenge, ("hand", handCtl), ("spawner", spawner), ("match", match));

            // Viewer levels / leaderboards, wave votes, jailbreak, golden hour, gift combos.
            var engagement = LoadOrCreate<EngagementConfig>($"{ConfigDir}/EngagementConfig.asset");
            var progress = systems.AddComponent<ViewerProgress>();
            Wire(progress, ("config", engagement), ("match", match), ("units", manager), ("spawner", spawner));
            var liveOps = systems.AddComponent<LiveOps>();
            Wire(liveOps, ("config", engagement), ("bridge", bridge), ("match", match), ("units", manager),
                ("spawner", spawner), ("prisoners", prisoners));

            // Free army: game-run filler soldiers while the room is quiet (clearly not viewers).
            var freeArmy = systems.AddComponent<FreeArmy>();
            Wire(freeArmy, ("config", engagement), ("match", match), ("units", manager), ("spawner", spawner), ("castle", castle));

            // Step 7: real uGUI HUD (replaces the IMGUI placeholder).
            var gameHud = systems.AddComponent<GameHud>();
            Wire(gameHud, ("match", match), ("spawner", spawner), ("units", manager), ("bridge", bridge),
                ("liveOps", liveOps), ("progress", progress), ("freeArmy", freeArmy));

            // Comedy layer: comment bubbles over soldiers, screams, comic words, flight records, damage numbers.
            var funConfig = LoadOrCreate<FunConfig>($"{ConfigDir}/FunConfig.asset");
            var fun = systems.AddComponent<FunFx>();
            Wire(fun, ("config", funConfig), ("units", manager), ("hand", handCtl), ("bridge", bridge), ("castle", castle),
                ("match", match), ("sfx", Object.FindAnyObjectByType<TinySiege.Audio.SfxPlayer>()), ("hud", gameHud));

            // Person on duty: hotkeys from scenarios/_operator.json, automatic on/off, mic ducking.
            var op = systems.AddComponent<OperatorConsole>();
            Wire(op, ("director", director), ("music", Object.FindAnyObjectByType<TinySiege.Audio.MusicPlayer>()));

            var hud = systems.AddComponent<DebugHud>();
            Wire(hud, ("bridge", bridge), ("units", manager), ("spawner", spawner), ("match", match), ("hand", handCtl),
                ("op", op), ("director", director));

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
            // High and back like someone standing at the end of a long table: the whole
            // tabletop reads as a trapezoid with the room behind it (as in the reference video).
            go.transform.position = new Vector3(0f, 13f, -15f);
            go.transform.LookAt(new Vector3(0f, 0f, 6f)); // near table edge (z -9) just below the frame
            cam.fieldOfView = 62f;
            cam.nearClipPlane = 0.1f;
            cam.farClipPlane = 300f;
            cam.clearFlags = CameraClearFlags.Skybox;
            return cam;
        }

        static Light BuildLight()
        {
            var go = new GameObject("Sun");
            var light = go.AddComponent<Light>();
            light.type = LightType.Directional;
            // Warm key light (ceiling lamp / window); ambient + reflections come from the room HDRI.
            light.intensity = 1.6f;
            light.color = new Color(1f, 0.9f, 0.78f);
            light.shadows = LightShadows.Soft;
            light.shadowStrength = 0.85f;
            go.transform.rotation = Quaternion.Euler(58f, -30f, 0f);
            return light;
        }

        static GameObject BuildTable(Material wood)
        {
            var table = Make("Table", PrimitiveType.Cube, null, new Vector3(TableArea.center.x, -0.2f, TableArea.center.y),
                new Vector3(TableArea.width, 0.4f, TableArea.height), wood, keepCollider: true);
            table.isStatic = true;
            return table;
        }

        /// <summary>Invisible spawn stretch on a table edge; +Z of the transform points off the table.</summary>
        static SpawnPortal BuildEdgeSpawn(string name, Vector3 edgeMid, float yaw, float halfLength)
        {
            var go = new GameObject(name);
            go.transform.SetPositionAndRotation(edgeMid, Quaternion.Euler(0f, yaw, 0f));
            var sp = go.AddComponent<SpawnPortal>();
            var so = new SerializedObject(sp);
            so.FindProperty("kind").enumValueIndex = (int)SpawnKind.TableEdge;
            so.FindProperty("halfLength").floatValue = halfLength;
            so.ApplyModifiedPropertiesWithoutUndo();
            return sp;
        }

        static SpawnPortal BuildPortal(string name, Vector3 pos, Material portalMat, Vector3 size)
        {
            var go = Make(name, PrimitiveType.Cylinder, null, pos, size, portalMat);
            go.GetComponent<Renderer>().shadowCastingMode = ShadowCastingMode.Off;
            var sp = go.AddComponent<SpawnPortal>();
            var so = new SerializedObject(sp);
            so.FindProperty("radius").vector2Value = new Vector2(size.x * 0.3f, size.z * 0.3f);
            so.ApplyModifiedPropertiesWithoutUndo();
            return sp;
        }

        // ------------------------------------------------------------------ hand

        const string HandModelPath = "Assets/_Game/Art/Hand/Hand.fbx";

        /// <summary>
        /// Skinned hand made by tools/blender/build_hand.py (authored in the same hand space as
        /// the procedural one). Returns null when the FBX isn't there.
        /// </summary>
        static Transform BuildHandModel(Material skin, Vector3 position, out float bindYaw, out float bindPitch)
        {
            bindYaw = 0f; bindPitch = 0f;
            var prefab = AssetDatabase.LoadAssetAtPath<GameObject>(HandModelPath);
            if (prefab == null) return null;
            var root = new GameObject("Hand").transform;
            root.position = position;
            var model = (GameObject)PrefabUtility.InstantiatePrefab(prefab, root);
            model.name = "HandModel";
            model.transform.localPosition = Vector3.zero;
            model.transform.localRotation = Quaternion.identity;
            model.transform.localScale = Vector3.one;
            foreach (var smr in model.GetComponentsInChildren<SkinnedMeshRenderer>())
            {
                smr.sharedMaterial = skin;
                smr.updateWhenOffscreen = true; // one big mesh whose forearm swings around
                smr.shadowCastingMode = ShadowCastingMode.On;
            }
            bindYaw = -30f; bindPitch = 10f; // THUMB_BIND_YAW/PITCH in build_hand.py
            return root;
        }

        /// <summary>
        /// Placeholder giant right hand from capsules. Hand space: wrist at origin, fingers +Z,
        /// palm -Y, thumb -X. Joint names are what HandRig looks for.
        /// </summary>
        static Transform BuildHand(Material skin, Vector3 position)
        {
            var root = new GameObject("Hand").transform;
            root.position = position;

            // Forearm goes back (-Z) and off the right edge of the screen.
            var forearm = Bone("Forearm", root, Vector3.zero);
            forearm.localRotation = Quaternion.Euler(0f, 180f, 0f);
            // A plain cylinder (a stretched capsule tapers into a cone); long enough to always leave the
            // frame. HandController aims it at the virtual shoulder every frame.
            var arm = Make("Mesh", PrimitiveType.Cylinder, forearm, new Vector3(0f, 0f, 20f), new Vector3(0.7f, 20f, 0.66f), skin);
            arm.transform.localRotation = Quaternion.Euler(90f, 0f, 0f);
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

        /// <summary>
        /// A material asset with UNDERLAY_ON so builds keep that shader_feature variant
        /// (FontProvider turns it on at runtime for name labels and HUD shadows).
        /// </summary>
        static Material VariantKeeper(string name, Shader shader)
        {
            if (shader == null) return null;
            const string dir = "Assets/_Game/Art/Materials";
            Directory.CreateDirectory(dir);
            string path = $"{dir}/{name}.mat";
            var mat = AssetDatabase.LoadAssetAtPath<Material>(path);
            if (mat == null)
            {
                mat = new Material(shader) { name = name };
                AssetDatabase.CreateAsset(mat, path);
            }
            mat.shader = shader;
            mat.EnableKeyword("UNDERLAY_ON");
            EditorUtility.SetDirty(mat);
            return mat;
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
