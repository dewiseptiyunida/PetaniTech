
import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../../logic/controllers/order_controller.dart';
import '../../logic/models/order_model.dart';
import '../order_detail_screen.dart';

class BankTransferPaymentScreen extends StatefulWidget {
  final String orderNumber;
  final int totalAmount;
  final String bankName;
  final String receiverName;
  final DateTime? orderCreatedAt;
  final String? checkoutOrigin;

  const BankTransferPaymentScreen({
    super.key,
    required this.orderNumber,
    required this.totalAmount,
    required this.bankName,
    required this.receiverName,
    this.orderCreatedAt,
    this.checkoutOrigin,
  });

  @override
  State<BankTransferPaymentScreen> createState() =>
      _BankTransferPaymentScreenState();
}

class _BankTransferPaymentScreenState
    extends State<BankTransferPaymentScreen> {
  final Color primaryGreen = const Color(0xFF396F49);
  final Color lightGreen = const Color(0xFFEAF4EE);
  final Color darkGreen = const Color(0xFF396F49);
  final Color bgGrey = const Color(0xFFFAF9F6);

  Timer? _timer;
  late final DateTime _paymentDeadline;

  int _secondsRemaining = 0;
  bool _isLoadingVa = false;
  bool _isCheckingStatus = false;
  String? _vaError;
  String? _midtransVaNumber;
  String? _midtransBillKey;
  String? _midtransBillerCode;

  @override
  void initState() {
    super.initState();

    final order = orderController.findById(widget.orderNumber);
    final orderCreationTime = order?.createdAt ?? widget.orderCreatedAt ?? DateTime.now();

    // Waktu jatuh tempo konsisten 24 jam sejak pesanan dibuat & tidak direset saat bayar lagi
    _paymentDeadline = order?.paymentExpiresAt ?? orderCreationTime.add(const Duration(hours: 24));

    _updateRemainingTime();

    if ((order?.paymentVaNumber != null && order!.paymentVaNumber!.isNotEmpty) ||
        (order?.paymentBillKey != null && order!.paymentBillKey!.isNotEmpty)) {
      _midtransVaNumber = order.paymentVaNumber;
      _midtransBillKey = order.paymentBillKey;
      _midtransBillerCode = order.paymentBillerCode;
    } else {
      _fetchVaFromMidtrans();
    }

    if (_secondsRemaining > 0) {
      _timer = Timer.periodic(const Duration(seconds: 1), (_) {
        if (!mounted) return;

        setState(_updateRemainingTime);

        if (_secondsRemaining <= 0) {
          _timer?.cancel();
          _cancelOrderIfExpired();
        }
      });
    } else {
      _cancelOrderIfExpired();
    }
  }

  String _resolveBankCode(String name) {
    final lower = name.toLowerCase();
    if (lower.contains('bca')) return 'bca';
    if (lower.contains('bni')) return 'bni';
    if (lower.contains('bri')) return 'bri';
    if (lower.contains('permata')) return 'permata';
    if (lower.contains('mandiri')) return 'mandiri';
    return 'bca';
  }

  Future<void> _fetchVaFromMidtrans() async {
    setState(() {
      _isLoadingVa = true;
      _vaError = null;
    });
    try {
      final bank = _resolveBankCode(widget.bankName);
      final res = await orderController.chargeMidtrans(
        widget.orderNumber,
        paymentType: 'bank_transfer',
        bank: bank,
      );
      if (!mounted) return;
      final va = res?['vaNumber']?.toString().trim() ?? '';
      final billKey = res?['billKey']?.toString().trim() ?? '';
      if (res != null && (va.isNotEmpty || billKey.isNotEmpty)) {
        setState(() {
          _midtransVaNumber = va.isNotEmpty ? va : null;
          _midtransBillKey = billKey.isNotEmpty ? billKey : null;
          _midtransBillerCode = res['billerCode']?.toString();
          _vaError = null;
        });
      } else {
        setState(() {
          _vaError =
              orderController.lastError ??
              'Nomor Virtual Account belum tersedia dari Midtrans. Silakan muat ulang.';
        });
      }
    } catch (_) {
      if (mounted) {
        setState(() {
          _vaError =
              'Gagal terhubung ke server pembayaran Midtrans. Periksa koneksi lalu coba lagi.';
        });
      }
    } finally {
      if (mounted) {
        setState(() => _isLoadingVa = false);
      }
    }
  }



  void _cancelOrderIfExpired() {
    final order = orderController.findById(widget.orderNumber);
    if (order != null && order.status == OrderStatus.awaitingPayment) {
      orderController.cancelOrder(
        widget.orderNumber,
        reason: 'Waktu pembayaran telah habis',
      );
    }
  }

  void _updateRemainingTime() {
    final seconds = _paymentDeadline.difference(DateTime.now()).inSeconds;
    if (seconds <= 0) {
      _secondsRemaining = 0;
      _timer?.cancel();
      _cancelOrderIfExpired();
    } else {
      _secondsRemaining = seconds;
    }
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  String get _formattedTimer {
    final hours = (_secondsRemaining ~/ 3600).toString().padLeft(2, '0');

    final minutes = ((_secondsRemaining % 3600) ~/ 60).toString().padLeft(
      2,
      '0',
    );

    final seconds = (_secondsRemaining % 60).toString().padLeft(2, '0');

    return '$hours:$minutes:$seconds';
  }

  String get virtualAccountNumber {
    if (_midtransVaNumber != null && _midtransVaNumber!.isNotEmpty) {
      return _midtransVaNumber!;
    }

    if (_midtransBillKey != null && _midtransBillKey!.isNotEmpty) {
      return _midtransBillKey!;
    }

    return '';
  }

  String _formatDeadline(DateTime deadline) {
    final now = DateTime.now();

    final time =
        '${deadline.hour.toString().padLeft(2, '0')}:'
        '${deadline.minute.toString().padLeft(2, '0')}';

    if (deadline.year == now.year &&
        deadline.month == now.month &&
        deadline.day == now.day) {
      return 'Hari ini, $time';
    }

    final tomorrow = DateTime(now.year, now.month, now.day + 1);

    if (deadline.year == tomorrow.year &&
        deadline.month == tomorrow.month &&
        deadline.day == tomorrow.day) {
      return 'Besok, $time';
    }

    return '${deadline.day.toString().padLeft(2, '0')}/'
        '${deadline.month.toString().padLeft(2, '0')}/'
        '${deadline.year}, $time';
  }

  // ============================================================
  // SALIN INFORMASI PEMBAYARAN
  // ============================================================

  void _copyToClipboard(String text, String label) {
    Clipboard.setData(
      ClipboardData(text: text.replaceAll(' ', '')),
    );

    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(
          content: Row(
            children: [
              Icon(
                Icons.check_circle_rounded,
                color: darkGreen,
                size: 22,
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Text(
                  '$label berhasil disalin',
                  style: TextStyle(
                    color: darkGreen,
                    fontSize: 13,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
            ],
          ),
          backgroundColor: lightGreen,
          behavior: SnackBarBehavior.floating,
          duration: const Duration(seconds: 2),
          elevation: 0,
          margin: const EdgeInsets.fromLTRB(16, 0, 16, 16),
          padding: const EdgeInsets.symmetric(
            horizontal: 16,
            vertical: 14,
          ),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(12),
            side: BorderSide(
              color: primaryGreen.withValues(alpha: 0.3),
            ),
          ),
        ),
      );
  }

  // ============================================================
  // BAYAR NANTI
  // ============================================================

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
              'Pembayaran belum diterima (Menunggu Pembayaran). Silakan selesaikan transfer VA Midtrans terlebih dahulu.',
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

  // ============================================================
  // BUILD
  // ============================================================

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
          'Pembayaran Transfer Bank',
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
          _buildTotalPaymentCard(),
          const SizedBox(height: 14),
          _buildVirtualAccountCard(),
          const SizedBox(height: 14),
          _buildTransferInstructions(),
        ],
      ),
      bottomNavigationBar: _buildBottomActions(),
    );
  }

  // ============================================================
  // COUNTDOWN PEMBAYARAN
  // ============================================================

  Widget _buildCountdownCard() {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(22),
        border: Border.all(
          color: const Color(0xFFEDEFEB),
        ),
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
            decoration: BoxDecoration(
              color: lightGreen,
              shape: BoxShape.circle,
            ),
            child: Icon(
              Icons.timer_outlined,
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
                  'Selesaikan Pembayaran Dalam',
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
                    fontSize: 19,
                    fontWeight: FontWeight.w900,
                    color: darkGreen,
                    letterSpacing: 0.5,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  'Jatuh tempo: '
                  '${_formatDeadline(_paymentDeadline)} WIB',
                  style: TextStyle(
                    fontSize: 11,
                    color: Colors.grey.shade500,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  // ============================================================
  // TOTAL PEMBAYARAN
  // ============================================================

  Widget _buildTotalPaymentCard() {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(22),
        border: Border.all(
          color: const Color(0xFFEDEFEB),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              const Text(
                'Total Pembayaran',
                style: TextStyle(
                  fontSize: 12.5,
                  fontWeight: FontWeight.w600,
                  color: Colors.black54,
                ),
              ),
              InkWell(
                onTap: () => _copyToClipboard(
                  widget.totalAmount.toString(),
                  'Jumlah Pembayaran',
                ),
                child: Row(
                  children: [
                    Icon(
                      Icons.copy_rounded,
                      color: darkGreen,
                      size: 14,
                    ),
                    const SizedBox(width: 4),
                    Text(
                      'Salin',
                      style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                        color: darkGreen,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 6),
          Text(
            'Rp ${_formatPrice(widget.totalAmount)}',
            style: TextStyle(
              fontSize: 22,
              fontWeight: FontWeight.w900,
              color: darkGreen,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            'No. Pesanan: ${widget.orderNumber}',
            style: TextStyle(
              fontSize: 11.5,
              color: Colors.grey.shade600,
            ),
          ),
        ],
      ),
    );
  }

  // ============================================================
  // VIRTUAL ACCOUNT
  // ============================================================

  Widget _buildVirtualAccountCard() {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(22),
        border: Border.all(
          color: const Color(0xFFEDEFEB),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.all(7),
                decoration: BoxDecoration(
                  color: lightGreen,
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Icon(
                  Icons.account_balance_rounded,
                  color: darkGreen,
                  size: 20,
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Bank ${widget.bankName.toUpperCase()}',
                      style: const TextStyle(
                        fontSize: 14,
                        fontWeight: FontWeight.w800,
                        color: Colors.black87,
                      ),
                    ),
                    const Text(
                      'Virtual Account',
                      style: TextStyle(
                        fontSize: 11,
                        color: Colors.black54,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const Divider(
            height: 22,
            thickness: 0.8,
          ),
          if (_isLoadingVa)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 12),
              child: Row(
                children: [
                  SizedBox(
                    width: 16,
                    height: 16,
                    child: CircularProgressIndicator(
                      strokeWidth: 2,
                      valueColor: AlwaysStoppedAnimation<Color>(darkGreen),
                    ),
                  ),
                  const SizedBox(width: 10),
                  const Expanded(
                    child: Text(
                      'Menghubungkan Midtrans Virtual Account...',
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(fontSize: 12, color: Colors.black54),
                    ),
                  ),
                ],
              ),
            )
          else if (virtualAccountNumber.isEmpty)
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: Colors.red.shade50,
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: Colors.red.shade200),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Icon(
                        Icons.error_outline_rounded,
                        color: Colors.red.shade700,
                        size: 20,
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          _vaError ??
                              'Nomor Virtual Account gagal dimuat dari Midtrans.',
                          style: TextStyle(
                            fontSize: 12.5,
                            fontWeight: FontWeight.w600,
                            color: Colors.red.shade900,
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  Align(
                    alignment: Alignment.centerRight,
                    child: OutlinedButton.icon(
                      onPressed: _fetchVaFromMidtrans,
                      icon: const Icon(Icons.refresh_rounded, size: 16),
                      label: const Text('Muat Ulang VA'),
                      style: OutlinedButton.styleFrom(
                        foregroundColor: Colors.red.shade800,
                        side: BorderSide(color: Colors.red.shade300),
                      ),
                    ),
                  ),
                ],
              ),
            )
          else ...[
            if (_midtransBillerCode != null && _midtransBillerCode!.isNotEmpty) ...[
              const Text(
                'Kode Perusahaan / Biller Code',
                style: TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w600,
                  color: Colors.black54,
                ),
              ),
              const SizedBox(height: 4),
              Row(
                children: [
                  Expanded(
                    child: Text(
                      _midtransBillerCode!,
                      style: const TextStyle(
                        fontSize: 17,
                        fontWeight: FontWeight.w800,
                        letterSpacing: 0.8,
                        color: Colors.black87,
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  ElevatedButton.icon(
                    onPressed: () => _copyToClipboard(
                      _midtransBillerCode!,
                      'Kode Perusahaan',
                    ),
                    icon: const Icon(Icons.copy_rounded, size: 14),
                    label: const Text('Salin'),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: lightGreen,
                      foregroundColor: darkGreen,
                      elevation: 0,
                      padding: const EdgeInsets.symmetric(
                        horizontal: 12,
                        vertical: 8,
                      ),
                      shape: const StadiumBorder(),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
            ],
            Text(
              _midtransBillKey != null && _midtransBillKey!.isNotEmpty
                  ? 'Nomor Pembayaran (Bill Key)'
                  : 'Nomor Virtual Account',
              style: const TextStyle(
                fontSize: 12,
                fontWeight: FontWeight.w600,
                color: Colors.black54,
              ),
            ),
            const SizedBox(height: 6),
            Row(
              children: [
                Expanded(
                  child: Text(
                    virtualAccountNumber,
                    style: const TextStyle(
                      fontSize: 17,
                      fontWeight: FontWeight.w800,
                      letterSpacing: 0.8,
                      color: Colors.black87,
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                ElevatedButton.icon(
                  onPressed: () => _copyToClipboard(
                    virtualAccountNumber,
                    _midtransBillKey != null ? 'Nomor Pembayaran' : 'Nomor Virtual Account',
                  ),
                  icon: const Icon(
                    Icons.copy_rounded,
                    size: 14,
                  ),
                  label: const Text('Salin'),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: lightGreen,
                    foregroundColor: darkGreen,
                    elevation: 0,
                    padding: const EdgeInsets.symmetric(
                      horizontal: 12,
                      vertical: 8,
                    ),
                    shape: const StadiumBorder(),
                    textStyle: const TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                ),
              ],
            ),
          ],
          const SizedBox(height: 8),
          Text(
            'Nama Rekening: PetaniTech / ${widget.receiverName}',
            style: TextStyle(
              fontSize: 11.5,
              color: Colors.grey.shade600,
            ),
          ),
        ],
      ),
    );
  }

  // ============================================================
  // PETUNJUK TRANSFER BANK
  // ============================================================

  Widget _buildTransferInstructions() {
    final bank = widget.bankName.toUpperCase();

    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(22),
        border: Border.all(
          color: const Color(0xFFEDEFEB),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 14, 16, 6),
            child: Row(
              children: [
                Icon(
                  Icons.info_outline_rounded,
                  color: darkGreen,
                  size: 18,
                ),
                const SizedBox(width: 8),
                const Text(
                  'Petunjuk Pembayaran',
                  style: TextStyle(
                    fontSize: 13.5,
                    fontWeight: FontWeight.w800,
                    color: Colors.black87,
                  ),
                ),
              ],
            ),
          ),
          _instructionTile(
            'm-Banking ($bank Mobile)',
            [
              'Buka aplikasi mobile banking $bank Anda dan login.',
              'Pilih menu Transfer > Virtual Account.',
              'Masukkan nomor Virtual Account: ${virtualAccountNumber.isNotEmpty ? virtualAccountNumber : '(Menunggu nomor VA dari Midtrans)'}.',
              'Pastikan nama penerima dan tagihan '
                  'Rp ${_formatPrice(widget.totalAmount)} sesuai.',
              'Masukkan PIN transaksi Anda untuk menyelesaikan pembayaran.',
            ],
            expanded: true,
          ),
          _instructionTile(
            'ATM $bank',
            [
              'Masukkan kartu ATM $bank dan PIN Anda.',
              'Pilih menu Transaksi Lainnya > Pembayaran > Virtual Account.',
              'Masukkan nomor Virtual Account: ${virtualAccountNumber.isNotEmpty ? virtualAccountNumber : '(Menunggu nomor VA dari Midtrans)'}.',
              'Periksa informasi konfirmasi tagihan.',
              'Tekan "Ya" untuk memproses pembayaran.',
            ],
          ),
          _instructionTile(
            'Internet Banking $bank',
            [
              'Login ke portal Internet Banking $bank.',
              'Pilih menu Pembayaran Tagihan > Virtual Account.',
              'Masukkan nomor Virtual Account dan konfirmasi token.',
            ],
          ),
        ],
      ),
    );
  }

  Widget _instructionTile(
    String title,
    List<String> steps, {
    bool expanded = false,
  }) {
    return Theme(
      data: Theme.of(context).copyWith(
        dividerColor: Colors.transparent,
      ),
      child: ExpansionTile(
        initiallyExpanded: expanded,
        title: Text(
          title,
          style: const TextStyle(
            fontSize: 13,
            fontWeight: FontWeight.w700,
          ),
        ),
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 14),
            child: Column(
              children: [
                for (var i = 0; i < steps.length; i++)
                  _stepItem('${i + 1}', steps[i]),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _stepItem(String number, String text) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 18,
            height: 18,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: lightGreen,
              shape: BoxShape.circle,
            ),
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
  }

  Widget _buildBottomActions() {
    return SafeArea(
      top: false,
      child: Container(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
        decoration: BoxDecoration(
          color: Colors.white,
          border: const Border(
            top: BorderSide(
              color: Color(0xFFE9ECE7),
              width: 1,
            ),
          ),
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
  }

  // ============================================================
  // FORMAT HARGA
  // ============================================================

  String _formatPrice(int price) {
    return price.toString().replaceAllMapped(
      RegExp(r'(\d)(?=(\d{3})+(?!\d))'),
      (match) => '${match[1]}.',
    );
  }
}