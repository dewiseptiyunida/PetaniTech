import 'package:flutter/material.dart';
import 'package:flutter_modular/flutter_modular.dart';
import 'package:petanitech_mobile/logic/blocs/user/user_bloc.dart';
import 'package:printing/printing.dart';

import '../logic/models/order_model.dart';
import 'order_invoice_pdf.dart';

class OrderInvoiceScreen extends StatelessWidget {
  final OrderModel order;

  const OrderInvoiceScreen({super.key, required this.order});

  // Palette warna tema PetaniTech
  static const Color _primaryGreen = Color(0xFF40916C);
  static const Color _darkGreen = Color(0xFF183326);
  static const Color _lightGreen = Color(0xFFEAF4EE);
  static const Color _canvasBg = Color(0xFFFAF9F6);
  static const Color _cardBorder = Color(0xFFDDE8E0);
  static const Color _tableHeaderBg = Color(0xFFF1F5EE);
  static const Color _dividerColor = Color(0xFFE8EFEA);
  static const Color _textPrimary = Color(0xFF183326);
  static const Color _textSecondary = Color(0xFF556052);
  static const Color _textMuted = Color(0xFF8A9587);

  String _rupiah(int value) =>
      'Rp${value.toString().replaceAllMapped(RegExp(r'(\d)(?=(\d{3})+(?!\d))'), (m) => '${m[1]}.')}';

  String _formatDate(DateTime date) =>
      '${date.day.toString().padLeft(2, '0')}/${date.month.toString().padLeft(2, '0')}/${date.year}';

  String _getSellerAddress() {
    try {
      final userState = Modular.get<UserBloc>().state;
      if (userState is UserLoaded) {
        final loc = userState.user.location?.trim();
        if (loc != null && loc.isNotEmpty) {
          return loc;
        }
      }
    } catch (_) {}
    return 'Jl. Ahmad Yani No. 12, Indramayu, Jawa Barat';
  }

  String? _getSellerPhone() {
    try {
      final userState = Modular.get<UserBloc>().state;
      if (userState is UserLoaded) {
        final phone = userState.user.phone?.trim();
        if (phone != null && phone.isNotEmpty) {
          return phone;
        }
      }
    } catch (_) {}
    return null;
  }

  // â”€â”€ CETAK NOTA (BOTTOM SHEET) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

