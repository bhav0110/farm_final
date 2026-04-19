#include <WiFi.h>
#include <HTTPClient.h>
#include <DHT.h>

// ===== PIN DEFINITIONS =====
#define DHTPIN 4
#define DHTTYPE DHT11

#define SOIL_PIN 34
#define LDR_PIN 35
#define RELAY_PIN 23

DHT dht(DHTPIN, DHTTYPE);

// ===== WIFI =====
const char* ssid = "Airtel_9970";
const char* password = "air56924";
// ===== SERVER =====
const char* serverName = "http://192.168.1.4:5000/api/update";

void setup() {

 pinMode(RELAY_PIN, OUTPUT);
digitalWrite(RELAY_PIN, HIGH); // OFF ✔

  Serial.begin(115200);

  // Relay setup
  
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

  // ===== READ SENSORS =====
  int soilPercent = map(soilRaw, 3500, 1500, 0, 100);
  soilPercent = constrain(soilPercent, 0, 100);

  float temp = dht.readTemperature();
  float humidity = dht.readHumidity();

  int ldr = analogRead(LDR_PIN);

  // ===== FIX INVALID VALUES =====
  if (isnan(temp)) temp = 0;
  if (isnan(humidity)) humidity = 0;

  // ===== MOTOR LOGIC (YOUR REQUIREMENT) =====
  String pumpStatus;

  if (soilPercent < 50) 
  {
   digitalWrite(RELAY_PIN, HIGH); // OFF ✔
   pumpStatus = "OFF";
  } 
  else
  {
    digitalWrite(RELAY_PIN, LOW);  // ON ✔
    pumpStatus = "ON";
  }

  // ===== SERIAL OUTPUT =====
  Serial.println("---- SENSOR DATA ----");
  Serial.print("Soil Moisture: ");
  Serial.println(soilPercent);

  Serial.print("Temperature: ");
  Serial.println(temp);

  Serial.print("Humidity: ");
  Serial.println(humidity);

  Serial.print("LDR: ");
  Serial.println(ldr);

  Serial.print("Pump: ");
  Serial.println(pumpStatus);

  // ===== SEND DATA =====
  if (WiFi.status() == WL_CONNECTED) {
    HTTPClient http;
    http.begin(serverName);
    http.addHeader("Content-Type", "application/json");

    String json = "{";
    json += "\"soil_moisture\":" + String(soilPercent) + ",";
    json += "\"air_temperature\":" + String(temp) + ",";
    json += "\"humidity\":" + String(humidity) + ",";
    json += "\"soil_temperature\":0,";
    json += "\"light_level\":" + String(ldr) + ",";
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