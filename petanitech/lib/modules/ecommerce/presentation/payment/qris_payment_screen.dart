import 'dart:async';
import 'dart:typed_data';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:pdf/pdf.dart';
import 'package:pdf/widgets.dart' as pw;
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
  final Color primaryGreen = const Color(0xFF396F49);
  final Color lightGreen = const Color(0xFFEAF4EE);
  final Color darkGreen = const Color(0xFF396F49);
  final Color bgGrey = const Color(0xFFFAF9F6);

  Timer? _timer;
  late DateTime _paymentExpiresAt;
  int _secondsRemaining = 0;

  bool _isLoadingQr = false;
  bool _isCheckingStatus = false;
  bool _isSavingQr = false;
  Uint8List? _qrImageBytes;
  String? _qrUrl;
  String? _qrError;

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
      _loadQrImageBytes();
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

  Future<void> _loadQrImageBytes() async {
    if (!mounted) return;
    setState(() {
      _isLoadingQr = true;
      _qrError = null;
    });
    try {
      final bytes = await orderController.fetchMidtransQrisImageBytes(
        widget.orderNumber,
      );
      if (!mounted) return;
      if (bytes != null && bytes.isNotEmpty) {
        setState(() {
          _qrImageBytes = bytes;
          _qrError = null;
        });
      } else {
        setState(() {
          _qrError =
              orderController.lastError ??
              'Gambar QRIS belum tersedia dari Midtrans. Silakan muat ulang.';
        });
      }
    } catch (_) {
      if (mounted) {
        setState(() {
          _qrError =
              'Gagal memuat gambar QRIS Midtrans. Periksa koneksi lalu coba lagi.';
        });
      }
    } finally {
      if (mounted) {
        setState(() => _isLoadingQr = false);
      }
    }
  }

  Future<void> _fetchQrisData() async {
    setState(() {
      _isLoadingQr = true;
      _qrError = null;
    });
    try {
      final res = await orderController.chargeMidtrans(
        widget.orderNumber,
        paymentType: 'qris',
      );
      if (!mounted) return;
      if (res != null && (res['qrUrl'] != null || res['proxyQrUrl'] != null)) {
        final rawQrUrl = res['qrUrl']?.toString().trim();
        if (rawQrUrl != null && rawQrUrl.isNotEmpty) {
          setState(() => _qrUrl = rawQrUrl);
        }
        await _loadQrImageBytes();
      } else {
        setState(() {
          _qrError =
              orderController.lastError ??
              'Kode QRIS belum tersedia dari Midtrans. Silakan muat ulang.';
        });
      }
    } catch (_) {
      if (mounted) {
        setState(() {
          _qrError =
              'Gagal terhubung ke server pembayaran Midtrans. Periksa koneksi lalu coba lagi.';
        });
      }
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
        if (widget.checkoutOrigin != null || !Navigator.canPop(context)) {
          Navigator.pushReplacement(
            context,
            MaterialPageRoute(
              builder:
                  (_) => OrderDetailScreen(
                    orderId: widget.orderNumber,
                    fromSource: widget.checkoutOrigin,
                  ),
            ),
          );
        } else {
          Navigator.pop(context, true);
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

    setState(() => _isSavingQr = true);
    try {
      final qrBytes =
          _qrImageBytes ??
          await orderController.fetchMidtransQrisImageBytes(widget.orderNumber);
      if (qrBytes == null || qrBytes.isEmpty) {
        if (!mounted) return;
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              orderController.lastError ??
                  'Kode QR belum tersedia dari Midtrans.',
            ),
            backgroundColor: Colors.redAccent,
            behavior: SnackBarBehavior.floating,
          ),
        );
        return;
      }

      _qrImageBytes = qrBytes;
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
        backgroundColor: const Color(0xFFFAF9F6),
        surfaceTintColor: const Color(0xFFFAF9F6),
        elevation: 0,
        scrolledUnderElevation: 0,
        centerTitle: true,
        title: const Text(
          'Pembayaran QRIS',
          style: TextStyle(
            color: Color(0xFF183326),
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
      borderRadius: BorderRadius.circular(22),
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
      borderRadius: BorderRadius.circular(22),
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
            borderRadius: BorderRadius.circular(22),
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
              : _qrImageBytes != null
                  ? ClipRRect(
                      borderRadius: BorderRadius.circular(10),
                      child: Image.memory(
                        _qrImageBytes!,
                        fit: BoxFit.contain,
                      ),
                    )
                  : Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Icon(
                          Icons.qr_code_2_rounded,
                          color: Colors.red.shade600,
                          size: 40,
                        ),
                        const SizedBox(height: 8),
                        Text(
                          _qrError ??
                              'Kode QR Midtrans gagal dimuat.',
                          textAlign: TextAlign.center,
                          style: TextStyle(
                            fontSize: 11,
                            color: Colors.red.shade800,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                        const SizedBox(height: 10),
                        OutlinedButton.icon(
                          onPressed: _fetchQrisData,
                          icon: const Icon(Icons.refresh_rounded, size: 16),
                          label: const Text('Muat Ulang QRIS'),
                          style: OutlinedButton.styleFrom(
                            foregroundColor: darkGreen,
                            side: BorderSide(color: primaryGreen),
                            padding: const EdgeInsets.symmetric(
                              horizontal: 12,
                              vertical: 6,
                            ),
                            visualDensity: VisualDensity.compact,
                          ),
                        ),
                      ],
                    ),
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
            shape: const StadiumBorder(),
          ),
        ),
        if (_qrUrl != null && _qrUrl!.isNotEmpty) ...[
          const SizedBox(height: 14),
          Container(
            width: double.infinity,
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
            decoration: BoxDecoration(
              color: lightGreen.withValues(alpha: 0.45),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: primaryGreen.withValues(alpha: 0.35)),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'URL QRIS Midtrans',
                  style: TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.w800,
                    color: darkGreen,
                  ),
                ),
                const SizedBox(height: 4),
                Row(
                  children: [
                    Expanded(
                      child: SelectableText(
                        _qrUrl!,
                        maxLines: 2,
                        style: const TextStyle(
                          fontSize: 11,
                          color: Colors.black87,
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    TextButton.icon(
                      onPressed: () {
                        Clipboard.setData(ClipboardData(text: _qrUrl!));
                        ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(
                            content: const Text('URL QRIS Midtrans disalin!'),
                            behavior: SnackBarBehavior.floating,
                            backgroundColor: darkGreen,
                          ),
                        );
                      },
                      icon: Icon(Icons.copy_rounded, size: 15, color: darkGreen),
                      label: Text(
                        'Salin',
                        style: TextStyle(
                          fontSize: 11.5,
                          fontWeight: FontWeight.w800,
                          color: darkGreen,
                        ),
                      ),
                      style: TextButton.styleFrom(
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                        minimumSize: Size.zero,
                        tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ],
      ],
    ),
  );

  Widget _buildQrisInstructions() => Container(
    decoration: BoxDecoration(
      color: Colors.white,
      borderRadius: BorderRadius.circular(22),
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
    if (widget.checkoutOrigin != null || !Navigator.canPop(context)) {
      Navigator.pushReplacement(
        context,
        MaterialPageRoute(
          builder:
              (_) => OrderDetailScreen(
                orderId: widget.orderNumber,
                fromSource: widget.checkoutOrigin,
              ),
        ),
      );
    } else {
      Navigator.pop(context);
    }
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
                shape: const StadiumBorder(),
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
                shape: const StadiumBorder(),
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