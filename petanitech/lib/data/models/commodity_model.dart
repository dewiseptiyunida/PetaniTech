import 'package:json_annotation/json_annotation.dart';

part 'commodity_model.g.dart';

@JsonSerializable()
class CommodityModel {
  final String id;
  final String status;
  final int? sort;
  @JsonKey(name: 'user_created')
  final String? userCreated;
  @JsonKey(name: 'date_created')
  final DateTime? dateCreated;
  @JsonKey(name: 'created_at')
  final DateTime? createdAt;
  @JsonKey(name: 'user_updated')
  final String? userUpdated;
  @JsonKey(name: 'date_updated')
  final DateTime? dateUpdated;
  final String name;
  final String unit;
  final String category;
  final String description;
  final String image;

  CommodityModel({
    required this.id,
    this.status = 'published',
    this.sort,
    this.userCreated,
    this.dateCreated,
    this.createdAt,
    this.userUpdated,
    this.dateUpdated,
    required this.name,
    this.unit = 'Kg',
    this.category = '',
    this.description = '',
    this.image = '',
  });

  factory CommodityModel.fromJson(Map<String, dynamic> json) =>
      _$CommodityModelFromJson(json);

  Map<String, dynamic> toJson() => _$CommodityModelToJson(this);
}
