import 'package:flutter/material.dart';
import 'package:flutter_modular/flutter_modular.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:petanitech_mobile/modules/ecommerce/logic/models/order_model.dart';
import 'package:petanitech_mobile/modules/ecommerce/presentation/widgets/address_form_sheet.dart';
import 'package:petanitech_mobile/modules/main/presentation/farming_screen.dart';
import 'package:petanitech_mobile/utils/client/api_client.dart';

class _TestFarmingModule extends Module {
  @override
  void binds(Injector i) {
    i.addInstance<ApiClient>(ApiClient());
  }

  @override
  void routes(RouteManager r) {
    r.child('/', child: (_) => const FarmingScreen());
  }
}

void main() {
  testWidgets('showAddressFormSheet opens, focuses, and closes cleanly', (
    tester,
  ) async {
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: Builder(
            builder: (context) {
              return ElevatedButton(
                onPressed: () {
                  showAddressFormSheet(
                    context,
                    defaultReceiver: 'Budi',
                    defaultPhone: '08123456789',
                  );
                },
                child: const Text('Open Address'),
              );
            },
          ),
        ),
      ),
    );

    await tester.tap(find.text('Open Address'));
    await tester.pumpAndSettle();

    expect(find.text('Tambah Alamat Pengiriman'), findsOneWidget);

    final addressField = find.byType(TextField).last;
    await tester.tap(addressField);
    await tester.enterText(addressField, 'Jl. Pertanian No. 1');
    await tester.pump();

    await tester.tap(find.byIcon(Icons.close_rounded));
    await tester.pumpAndSettle();

    expect(find.text('Tambah Alamat Pengiriman'), findsNothing);
  });

  testWidgets('FarmingScreen Keuangan and Jual Beli menus do not navigate', (
    tester,
  ) async {
    await tester.pumpWidget(
      ModularApp(
        module: _TestFarmingModule(),
        child: MaterialApp.router(
          routerConfig: Modular.routerConfig,
        ),
      ),
    );
    await tester.pumpAndSettle();

    final keuangan = find.text('Keuangan');
    final jualBeli = find.text('Jual Beli');
    expect(keuangan, findsOneWidget);
    expect(jualBeli, findsOneWidget);

    await tester.ensureVisible(keuangan);
    await tester.tap(keuangan);
    await tester.pumpAndSettle();
    expect(find.byType(FarmingScreen), findsOneWidget);

    await tester.ensureVisible(jualBeli);
    await tester.tap(jualBeli);
    await tester.pumpAndSettle();
    expect(find.byType(FarmingScreen), findsOneWidget);
  });

  test('OrderModel includes serviceFee in backend payload and total', () {
    final order = OrderModel(
      id: 'PT-ORD-123456',
      shopName: 'Toko Tani',
      createdAt: DateTime(2026, 12, 9),
      status: OrderStatus.awaitingPayment,
      items: const [
        OrderItemModel(
          productName: 'Pupuk NPK',
          category: 'Pupuk',
          price: 50000,
          quantity: 1,
        ),
      ],
      receiver: 'Budi',
      phone: '08123456789',
      shippingAddress: 'Jl. Sawah',
      courier: 'JNE',
      courierService: 'REG',
      trackingNumber: '',
      paymentMethod: 'QRIS / E-Wallet',
      shippingCost: 10000,
      serviceFee: 1000,
    );

    final payload = order.toBackendPayload();
    expect(order.total, 61000);
    expect(payload['totalAmount'], 61000);
    expect(payload['serviceFee'], 1000);
  });
}
