using System;
using System.Collections.Concurrent;
using System.IO;
using System.Net.WebSockets;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using UnityEngine;

namespace TinySiege.Bridge
{
    /// <summary>
    /// WebSocket client for the Node bridge (ws://127.0.0.1:8765).
    /// Receives on a background task, dispatches events on the main thread,
    /// reconnects automatically.
    /// </summary>
    public class BridgeClient : MonoBehaviour
    {
        public enum ConnectionState { Disconnected, Connecting, Connected }

        [SerializeField] string url = "ws://127.0.0.1:8765";
        [SerializeField] float reconnectDelaySec = 2f;
        [SerializeField] int maxEventsPerFrame = 200;
        [SerializeField] bool logEvents;

        public event Action<BridgeEvent> EventReceived;
        public event Action<BridgeEvent> StatusReceived;
        /// <summary>Answer to RequestTts: (requestId, ok, absolute wav path).</summary>
        public event Action<string, bool, string> TtsReplied;
        public bool TtsAvailable { get; private set; }

        public ConnectionState State => (ConnectionState)state;
        public string LiveStatus { get; private set; } = "";
        public int Viewers { get; private set; }
        public int EventsReceived { get; private set; }

        readonly ConcurrentQueue<string> inbox = new();
        CancellationTokenSource cts;
        ClientWebSocket socket;
        readonly SemaphoreSlim sendLock = new(1, 1);
        volatile int state;

        void OnEnable()
        {
            cts = new CancellationTokenSource();
            _ = RunAsync(cts.Token);
        }

        void OnDisable()
        {
            cts?.Cancel();
            try { socket?.Abort(); } catch { /* ignore */ }
            cts?.Dispose();
            cts = null;
            state = (int)ConnectionState.Disconnected;
        }

        void Update()
        {
            for (int i = 0; i < maxEventsPerFrame && inbox.TryDequeue(out var json); i++)
                Dispatch(json);
        }

        void Dispatch(string json)
        {
            BridgeEvent ev;
            try { ev = JsonUtility.FromJson<BridgeEvent>(json); }
            catch (Exception e)
            {
                Debug.LogWarning($"[Bridge] JSON lỗi: {e.Message}\n{json}");
                return;
            }
            if (ev == null || string.IsNullOrEmpty(ev.type)) return;

            if (ev.IsGameplay)
            {
                EventsReceived++;
                if (logEvents) Debug.Log($"[Bridge] {json}");
                try { EventReceived?.Invoke(ev); }
                catch (Exception e) { Debug.LogException(e); }
                return;
            }

            if (ev.type == "tts")
            {
                var r = JsonUtility.FromJson<TtsReply>(json);
                TtsReplied?.Invoke(r.id, r.ok, r.path);
                return;
            }
            if (ev.type == "status")
            {
                if (ev.state == "viewers") Viewers = ev.viewers;
                else LiveStatus = ev.state;
            }
            else if (ev.type == "hello")
            {
                LiveStatus = ev.mode;
                TtsAvailable = ev.tts;
            }
            StatusReceived?.Invoke(ev);
        }

        async Task RunAsync(CancellationToken ct)
        {
            var buffer = new byte[16 * 1024];
            var message = new MemoryStream();
            while (!ct.IsCancellationRequested)
            {
                using (var ws = new ClientWebSocket())
                {
                    socket = ws;
                    try
                    {
                        state = (int)ConnectionState.Connecting;
                        await ws.ConnectAsync(new Uri(url), ct).ConfigureAwait(false);
                        state = (int)ConnectionState.Connected;
                        Debug.Log($"[Bridge] Đã kết nối {url}");

                        while (ws.State == WebSocketState.Open && !ct.IsCancellationRequested)
                        {
                            message.SetLength(0);
                            WebSocketReceiveResult result;
                            do
                            {
                                result = await ws.ReceiveAsync(new ArraySegment<byte>(buffer), ct).ConfigureAwait(false);
                                if (result.MessageType == WebSocketMessageType.Close) break;
                                message.Write(buffer, 0, result.Count);
                            } while (!result.EndOfMessage);

                            if (result.MessageType == WebSocketMessageType.Close) break;
                            if (result.MessageType == WebSocketMessageType.Text) inbox.Enqueue(Encoding.UTF8.GetString(message.GetBuffer(), 0, (int)message.Length));
                        }
                    }
                    catch (OperationCanceledException) { break; }
                    catch (Exception e)
                    {
                        if (state == (int)ConnectionState.Connected)
                            Debug.LogWarning($"[Bridge] Mất kết nối: {e.Message}");
                    }
                    finally
                    {
                        socket = null;
                        state = (int)ConnectionState.Disconnected;
                    }
                }

                try { await Task.Delay(TimeSpan.FromSeconds(reconnectDelaySec), ct).ConfigureAwait(false); }
                catch (OperationCanceledException) { break; }
            }
        }

        [Serializable]
        class TtsReply { public string id; public bool ok; public string path; }

        /// <summary>Ask the bridge to speak a line; the answer arrives via TtsReplied.</summary>
        public void RequestTts(string id, string text)
        {
            var sb = new StringBuilder("{\"type\":\"tts\",\"id\":\"");
            sb.Append(id).Append("\",\"text\":\"").Append(JsonEscape(text)).Append("\"}");
            Send(sb.ToString());
        }

        static string JsonEscape(string s)
        {
            var sb = new StringBuilder(s.Length + 8);
            foreach (char c in s)
            {
                if (c == '"' || c == '\\') sb.Append('\\').Append(c);
                else if (c < ' ') sb.Append(' ');
                else sb.Append(c);
            }
            return sb.ToString();
        }

        async void Send(string json)
        {
            var ws = socket;
            if (ws == null || ws.State != WebSocketState.Open) return;
            var bytes = Encoding.UTF8.GetBytes(json);
            await sendLock.WaitAsync();
            try { await ws.SendAsync(new ArraySegment<byte>(bytes), WebSocketMessageType.Text, true, CancellationToken.None); }
            catch (Exception e) { Debug.LogWarning($"[Bridge] Gửi lỗi: {e.Message}"); }
            finally { sendLock.Release(); }
        }

        /// <summary>
        /// Send a fake event through the bridge (works when bridge runs with
        /// --simulate or --allow-inject). eventJson uses the bridge event format.
        /// </summary>
        public void Inject(string eventJson) => Send("{\"type\":\"inject\",\"event\":" + eventJson + "}");
    }
}
