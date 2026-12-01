using UnityEngine;

namespace TinySiege.Castle
{
    /// <summary>
    /// Real-photo mode: a photo of the real table fills the frame behind everything (a quad on the
    /// camera's far side, Background queue), and the camera's field of view matches the photo's
    /// fSpy calibration. The photo is cropped to the screen ("cover"), and the FOV follows the crop
    /// so the 3D table keeps lining up with the photographed one.
    /// </summary>
    [ExecuteAlways, RequireComponent(typeof(Camera))]
    public class TablePlate : MonoBehaviour
    {
        [SerializeField] Renderer quad;
        [Tooltip("Góc nhìn dọc của ảnh gốc (độ), từ fSpy.")]
        [SerializeField] float photoVerticalFov = 60f;
        [Tooltip("Tỉ lệ rộng/cao của ảnh gốc.")]
        [SerializeField] float photoAspect = 0.75f;
        [SerializeField] float distance = 250f;

        Camera cam;
        float lastAspect = -1f;

        void OnEnable()
        {
            cam = GetComponent<Camera>();
            Fit();
        }

        void LateUpdate()
        {
            if (!Mathf.Approximately(cam.aspect, lastAspect)) Fit();
        }

        /// <summary>Crop the photo to the screen and set the camera FOV for that crop.</summary>
        public void Fit()
        {
            if (cam == null) cam = GetComponent<Camera>();
            if (quad == null) return;
            float screen = cam.aspect;
            lastAspect = screen;
            float tanV = Mathf.Tan(photoVerticalFov * 0.5f * Mathf.Deg2Rad);
            Vector2 scale, offset;
            if (photoAspect >= screen)
            {
                // Photo is wider: keep full height, crop the sides.
                cam.fieldOfView = photoVerticalFov;
                float w = screen / photoAspect;
                scale = new Vector2(w, 1f);
                offset = new Vector2((1f - w) * 0.5f, 0f);
            }
            else
            {
                // Photo is taller: keep full width, crop top and bottom (narrower vertical FOV).
                float h = photoAspect / screen;
                cam.fieldOfView = 2f * Mathf.Atan(tanV * h) * Mathf.Rad2Deg;
                scale = new Vector2(1f, h);
                offset = new Vector2(0f, (1f - h) * 0.5f);
            }
            var mat = quad.sharedMaterial;
            if (mat != null)
            {
                mat.SetTextureScale("_BaseMap", scale);
                mat.SetTextureOffset("_BaseMap", offset);
            }
            float halfH = distance * Mathf.Tan(cam.fieldOfView * 0.5f * Mathf.Deg2Rad);
            var t = quad.transform;
            t.localPosition = new Vector3(0f, 0f, distance);
            t.localRotation = Quaternion.identity;
            t.localScale = new Vector3(halfH * 2f * screen, halfH * 2f, 1f);
        }
    }
}