  Future<void> _showPrintOptions(BuildContext context) async {
    await showModalBottomSheet<void>(
      context: context,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(16)),
      ),
      showDragHandle: true,
      builder: (sheetContext) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 0, 20, 20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'Pilih Format Cetak',
                style: TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.w700,
                  color: _textPrimary,
                ),
              ),
              const SizedBox(height: 4),
              const Text(
                'Pilih ukuran nota yang sesuai dengan kebutuhan Anda',
                style: TextStyle(fontSize: 11.5, color: _textSecondary),
              ),
              const SizedBox(height: 14),
              _formatOptionTile(
                sheetContext,
                context,
                thermal: false,
                title: 'Dokumen PDF (A4)',
                subtitle: '210 Ã— 297 mm',
                icon: Icons.picture_as_pdf_outlined,
              ),
              const SizedBox(height: 10),
              _formatOptionTile(
                sheetContext,
                context,
                thermal: true,
                title: 'Struk Kasir (Thermal)',
                subtitle: 'Lebar 80 mm',
                icon: Icons.receipt_long_outlined,
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _formatOptionTile(
    BuildContext sheetContext,
    BuildContext pageContext, {
    required bool thermal,
    required String title,
    required String subtitle,
    required IconData icon,
  }) =>
      Container(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
        decoration: BoxDecoration(
          color: _lightGreen,
          borderRadius: BorderRadius.circular(10),
          border: Border.all(color: _primaryGreen.withValues(alpha: 0.2)),
        ),
        child: Row(
          children: [
            Container(
              padding: const EdgeInsets.all(8),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(8),
              ),
              child: Icon(icon, color: _primaryGreen, size: 22),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    style: const TextStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.w700,
                      color: _textPrimary,
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    subtitle,
                    style: const TextStyle(fontSize: 10.5, color: _textSecondary),
                  ),
                ],
              ),
            ),
            IconButton(
              tooltip: 'Simpan PDF',
              icon: const Icon(Icons.download_rounded, color: _primaryGreen, size: 20),
              onPressed: () async {
                Navigator.pop(sheetContext);
                try {
                  final bytes = await OrderInvoicePdf.generate(
                    order,
                    thermal: thermal,
                    sellerAddress: _getSellerAddress(),
                    sellerPhone: _getSellerPhone(),
                  );
                  await Printing.sharePdf(
                    bytes: bytes,
                    filename: 'nota-${order.id}-${thermal ? 'thermal' : 'a4'}.pdf',
                  );
                } catch (error) {
                  if (pageContext.mounted) _showPrintError(pageContext, error);
                }
              },
            ),
            IconButton(
              tooltip: 'Cetak Langsung',
              icon: const Icon(Icons.print_rounded, color: _primaryGreen, size: 20),
              onPressed: () async {
                Navigator.pop(sheetContext);
                try {
                  final bytes = await OrderInvoicePdf.generate(
                    order,
                    thermal: thermal,
                    sellerAddress: _getSellerAddress(),
                    sellerPhone: _getSellerPhone(),
                  );
                  await Printing.layoutPdf(
                    name: 'nota-${order.id}-${thermal ? 'thermal' : 'a4'}.pdf',
                    onLayout: (_) async => bytes,
                  );
                } catch (error) {
                  if (pageContext.mounted) _showPrintError(pageContext, error);
                }
              },
            ),
          ],
        ),
      );

  void _showPrintError(BuildContext context, Object error) {
    ScaffoldMessenger.maybeOf(context)?.showSnackBar(
      SnackBar(content: Text('Nota tidak dapat dibuat: $error')),
    );
  }

  // â”€â”€ BUILD UTAMA â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

  @override
  Widget build(BuildContext context) {
    final totalQty = order.items.fold(0, (sum, item) => sum + item.quantity);
    return Scaffold(
      backgroundColor: _canvasBg,
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 16),
          child: Column(
            children: [
              // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
              //  LEMBAR NOTA PUTIH (Clean & Professional)
              // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
              Container(
                width: double.infinity,
                constraints: const BoxConstraints(maxWidth: 720),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(8),
                  border: Border.all(color: _cardBorder),
                  boxShadow: [
                    BoxShadow(
                      color: Colors.black.withValues(alpha: 0.04),
                      blurRadius: 10,
                      offset: const Offset(0, 3),
                    ),
                  ],
                ),
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 18),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    // â”€â”€ 1. HEADER NOTA & BRANDING â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
                    Center(
                      child: Column(
                        children: [
                          Row(
                            mainAxisSize: MainAxisSize.min,
                            crossAxisAlignment: CrossAxisAlignment.center,
                            children: [
                              Image.asset(
                                'assets/images/logo.png',
                                width: 32,
                                height: 32,
                                errorBuilder: (_, __, ___) => const Icon(
                                  Icons.eco_rounded,
                                  color: _primaryGreen,
                                  size: 30,
                                ),
                              ),
                              const SizedBox(width: 8),
                              const Text(
                                'PetaniTech',
                                style: TextStyle(
                                  fontSize: 22,
                                  fontWeight: FontWeight.w800,
                                  color: _primaryGreen,
                                  letterSpacing: -0.4,
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 6),
                          const Text(
                            'NOTA PESANAN',
                            style: TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w700,
                              letterSpacing: 2.2,
                              color: _textSecondary,
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 16),
                    const Divider(height: 1, thickness: 1, color: _dividerColor),
                    const SizedBox(height: 16),

                    // â”€â”€ 2. INFORMASI PEMBELI & PENJUAL (2 Kolom) â”€
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        // Kolom Pembeli
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Text(
                                'PEMBELI',
                                style: TextStyle(
                                  fontSize: 10,
                                  fontWeight: FontWeight.w800,
                                  color: _primaryGreen,
                                  letterSpacing: 0.6,
                                ),
                              ),
                              const SizedBox(height: 6),
                              _infoItem('Nama', order.receiver),
                              const SizedBox(height: 4),
                              _infoItem('No. HP', order.phone),
                              const SizedBox(height: 4),
                              _infoItem('Alamat', order.shippingAddress),
                            ],
                          ),
                        ),
                        const SizedBox(width: 16),
                        // Kolom Penjual
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Text(
                                'PENJUAL',
                                style: TextStyle(
                                  fontSize: 10,
                                  fontWeight: FontWeight.w800,
                                  color: _primaryGreen,
                                  letterSpacing: 0.6,
                                ),
                              ),
                              const SizedBox(height: 6),
                              _infoItem('Nama Toko', order.shopName),
                              if (_getSellerPhone() != null) ...[
                                const SizedBox(height: 4),
                                _infoItem('No. HP', _getSellerPhone()!),
                              ],
                              const SizedBox(height: 4),
                              _infoItem('Alamat', _getSellerAddress()),
                            ],
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 16),

                    // â”€â”€ 3. DETAIL TRANSAKSI (2x2 Grid) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                      decoration: BoxDecoration(
                        color: _canvasBg,
                        borderRadius: BorderRadius.circular(6),
                        border: Border.all(color: _dividerColor),
                      ),
                      child: Column(
                        children: [
                          Row(
                            children: [
                              Expanded(
                                child: _transactionMeta(
                                  'No. Pesanan',
                                  order.id,
                                  isHighlight: true,
                                ),
                              ),
                              const SizedBox(width: 12),
                              Expanded(
                                child: _transactionMeta(
                                  'Tanggal Transaksi',
                                  _formatDate(order.createdAt),
                                ),
                              ),
                            ],
                          ),
                          const Padding(
                            padding: EdgeInsets.symmetric(vertical: 8),
                            child: Divider(height: 1, thickness: 0.6, color: _dividerColor),
                          ),
                          Row(
                            children: [
                              Expanded(
                                child: _transactionMeta(
                                  'Metode Pembayaran',
                                  order.paymentMethod,
                                ),
                              ),
                              const SizedBox(width: 12),
                              Expanded(
                                child: _transactionMeta(
                                  'Jasa Kirim',
                                  '${order.courier} ${order.courierService}'.trim(),
                                ),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 18),

                    // â”€â”€ 4. RINCIAN PESANAN (TABEL 6 KOLOM) â”€â”€â”€â”€â”€â”€â”€
                    const Text(
                      'Rincian Pesanan',
                      style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                        color: _textPrimary,
                      ),
                    ),
                    const SizedBox(height: 8),

                    _buildProductTable(),
                    const SizedBox(height: 6),

                    // Total kuantitas produk di bawah tabel rincian pesanan
                    Align(
                      alignment: Alignment.centerRight,
                      child: Text(
                        'Total Kuantitas $totalQty produk',
                        style: const TextStyle(
                          fontSize: 9,
                          fontWeight: FontWeight.w600,
                          color: _textSecondary,
                        ),
                      ),
                    ),
                    const SizedBox(height: 14),

                    // â”€â”€ 5. RINGKASAN PEMBAYARAN â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
                    Align(
                      alignment: Alignment.centerRight,
                      child: ConstrainedBox(
                        constraints: const BoxConstraints(maxWidth: 240),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            _summaryRow('Subtotal Pesanan', _rupiah(order.productTotal)),
                            if (order.discountAmount > 0)
                              _summaryRow('Diskon Promo', '-${_rupiah(order.discountAmount)}'),
                            if (order.shippingCost > 0)
                              _summaryRow('Biaya Pengiriman', _rupiah(order.shippingCost)),
                            if (order.serviceFee > 0)
                              _summaryRow('Biaya Layanan', _rupiah(order.serviceFee)),
                            const SizedBox(height: 6),
                            const Divider(height: 1, thickness: 1, color: _dividerColor),
                            const SizedBox(height: 6),
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                const Text(
                                  'Total Pembayaran',
                                  style: TextStyle(
                                    fontSize: 11,
                                    fontWeight: FontWeight.w700,
                                    color: _textPrimary,
                                  ),
                                ),
                                const SizedBox(width: 10),
                                Text(
                                  _rupiah(order.total),
                                  style: const TextStyle(
                                    fontSize: 12.5,
                                    fontWeight: FontWeight.w800,
                                    color: _primaryGreen,
                                  ),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(height: 20),

                    // â”€â”€ 6. FOOTER NOTA â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
                    const Divider(height: 1, color: _dividerColor),
                    const SizedBox(height: 10),
                    const Center(
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Text(
                            '1 of 1',
                            textAlign: TextAlign.center,
                            style: TextStyle(
                              fontSize: 8,
                              color: _textMuted,
                              letterSpacing: 0.3,
                            ),
                          ),
                          SizedBox(height: 2),
                          Text(
                            'Bukti Transaksi Resmi PetaniTech',
                            textAlign: TextAlign.center,
                            style: TextStyle(
                              fontSize: 8,
                              color: _textMuted,
                              letterSpacing: 0.3,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),

              // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
              //  BAGIAN LUAR LEMBAR NOTA (TOMBOL AKSI)
              // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
              const SizedBox(height: 18),

              // Tombol Cetak Nota
              Center(
                child: OutlinedButton.icon(
                  onPressed: () => _showPrintOptions(context),
                  icon: const Icon(Icons.print_outlined, size: 17),
                  label: const Text(
                    'Cetak / Simpan Nota',
                    style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
                  ),
                  style: OutlinedButton.styleFrom(
                    foregroundColor: _primaryGreen,
                    backgroundColor: Colors.white,
                    side: const BorderSide(color: _primaryGreen, width: 1.2),
                    padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 10),
                    shape: const StadiumBorder(),
                    elevation: 0,
                  ),
                ),
              ),

              const SizedBox(height: 10),

              // Tombol Kembali ke Pesanan (posisi dan fungsi dipertahankan)
              Center(
                child: GestureDetector(
                  onTap: () => Navigator.pop(context),
                  behavior: HitTestBehavior.opaque,
                  child: const Padding(
                    padding: EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                    child: Text(
                      'â† Kembali ke Pesanan',
                      style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                        color: _primaryGreen,
                      ),
                    ),
                  ),
                ),
              ),
              const SizedBox(height: 20),
            ],
          ),
        ),
      ),
    );
  }

  // â”€â”€ WIDGET PENDUKUNG â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

  Widget _infoItem(String label, String value) => RichText(
        text: TextSpan(
          style: const TextStyle(
            fontSize: 10.5,
            color: _textPrimary,
            height: 1.35,
          ),
          children: [
            TextSpan(
              text: '$label: ',
              style: const TextStyle(
                fontWeight: FontWeight.w600,
                color: _textSecondary,
              ),
            ),
            TextSpan(
              text: value.trim().isNotEmpty ? value.trim() : 'â€”',
              style: const TextStyle(fontWeight: FontWeight.w500),
            ),
          ],
        ),
      );

  Widget _transactionMeta(String label, String value, {bool isHighlight = false}) =>
      Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            label,
            style: const TextStyle(
              fontSize: 9.5,
              fontWeight: FontWeight.w600,
              color: _textSecondary,
            ),
          ),
          const SizedBox(height: 2),
          Text(
            value.isNotEmpty ? value : 'â€”',
            style: TextStyle(
              fontSize: 10.5,
              fontWeight: isHighlight ? FontWeight.w700 : FontWeight.w500,
              color: isHighlight ? _darkGreen : _textPrimary,
              height: 1.2,
            ),
          ),
        ],
      );

  // Tabel 6 kolom: No. | Produk | Variasi | Harga Produk | Kuantitas | Subtotal
  Widget _buildProductTable() {
    const columnWidths = <int, TableColumnWidth>{
      0: FixedColumnWidth(18),
      1: FlexColumnWidth(2.6),
      2: FlexColumnWidth(1.5),
      3: FlexColumnWidth(1.9),
      4: FixedColumnWidth(43),
      5: FlexColumnWidth(2.0),
    };

    return Table(
      columnWidths: columnWidths,
      border: TableBorder(
        top: const BorderSide(color: _cardBorder, width: 1),
        bottom: const BorderSide(color: _cardBorder, width: 1),
        horizontalInside: BorderSide(color: _dividerColor, width: 0.6),
      ),
      children: [
        // Header Tabel
        TableRow(
          decoration: const BoxDecoration(color: _tableHeaderBg),
          children: [
            _th('No.', align: TextAlign.center),
            _th('Produk'),
            _th('Variasi'),
            _th('Harga Produk', align: TextAlign.right),
            _th('Qty', align: TextAlign.center),
            _th('Subtotal', align: TextAlign.right),
          ],
        ),
        // Baris Item
        ...order.items.asMap().entries.map((entry) {
          final item = entry.value;
          return TableRow(
            children: [
              _td('${entry.key + 1}', align: TextAlign.center),
              _td(item.productName, bold: true),
              _td(
                item.variant?.trim().isNotEmpty == true ? item.variant! : 'â€”',
                color: _textSecondary,
                align: TextAlign.left,
              ),
              _td(
                _rupiah(item.price),
                align: TextAlign.center,
                scaleDown: true,
              ),
              _td('${item.quantity}', align: TextAlign.center),
              _td(
                _rupiah(item.subtotal),
                align: TextAlign.right,
                bold: true,
                scaleDown: true,
              ),
            ],
          );
        }),
      ],
    );
  }

  Widget _th(String title, {TextAlign align = TextAlign.left}) => Padding(
        padding: const EdgeInsets.symmetric(horizontal: 1.5, vertical: 6),
        child: FittedBox(
          fit: BoxFit.scaleDown,
          alignment: align == TextAlign.right
              ? Alignment.centerRight
              : (align == TextAlign.center ? Alignment.center : Alignment.centerLeft),
          child: Text(
            title,
            textAlign: align,
            style: const TextStyle(
              fontSize: 8.0,
              fontWeight: FontWeight.w700,
              color: _textPrimary,
            ),
          ),
        ),
      );

  Widget _td(
    String value, {
    TextAlign align = TextAlign.left,
    bool bold = false,
    bool scaleDown = false,
    Color color = _textPrimary,
    double fontSize = 8.0,
  }) =>
      Padding(
        padding: const EdgeInsets.symmetric(horizontal: 1.5, vertical: 5),
        child: scaleDown
            ? FittedBox(
                fit: BoxFit.scaleDown,
                alignment: align == TextAlign.right
                    ? Alignment.centerRight
                    : (align == TextAlign.center
                        ? Alignment.center
                        : Alignment.centerLeft),
                child: Text(
                  value,
                  maxLines: 1,
                  style: TextStyle(
                    fontSize: fontSize,
                    fontWeight: bold ? FontWeight.w700 : FontWeight.w400,
                    color: color,
                  ),
                ),
              )
            : Text(
                value,
                textAlign: align,
                softWrap: true,
                style: TextStyle(
                  fontSize: fontSize,
                  height: 1.25,
                  fontWeight: bold ? FontWeight.w600 : FontWeight.w400,
                  color: color,
                ),
              ),
      );

  Widget _summaryRow(String label, String value) => Padding(
        padding: const EdgeInsets.only(bottom: 4),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Text(
              label,
              style: const TextStyle(fontSize: 10.5, color: _textSecondary),
            ),
            const SizedBox(width: 10),
            Text(
              value,
              style: const TextStyle(
                fontSize: 10.5,
                fontWeight: FontWeight.w600,
                color: _textPrimary,
              ),
            ),
          ],
        ),
      );
}
