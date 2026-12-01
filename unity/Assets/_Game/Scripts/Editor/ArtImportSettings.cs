using UnityEditor;
using UnityEngine;

namespace TinySiege.EditorTools
{
    /// <summary>
    /// Import rules for downloaded art under Assets/_Game/Art so re-imports are reproducible:
    /// Kenney characters → Generic rig with looping locomotion clips; props → no animation;
    /// wood normal map; HDR panorama for the skybox.
    /// </summary>
    public class ArtImportSettings : AssetPostprocessor
    {
        const string ArtRoot = "Assets/_Game/Art/";
        static readonly string[] LoopingClips = { "idle", "walk", "sprint", "attack-melee-right", "emote-yes", "fall", "holding-right" };

        bool IsCharacter => assetPath.Contains("/MiniCharacters/character-");
        bool IsHand => assetPath.Contains("/Art/Hand/");

        void OnPreprocessModel()
        {
            if (!assetPath.StartsWith(ArtRoot)) return;
            var mi = (ModelImporter)assetImporter;
            mi.importCameras = false;
            mi.importLights = false;
            mi.materialImportMode = ModelImporterMaterialImportMode.None; // we assign our own URP materials
            if (IsHand)
            {
                // Skinned hand from tools/blender/build_hand.py; HandRig poses its bones by code.
                mi.animationType = ModelImporterAnimationType.Generic;
                mi.avatarSetup = ModelImporterAvatarSetup.NoAvatar;
                mi.optimizeGameObjects = false;
                mi.importAnimation = false;
                mi.importBlendShapes = false;
                mi.isReadable = false;
                mi.bakeAxisConversion = true;
            }
            else if (IsCharacter)
            {
                mi.animationType = ModelImporterAnimationType.Generic;
                mi.avatarSetup = ModelImporterAvatarSetup.CreateFromThisModel;
                mi.optimizeGameObjects = false; // weapons attach to arm bones
                mi.importAnimation = true;
            }
            else
            {
                mi.animationType = ModelImporterAnimationType.None;
                mi.importAnimation = false;
            }
        }

        void OnPreprocessAnimation()
        {
            if (!assetPath.StartsWith(ArtRoot) || !IsCharacter) return;
            var mi = (ModelImporter)assetImporter;
            var clips = mi.defaultClipAnimations;
            foreach (var c in clips)
            {
                c.loopTime = System.Array.IndexOf(LoopingClips, c.name) >= 0;
                c.lockRootHeightY = true;
                c.lockRootPositionXZ = true;
                c.lockRootRotation = true;
            }
            mi.clipAnimations = clips;
        }

        void OnPreprocessTexture()
        {
            if (!assetPath.StartsWith(ArtRoot)) return;
            var ti = (TextureImporter)assetImporter;
            if (assetPath.Contains("_nor_gl"))
            {
                ti.textureType = TextureImporterType.NormalMap;
            }
            else if (assetPath.Contains("_smooth"))
            {
                ti.sRGBTexture = false; // metallic (R) + smoothness (A) mask
                ti.alphaSource = TextureImporterAlphaSource.FromInput;
            }
            else if (assetPath.Contains("_rough"))
            {
                ti.sRGBTexture = false;
                ti.isReadable = true; // converted to a smoothness map by the scene builder
            }
            else if (assetPath.EndsWith(".hdr"))
            {
                ti.textureShape = TextureImporterShape.Texture2D;
                ti.maxTextureSize = 4096;
                ti.mipmapEnabled = false;
                ti.wrapModeU = TextureWrapMode.Repeat;
                ti.wrapModeV = TextureWrapMode.Clamp;
                ti.textureCompression = TextureImporterCompression.CompressedHQ;
            }
            else if (assetPath.Contains("/Kenney/"))
            {
                // Colour-swatch atlases: keep swatches crisp.
                ti.filterMode = FilterMode.Bilinear;
                ti.mipmapEnabled = true;
                ti.textureCompression = TextureImporterCompression.Uncompressed;
            }
        }
    }
}
