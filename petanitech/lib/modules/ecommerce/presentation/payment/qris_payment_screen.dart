import 'dart:async';
import 'dart:typed_data';
import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:pdf/pdf.dart';
import 'package:pdf/widgets.dart' as pw;
import 'package:petanitech_mobile/core/config.dart';
import 'package:printing/printing.dart';
import '../../logic/controllers/order_controller.dart';
import '../../logic/models/order_model.dart';
import '../order_detail_screen.dart';

class QrisPaymentScreen extends StatefulWidget {
  final String orderNumber;
  final int totalAmount;
  final String? checkoutOrigin;

  const QrisPaymentScreen({
    super.key,
    required this.orderNumber,
    required this.totalAmount,
    this.checkoutOrigin,
  });

  @override
  State<QrisPaymentScreen> createState() => _QrisPaymentScreenState();
}

class _QrisPaymentScreenState extends State<QrisPaymentScreen> {
  final Color primaryGreen = const Color(0xFF24613B);
  final Color lightGreen = const Color(0xFFEAF5EE);
  final Color darkGreen = const Color(0xFF24613B);
  final Color bgGrey = const Color(0xFFF2F8F5);

  Timer? _timer;
  late DateTime _paymentExpiresAt;
  int _secondsRemaining = 0;

  bool _isLoadingQr = false;
  bool _isCheckingStatus = false;
  bool _isSavingQr = false;
  String _qrImageUrl = '';

  String get _proxyQrEndpoint =>
      '$appUrl/payments/midtrans/qris-image/${widget.orderNumber}';

  @override
  void initState() {
    super.initState();
    final order = orderController.findById(widget.orderNumber);
    // Gunakan waktu kedaluwarsa dari pesanan yang sama agar membuka ulang
    // halaman QRIS tidak memulai ulang hitung mundur.
    _paymentExpiresAt = order?.paymentExpiresAt ??
        order?.createdAt.add(const Duration(minutes: 10)) ??
        DateTime.now().add(const Duration(minutes: 10));
    _updateRemainingTime();

    if (order?.paymentQrUrl != null && order!.paymentQrUrl!.isNotEmpty) {
      _qrImageUrl = _proxyQrEndpoint;
    } else {
      _fetchQrisData();
    }

    _timer = Timer.periodic(const Duration(seconds: 1), (_) {
      if (!mounted) return;
      setState(_updateRemainingTime);
      if (_secondsRemaining <= 0) {
        _timer?.cancel();
        final order = orderController.findById(widget.orderNumber);
        if (order != null && order.status == OrderStatus.awaitingPayment) {
          orderController.cancelOrder(
            widget.orderNumber,
            reason: 'Waktu pembayaran QRIS telah habis',
          );
        }
      }
    });
  }

  Future<void> _fetchQrisData() async {
    setState(() => _isLoadingQr = true);
    try {
      final res = await orderController.chargeMidtrans(
        widget.orderNumber,
        paymentType: 'qris',
      );
      if (mounted && res != null && (res['qrUrl'] != null || res['proxyQrUrl'] != null)) {
        setState(() {
          _qrImageUrl = '$_proxyQrEndpoint?t=${DateTime.now().millisecondsSinceEpoch}';
        });
      }
    } catch (_) {
      // Abaikan error jika fallback lokal
    } finally {
      if (mounted) {
        setState(() => _isLoadingQr = false);
      }
    }
  }

