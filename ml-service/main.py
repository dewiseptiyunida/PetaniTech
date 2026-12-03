from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
import joblib
import pandas as pd

app = FastAPI(title="Petanitech ML Inference API", version="1.0.0")

# Muat model Decision Tree saat aplikasi dijalankan
try:
    model = joblib.load("model_hama_padi.pkl")
except Exception as e:
    raise RuntimeError(f"Gagal memuat file model_hama_padi.pkl: {e}")

class InsectFeatureInput(BaseModel):
    durasi_halangan_ms: float
    jeda_deteksi_detik: int
    jam_deteksi: int

@app.get("/health")
def health_check():
    return {"status": "ok", "model_loaded": True}

@app.post("/predict")
def predict_insect(payload: InsectFeatureInput):
    try:
        # Susun DataFrame dengan urutan dan nama kolom persis seperti saat model.fit()
        features_df = pd.DataFrame([{
            "durasi_halangan_ms": payload.durasi_halangan_ms,
            "jeda_deteksi_detik": payload.jeda_deteksi_detik,
            "jam_deteksi": payload.jam_deteksi
        }])

        # Eksekusi prediksi dari model_hama_padi.pkl
        pred_class = int(model.predict(features_df)[0])

        if pred_class == 1:
            status_label = "Mati Tersedot"
        else:
            if payload.durasi_halangan_ms <= 144.50:
                status_label = "Hama Kabur"
            else:
                status_label = "Gangguan Objek"

        return {
            "success": True,
            "ai_prediction_class": pred_class,
            "ai_status_label": status_label,
            "inference_source": "fastapi-decision-tree"
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Inference error: {str(e)}")