-- Migration: Tabel insect_detections untuk IoT ESP32 Smart Trap Pengendali Hama Penggerek Padi
-- Database: PostgreSQL

CREATE TABLE IF NOT EXISTS insect_detections (
    id SERIAL PRIMARY KEY,
    device_id VARCHAR(64) NOT NULL,
    sensor_count INT DEFAULT 0,
    durasi_halangan_ms NUMERIC(10, 2) NOT NULL,
    blower_sec INT DEFAULT 10,
    ai_prediction_class SMALLINT NOT NULL, -- 0 (Kabur / Gangguan) atau 1 (Mati Tersedot)
    ai_status_label VARCHAR(50) NOT NULL,  -- 'Mati Tersedot', 'Hama Kabur', 'Gangguan Objek'
    detected_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_insect_detections_device_id ON insect_detections(device_id);
CREATE INDEX IF NOT EXISTS idx_insect_detections_detected_at ON insect_detections(detected_at DESC);
CREATE INDEX IF NOT EXISTS idx_insect_detections_ai_class ON insect_detections(ai_prediction_class);

COMMENT ON TABLE insect_detections IS 'Log deteksi serangga penggerek padi dari ESP32 dengan validasi Decision Tree Classifier';
COMMENT ON COLUMN insect_detections.durasi_halangan_ms IS 'Durasi serangga menutupi sensor LDR saat blower aktif 10 detik (ms)';
COMMENT ON COLUMN insect_detections.ai_prediction_class IS 'Hasil klasifikasi model Decision Tree: 1=Valid mati tersedot, 0=Kabur/Objek lain';

