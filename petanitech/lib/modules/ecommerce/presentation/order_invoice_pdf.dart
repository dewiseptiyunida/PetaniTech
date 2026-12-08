import 'dart:math' as math;
import 'package:flutter/services.dart';
import 'package:pdf/pdf.dart';
import 'package:pdf/widgets.dart' as pw;

import '../logic/models/order_model.dart';

class OrderInvoicePdf {
  static const _green = PdfColor.fromInt(0xFF4A8B2C);
  static const _darkGreen = PdfColor.fromInt(0xFF2E6020);
  static const _line = PdfColor.fromInt(0xFFE2E7DF);
  static const _thermalGreenLine = PdfColor.fromInt(0xFF7CB35A);
  static const _tableHeaderBg = PdfColor.fromInt(0xFFF1F5EE);
  static const _muted = PdfColor.fromInt(0xFF6B7280);
  static const _ink = PdfColor.fromInt(0xFF1E231C);

  static String _money(int value) =>
      'Rp${value.toString().replaceAllMapped(RegExp(r'(\d)(?=(\d{3})+(?!\d))'), (m) => '${m[1]}.')}';

  static String _date(DateTime date) =>
      '${date.day.toString().padLeft(2, '0')}/${date.month.toString().padLeft(2, '0')}/${date.year}';

  static Future<Uint8List> generate(
    OrderModel order, {
    required bool thermal,
    String? sellerAddress,
    String? sellerPhone,
  }) async {
    final regular = pw.Font.ttf(
      await rootBundle.load('assets/fonts/poppins/Poppins-Regular.ttf'),
    );
    final bold = pw.Font.ttf(
      await rootBundle.load('assets/fonts/poppins/Poppins-Bold.ttf'),
    );
    final logo = pw.MemoryImage(
      (await rootBundle.load('assets/images/logo.png')).buffer.asUint8List(),
    );
    final document = pw.Document(
      theme: pw.ThemeData.withFont(base: regular, bold: bold),
    );

    final totalQty = order.items.fold(0, (sum, item) => sum + item.quantity);
    final resolvedSellerAddress = (sellerAddress != null && sellerAddress.trim().isNotEmpty)
        ? sellerAddress.trim()
        : 'Jl. Ahmad Yani No. 12, Indramayu, Jawa Barat';

    if (thermal) {
      final addressExtra = (order.shippingAddress.length / 28).ceil() * 3.5;
      final storeAddressExtra = (resolvedSellerAddress.length / 28).ceil() * 3.0;
      final itemsHeight = order.items.fold<double>(0, (sum, item) {
        final nameLines = (item.productName.length / 26).ceil();
        final hasVariant = item.variant != null && item.variant!.trim().isNotEmpty;
        return sum + 16.0 + (nameLines * 3.5) + (hasVariant ? 3.5 : 0);
      });
      final calculatedHeight = math.max(
        220.0,
        180.0 + itemsHeight + addressExtra + storeAddressExtra,
      );

      document.addPage(
        pw.Page(
          pageFormat: PdfPageFormat(
            80 * PdfPageFormat.mm,
            calculatedHeight * PdfPageFormat.mm,
            marginAll: 4.5 * PdfPageFormat.mm,
          ),
          build: (_) => _thermal(
            order,
            logo,
            sellerAddress: resolvedSellerAddress,
            sellerPhone: sellerPhone,
            totalQty: totalQty,
          ),
        ),
      );
    } else {
      document.addPage(
        pw.MultiPage(
          pageFormat: PdfPageFormat.a4,
          margin: const pw.EdgeInsets.fromLTRB(36, 32, 36, 32),
          header: (_) => _header(order, logo),
          footer: (context) => pw.Container(
            alignment: pw.Alignment.center,
            padding: const pw.EdgeInsets.only(top: 8),
            decoration: const pw.BoxDecoration(
              border: pw.Border(top: pw.BorderSide(color: _line, width: 0.6)),
            ),
            child: pw.Column(
              mainAxisSize: pw.MainAxisSize.min,
              children: [
                pw.Text(
                  '1 of 1',
                  textAlign: pw.TextAlign.center,
                  style: const pw.TextStyle(
                    fontSize: 8,
                    color: _muted,
                    letterSpacing: 0.3,
                  ),
                ),
                pw.SizedBox(height: 2),
                pw.Text(
                  'Bukti Transaksi Resmi PetaniTech',
                  textAlign: pw.TextAlign.center,
                  style: const pw.TextStyle(
                    fontSize: 8,
                    color: _muted,
                    letterSpacing: 0.3,
                  ),
                ),
              ],
            ),
          ),
          build: (_) => _a4Body(
            order,
            logo: logo,
            sellerAddress: resolvedSellerAddress,
            totalQty: totalQty,
          ),
        ),
      );
    }
    return document.save();
  }

