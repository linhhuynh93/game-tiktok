using UnityEngine;

namespace TinySiege.UI
{
    /// <summary>
    /// The comedy layer (FunFx): comment bubbles over viewers' soldiers, screams, comic impact words,
    /// flying-distance records, castle damage numbers. Edit the asset, not the code.
    /// </summary>
    [CreateAssetMenu(menuName = "TinySiege/Fun Config", fileName = "FunConfig")]
    public class FunConfig : ScriptableObject
    {
        [Header("Lính nói comment (bóng thoại trên đầu lính của người comment)")]
        public bool commentBubbles = true;
        [Tooltip("Cắt comment dài hơn chừng này ký tự.")]
        public int commentMaxChars = 42;
        public float commentSec = 3.5f;
        [Tooltip("Mỗi người tối đa 1 bóng thoại trong khoảng này (giây).")]
        public float commentUserCooldownSec = 2.5f;
        [Tooltip("Tối đa chừng này bóng thoại cùng lúc (comment dồn dập thì bỏ bớt).")]
        public int maxCommentBubbles = 6;

        [Header("La hét khi bị búng bay")]
        [Range(0f, 1f)] public float screamChance = 0.8f;
        [Tooltip("Tối đa chừng này câu la hét cùng lúc (đập trúng cả đám thì không rối chữ).")]
        public int maxScreams = 3;
        public string[] screams = { "Áaaa!", "Mẹ ơiii!", "Cứu tuiii!", "Wheee~", "Bay nèee!", "Ối giời ơi!", "Tạm biệt!", "Á đù!" };
        [Tooltip("Câu khi bị nhón lên.")]
        public string[] pinchedLines = { "Thả tui ra!", "Ê ê ê!", "Nhột quá!", "Bỏ xuống!" };

        [Header("Chữ tượng thanh khi tay ra đòn")]
        public string[] flickWords = { "BÚNG!", "TẠCH!", "VÈO!", "PẶC!" };
        [Tooltip("Chữ khi tay búng cực mạnh (HandConfig → superFlickChance).")]
        public string superFlickWord = "SIÊU BÚNG!!!";
        public string[] slamWords = { "RẦM!!", "BỐP!!", "UỲNH!!", "BẸP!!" };
        public string[] pinchWords = { "TÓM!", "BẮT NÈ!" };
        [Tooltip("Đập trúng từ chừng này lính trở lên thì hiện \"TRÚNG N ĐỨA!\".")]
        public int slamComboMin = 3;

        [Header("Bay xa (đo bằng cm trên bàn thật)")]
        public bool flightDistance = true;
        [Tooltip("1 đơn vị trong game = chừng này cm (bàn dài 16 đơn vị ≈ 1m6).")]
        public float cmPerUnit = 10f;
        [Tooltip("Bay ngắn hơn chừng này thì không hiện số.")]
        public float minShowCm = 15f;
        [Tooltip("Kỷ lục của ván chỉ tính từ chừng này cm.")]
        public float minRecordCm = 40f;
        [Tooltip("Tối đa chừng này số \"bay …cm\" cùng lúc.")]
        public int maxDistanceLabels = 2;
        public string offTableText = "RỚT KHỎI BÀN!";

        [Header("Số sát thương vào thành")]
        public bool damageNumbers = true;
        [Tooltip("Gộp sát thương trong khoảng này (giây) thành 1 con số, đỡ rối mắt khi đông lính.")]
        public float damageGroupSec = 0.35f;
    }
}
