#include <WiFi.h>
#include <HTTPClient.h>
#include <DHT.h>

// ===== PIN DEFINITIONS =====
#define DHTPIN 4
#define DHTTYPE DHT11

#define SOIL_PIN 34
#define LDR_PIN 35

DHT dht(DHTPIN, DHTTYPE);

// ===== WIFI =====
const char* ssid = "Airtel_9970";
const char* password = "air56924";

// ===== SERVER =====
const char* serverName = "http://192.168.1.7:5000/api/data";

void setup() {
  Serial.begin(115200);
  dht.begin();

  // WiFi connect
  WiFi.begin(ssid, password);

  Serial.print("Connecting to WiFi");
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }

  Serial.println("\nConnected!");
}

void loop() {

  // ===== SENSOR READINGS =====

  // Soil Moisture
  int soilRaw = analogRead(SOIL_PIN);
  Serial.print("RAW Soil: ");
  Serial.println(soilRaw);

  int soilPercent = map(soilRaw, 4095, 0, 0, 100);
  soilPercent = constrain(soilPercent, 0, 100);

  // DHT11
  float temp = dht.readTemperature();
  float humidity = dht.readHumidity();

  // LDR Module
  int ldr = analogRead(LDR_PIN);

  // Simulated Soil Temperature
  float soilTemp = 25 + random(0, 100) / 10.0;

  // ===== DAY / NIGHT + SUNLIGHT =====
  String dayStatus;
  String lightLevel;

  // Day/Night
  if (ldr > 2000) {
    dayStatus = "DAY";
  } else {
    dayStatus = "NIGHT";
  }

  // Sunlight intensity
  if (ldr > 3000) {
    lightLevel = "HIGH";
  } else if (ldr > 1500) {
    lightLevel = "MEDIUM";
  } else {
    lightLevel = "LOW";
  }

  // ===== FIX INVALID VALUES =====
  if (isnan(temp)) temp = 0;
  if (isnan(humidity)) humidity = 0;

  // ===== SERIAL OUTPUT =====
  Serial.println("---- SENSOR DATA ----");

  Serial.print("Soil Moisture (%): ");
  Serial.println(soilPercent);

  Serial.print("Air Temperature (°C): ");
  Serial.println(temp);

  Serial.print("Humidity (%): ");
  Serial.println(humidity);

  Serial.print("Soil Temperature: ");
  Serial.println(soilTemp);

  Serial.print("LDR Value: ");
  Serial.println(ldr);

  Serial.print("Day/Night: ");
  Serial.println(dayStatus);

  Serial.print("Sunlight Level: ");
  Serial.println(lightLevel);

  // ===== SEND DATA TO SERVER =====
  if (WiFi.status() == WL_CONNECTED) {
    HTTPClient http;
    http.begin(serverName);
    http.addHeader("Content-Type", "application/json");

    String json = "{";
    json += "\"soil_moisture\":" + String(soilPercent) + ",";
    json += "\"air_temperature\":" + String(temp) + ",";
    json += "\"humidity\":" + String(humidity) + ",";
    json += "\"soil_temperature\":" + String(soilTemp) + ",";
    json += "\"light_level\":" + String(ldr) + ",";
    json += "\"day_status\":\"" + dayStatus + "\",";
    json += "\"sunlight\":\"" + lightLevel + "\"";
    json += "}";

    Serial.println("Sending JSON:");
    Serial.println(json);

    int response = http.POST(json);
    Serial.print("HTTP Response: ");
    Serial.println(response);

    http.end();
  }

  delay(3000);
}