  Future<void> _checkPaymentStatus() async {
    if (_isCheckingStatus) return;
    setState(() => _isCheckingStatus = true);
    try {
      final updated = await orderController.syncPaymentStatus(widget.orderNumber);
      if (!mounted) return;
      if (updated == null) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Gagal memeriksa status pembayaran ke Midtrans.'),
            behavior: SnackBarBehavior.floating,
          ),
        );
        return;
      }

      final isPaid =
          updated.status == OrderStatus.processing ||
          updated.status == OrderStatus.shipped ||
          updated.status == OrderStatus.completed ||
          updated.paymentStatus.toLowerCase().contains('lunas');

      if (isPaid) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: const Text(
              'Pembayaran Lunas! Pesanan Anda sedang diproses.',
            ),
            backgroundColor: darkGreen,
            behavior: SnackBarBehavior.floating,
          ),
        );
        if (Navigator.canPop(context)) {
          Navigator.pop(context, true);
        } else {
          Navigator.pushReplacement(
            context,
            MaterialPageRoute(
              builder: (_) => OrderDetailScreen(orderId: widget.orderNumber),
            ),
          );
        }
      } else if (updated.status == OrderStatus.cancelled) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Pembayaran telah dibatalkan atau kedaluwarsa.'),
            backgroundColor: Colors.redAccent,
            behavior: SnackBarBehavior.floating,
          ),
        );
        if (Navigator.canPop(context)) {
          Navigator.pop(context, false);
        }
      } else {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: const Text(
              'Pembayaran belum diterima (Menunggu Pembayaran). Silakan selesaikan transaksi Midtrans terlebih dahulu.',
            ),
            backgroundColor: Colors.orange.shade800,
            behavior: SnackBarBehavior.floating,
          ),
        );
      }
    } finally {
      if (mounted) {
        setState(() => _isCheckingStatus = false);
      }
    }
  }



  void _updateRemainingTime() {
    final remaining = _paymentExpiresAt.difference(DateTime.now()).inSeconds;
    _secondsRemaining = remaining > 0 ? remaining : 0;
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  String get _formattedTimer {
    final minutes = (_secondsRemaining ~/ 60).toString().padLeft(2, '0');
    final seconds = (_secondsRemaining % 60).toString().padLeft(2, '0');
    return '$minutes:$seconds';
  }

  Future<void> _saveQrImage() async {
    if (_isSavingQr) return;
    if (_qrImageUrl.trim().isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Kode QR belum tersedia dari Midtrans.'),
          backgroundColor: Colors.redAccent,
          behavior: SnackBarBehavior.floating,
        ),
      );
      return;
    }

    setState(() => _isSavingQr = true);
    try {
      final response = await Dio().get<List<int>>(
        _qrImageUrl,
        options: Options(
          responseType: ResponseType.bytes,
          receiveTimeout: const Duration(seconds: 15),
        ),
      );
      final bytes = response.data;
      if (bytes == null || bytes.isEmpty) {
        throw Exception('Gambar QR kosong');
      }

      final qrBytes = Uint8List.fromList(bytes);
      final qrImage = pw.MemoryImage(qrBytes);
      final doc = pw.Document();
      doc.addPage(
        pw.Page(
          pageFormat: PdfPageFormat.a6,
          build: (pw.Context ctx) => pw.Center(
            child: pw.Column(
              mainAxisSize: pw.MainAxisSize.min,
              children: [
                pw.Text(
                  'QRIS PETANITECH',
                  style: pw.TextStyle(
                    fontSize: 14,
                    fontWeight: pw.FontWeight.bold,
                  ),
                ),
                pw.SizedBox(height: 6),
                pw.Text('Order: ${widget.orderNumber}', style: const pw.TextStyle(fontSize: 10)),
                pw.SizedBox(height: 12),
                pw.Image(qrImage, width: 180, height: 180),
                pw.SizedBox(height: 10),
                pw.Text(
                  'Total: Rp ${_formatPrice(widget.totalAmount)}',
                  style: pw.TextStyle(
                    fontSize: 12,
                    fontWeight: pw.FontWeight.bold,
                  ),
                ),
              ],
            ),
          ),
        ),
      );

      await Printing.sharePdf(
        bytes: await doc.save(),
        filename: 'QRIS_${widget.orderNumber}.pdf',
      );

      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: const Row(
            children: [
              Icon(Icons.download_done_rounded, color: Colors.white, size: 20),
              SizedBox(width: 10),
              Text('Kode QR siap disimpan / dibagikan'),
            ],
          ),
          backgroundColor: darkGreen,
          behavior: SnackBarBehavior.floating,
          duration: const Duration(seconds: 2),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
        ),
      );
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('Gagal mengunduh gambar QR: $e'),
          backgroundColor: Colors.redAccent,
          behavior: SnackBarBehavior.floating,
        ),
      );
    } finally {
      if (mounted) {
        setState(() => _isSavingQr = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: bgGrey,
      appBar: AppBar(
        automaticallyImplyLeading: false,
        backgroundColor: const Color(0xFFF2F8F5),
        surfaceTintColor: const Color(0xFFF2F8F5),
        elevation: 0,
        scrolledUnderElevation: 0,
        centerTitle: true,
        title: const Text(
          'Pembayaran QRIS',
          style: TextStyle(
            color: Color(0xFF163A24),
            fontSize: 18,
            fontWeight: FontWeight.w800,
          ),
        ),
      ),
      body: ListView(
        physics: const BouncingScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 24),
        children: [
          _buildCountdownCard(),
          const SizedBox(height: 14),
          _buildQrisCard(),
          const SizedBox(height: 14),
          _buildQrisInstructions(),
        ],
      ),
      bottomNavigationBar: _buildBottomAction(),
    );
  }

  Widget _buildCountdownCard() => Container(
    padding: const EdgeInsets.all(16),
    decoration: BoxDecoration(
      color: Colors.white,
      borderRadius: BorderRadius.circular(16),
      border: Border.all(color: const Color(0xFFEDEFEB)),
      boxShadow: [
        BoxShadow(
          color: Colors.black.withValues(alpha: 0.02),
          blurRadius: 10,
          offset: const Offset(0, 3),
        ),
      ],
    ),
    child: Row(
      children: [
        Container(
          padding: const EdgeInsets.all(10),
          decoration: BoxDecoration(color: lightGreen, shape: BoxShape.circle),
          child: Icon(
            Icons.qr_code_scanner_rounded,
            color: darkGreen,
            size: 24,
          ),
        ),
        const SizedBox(width: 14),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'Bayar Sebelum Waktu Habis',
                style: TextStyle(
                  fontSize: 12,
                  color: Colors.black54,
                  fontWeight: FontWeight.w600,
                ),
              ),
              const SizedBox(height: 4),
              Text(
                _formattedTimer,
                style: TextStyle(
                  fontSize: 20,
                  fontWeight: FontWeight.w900,
                  color: _secondsRemaining == 0 ? Colors.red : darkGreen,
                  letterSpacing: 0.5,
                ),
              ),
              const SizedBox(height: 2),
              Text(
                _secondsRemaining == 0
                    ? 'Kode QR telah kedaluwarsa'
                    : 'Kode QR akan kedaluwarsa dalam 10 menit',
                style: TextStyle(fontSize: 11, color: Colors.grey.shade500),
              ),
            ],
          ),
        ),
      ],
    ),
  );

  Widget _buildQrisCard() => Container(
    padding: const EdgeInsets.all(20),
    decoration: BoxDecoration(
      color: Colors.white,
      borderRadius: BorderRadius.circular(20),
      border: Border.all(color: const Color(0xFFEDEFEB)),
    ),
    child: Column(
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
              decoration: BoxDecoration(
                color: Colors.red.shade700,
                borderRadius: BorderRadius.circular(6),
              ),
              child: const Text(
                'QRIS',
                style: TextStyle(
                  color: Colors.white,
                  fontSize: 13,
                  fontWeight: FontWeight.w900,
                  letterSpacing: 1.2,
                ),
              ),
            ),
            const SizedBox(width: 8),
            const Text(
              'Standar Pembayaran Nasional',
              style: TextStyle(
                fontSize: 11,
                fontWeight: FontWeight.w700,
                color: Colors.black54,
              ),
            ),
          ],
        ),
        const SizedBox(height: 14),
        Text(
          'PETANITECH INDONESIA',
          style: TextStyle(
            fontSize: 15,
            fontWeight: FontWeight.w900,
            color: darkGreen,
            letterSpacing: 0.5,
          ),
        ),
        const SizedBox(height: 2),
        Text(
          'NMID: ID1020304050607 • No: ${widget.orderNumber}',
          style: TextStyle(fontSize: 10.5, color: Colors.grey.shade500),
        ),
        const SizedBox(height: 18),
        Container(
          width: 230,
          height: 230,
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: Colors.grey.shade300, width: 1.5),
            boxShadow: [
              BoxShadow(
                color: Colors.black.withValues(alpha: 0.05),
                blurRadius: 10,
                offset: const Offset(0, 4),
              ),
            ],
          ),
          child: _isLoadingQr
              ? Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    CircularProgressIndicator(
                      valueColor: AlwaysStoppedAnimation<Color>(darkGreen),
                      strokeWidth: 3,
                    ),
                    const SizedBox(height: 12),
                    const Text(
                      'Menghubungkan Midtrans...',
                      style: TextStyle(
                        fontSize: 11.5,
                        color: Colors.black54,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ],
                )
              : _qrImageUrl.isNotEmpty
                  ? ClipRRect(
                      borderRadius: BorderRadius.circular(10),
                      child: Image.network(
                        _qrImageUrl,
                        fit: BoxFit.contain,
                        loadingBuilder: (context, child, loadingProgress) {
                          if (loadingProgress == null) return child;
                          return Center(
                            child: CircularProgressIndicator(
                              valueColor: AlwaysStoppedAnimation<Color>(darkGreen),
                              strokeWidth: 2.5,
                            ),
                          );
                        },
                        errorBuilder: (context, error, stackTrace) =>
                            _buildFallbackQrPattern(),
                      ),
                    )
                  : _buildFallbackQrPattern(),
        ),
        const SizedBox(height: 18),
        Text(
          'Total Tagihan: Rp ${_formatPrice(widget.totalAmount)}',
          style: TextStyle(
            fontSize: 16,
            fontWeight: FontWeight.w900,
            color: darkGreen,
          ),
        ),
        const SizedBox(height: 14),
        OutlinedButton.icon(
          onPressed: _saveQrImage,
          icon: Icon(Icons.download_rounded, color: darkGreen, size: 18),
          label: Text(
            'Simpan Gambar QR',
            style: TextStyle(
              fontSize: 12.5,
              fontWeight: FontWeight.w700,
              color: darkGreen,
            ),
          ),
          style: OutlinedButton.styleFrom(
            side: BorderSide(color: primaryGreen),
            padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 10),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(12),
            ),
          ),
        ),
      ],
    ),
  );

  Widget _buildFallbackQrPattern() => Stack(
    alignment: Alignment.center,
    children: [
      Column(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              _qrCornerMarker(),
              _qrDottedBlock(),
              _qrCornerMarker(),
            ],
          ),
          _qrCenterPattern(),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              _qrCornerMarker(),
              _qrDottedBlock(),
              _qrDottedBlock(),
            ],
          ),
        ],
      ),
      Container(
        width: 44,
        height: 44,
        decoration: BoxDecoration(
          color: Colors.white,
          shape: BoxShape.circle,
          border: Border.all(color: primaryGreen, width: 2),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withValues(alpha: 0.1),
              blurRadius: 6,
            ),
          ],
        ),
        child: Icon(
          Icons.energy_savings_leaf_rounded,
          color: darkGreen,
          size: 24,
        ),
      ),
    ],
  );

  Widget _qrCornerMarker() => Container(
    width: 44,
    height: 44,
    decoration: BoxDecoration(
      border: Border.all(color: Colors.black87, width: 6),
      borderRadius: BorderRadius.circular(8),
    ),
    child: Center(
      child: Container(
        width: 16,
        height: 16,
        decoration: BoxDecoration(
          color: Colors.black87,
          borderRadius: BorderRadius.circular(3),
        ),
      ),
    ),
  );

  Widget _qrDottedBlock() => SizedBox(
    width: 44,
    height: 44,
    child: Wrap(
      spacing: 3,
      runSpacing: 3,
      children: List.generate(
        16,
        (i) => Container(
          width: 7,
          height: 7,
          color: i.isEven ? Colors.black87 : Colors.transparent,
        ),
      ),
    ),
  );

  Widget _qrCenterPattern() => SizedBox(
    width: 170,
    height: 50,
    child: Wrap(
      spacing: 4,
      runSpacing: 4,
      alignment: WrapAlignment.center,
      children: List.generate(
        24,
        (i) => Container(
          width: 8,
          height: 8,
          color: i % 3 != 0 ? Colors.black87 : Colors.grey.shade400,
        ),
      ),
    ),
  );

  Widget _buildQrisInstructions() => Container(
    decoration: BoxDecoration(
      color: Colors.white,
      borderRadius: BorderRadius.circular(16),
      border: Border.all(color: const Color(0xFFEDEFEB)),
    ),
    child: Theme(
      data: Theme.of(context).copyWith(dividerColor: Colors.transparent),
      child: ExpansionTile(
        initiallyExpanded: true,
        leading: Icon(Icons.info_outline_rounded, color: darkGreen, size: 20),
        title: const Text(
          'Cara Membayar dengan QRIS',
          style: TextStyle(
            fontSize: 13.5,
            fontWeight: FontWeight.w800,
            color: Colors.black87,
          ),
        ),
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
            child: Column(
              children: [
                _stepItem(
                  '1',
                  'Buka aplikasi e-Wallet atau Mobile Banking Anda (BCA, Mandiri, BRI, BNI, GoPay, OVO, ShopeePay, DANA, dll).',
                ),
                _stepItem('2', 'Pilih menu Scan / Bayar QR.'),
                _stepItem(
                  '3',
                  'Arahkan kamera ke kode QR di atas atau unggah dari galeri jika sudah disimpan.',
                ),
                _stepItem(
                  '4',
                  'Pastikan nama penerima PETANITECH INDONESIA dan total nominal Rp ${_formatPrice(widget.totalAmount)} sesuai.',
                ),
                _stepItem(
                  '5',
                  'Masukkan PIN transaksi Anda untuk menyelesaikan pembayaran.',
                ),
              ],
            ),
          ),
        ],
      ),
    ),
  );

  Widget _stepItem(String number, String text) => Padding(
    padding: const EdgeInsets.only(bottom: 8),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Container(
          width: 18,
          height: 18,
          alignment: Alignment.center,
          decoration: BoxDecoration(color: lightGreen, shape: BoxShape.circle),
          child: Text(
            number,
            style: TextStyle(
              fontSize: 10,
              fontWeight: FontWeight.w800,
              color: darkGreen,
            ),
          ),
        ),
        const SizedBox(width: 10),
        Expanded(
          child: Text(
            text,
            style: TextStyle(
              fontSize: 12,
              color: Colors.grey.shade700,
              height: 1.35,
            ),
          ),
        ),
      ],
    ),
  );

  void _payLater() {
    Navigator.pop(context);
  }

  Widget _buildBottomAction() => SafeArea(
    top: false,
    child: Container(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
      decoration: BoxDecoration(
        color: Colors.white,
        border: const Border(top: BorderSide(color: Color(0xFFE9ECE7))),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.05),
            blurRadius: 10,
            offset: const Offset(0, -3),
          ),
        ],
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          SizedBox(
            width: double.infinity,
            height: 48,
            child: ElevatedButton.icon(
              onPressed: _isCheckingStatus ? null : _checkPaymentStatus,
              icon:
                  _isCheckingStatus
                      ? const SizedBox(
                        width: 18,
                        height: 18,
                        child: CircularProgressIndicator(
                          strokeWidth: 2,
                          color: Colors.white,
                        ),
                      )
                      : const Icon(Icons.sync_rounded, size: 20),
              label: Text(
                _isCheckingStatus
                    ? 'Memeriksa Status...'
                    : 'Cek Status Pembayaran',
                style: const TextStyle(
                  fontSize: 14,
                  fontWeight: FontWeight.w800,
                ),
              ),
              style: ElevatedButton.styleFrom(
                backgroundColor: primaryGreen,
                foregroundColor: Colors.white,
                elevation: 0,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(14),
                ),
              ),
            ),
          ),
          const SizedBox(height: 10),
          SizedBox(
            width: double.infinity,
            height: 46,
            child: OutlinedButton(
              onPressed: _payLater,
              style: OutlinedButton.styleFrom(
                side: BorderSide(color: primaryGreen.withValues(alpha: 0.5)),
                foregroundColor: darkGreen,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(14),
                ),
              ),
              child: const Text(
                'Bayar Nanti',
                style: TextStyle(fontSize: 14, fontWeight: FontWeight.w800),
              ),
            ),
          ),
        ],
      ),
    ),
  );

  String _formatPrice(int price) => price.toString().replaceAllMapped(
    RegExp(r'(\d)(?=(\d{3})+(?!\d))'),
    (match) => '${match[1]}.',
  );
}
