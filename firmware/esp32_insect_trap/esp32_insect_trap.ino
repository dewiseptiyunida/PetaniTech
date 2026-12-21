/*
 * =========================================================================================
 * PROYEK IoT: SISTEM OTOMATIS PENGENDALI HAMA PENGGEREK PADI
 * Berbasis Feromon, ESP32, Sensor LDR, Blower 10 Detik, & Validasi AI Decision Tree
 *
 * Konfigurasi Pin ESP32:
 * - Pin 27 : Sensor LDR (Deteksi serangga masuk ke corong umpan feromon)
 * - Pin 26 : Relay Blower 12V (Aktif LOW / HIGH sesuai modul relay)
 * - Pin 25 : Indikator LED (Menyala bersamaan selama blower aktif)
 *
 * Alur Kerja:
 * 1. Umpan feromon menarik hama penggerek padi (Scirpophaga incertulas) ke corong perangkap.
 * 2. Sensor LDR mendeteksi halangan (hama lewat).
 * 3. Blower (Pin 26) dan LED (Pin 25) langsung AKTIF selama 10 detik penuh (10.000 ms).
 * 4. ESP32 menghitung total 'durasi_halangan_ms' saat sensor LDR terhalang selama siklus 10s.
 * 5. ESP32 mengirim HTTP POST ke backend:
 *    {"device_id":"esp32_trap_01","count":totalSerangga,"durasi_halangan_ms":durasiHalanganMs,"blower_sec":10}
 * =========================================================================================
 */

#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>

// --- KREDENSIAL WIFI ---
const char* ssid     = "NAMA_WIFI_ANDA";
const char* password = "PASSWORD_WIFI_ANDA";

// --- ENDPOINT BACKEND GOLANG ---
const char* serverUrl = "https://petanitech.senindrai.my.id/api/v1/insects/detect";
const char* deviceId  = "esp32_trap_01";
// Provision a unique random key matching IOT_API_KEY; use TLS endpoint in deployment.
const char* deviceApiKey = "";

// --- DEFINISI PIN HARDWARE ---
const int PIN_LDR   = 27; // Input Sensor LDR Digital / Analog Threshold
const int PIN_RELAY = 26; // Output Relay Blower (Active LOW biasanya untuk relay modul)
const int PIN_LED   = 25; // Output Indikator LED

// Sesuaikan logika relay (kebanyakan modul relay aktif saat LOW)
const int RELAY_ON  = LOW;  
const int RELAY_OFF = HIGH; 

// --- VARIABEL SIKLUS & PENGUKURAN ---
const unsigned long BLOWER_DURATION_MS = 10000; // 10 detik penuh
bool isBlowerActive = false;
unsigned long blowerStartTime = 0;

unsigned long totalHalanganMs = 0;
unsigned long ldrBlockStartTime = 0;
bool isLdrBlocked = false;

int totalSerangga = 0;

void setup() {
  Serial.begin(115200);
  delay(1000);

  Serial.println("\n=============================================");
  Serial.println("  Smart Trap Hama Penggerek Padi - ESP32 IoT ");
  Serial.println("=============================================");

  // Inisialisasi Pin
  pinMode(PIN_LDR, INPUT);
  pinMode(PIN_RELAY, OUTPUT);
  pinMode(PIN_LED, OUTPUT);

  // Default Kondisi OFF
  digitalWrite(PIN_RELAY, RELAY_OFF);
  digitalWrite(PIN_LED, LOW);

  // Hubungkan ke WiFi
  connectWiFi();
}

