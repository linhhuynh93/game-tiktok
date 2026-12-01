using System;

namespace TinySiege.Bridge
{
    // Mirrors the JSON protocol in bridge/README.md. Parsed with JsonUtility,
    // so missing nested objects come back as default instances (never null).

    [Serializable]
    public class BridgeUser
    {
        public string id;
        public string name;
        public string handle;
        public string avatar;
        public bool filtered;
    }

    [Serializable]
    public class BridgeComment
    {
        public string text;
        public bool filtered;
    }

    [Serializable]
    public class BridgeGift
    {
        public string id;
        public string name;
        public int coins;
        public int count;
        public int totalCoins;
    }

    [Serializable]
    public class BridgeLike
    {
        public int count;
        public int total;
    }

    [Serializable]
    public class BridgeEvent
    {
        // comment | gift | like | follow | share | join | hello | status
        public string type;
        public BridgeUser user;
        public long ts;
        public int seq;
        public string source;
        public BridgeComment comment;
        public BridgeGift gift;
        public BridgeLike like;

        // status / hello messages
        public string state;
        public string mode;
        public int viewers;
        // hello
        public bool tts;

        public bool IsGameplay =>
            type == "comment" || type == "gift" || type == "like" ||
            type == "follow" || type == "share" || type == "join";
    }
}
