package controllers

import (
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
)

type shippingRegionCacheEntry struct {
	data      []gin.H
	expiresAt time.Time
}

var (
	shippingCacheMu      sync.RWMutex
	cachedProvinces      shippingRegionCacheEntry
	cachedCitiesByProvID = map[string]shippingRegionCacheEntry{}
	shippingCacheTTL     = 6 * time.Hour
)

func getRajaOngkirConfig() (string, string) {
	apiKey := strings.TrimSpace(os.Getenv("RAJAONGKIR_API_KEY"))
	baseURL := strings.TrimSpace(os.Getenv("RAJAONGKIR_BASE_URL"))
	if baseURL == "" {
		baseURL = "https://rajaongkir.komerce.id/api/v1"
	}
	baseURL = strings.TrimRight(baseURL, "/")
	return apiKey, baseURL
}

type rajaOngkirMeta struct {
	Message string `json:"message"`
	Code    int    `json:"code"`
	Status  string `json:"status"`
}

type rajaOngkirRegionItem struct {
	ID   int    `json:"id"`
	Name string `json:"name"`
}

type rajaOngkirRegionResponse struct {
	Meta rajaOngkirMeta         `json:"meta"`
	Data []rajaOngkirRegionItem `json:"data"`
}

type rajaOngkirCostItem struct {
	Name        string `json:"name"`
	Code        string `json:"code"`
	Service     string `json:"service"`
	Description string `json:"description"`
	Cost        int    `json:"cost"`
	Etd         string `json:"etd"`
}

type rajaOngkirCostResponse struct {
	Meta rajaOngkirMeta       `json:"meta"`
	Data []rajaOngkirCostItem `json:"data"`
}

type ShippingCostInput struct {
	Origin      string `json:"origin"`
	Destination string `json:"destination" binding:"required"`
	Weight      int    `json:"weight"`
	Courier     string `json:"courier" binding:"required"`
}

// GetProvinces handles GET /api/v1/shipping/provinces
func GetProvinces(c *gin.Context) {
	shippingCacheMu.RLock()
	if len(cachedProvinces.data) > 0 && time.Now().Before(cachedProvinces.expiresAt) {
		out := cachedProvinces.data
		shippingCacheMu.RUnlock()
		c.JSON(http.StatusOK, gin.H{"data": out})
		return
	}
	shippingCacheMu.RUnlock()

	apiKey, baseURL := getRajaOngkirConfig()
	if apiKey == "" {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "RAJAONGKIR_API_KEY belum dikonfigurasi di .env"})
		return
	}

	targetURL := fmt.Sprintf("%s/destination/province", baseURL)
	req, err := http.NewRequest("GET", targetURL, nil)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal membuat request provinsi: " + err.Error()})
		return
	}
	req.Header.Set("key", apiKey)
	req.Header.Set("Accept", "application/json")

	client := &http.Client{Timeout: 15 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		c.JSON(http.StatusBadGateway, gin.H{"error": "Gagal menghubungi RajaOngkir: " + err.Error()})
		return
	}
	defer resp.Body.Close()

	bodyBytes, err := io.ReadAll(resp.Body)
	if err != nil {
		c.JSON(http.StatusBadGateway, gin.H{"error": "Gagal membaca respon RajaOngkir"})
		return
	}

	var metaEnvelope struct {
		Meta rajaOngkirMeta `json:"meta"`
	}
	_ = json.Unmarshal(bodyBytes, &metaEnvelope)

	if resp.StatusCode != http.StatusOK || (metaEnvelope.Meta.Code != 0 && metaEnvelope.Meta.Code != 200) {
		errMsg := metaEnvelope.Meta.Message
		if errMsg == "" {
			errMsg = resp.Status
		}
		c.JSON(http.StatusBadGateway, gin.H{
			"error": "RajaOngkir error: " + errMsg,
			"code":  metaEnvelope.Meta.Code,
		})
		return
	}

	var parsed rajaOngkirRegionResponse
	if err := json.Unmarshal(bodyBytes, &parsed); err != nil {
		c.JSON(http.StatusBadGateway, gin.H{"error": "Format respon RajaOngkir tidak valid"})
		return
	}

	out := make([]gin.H, 0, len(parsed.Data))
	for _, p := range parsed.Data {
		idStr := strconv.Itoa(p.ID)
		out = append(out, gin.H{
			"id":          idStr,
			"name":        p.Name,
			"province_id": idStr,
			"province":    p.Name,
		})
	}

	shippingCacheMu.Lock()
	cachedProvinces = shippingRegionCacheEntry{
		data:      out,
		expiresAt: time.Now().Add(shippingCacheTTL),
	}
	shippingCacheMu.Unlock()

	c.JSON(http.StatusOK, gin.H{
		"data": out,
	})
}

