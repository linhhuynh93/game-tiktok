// Mẫu ESP32 cho "Máy gắp thú" thật (tuỳ chọn).
// Server gửi POST {action:"claw", user:"Tên"} tới http://<ip-esp32>/cmd
// ESP32 chạy máy gắp, rồi báo kết quả về POST http://<ip-máy-tính>:3939/api/hardware/result {success:true|false}
// Thư viện: WiFi, WebServer, HTTPClient (có sẵn trong core ESP32 của Arduino).
#include <WiFi.h>
#include <WebServer.h>
#include <HTTPClient.h>

const char* WIFI_SSID = "TEN_WIFI";
const char* WIFI_PASS = "MAT_KHAU_WIFI";
const char* SERVER_RESULT_URL = "http://192.168.1.10:3939/api/hardware/result"; // IP máy chạy server

const int PIN_GRAB = 25;    // relay/nút "gắp" của máy
const int PIN_SENSOR = 34;  // cảm biến quang ở lối ra thưởng (HIGH = có thú rơi qua)

WebServer web(80);
volatile bool busy = false;

void reportResult(bool success) {
  HTTPClient http;
  http.begin(SERVER_RESULT_URL);
  http.addHeader("Content-Type", "application/json");
  http.POST(success ? "{\"success\":true}" : "{\"success\":false}");
  http.end();
}

void runClaw() {
  busy = true;
  digitalWrite(PIN_GRAB, HIGH); delay(300); digitalWrite(PIN_GRAB, LOW); // bấm nút gắp
  bool success = false;
  unsigned long t0 = millis();
  while (millis() - t0 < 12000) {           // chờ tối đa 12s xem có thú rơi ra không
    if (digitalRead(PIN_SENSOR) == HIGH) { success = true; break; }
    delay(20);
  }
  reportResult(success);
  busy = false;
}

void handleCmd() {
  if (busy) { web.send(409, "application/json", "{\"ok\":false,\"reason\":\"busy\"}"); return; }
  String body = web.arg("plain");
  if (body.indexOf("\"claw\"") < 0) { web.send(400, "application/json", "{\"ok\":false}"); return; }
  web.send(200, "application/json", "{\"ok\":true}");
  runClaw();
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_GRAB, OUTPUT);
  pinMode(PIN_SENSOR, INPUT);
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  while (WiFi.status() != WL_CONNECTED) { delay(300); Serial.print("."); }
  Serial.printf("\nIP ESP32: %s  -> điền vào config.json hardware.deviceUrl = http://%s/cmd\n", WiFi.localIP().toString().c_str(), WiFi.localIP().toString().c_str());
  web.on("/cmd", HTTP_POST, handleCmd);
  web.begin();
}

void loop() { web.handleClient(); }
