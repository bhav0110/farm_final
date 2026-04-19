from flask import Flask, request, jsonify
from flask_cors import CORS
from datetime import datetime
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer
from reportlab.lib.styles import getSampleStyleSheet
import yagmail
import os

app = Flask(__name__)
CORS(app)

# 🔹 Temporary storage (latest sensor values)
latest_data = {
    "soil_moisture": 40,
    "air_temperature": 28,
    "humidity": 55,
    "soil_temperature": 24,
    "light_level": None,
}

# Gmail credentials (UNCHANGED as you said)
EMAIL_USER = "rajambhavesh1@gmail.com"
EMAIL_PASS = "rgemnpukzcxblbir"

# ─────────────────────────────────────────
# API: RECEIVE DATA FROM ESP32 / FRONTEND
# ─────────────────────────────────────────
@app.route('/api/data', methods=['POST'])
def receive_data():
    global latest_data
    data = request.json

    latest_data = data  # overwrite with latest values
    print("Received data:", latest_data)

    return jsonify({"message": "Data received successfully"})


# ─────────────────────────────────────────
# API: SEND SENSOR DATA TO FRONTEND (FIXED)
# ─────────────────────────────────────────
@app.route('/api/sensors', methods=['GET'])
def get_sensors():
    return jsonify(latest_data)


# ─────────────────────────────────────────
# API: GENERATE REPORT
# ─────────────────────────────────────────
@app.route('/api/report', methods=['POST'])
def generate_report():
    email = request.json.get("email")

    # Create PDF
    filename = "farm_report.pdf"
    doc = SimpleDocTemplate(filename)
    styles = getSampleStyleSheet()

    content = []

    content.append(Paragraph("Smart Farm Monitoring Report", styles['Title']))
    content.append(Spacer(1, 10))

    content.append(Paragraph(f"Generated on: {datetime.now()}", styles['Normal']))
    content.append(Spacer(1, 10))

    # Sensor data
    for key, value in latest_data.items():
        content.append(Paragraph(f"{key}: {value}", styles['Normal']))
        content.append(Spacer(1, 8))

    doc.build(content)

    # Send Email
    try:
        yag = yagmail.SMTP(EMAIL_USER, EMAIL_PASS)

        yag.send(
            to=email,
            subject="🌿 Smart Farm Report",
            contents="Attached is your farm monitoring report.",
            attachments=filename
        )

        # Delete file after sending
        os.remove(filename)

        return jsonify({"message": "Report sent successfully"})

    except Exception as e:
        print(e)
        return jsonify({"error": "Failed to send email"}), 500


# ─────────────────────────────────────────
# RUN SERVER
# ─────────────────────────────────────────
if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)