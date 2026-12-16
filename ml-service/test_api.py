import unittest
from fastapi.testclient import TestClient
from main import app


class InferenceTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)

    def test_health_and_real_model(self):
        self.assertEqual(self.client.get('/health').status_code, 200)
        response = self.client.post('/predict', json={
            'durasi_halangan_ms': 100, 'jeda_deteksi_detik': 60, 'jam_deteksi': 20,
        })
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.json()['success'])
        self.assertIn(response.json()['ai_prediction_class'], [0, 1])
        self.assertEqual(response.json()['inference_source'], 'fastapi-decision-tree')

    def test_invalid_features(self):
        for payload in [{}, {'durasi_halangan_ms': -1, 'jeda_deteksi_detik': -1, 'jam_deteksi': 99}]:
            with self.subTest(payload=payload):
                self.assertEqual(self.client.post('/predict', json=payload).status_code, 422)


if __name__ == '__main__':
    unittest.main()
