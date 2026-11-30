using UnityEngine;

namespace TinySiege.Director
{
    /// <summary>Global runtime settings for live streaming.</summary>
    [DefaultExecutionOrder(-1000)]
    public class GameBootstrap : MonoBehaviour
    {
        [SerializeField] int targetFrameRate = 60;

        void Awake()
        {
            QualitySettings.vSyncCount = 0;
            Application.targetFrameRate = targetFrameRate;
            // OBS captures the window while another app has focus.
            Application.runInBackground = true;
        }

        void Start()
        {
            // Ambient light from the room HDRI skybox (no baked lighting needed).
            DynamicGI.UpdateEnvironment();
        }
    }
}
