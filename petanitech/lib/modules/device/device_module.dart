import 'package:flutter_modular/flutter_modular.dart';
import 'package:petanitech_mobile/modules/device/presentation/device_selection_screen.dart';
import 'package:petanitech_mobile/modules/device/presentation/insect_trap_screen.dart';

class DeviceModule extends Module {
  static const String indexRoute = '/';
  static const String insectTrapRoute = '/insect-trap';

  @override
  void binds(Injector i) {}

  @override
  void routes(RouteManager r) {
    r.child(indexRoute, child: (context) => const DeviceSelectionScreen());
    r.child(insectTrapRoute, child: (context) => const InsectTrapScreen());
  }
}
