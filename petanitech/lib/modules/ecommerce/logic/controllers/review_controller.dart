import 'package:flutter/foundation.dart';
import '../models/review_model.dart';
import '../services/review_storage_service.dart';

class ReviewController extends ChangeNotifier {
  static final ReviewController instance = ReviewController._();
  ReviewController._() {
    loadFromStorage();
  }
  factory ReviewController() => instance;

  final ReviewStorageService _storageService = ReviewStorageService();
  final List<ReviewModel> _reviews = [];
  bool _isLoaded = false;

  List<ReviewModel> get reviews => List.unmodifiable(_reviews);
  bool get isLoaded => _isLoaded;

  Future<void> loadFromStorage() async {
    final cached = await _storageService.loadReviews();
    if (_reviews.isEmpty && cached.isNotEmpty) {
      _reviews.addAll(cached);
      _isLoaded = true;
      notifyListeners();
    }

    final remote = await _storageService.fetchReviewsFromBackend();
    if (remote != null) {
      _reviews
        ..clear()
        ..addAll(remote);
      _isLoaded = true;
      notifyListeners();
      await _storageService.saveReviews(_reviews);
    } else if (!_isLoaded) {
      _isLoaded = true;
      notifyListeners();
    }
  }

  Future<bool> addReview(ReviewModel review) async {
    final savedRemote = await _storageService.createReviewToBackend(review);
    final finalReview = savedRemote ?? review;

    _reviews.removeWhere(
      (r) =>
          r.orderId == finalReview.orderId &&
          r.productName.toLowerCase().trim() ==
              finalReview.productName.toLowerCase().trim(),
    );
    _reviews.insert(0, finalReview);
    notifyListeners();
    await _storageService.saveReviews(_reviews);
    return savedRemote != null;
  }

  List<ReviewModel> getReviewsForProduct(
    String productName, {
    String? productId,
  }) {
    final targetName = productName.toLowerCase().trim();
    final targetId = productId?.trim() ?? '';
    return _reviews.where((r) {
      final revId = r.productId?.trim() ?? '';
      if (targetId.isNotEmpty && revId.isNotEmpty && revId == targetId) {
        return true;
      }
      return r.productName.toLowerCase().trim() == targetName;
    }).toList();
  }

  double getAverageRating(String productName, {String? productId}) {
    final productReviews = getReviewsForProduct(
      productName,
      productId: productId,
    );
    if (productReviews.isEmpty) return 0.0;
    final total = productReviews.fold<int>(0, (sum, r) => sum + r.rating);
    return double.parse((total / productReviews.length).toStringAsFixed(1));
  }

  int getReviewCount(String productName, {String? productId}) {
    return getReviewsForProduct(productName, productId: productId).length;
  }

  bool hasReviewForOrder(String orderId) {
    return _reviews.any((r) => r.orderId == orderId);
  }

  ReviewModel? getReviewForOrder(String orderId) {
    for (final r in _reviews) {
      if (r.orderId == orderId) return r;
    }
    return null;
  }
}

final ReviewController reviewController = ReviewController.instance;