void loop() {
  // Pastikan koneksi WiFi tetap terjaga
  if (WiFi.status() != WL_CONNECTED && !isBlowerActive) {
    connectWiFi();
  }

  // Baca status sensor LDR (asumsi digital HIGH saat ada halangan, sesuaikan jika LOW)
  int statusLDR = digitalRead(PIN_LDR);

  // 1. Logika Pemicu Blower jika belum aktif
  if (!isBlowerActive && statusLDR == HIGH) {
    Serial.println("\n[DETEKSI] Sensor LDR Pin 27 terhalang! Menyalakan Blower 10s...");
    isBlowerActive = true;
    blowerStartTime = millis();
    totalHalanganMs = 0;
    totalSerangga++;

    // Nyalakan Blower & LED
    digitalWrite(PIN_RELAY, RELAY_ON);
    digitalWrite(PIN_LED, HIGH);

    // Mulai hitung halangan pertama
    isLdrBlocked = true;
    ldrBlockStartTime = millis();
  }

  // 2. Selama Blower 10 Detik Aktif: Akumulasi Durasi Halangan LDR
  if (isBlowerActive) {
    unsigned long currentMillis = millis();

    // Pantau perubahan status halangan LDR
    if (statusLDR == HIGH) {
      if (!isLdrBlocked) {
        isLdrBlocked = true;
        ldrBlockStartTime = currentMillis;
      }
    } else {
      if (isLdrBlocked) {
        isLdrBlocked = false;
        totalHalanganMs += (currentMillis - ldrBlockStartTime);
      }
    }

    // Cek apakah 10 detik sudah selesai
    if (currentMillis - blowerStartTime >= BLOWER_DURATION_MS) {
      // Jika saat waktu habis LDR masih terhalang, tambahkan sisa waktunya
      if (isLdrBlocked) {
        isLdrBlocked = false;
        totalHalanganMs += (currentMillis - ldrBlockStartTime);
      }

      // Matikan Blower & LED
      digitalWrite(PIN_RELAY, RELAY_OFF);
      digitalWrite(PIN_LED, LOW);
      isBlowerActive = false;

      Serial.println("[SELESAI] Blower 10 detik selesai.");
      Serial.printf("[DATA] Durasi Halangan Sensor: %lu ms\n", totalHalanganMs);

      // Kirim hasil deteksi ke Backend Golang
      sendDetectionToBackend(totalHalanganMs);
    }
  }

  delay(10); // Polling interval kecil untuk akurasi millis
}

void connectWiFi() {
  Serial.print("Menghubungkan ke WiFi: ");
  Serial.println(ssid);
  WiFi.mode(WIFI_STA);
  WiFi.begin(ssid, password);

  int attempts = 0;
  while (WiFi.status() != WL_CONNECTED && attempts < 20) {
    delay(500);
    Serial.print(".");
    attempts++;
  }

  if (WiFi.status() == WL_CONNECTED) {
    Serial.println("\nWiFi Terhubung!");
    Serial.print("IP ESP32: ");
    Serial.println(WiFi.localIP());
  } else {
    Serial.println("\nGagal terhubung ke WiFi. Akan mencoba lagi nanti.");
  }
}

void sendDetectionToBackend(unsigned long durasiHalanganMs) {
  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("[ERROR] WiFi tidak terhubung, gagal mengirim deteksi.");
    return;
  }

  WiFiClientSecure client;
  client.setInsecure();
  HTTPClient http;
  http.begin(client, serverUrl);
  http.addHeader("Content-Type", "application/json");
  http.addHeader("X-Device-Key", deviceApiKey);

  // Siapkan Payload JSON
  StaticJsonDocument<256> doc;
  doc["device_id"] = deviceId;
  doc["count"] = totalSerangga;
  doc["durasi_halangan_ms"] = durasiHalanganMs;
  doc["blower_sec"] = 10;

  String requestBody;
  serializeJson(doc, requestBody);

  Serial.print("[HTTP POST] Mengirim ke: ");
  Serial.println(serverUrl);
  Serial.print("Payload: ");
  Serial.println(requestBody);

  int httpResponseCode = http.POST(requestBody);

  if (httpResponseCode > 0) {
    String response = http.getString();
    Serial.printf("[HTTP RES %d] Respon: %s\n", httpResponseCode, response.c_str());
  } else {
    Serial.printf("[HTTP ERROR] Kode: %s\n", http.errorToString(httpResponseCode).c_str());
  }

  http.end();
}

