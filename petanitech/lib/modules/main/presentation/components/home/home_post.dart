import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_modular/flutter_modular.dart';
import 'package:petanitech_mobile/core/app_module.dart';
import 'package:petanitech_mobile/core/consts.dart';
import 'package:petanitech_mobile/data/models/post_model.dart';
import 'package:petanitech_mobile/modules/main/logic/blocs/home/home_bloc.dart';
import 'package:petanitech_mobile/modules/main/logic/blocs/home/home_state.dart';
import 'package:petanitech_mobile/modules/post/post_module.dart';
import 'package:petanitech_mobile/utils/client/api_client.dart';
import 'package:shimmer/shimmer.dart';

class HomePost extends StatefulWidget {
  const HomePost({super.key});

  @override
  HomePostState createState() => HomePostState();
}

class HomePostState extends State<HomePost> {
  @override
  Widget build(BuildContext context) {
    return BlocProvider.value(
      value: Modular.get<HomeBloc>(),
      child: BlocBuilder<HomeBloc, HomeState>(
        builder: (context, state) {
          return Column(
            children: [
              Padding(
                padding: const EdgeInsets.only(
                  left: Consts.padding16,
                  right: Consts.padding16,
                  top: 18.0,
                  bottom: 8.0,
                ),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const Text(
                      "Berita terbaru",
                      style: TextStyle(
                        color: Color(0xFF163A24),
                        fontWeight: FontWeight.w800,
                        fontSize: 17,
                      ),
                    ),
                    TextButton.icon(
                      style: TextButton.styleFrom(
                        foregroundColor: const Color(0xFF24613B),
                        padding: const EdgeInsets.symmetric(
                          horizontal: 6,
                          vertical: 4,
                        ),
                        minimumSize: Size.zero,
                        tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                        overlayColor: Colors.transparent,
                        textStyle: const TextStyle(
                          fontSize: 12.5,
                          fontWeight: FontWeight.w700,
                          fontFamily: 'Poppins',
                        ),
                      ),
                      clipBehavior: Clip.none,
                      onPressed:
                          () => Modular.to.pushNamed(
                            AppModule.postRoute + PostModule.indexRoute,
                          ),
                      label: const Text("Lihat Semua"),
                      iconAlignment: IconAlignment.end,
                      icon: const Icon(
                        Icons.chevron_right_rounded,
                        size: 18,
                        color: Color(0xFF24613B),
                      ),
                    ),
                  ],
                ),
              ),
              state is HomeLoaded
                  ? _listPost(context, state.posts)
                  : _shimmerList(state is! HomeLoaded),
            ],
          );
        },
      ),
    );
  }
}

Widget _listPost(BuildContext context, List<PostModel> posts) {
  return SingleChildScrollView(
    scrollDirection: Axis.horizontal,
    physics: const BouncingScrollPhysics(),
    child: Row(
      children: List.generate(posts.length, (index) {
        return _itemList(context, index, posts.length, posts[index]);
      }),
    ),
  );
}

Widget _itemList(BuildContext context, int index, int total, PostModel post) {
  return GestureDetector(
    onTap: () {
      Modular.to.pushNamed(
        AppModule.postRoute +
            PostModule.postDetailRoute.replaceFirst(':id', post.id),
      );
    },
    child: Container(
      width: 210,
      height: 232,
      margin: EdgeInsets.only(
        top: 2,
        bottom: 6,
        left: index == 0 ? 16 : 6,
        right: index == total - 1 ? 16 : 6,
      ),
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: const Color(0xFFE8EFEA)),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.04),
            blurRadius: 12,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: double.infinity,
            height: 112,
            decoration: BoxDecoration(
              color: const Color(0xFFEAF5EE),
              borderRadius: BorderRadius.circular(14),
            ),
            clipBehavior: Clip.antiAlias,
            child: Image.network(
              ApiClient.getAsset(post.image?.id ?? ''),
              fit: BoxFit.cover,
              width: double.infinity,
              height: 112,
              errorBuilder:
                  (_, __, ___) => const Center(
                    child: Icon(
                      Icons.article_outlined,
                      size: 36,
                      color: Color(0xFF24613B),
                    ),
                  ),
            ),
          ),
          const SizedBox(height: 10),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
            decoration: BoxDecoration(
              color: const Color(0xFFEAF5EE),
              borderRadius: BorderRadius.circular(999),
            ),
            child: const Text(
              'Artikel',
              style: TextStyle(
                color: Color(0xFF24613B),
                fontSize: 10,
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
          const SizedBox(height: 6),
          Text(
            post.title ?? 'Artikel',
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(
              color: Color(0xFF163A24),
              fontWeight: FontWeight.w700,
              fontSize: 13,
              height: 1.25,
            ),
          ),
          const Spacer(),
          Text(
            DateFormat.yMMMMd(
              context.locale.toString(),
            ).format(post.dateCreated ?? DateTime.now()),
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(
              color: Color(0xFF7B8B81),
              fontWeight: FontWeight.w500,
              fontSize: 11,
            ),
          ),
        ],
      ),
    ),
  );
}

Widget _shimmerList(bool enable) {
  return Shimmer.fromColors(
    enabled: enable,
    baseColor: const Color(0xFFE2ECE6),
    highlightColor: const Color(0xFFF2F8F5),
    child: SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceEvenly,
        children: List.generate(5, (index) {
          return Container(
            margin: EdgeInsets.only(
              top: 2,
              bottom: 6,
              left: index == 0 ? 16 : 6,
              right: index == 5 - 1 ? 16 : 6,
            ),
            width: 210,
            height: 232,
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(20),
            ),
          );
        }),
      ),
    ),
  );
}
