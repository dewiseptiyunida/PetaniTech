import '../controllers/address_controller.dart';
import '../models/shipping_estimate_model.dart';
import 'shipping_service.dart';

class ShippingEstimateRequest {
  final String origin;
  final String destination;
  final int weightGrams;

  const ShippingEstimateRequest({
    required this.origin,
    required this.destination,
    this.weightGrams = 1000,
  });
}

class ShippingEstimateResult {
  final bool hasAddress;
  final String destinationLabel;
  final String? message;
  final List<ShippingEstimate> estimates;

  const ShippingEstimateResult({
    required this.hasAddress,
    required this.destinationLabel,
    this.message,
    this.estimates = const [],
  });
}

class ShippingEstimateService {
  const ShippingEstimateService();

  Future<ShippingEstimateResult> fetchRealEstimates(
    ShippingEstimateRequest request,
  ) async {
    final addrCtrl = AddressController.instance;
    if (!addrCtrl.isLoaded) {
      await addrCtrl.loadAddresses();
    }

    final defaultAddr = addrCtrl.defaultAddress;
    if (defaultAddr == null || defaultAddr.fullAddress.trim().isEmpty) {
      return const ShippingEstimateResult(
        hasAddress: false,
        destinationLabel: 'Belum diatur',
        message: 'Atur alamat pengiriman untuk melihat estimasi ongkir real-time',
      );
    }

    final shipping = ShippingService();
    final fullAddrLower = defaultAddr.fullAddress.toLowerCase();

    try {
      final provinces = await shipping.getProvinces();
      String? destCityId;

      // Cocokkan nama provinsi yang disebut di alamat aktif pengguna
      for (final prov in provinces) {
        final pLower = prov.name.toLowerCase();
        if (fullAddrLower.contains(pLower)) {
          final cities = await shipping.getCities(prov.id);
          for (final city in cities) {
            final cleanedCity =
                city.name
                    .toLowerCase()
                    .replaceFirst(RegExp(r'^(kab\.|kabupaten|kota)\s+'), '')
                    .trim();
            if (cleanedCity.isNotEmpty && fullAddrLower.contains(cleanedCity)) {
              destCityId = city.id;
              break;
            }
          }
          if (destCityId == null && cities.isNotEmpty) {
            destCityId = cities.first.id;
          }
          break;
        }
      }

      if (destCityId == null) {
        return ShippingEstimateResult(
          hasAddress: true,
          destinationLabel: defaultAddr.fullAddress,
          message:
              'Pilih provinsi & kota pada halaman Checkout untuk menghitung ongkir RajaOngkir.',
        );
      }

      final originId = '131';
      final jne = await shipping.calculateCost(
        origin: originId,
        destination: destCityId,
        weight: request.weightGrams,
        courier: 'jne',
      );
      final jnt = await shipping.calculateCost(
        origin: originId,
        destination: destCityId,
        weight: request.weightGrams,
        courier: 'jnt',
      );

      final combined = [...jne, ...jnt];
      if (combined.isEmpty) {
        return ShippingEstimateResult(
          hasAddress: true,
          destinationLabel: defaultAddr.fullAddress,
          message: 'Tarif kurir real-time belum tersedia untuk tujuan ini.',
        );
      }

      final estimates =
          combined
              .take(5)
              .map(
                (c) => ShippingEstimate(
                  serviceName: '${c.code.toUpperCase()} ${c.service}',
                  deliveryWindow:
                      c.estimate.isNotEmpty ? c.estimate : 'Estimasi kurir',
                  minimumCost: c.price,
                  maximumCost: c.price,
                ),
              )
              .toList();

      return ShippingEstimateResult(
        hasAddress: true,
        destinationLabel: defaultAddr.fullAddress,
        estimates: estimates,
      );
    } catch (e) {
      return ShippingEstimateResult(
        hasAddress: true,
        destinationLabel: defaultAddr.fullAddress,
        message: 'Gagal memuat estimasi ongkir real-time.',
      );
    }
  }
}
