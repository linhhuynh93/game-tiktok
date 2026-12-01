using UnityEditor;
using UnityEngine;

namespace TinySiege.EditorTools
{
    /// <summary>Music streams as Vorbis (long loops); SFX are small and decompressed on load.</summary>
    public class AudioImportSettings : AssetPostprocessor
    {
        void OnPreprocessAudio()
        {
            if (!assetPath.StartsWith("Assets/_Game/Audio/")) return;
            var ai = (AudioImporter)assetImporter;
            var s = ai.defaultSampleSettings;
            if (assetPath.Contains("/Music/"))
            {
                s.loadType = AudioClipLoadType.Streaming;
                s.compressionFormat = AudioCompressionFormat.Vorbis;
                s.quality = 0.7f;
            }
            else
            {
                s.loadType = AudioClipLoadType.DecompressOnLoad;
                s.compressionFormat = AudioCompressionFormat.ADPCM;
            }
            s.preloadAudioData = true;
            ai.defaultSampleSettings = s;
            ai.forceToMono = true;
        }
    }
}
