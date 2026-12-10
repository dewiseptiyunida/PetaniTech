package controllers

import (
	"encoding/json"
	"fmt"
	"net/http"
	"strconv"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
)

type weatherForecastCacheEntry struct {
	payload   map[string]interface{}
	expiresAt time.Time
}

var (
	weatherCacheMu sync.RWMutex
	weatherCache   = map[string]weatherForecastCacheEntry{}
)

type openMeteoForecastResp struct {
	Latitude  float64 `json:"latitude"`
	Longitude float64 `json:"longitude"`
	Timezone  string  `json:"timezone"`
	Current   struct {
		Time               string  `json:"time"`
		Temperature2m      float64 `json:"temperature_2m"`
		RelativeHumidity2m float64 `json:"relative_humidity_2m"`
		Precipitation      float64 `json:"precipitation"`
		WeatherCode        int     `json:"weather_code"`
		WindSpeed10m       float64 `json:"wind_speed_10m"`
	} `json:"current"`
	Daily struct {
		Time                     []string  `json:"time"`
		PrecipitationSum         []float64 `json:"precipitation_sum"`
		PrecipitationProbMax     []int     `json:"precipitation_probability_max"`
		Temperature2mMax         []float64 `json:"temperature_2m_max"`
		Temperature2mMin         []float64 `json:"temperature_2m_min"`
		WeatherCode              []int     `json:"weather_code"`
		WindSpeed10mMax          []float64 `json:"wind_speed_10m_max"`
	} `json:"daily"`
}

