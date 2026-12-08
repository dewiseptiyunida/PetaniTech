// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'commodity_model.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CommodityModel _$CommodityModelFromJson(Map<String, dynamic> json) {
  final rawCreated = json['created_at'] ?? json['date_created'];
  final parsedCreated =
      rawCreated is String ? DateTime.tryParse(rawCreated) : null;
  final rawUpdated = json['date_updated'] ?? json['updated_at'];
  final parsedUpdated =
      rawUpdated is String ? DateTime.tryParse(rawUpdated) : null;

  return CommodityModel(
    id: json['id']?.toString() ?? '',
    status: json['status']?.toString() ?? 'published',
    sort: (json['sort'] as num?)?.toInt(),
    userCreated: json['user_created']?.toString(),
    dateCreated: parsedCreated,
    createdAt: parsedCreated,
    userUpdated: json['user_updated']?.toString(),
    dateUpdated: parsedUpdated,
    name: json['name']?.toString() ?? '',
    unit: json['unit']?.toString() ?? 'Kg',
    category: json['category']?.toString() ?? '',
    description: json['description']?.toString() ?? '',
    image: json['image']?.toString() ?? '',
  );
}

Map<String, dynamic> _$CommodityModelToJson(CommodityModel instance) =>
    <String, dynamic>{
      'id': instance.id,
      'status': instance.status,
      'sort': instance.sort,
      'user_created': instance.userCreated,
      'date_created': instance.dateCreated?.toIso8601String(),
      'created_at': (instance.createdAt ?? instance.dateCreated)?.toIso8601String(),
      'user_updated': instance.userUpdated,
      'date_updated': instance.dateUpdated?.toIso8601String(),
      'name': instance.name,
      'unit': instance.unit,
      'category': instance.category,
      'description': instance.description,
      'image': instance.image,
    };
