package controllers

import (
 "encoding/json"
 "net/http"
 "net/http/httptest"
 "testing"
)

func TestMLRequestAndResponse(t *testing.T) {
 server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
  var features FastAPIPredictRequest
  if err := json.NewDecoder(r.Body).Decode(&features); err != nil { t.Error(err) }
  if features.DurasiHalanganMs != 100 || features.JedaDeteksiDetik != 60 || features.JamDeteksi != 20 { t.Errorf("wrong features: %+v", features) }
  w.Header().Set("Content-Type", "application/json")
  w.Write([]byte(`{"success":true,"ai_prediction_class":0,"ai_status_label":"Hama Kabur"}`))
 }))
 defer server.Close()
 t.Setenv("ML_SERVICE_URL", server.URL)
 class, label := ClassifyInsectWithFastAPI(100, 60, 20)
 if class != 0 || label != "Hama Kabur" { t.Fatalf("%d %s", class, label) }
}

func TestInvalidMLResponseUsesFallback(t *testing.T) {
 server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { w.Write([]byte(`{}`)) }))
 defer server.Close()
 t.Setenv("ML_SERVICE_URL", server.URL)
 class, label := ClassifyInsectWithFastAPI(500, 60, 20)
 if class != 1 || label != "Mati Tersedot" { t.Fatalf("%d %s", class, label) }
}