// GetCities handles GET /api/v1/shipping/cities?province_id={id}
func GetCities(c *gin.Context) {
	provinceID := strings.TrimSpace(c.Query("province_id"))
	if provinceID == "" {
		provinceID = strings.TrimSpace(c.Query("province"))
	}
	if provinceID == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Parameter province_id wajib diisi"})
		return
	}

	shippingCacheMu.RLock()
	if entry, ok := cachedCitiesByProvID[provinceID]; ok && len(entry.data) > 0 && time.Now().Before(entry.expiresAt) {
		shippingCacheMu.RUnlock()
		c.JSON(http.StatusOK, gin.H{"data": entry.data})
		return
	}
	shippingCacheMu.RUnlock()

	apiKey, baseURL := getRajaOngkirConfig()
	if apiKey == "" {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "RAJAONGKIR_API_KEY belum dikonfigurasi di .env"})
		return
	}

	targetURL := fmt.Sprintf("%s/destination/city/%s", baseURL, url.PathEscape(provinceID))
	req, err := http.NewRequest("GET", targetURL, nil)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal membuat request kota: " + err.Error()})
		return
	}
	req.Header.Set("key", apiKey)
	req.Header.Set("Accept", "application/json")

	client := &http.Client{Timeout: 15 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		c.JSON(http.StatusBadGateway, gin.H{"error": "Gagal menghubungi RajaOngkir: " + err.Error()})
		return
	}
	defer resp.Body.Close()

	bodyBytes, err := io.ReadAll(resp.Body)
	if err != nil {
		c.JSON(http.StatusBadGateway, gin.H{"error": "Gagal membaca respon RajaOngkir"})
		return
	}

	var metaEnvelope struct {
		Meta rajaOngkirMeta `json:"meta"`
	}
	_ = json.Unmarshal(bodyBytes, &metaEnvelope)

	if resp.StatusCode != http.StatusOK || (metaEnvelope.Meta.Code != 0 && metaEnvelope.Meta.Code != 200) {
		errMsg := metaEnvelope.Meta.Message
		if errMsg == "" {
			errMsg = resp.Status
		}
		c.JSON(http.StatusBadGateway, gin.H{
			"error": "RajaOngkir error: " + errMsg,
			"code":  metaEnvelope.Meta.Code,
		})
		return
	}

	var parsed rajaOngkirRegionResponse
	if err := json.Unmarshal(bodyBytes, &parsed); err != nil {
		c.JSON(http.StatusBadGateway, gin.H{"error": "Format respon RajaOngkir tidak valid"})
		return
	}

	out := make([]gin.H, 0, len(parsed.Data))
	for _, city := range parsed.Data {
		idStr := strconv.Itoa(city.ID)
		out = append(out, gin.H{
			"id":        idStr,
			"name":      city.Name,
			"city_id":   idStr,
			"city_name": city.Name,
		})
	}

	shippingCacheMu.Lock()
	cachedCitiesByProvID[provinceID] = shippingRegionCacheEntry{
		data:      out,
		expiresAt: time.Now().Add(shippingCacheTTL),
	}
	shippingCacheMu.Unlock()

	c.JSON(http.StatusOK, gin.H{
		"data": out,
	})
}

// CalculateShippingCost handles POST /api/v1/shipping/cost
func CalculateShippingCost(c *gin.Context) {
	var input ShippingCostInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Input tidak valid: " + err.Error()})
		return
	}

	apiKey, baseURL := getRajaOngkirConfig()
	if apiKey == "" {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "RAJAONGKIR_API_KEY belum dikonfigurasi di .env"})
		return
	}

	origin := strings.TrimSpace(input.Origin)
	if origin == "" {
		// Default kota asal toko (Toko Tani Makmur Fahda - Indramayu, ID 131 di RajaOngkir V2)
		origin = "131"
	}
	weight := input.Weight
	if weight <= 0 {
		weight = 1000
	}
	courier := strings.ToLower(strings.TrimSpace(input.Courier))
	if courier == "" {
		courier = "jne"
	}

	form := url.Values{}
	form.Set("origin", origin)
	form.Set("destination", strings.TrimSpace(input.Destination))
	form.Set("weight", strconv.Itoa(weight))
	form.Set("courier", courier)

	targetURL := fmt.Sprintf("%s/calculate/domestic-cost", baseURL)
	req, err := http.NewRequest("POST", targetURL, strings.NewReader(form.Encode()))
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal membuat request ongkir: " + err.Error()})
		return
	}
	req.Header.Set("key", apiKey)
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	req.Header.Set("Accept", "application/json")

	client := &http.Client{Timeout: 15 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		c.JSON(http.StatusBadGateway, gin.H{"error": "Gagal menghubungi RajaOngkir: " + err.Error()})
		return
	}
	defer resp.Body.Close()

	bodyBytes, err := io.ReadAll(resp.Body)
	if err != nil {
		c.JSON(http.StatusBadGateway, gin.H{"error": "Gagal membaca respon ongkir RajaOngkir"})
		return
	}

	var metaEnvelope struct {
		Meta rajaOngkirMeta `json:"meta"`
	}
	_ = json.Unmarshal(bodyBytes, &metaEnvelope)

	// RajaOngkir mengembalikan 404 jika rute/kurir tertentu tidak tersedia (mis. TIKI di beberapa kota)
	if resp.StatusCode == http.StatusNotFound || metaEnvelope.Meta.Code == 404 {
		c.JSON(http.StatusOK, gin.H{
			"origin":      origin,
			"destination": input.Destination,
			"weight":      weight,
			"courier":     courier,
			"message":     "Layanan kurir " + strings.ToUpper(courier) + " tidak tersedia untuk rute ini",
			"data":        []rajaOngkirCostItem{},
		})
		return
	}

	if resp.StatusCode != http.StatusOK || (metaEnvelope.Meta.Code != 0 && metaEnvelope.Meta.Code != 200) {
		errMsg := metaEnvelope.Meta.Message
		if errMsg == "" {
			errMsg = resp.Status
		}
		c.JSON(http.StatusBadGateway, gin.H{
			"error": "RajaOngkir error: " + errMsg,
			"code":  metaEnvelope.Meta.Code,
		})
		return
	}

	var parsed rajaOngkirCostResponse
	if err := json.Unmarshal(bodyBytes, &parsed); err != nil {
		c.JSON(http.StatusBadGateway, gin.H{"error": "Format respon ongkir tidak valid"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"origin":      origin,
		"destination": input.Destination,
		"weight":      weight,
		"courier":     courier,
		"data":        parsed.Data,
	})
}