func reverseGeocodeLocation(lat, lon float64) string {
	client := &http.Client{Timeout: 4 * time.Second}
	url := fmt.Sprintf("https://nominatim.openstreetmap.org/reverse?format=json&lat=%.5f&lon=%.5f&accept-language=id", lat, lon)
	req, err := http.NewRequest(http.MethodGet, url, nil)
	if err != nil {
		return ""
	}
	req.Header.Set("User-Agent", "PetaniTech-Backend/1.0")
	resp, err := client.Do(req)
	if err != nil || resp.StatusCode != http.StatusOK {
		if resp != nil {
			resp.Body.Close()
		}
		return ""
	}
	defer resp.Body.Close()

	var body struct {
		Address struct {
			Village     string `json:"village"`
			Suburb      string `json:"suburb"`
			Town        string `json:"town"`
			City        string `json:"city"`
			County      string `json:"county"`
			State       string `json:"state"`
			Country     string `json:"country"`
		} `json:"address"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&body); err != nil {
		return ""
	}
	parts := []string{}
	for _, p := range []string{body.Address.Village, body.Address.Suburb, body.Address.Town, body.Address.City, body.Address.County, body.Address.State} {
		if p != "" {
			parts = append(parts, p)
			if len(parts) >= 2 {
				break
			}
		}
	}
	if len(parts) == 0 && body.Address.Country != "" {
		return body.Address.Country
	}
	if len(parts) == 0 {
		return ""
	}
	if len(parts) == 2 {
		return parts[0] + ", " + parts[1]
	}
	return parts[0]
}

// GetWeatherForecast handles GET /api/v1/weather/forecast using live Open-Meteo meteorological data.
func GetWeatherForecast(c *gin.Context) {
	lat := -6.3276 // Default: Indramayu, Jawa Barat
	lon := 108.3249
	days := 16

	if rawLat := c.Query("lat"); rawLat != "" {
		if parsed, err := strconv.ParseFloat(rawLat, 64); err == nil && parsed >= -90 && parsed <= 90 {
			lat = parsed
		}
	}
	if rawLon := c.Query("lon"); rawLon != "" {
		if parsed, err := strconv.ParseFloat(rawLon, 64); err == nil && parsed >= -180 && parsed <= 180 {
			lon = parsed
		}
	}
	if rawDays := c.Query("days"); rawDays != "" {
		if parsed, err := strconv.Atoi(rawDays); err == nil && parsed >= 1 && parsed <= 16 {
			days = parsed
		}
	}

	cacheKey := fmt.Sprintf("%.2f:%.2f:%d", lat, lon, days)
	weatherCacheMu.RLock()
	if cached, ok := weatherCache[cacheKey]; ok && time.Now().Before(cached.expiresAt) {
		weatherCacheMu.RUnlock()
		c.JSON(http.StatusOK, cached.payload)
		return
	}
	weatherCacheMu.RUnlock()

	apiURL := fmt.Sprintf(
		"https://api.open-meteo.com/v1/forecast?latitude=%.5f&longitude=%.5f&current=temperature_2m,relative_humidity_2m,precipitation,weather_code,wind_speed_10m&daily=precipitation_sum,precipitation_probability_max,temperature_2m_max,temperature_2m_min,weather_code,wind_speed_10m_max&forecast_days=%d&timezone=Asia%%2FJakarta",
		lat, lon, days,
	)

	client := &http.Client{Timeout: 10 * time.Second}
	resp, err := client.Get(apiURL)
	if err != nil {
		c.JSON(http.StatusBadGateway, gin.H{"error": "Gagal menghubungi layanan prakiraan cuaca Open-Meteo: " + err.Error()})
		return
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		c.JSON(http.StatusBadGateway, gin.H{"error": fmt.Sprintf("Layanan cuaca mengembalikan status %d", resp.StatusCode)})
		return
	}

	var om openMeteoForecastResp
	if err := json.NewDecoder(resp.Body).Decode(&om); err != nil {
		c.JSON(http.StatusBadGateway, gin.H{"error": "Respons data cuaca tidak valid"})
		return
	}

	dailyItems := make([]map[string]interface{}, 0, len(om.Daily.Time))
	predictions := make([]float64, 0, len(om.Daily.Time))

	for i, dateStr := range om.Daily.Time {
		rain := 0.0
		if i < len(om.Daily.PrecipitationSum) {
			rain = om.Daily.PrecipitationSum[i]
		}
		prob := 0
		if i < len(om.Daily.PrecipitationProbMax) {
			prob = om.Daily.PrecipitationProbMax[i]
		}
		tMax := 0.0
		if i < len(om.Daily.Temperature2mMax) {
			tMax = om.Daily.Temperature2mMax[i]
		}
		tMin := 0.0
		if i < len(om.Daily.Temperature2mMin) {
			tMin = om.Daily.Temperature2mMin[i]
		}
		wCode := 0
		if i < len(om.Daily.WeatherCode) {
			wCode = om.Daily.WeatherCode[i]
		}
		wind := 0.0
		if i < len(om.Daily.WindSpeed10mMax) {
			wind = om.Daily.WindSpeed10mMax[i]
		}

		predictions = append(predictions, rain)
		dailyItems = append(dailyItems, map[string]interface{}{
			"date":                      dateStr,
			"precipitation_mm":          rain,
			"precipitation_probability": prob,
			"temp_max":                  tMax,
			"temp_min":                  tMin,
			"weather_code":              wCode,
			"wind_speed_max":            wind,
		})
	}

	locName := reverseGeocodeLocation(lat, lon)
	if locName == "" {
		locName = fmt.Sprintf("%.3f, %.3f", om.Latitude, om.Longitude)
	}

	payload := map[string]interface{}{
		"source":        "open-meteo",
		"location_name": locName,
		"latitude":      om.Latitude,
		"longitude":     om.Longitude,
		"timezone":      om.Timezone,
		"current": map[string]interface{}{
			"time":        om.Current.Time,
			"temp":        om.Current.Temperature2m,
			"humidity":    om.Current.RelativeHumidity2m,
			"rain_mm":     om.Current.Precipitation,
			"weatherCode": om.Current.WeatherCode,
			"wind_kmh":    om.Current.WindSpeed10m,
		},
		"predictions": predictions,
		"daily":       dailyItems,
		"fetched_at":  time.Now().UTC().Format(time.RFC3339),
	}

	weatherCacheMu.Lock()
	weatherCache[cacheKey] = weatherForecastCacheEntry{
		payload:   payload,
		expiresAt: time.Now().Add(15 * time.Minute),
	}
	weatherCacheMu.Unlock()

	c.JSON(http.StatusOK, payload)
}