  // ════════════════════════════════════════════════════════════════
  //  PDF A4 LAYOUT (Dipertahankan)
  // ════════════════════════════════════════════════════════════════

  static pw.Widget _header(OrderModel order, pw.MemoryImage logo) => pw.Column(
        children: [
          pw.Row(
            crossAxisAlignment: pw.CrossAxisAlignment.center,
            children: [
              pw.Image(logo, width: 34, height: 34),
              pw.SizedBox(width: 8),
              pw.Column(
                crossAxisAlignment: pw.CrossAxisAlignment.start,
                children: [
                  pw.Text(
                    'PetaniTech',
                    style: pw.TextStyle(
                      fontSize: 20,
                      fontWeight: pw.FontWeight.bold,
                      color: _green,
                    ),
                  ),
                  pw.Text(
                    'NOTA PESANAN',
                    style: pw.TextStyle(
                      fontSize: 8.5,
                      fontWeight: pw.FontWeight.bold,
                      color: _muted,
                      letterSpacing: 2,
                    ),
                  ),
                ],
              ),
              pw.Spacer(),
              pw.Column(
                crossAxisAlignment: pw.CrossAxisAlignment.end,
                children: [
                  pw.Text(
                    'No. Pesanan',
                    style: const pw.TextStyle(fontSize: 8, color: _muted),
                  ),
                  pw.SizedBox(height: 2),
                  pw.Text(
                    order.id,
                    style: pw.TextStyle(
                      fontSize: 10,
                      fontWeight: pw.FontWeight.bold,
                      color: _darkGreen,
                    ),
                  ),
                ],
              ),
            ],
          ),
          pw.SizedBox(height: 10),
          pw.Container(height: 1.5, color: _green),
          pw.SizedBox(height: 14),
        ],
      );

  static List<pw.Widget> _a4Body(
    OrderModel order, {
    required pw.MemoryImage logo,
    required String sellerAddress,
    required int totalQty,
  }) =>
      [
        // ── 1. PEMBELI & PENJUAL (2 Kolom) ─────────────────────────
        pw.Row(
          crossAxisAlignment: pw.CrossAxisAlignment.start,
          children: [
            pw.Expanded(
              child: _infoSection('PEMBELI', [
                _labelValue('Nama', order.receiver),
                _labelValue('No. HP', order.phone),
                _labelValue('Alamat', order.shippingAddress),
              ]),
            ),
            pw.SizedBox(width: 20),
            pw.Expanded(
              child: _infoSection('PENJUAL', [
                _labelValue('Nama Toko', order.shopName),
                _labelValue('Alamat', sellerAddress),
              ]),
            ),
          ],
        ),
        pw.SizedBox(height: 14),

        // ── 2. DETAIL TRANSAKSI (Card 4 Kolom) ────────────────────
        pw.Container(
          padding: const pw.EdgeInsets.symmetric(vertical: 9, horizontal: 12),
          decoration: pw.BoxDecoration(
            color: const PdfColor.fromInt(0xFFF7F9F6),
            borderRadius: pw.BorderRadius.circular(4),
            border: pw.Border.all(color: _line, width: 0.6),
          ),
          child: pw.Row(
            crossAxisAlignment: pw.CrossAxisAlignment.start,
            children: [
              _meta('No. Pesanan', order.id),
              _meta('Tanggal Transaksi', _date(order.createdAt)),
              _meta('Metode Pembayaran', order.paymentMethod),
              _meta(
                'Jasa Kirim',
                '${order.courier} ${order.courierService}'.trim(),
              ),
            ],
          ),
        ),
        pw.SizedBox(height: 16),

        // ── 3. RINCIAN PESANAN (TABEL 6 KOLOM LENGKAP) ────────────
        pw.Text(
          'Rincian Pesanan',
          style: pw.TextStyle(
            fontSize: 11,
            fontWeight: pw.FontWeight.bold,
            color: _ink,
          ),
        ),
        pw.SizedBox(height: 6),
        pw.Table(
          border: const pw.TableBorder(
            top: pw.BorderSide(color: _line, width: 1),
            bottom: pw.BorderSide(color: _line, width: 1),
            horizontalInside: pw.BorderSide(color: _line, width: 0.5),
          ),
          columnWidths: {
            0: const pw.FixedColumnWidth(22),
            1: const pw.FlexColumnWidth(3.0),
            2: const pw.FlexColumnWidth(1.7),
            3: const pw.FlexColumnWidth(2.0),
            4: const pw.FixedColumnWidth(34),
            5: const pw.FlexColumnWidth(2.1),
          },
          children: [
            // Header Tabel
            pw.TableRow(
              decoration: const pw.BoxDecoration(color: _tableHeaderBg),
              children: [
                _cell('No.', bold: true, align: pw.TextAlign.center),
                _cell('Produk', bold: true),
                _cell('Variasi', bold: true),
                _cell('Harga Produk', bold: true, align: pw.TextAlign.right),
                _cell('Kuantitas', bold: true, align: pw.TextAlign.center),
                _cell('Subtotal', bold: true, align: pw.TextAlign.right),
              ],
            ),
            // Baris Produk
            ...order.items.asMap().entries.map((entry) {
              final item = entry.value;
              return pw.TableRow(
                children: [
                  _cell('${entry.key + 1}', align: pw.TextAlign.center),
                  _cell(item.productName, bold: true),
                  _cell(
                    item.variant?.trim().isNotEmpty == true ? item.variant! : '—',
                    color: _muted,
                  ),
                  _cell(_money(item.price), align: pw.TextAlign.right),
                  _cell('${item.quantity}', align: pw.TextAlign.center),
                  _cell(
                    _money(item.subtotal),
                    align: pw.TextAlign.right,
                    bold: true,
                  ),
                ],
              );
            }),
          ],
        ),
        pw.SizedBox(height: 6),

        // ── 4. TOTAL KUANTITAS (Rata Kanan) ──────────────────────
        pw.Align(
          alignment: pw.Alignment.centerRight,
          child: pw.Text(
            'Total Kuantitas: $totalQty produk',
            style: const pw.TextStyle(fontSize: 8.5, color: _muted),
          ),
        ),
        pw.SizedBox(height: 12),

        // ── 5. RINGKASAN PEMBAYARAN ──────────────────────────────
        pw.Align(
          alignment: pw.Alignment.centerRight,
          child: pw.SizedBox(
            width: 240,
            child: pw.Column(
              crossAxisAlignment: pw.CrossAxisAlignment.stretch,
              children: [
                _summary('Subtotal Pesanan', _money(order.productTotal)),
                if (order.discountAmount > 0)
                  _summary('Diskon Promo', '-${_money(order.discountAmount)}'),
                if (order.shippingCost > 0)
                  _summary('Biaya Pengiriman', _money(order.shippingCost)),
                if (order.serviceFee > 0)
                  _summary('Biaya Layanan', _money(order.serviceFee)),
                pw.SizedBox(height: 4),
                pw.Container(height: 0.8, color: _line),
                pw.SizedBox(height: 4),
                pw.Container(
                  padding: const pw.EdgeInsets.symmetric(vertical: 6, horizontal: 8),
                  decoration: const pw.BoxDecoration(
                    color: PdfColor.fromInt(0xFFEAF2E7),
                  ),
                  child: pw.Row(
                    mainAxisAlignment: pw.MainAxisAlignment.spaceBetween,
                    children: [
                      pw.Text(
                        'Total Pembayaran',
                        style: pw.TextStyle(
                          fontSize: 9.5,
                          fontWeight: pw.FontWeight.bold,
                          color: _darkGreen,
                        ),
                      ),
                      pw.Text(
                        _money(order.total),
                        style: pw.TextStyle(
                          fontSize: 11,
                          fontWeight: pw.FontWeight.bold,
                          color: _green,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
        pw.SizedBox(height: 24),

        // ── 6. FOOTER UCAPAN TERIMA KASIH ────────────────────────
        pw.Center(
          child: pw.Column(
            children: [
              pw.Image(logo, width: 24, height: 24),
              pw.SizedBox(height: 6),
              pw.Text(
                'Terima kasih telah menjadi bagian dari PetaniTech!',
                style: pw.TextStyle(
                  fontSize: 10,
                  fontWeight: pw.FontWeight.bold,
                  color: _darkGreen,
                ),
              ),
              pw.SizedBox(height: 3),
              pw.Text(
                'Semoga transaksi Anda menyenangkan.',
                style: const pw.TextStyle(fontSize: 8, color: _muted),
              ),
            ],
          ),
        ),
      ];

  // ════════════════════════════════════════════════════════════════
  //  THERMAL RECEIPT (80 MM) REDESIGN MODERN & PROFESIONAL
  // ════════════════════════════════════════════════════════════════

  static pw.Widget _thermal(
    OrderModel order,
    pw.MemoryImage logo, {
    required String sellerAddress,
    String? sellerPhone,
    required int totalQty,
  }) =>
      pw.Column(
        crossAxisAlignment: pw.CrossAxisAlignment.stretch,
        children: [
          // ── 1. HEADER TOKO & BRANDING ──────────────────────────
          pw.Center(
            child: pw.Row(
              mainAxisSize: pw.MainAxisSize.min,
              crossAxisAlignment: pw.CrossAxisAlignment.center,
              children: [
                pw.Image(logo, width: 26, height: 26),
                pw.SizedBox(width: 6),
                pw.Text(
                  'PetaniTech',
                  style: pw.TextStyle(
                    fontSize: 17,
                    fontWeight: pw.FontWeight.bold,
                    color: _green,
                    letterSpacing: -0.3,
                  ),
                ),
              ],
            ),
          ),
          pw.SizedBox(height: 3),
          pw.Center(
            child: pw.Text(
              order.shopName,
              style: pw.TextStyle(
                fontSize: 10,
                fontWeight: pw.FontWeight.bold,
                color: _ink,
              ),
            ),
          ),
          if (sellerAddress.isNotEmpty) ...[
            pw.SizedBox(height: 1.5),
            pw.Center(
              child: pw.Text(
                sellerAddress,
                textAlign: pw.TextAlign.center,
                style: const pw.TextStyle(fontSize: 7.2, color: _muted),
              ),
            ),
          ],
          if (sellerPhone != null && sellerPhone.trim().isNotEmpty) ...[
            pw.SizedBox(height: 1.2),
            pw.Center(
              child: pw.Text(
                'No. Handphone : ${sellerPhone.trim()}',
                style: const pw.TextStyle(fontSize: 7.2, color: _muted),
              ),
            ),
          ],
          pw.SizedBox(height: 6),
          _thermalRule(),

          // ── 2. JUDUL STRUK NOTA ────────────────────────────────
          pw.Center(
            child: pw.Text(
              'Nota Pesanan',
              style: pw.TextStyle(
                fontSize: 11,
                fontWeight: pw.FontWeight.bold,
                color: _ink,
              ),
            ),
          ),
          pw.SizedBox(height: 6),

          // ── 3. INFORMASI PEMBELI ───────────────────────────────
          _thermalField('Nama Pembeli', order.receiver),
          _thermalField('Alamat Pembeli', order.shippingAddress),
          _thermalField('No. Handphone', order.phone),
          pw.SizedBox(height: 4),
          _thermalRule(),
          pw.SizedBox(height: 4),

          // ── 4. INFORMASI TRANSAKSI ─────────────────────────────
          _thermalField('No. Pesanan', order.id, boldValue: true),
          _thermalField('Tanggal Transaksi', _date(order.createdAt)),
          _thermalField('Metode Pembayaran', order.paymentMethod),
          _thermalField(
            'Jasa Kirim',
            '${order.courier} ${order.courierService}'.trim(),
          ),
          pw.SizedBox(height: 4),
          _thermalRule(),
          pw.SizedBox(height: 4),

          // ── 5. RINCIAN PESANAN (PRODUK & VARIAN) ───────────────
          pw.Text(
            'Rincian Pesanan',
            style: pw.TextStyle(
              fontSize: 9,
              fontWeight: pw.FontWeight.bold,
              color: _ink,
            ),
          ),
          pw.SizedBox(height: 5),

          ...order.items.asMap().entries.map((entry) {
            final item = entry.value;
            return pw.Padding(
              padding: const pw.EdgeInsets.only(bottom: 6),
              child: pw.Column(
                crossAxisAlignment: pw.CrossAxisAlignment.stretch,
                children: [
                  pw.Text(
                    '${entry.key + 1}. ${item.productName}',
                    style: pw.TextStyle(
                      fontSize: 8,
                      fontWeight: pw.FontWeight.bold,
                      color: _ink,
                    ),
                  ),
                  if (item.variant != null && item.variant!.trim().isNotEmpty) ...[
                    pw.SizedBox(height: 1.5),
                    pw.Text(
                      '   Varian     : ${item.variant}',
                      style: const pw.TextStyle(fontSize: 7.2, color: _muted),
                    ),
                  ],
                  pw.SizedBox(height: 1.5),
                  pw.Row(
                    children: [
                      pw.SizedBox(
                        width: 105,
                        child: pw.Text(
                          '   Harga      : ${_money(item.price)}',
                          style: const pw.TextStyle(fontSize: 7.2, color: _ink),
                        ),
                      ),
                      pw.Text(
                        'Qty : ${item.quantity}',
                        style: const pw.TextStyle(fontSize: 7.2, color: _ink),
                      ),
                    ],
                  ),
                  pw.SizedBox(height: 1.5),
                  pw.Text(
                    '   Subtotal  : ${_money(item.subtotal)}',
                    style: pw.TextStyle(
                      fontSize: 7.5,
                      fontWeight: pw.FontWeight.bold,
                      color: _ink,
                    ),
                  ),
                ],
              ),
            );
          }),

          _thermalRule(),

          // ── 6. TOTAL KUANTITAS & RINGKASAN PEMBAYARAN ──────────
          _thermalRowPrice('Subtotal Pesanan', _money(order.productTotal)),
          if (order.discountAmount > 0)
            _thermalRowPrice('Diskon Promo', '-${_money(order.discountAmount)}'),
          if (order.shippingCost > 0)
            _thermalRowPrice('Biaya Pengiriman', _money(order.shippingCost)),
          if (order.serviceFee > 0)
            _thermalRowPrice('Biaya Layanan', _money(order.serviceFee)),

          pw.SizedBox(height: 6),

          // Kotak Total Pembayaran Hijau PetaniTech yang Kontras & Menonjol
          pw.Container(
            padding: const pw.EdgeInsets.symmetric(vertical: 6, horizontal: 8),
            decoration: pw.BoxDecoration(
              color: _green,
              borderRadius: pw.BorderRadius.circular(3),
            ),
            child: pw.Row(
              mainAxisAlignment: pw.MainAxisAlignment.spaceBetween,
              children: [
                pw.Text(
                  'Total Pembayaran',
                  style: pw.TextStyle(
                    fontSize: 9,
                    fontWeight: pw.FontWeight.bold,
                    color: PdfColors.white,
                  ),
                ),
                pw.Text(
                  _money(order.total),
                  style: pw.TextStyle(
                    fontSize: 10.5,
                    fontWeight: pw.FontWeight.bold,
                    color: PdfColors.white,
                  ),
                ),
              ],
            ),
          ),

          pw.SizedBox(height: 10),

          // ── 7. FOOTER UCAPAN TERIMA KASIH ──────────────────────
          pw.Center(
            child: pw.Image(logo, width: 20, height: 20),
          ),
          pw.SizedBox(height: 4),
          pw.Center(
            child: pw.Text(
              'Terimakasih telah menjadi\nbagian dari PetaniTech!',
              textAlign: pw.TextAlign.center,
              style: pw.TextStyle(
                fontSize: 8,
                fontWeight: pw.FontWeight.bold,
                fontStyle: pw.FontStyle.italic,
                color: _darkGreen,
              ),
            ),
          ),
          pw.SizedBox(height: 6),
          pw.Container(height: 0.5, color: _line),
          pw.SizedBox(height: 2),
          pw.Center(
            child: pw.Text(
              'Simpan nota ini sebagai bukti transaksi',
              textAlign: pw.TextAlign.center,
              style: const pw.TextStyle(fontSize: 6, color: _muted),
            ),
          ),
        ],
      );

  // ════════════════════════════════════════════════════════════════
  //  HELPER WIDGETS
  // ════════════════════════════════════════════════════════════════

  static pw.Widget _infoSection(String title, List<pw.Widget> rows) => pw.Column(
        crossAxisAlignment: pw.CrossAxisAlignment.start,
        children: [
          pw.Text(
            title,
            style: pw.TextStyle(
              fontSize: 8.5,
              fontWeight: pw.FontWeight.bold,
              color: _green,
              letterSpacing: 0.5,
            ),
          ),
          pw.SizedBox(height: 5),
          ...rows,
        ],
      );

  static pw.Widget _labelValue(String label, String value) => pw.Padding(
        padding: const pw.EdgeInsets.only(bottom: 3.5),
        child: pw.RichText(
          text: pw.TextSpan(
            children: [
              pw.TextSpan(
                text: '$label: ',
                style: pw.TextStyle(fontWeight: pw.FontWeight.bold),
              ),
              pw.TextSpan(text: value.isEmpty ? '—' : value),
            ],
            style: const pw.TextStyle(fontSize: 8.5, color: _ink),
          ),
        ),
      );

  static pw.Widget _meta(String label, String value) => pw.Expanded(
        child: pw.Column(
          crossAxisAlignment: pw.CrossAxisAlignment.start,
          children: [
            pw.Text(
              label,
              style: const pw.TextStyle(fontSize: 7.5, color: _muted),
            ),
            pw.SizedBox(height: 2),
            pw.Text(
              value.isEmpty ? '—' : value,
              style: pw.TextStyle(
                fontSize: 8,
                fontWeight: pw.FontWeight.bold,
                color: _ink,
              ),
            ),
          ],
        ),
      );

  static pw.Widget _cell(
    String value, {
    bool bold = false,
    pw.TextAlign align = pw.TextAlign.left,
    PdfColor color = _ink,
  }) =>
      pw.Padding(
        padding: const pw.EdgeInsets.symmetric(horizontal: 4, vertical: 5),
        child: pw.Text(
          value,
          textAlign: align,
          style: pw.TextStyle(
            fontSize: 8,
            fontWeight: bold ? pw.FontWeight.bold : pw.FontWeight.normal,
            color: color,
          ),
        ),
      );

  static pw.Widget _summary(String label, String value) => pw.Padding(
        padding: const pw.EdgeInsets.symmetric(vertical: 2.5),
        child: pw.Row(
          mainAxisAlignment: pw.MainAxisAlignment.spaceBetween,
          children: [
            pw.Text(label, style: const pw.TextStyle(fontSize: 8.5, color: _muted)),
            pw.Text(
              value,
              style: pw.TextStyle(
                fontSize: 8.5,
                fontWeight: pw.FontWeight.bold,
                color: _ink,
              ),
            ),
          ],
        ),
      );

  static pw.Widget _thermalRule() => pw.Padding(
        padding: const pw.EdgeInsets.symmetric(vertical: 3.5),
        child: pw.Container(height: 0.8, color: _thermalGreenLine),
      );

  static pw.Widget _thermalField(
    String label,
    String value, {
    bool boldValue = false,
  }) =>
      pw.Padding(
        padding: const pw.EdgeInsets.symmetric(vertical: 1.2),
        child: pw.Row(
          crossAxisAlignment: pw.CrossAxisAlignment.start,
          children: [
            pw.SizedBox(
              width: 78,
              child: pw.Text(
                label,
                style: const pw.TextStyle(fontSize: 7.2, color: _ink),
              ),
            ),
            pw.Text(': ', style: const pw.TextStyle(fontSize: 7.2, color: _ink)),
            pw.Expanded(
              child: pw.Text(
                value.isEmpty ? '—' : value,
                style: pw.TextStyle(
                  fontSize: 7.2,
                  fontWeight: boldValue ? pw.FontWeight.bold : pw.FontWeight.normal,
                  color: _ink,
                ),
              ),
            ),
          ],
        ),
      );

  static pw.Widget _thermalRowPrice(String label, String value) => pw.Padding(
        padding: const pw.EdgeInsets.symmetric(vertical: 1.2),
        child: pw.Row(
          mainAxisAlignment: pw.MainAxisAlignment.spaceBetween,
          children: [
            pw.Text(
              label,
              style: const pw.TextStyle(fontSize: 7.2, color: _ink),
            ),
            pw.Text(
              value,
              style: pw.TextStyle(
                fontSize: 7.2,
                fontWeight: pw.FontWeight.bold,
                color: _ink,
              ),
            ),
          ],
        ),
      );
}
