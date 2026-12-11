import {
    type InfiniteData,
    useInfiniteQuery,
    useMutation,
    useQuery,
    useQueryClient,
} from "@tanstack/react-query";
import { useCallback } from "react";

import { useCurrentUser } from "@/lib/auth";
import pb, { ensureFileToken, pbDate } from "@/lib/pb";
import {
    type PostLayout,
    type PostLikeRecord,
    type PostRecord,
    toPostData,
} from "@/lib/pb-types";
import { qk } from "@/lib/query-keys";

import { type PostFilter, postFilterKey } from "./filter";
import { applyLikeToggle, revertOptimisticLike } from "./like";
import { patchPostInPages, type PostsData, type PostsPage } from "./pages";
import { groupPostMonths, type PostMediaFields } from "./utils";

// Re-exported for components that import the post view-model from here.
export type { PostData, PostLayout } from "@/lib/pb-types";

function buildFilter({ month, q, post }: PostFilter) {
    const clauses: string[] = [];
    const params: Record<string, string> = {};

    if (post) {
        clauses.push("id = {:post}");
        params.post = post;
    }

    if (month) {
        const [year, monthIndex] = month.split("-").map(Number);
        if (year && monthIndex) {
            // Half-open range in local time: [first of month, first of next).
            const from = new Date(year, monthIndex - 1, 1);
            const to = new Date(year, monthIndex, 1);
            clauses.push("created >= {:from} && created < {:to}");
            params.from = pbDate(from);
            params.to = pbDate(to);
        }
    }

    if (q) {
        // `~` is PocketBase's case-insensitive LIKE.
        clauses.push("text ~ {:q}");
        params.q = q;
    }

    return clauses.length ? pb.filter(clauses.join(" && "), params) : "";
}

const POST_EXPAND = "author_id,author_id.circle";

/**
 * Only the likes for the ids on this page are needed. The old version pulled
 * the user's entire like history on every page, which grows forever.
 */
async function fetchLikedPostIds(
    userId: string,
    postIds: string[],
    signal?: AbortSignal,
): Promise<Set<string>> {
    if (postIds.length === 0) return new Set();

    const params: Record<string, string> = { userId };
    const clauses = postIds.map((postId, index) => {
        const key = `post${index}`;
        params[key] = postId;
        return `post_id = {:${key}}`;
    });
    // Values only ever enter through `params`; the literal carries generated
    // placeholder names so `pb.filter` never sees interpolated input.
    const filter = ["user_id = {:userId} && (", clauses.join(" || "), ")"].join(
        "",
    );

    const likes = await pb
        .collection("post_likes")
        .getFullList<PostLikeRecord>({
            filter: pb.filter(filter, params),
            signal,
        });
    return new Set(likes.map((like) => like.post_id));
}

export function usePostsInfinite(pageSize = 10, filter: PostFilter = {}) {
    const user = useCurrentUser();
    const queryClient = useQueryClient();
    const queryKey = qk.posts.list(user.id, postFilterKey(filter));

    const query = useInfiniteQuery({
        queryKey,
        // A deep-scrolled feed has to stay in memory while the user visits
        // another tab; otherwise remounting it starts from a skeleton and the
        // restored scroll position has no content to land on.
        gcTime: 30 * 60_000,
        // Keep the feed fresh long enough that a window refocus doesn't
        // re-fetch every loaded page. Pull-to-refresh uses `refresh()` below,
        // which explicitly reloads only the newest page.
        staleTime: 5 * 60_000,
        // Deliberately NO `maxPages`: for a forward-only query TanStack trims
        // with `addToEnd`, which drops the FIRST cached page — page 1, the
        // newest posts. Past ~20 scrolled pages every invalidation and every
        // pull-to-refresh would refetch from page 2+ instead, so a post that
        // was just published could never appear. `gcTime` bounds the cache.
        queryFn: async ({ pageParam = 1, signal }): Promise<PostsPage> => {
            const page = pageParam as number;
            const filterExpr = buildFilter(filter);
            // Posts carry denormalized like_count / comment_count, the author
            // comes from the expand.
            const result = await pb
                .collection("posts")
                .getList<PostRecord>(page, pageSize, {
                    sort: "-created",
                    expand: POST_EXPAND,
                    ...(filterExpr ? { filter: filterExpr } : {}),
                    signal,
                });

            const likedPostIds = await fetchLikedPostIds(
                user.id,
                result.items.map((post) => post.id),
                signal,
            );

            return {
                posts: result.items.map((post) =>
                    toPostData(post, likedPostIds),
                ),
                nextPage:
                    result.page < result.totalPages ? result.page + 1 : null,
                total: result.totalItems,
            };
        },
        initialPageParam: 1,
        getNextPageParam: (lastPage) => lastPage.nextPage,
    });

    // `refetch()` on an infinite query re-fetches every loaded page. For
    // pull-to-refresh we only want the newest page: trim the cache down to a
    // single page first, then refetch just that page.
    const { refetch } = query;
    const refresh = useCallback(() => {
        queryClient.setQueryData<InfiniteData<PostsPage>>(queryKey, (old) =>
            old && old.pages.length > 1
                ? {
                      pages: old.pages.slice(0, 1),
                      pageParams: old.pageParams.slice(0, 1),
                  }
                : old,
        );
        return refetch();
    }, [queryClient, queryKey, refetch]);

    return { ...query, refresh };
}

/** One recent post, as the chat's 从动态选择图片 sheet paints it. */
export type RecentImagePost = {
    id: string;
    collectionId?: string;
    collectionName?: string;
    text?: string;
    images?: string[];
    thumbs?: string[];
    created: string;
};

/**
 * Recent posts that actually carry photos. The chat picker reuses the feed's
 * file-token plumbing instead of querying `posts` itself.
 */
export function useRecentImagePosts(enabled: boolean) {
    const user = useCurrentUser();

    return useQuery({
        queryKey: qk.posts.list(user.id, "with-images"),
        enabled,
        staleTime: 60_000,
        queryFn: async ({ signal }): Promise<RecentImagePost[]> => {
            await ensureFileToken();
            const rows = await pb
                .collection("posts")
                .getList<RecentImagePost>(1, 40, {
                    sort: "-created",
                    fields: "id,collectionId,text,images,thumbs,created",
                    signal,
                });
            return rows.items.filter((row) => (row.images?.length ?? 0) > 0);
        },
    });
}

/**
 * Months that contain at least one post, newest first. Only timestamps are
 * fetched, so this stays cheap even after years of posting.
 */
export function usePostMonths(enabled = true) {
    const user = useCurrentUser();

    return useQuery({
        queryKey: qk.posts.months(user.id),
        enabled,
        staleTime: 5 * 60_000,
        queryFn: async ({ signal }) => {
            const rows = await pb
                .collection("posts")
                .getFullList<{ created: string }>({
                    fields: "created",
                    signal,
                });
            return groupPostMonths(rows.map((row) => row.created));
        },
    });
}

export function usePostLikeMutation() {
    const user = useCurrentUser();
    const queryClient = useQueryClient();
    // Every cached feed variant (latest / month / search) can show this post.
    const feedKey = qk.posts.lists(user.id);

    return useMutation({
        mutationKey: qk.mutations.postLike(),
        mutationFn: async ({
            postId,
            like,
        }: {
            postId: string;
            like: boolean;
        }) => {
            if (like) {
                await pb.collection("post_likes").create({
                    post_id: postId,
                    user_id: user.id,
                });
                return true;
            }

            const likeRecord = await pb
                .collection("post_likes")
                .getFirstListItem<{ id: string }>(
                    pb.filter("post_id = {:postId} && user_id = {:userId}", {
                        postId,
                        userId: user.id,
                    }),
                );
            await pb.collection("post_likes").delete(likeRecord.id);
            return true;
        },
        onMutate: async ({ postId, like }) => {
            // Cancel any outgoing refetches
            // (so they don't overwrite our optimistic update)
            await queryClient.cancelQueries({ queryKey: feedKey });

            // Patch only this post. Snapshotting every feed page made a
            // failed like on one post roll back other posts' likes and any
            // pages fetched in between.
            queryClient.setQueriesData<PostsData>(
                { queryKey: feedKey },
                (old) =>
                    patchPostInPages(old, postId, (post) =>
                        applyLikeToggle(post, like),
                    ),
            );
        },
        onError: (_error, { postId, like }) => {
            queryClient.setQueriesData<PostsData>(
                { queryKey: feedKey },
                (old) =>
                    patchPostInPages(old, postId, (post) =>
                        revertOptimisticLike(post, like),
                    ),
            );
        },
        // No settle-time invalidation: the realtime `post_likes` reducer
        // patches the count and one debounced `getOne` reconciles the server
        // counter. Refetching every loaded page on every like was the
        // original request storm.
    });
}

export function useNewPostMutation() {
    const user = useCurrentUser();
    const queryClient = useQueryClient();

    return useMutation({
        mutationKey: qk.mutations.newPost(),
        mutationFn: async ({
            text,
            layout,
            media,
        }: {
            text: string;
            layout: PostLayout;
            media: PostMediaFields;
        }) => {
            // PocketBase has no column default for author_id, send it. Files
            // upload in the same request as the record, thumbnails included so
            // a post is never saved with images and no grid previews.
            const formData = new FormData();
            formData.append("text", text);
            formData.append("layout", layout);
            formData.append("author_id", user.id);
            appendMediaFields(formData, media);

            const record = await pb
                .collection("posts")
                .create<PostRecord>(formData);
            // A hook chain that never calls `e.next()` answers 200 with an
            // empty body, which the SDK resolves like a success. Only report
            // a post as published when the server actually returned it.
            if (!record?.id) {
                throw new Error("发布失败：服务器没有返回新动态");
            }
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: qk.posts.all });
            queryClient.invalidateQueries({ queryKey: qk.homeStats.all });
        },
    });
}

/**
 * The file fields plus the mixed order and sizes shared by create and update.
 * `media_order` references the final stored arrays, so it is valid in the same
 * request that uploads the files (see buildPostMediaFields).
 */
function appendMediaFields(formData: FormData, media: PostMediaFields) {
    formData.append("media_meta", JSON.stringify(media.mediaMeta));
    formData.append("media_order", JSON.stringify(media.order));
    media.keepImages.forEach((name) => formData.append("images", name));
    media.files.forEach((file) => formData.append("images", file));
    media.keepThumbs.forEach((name) => formData.append("thumbs", name));
    media.thumbs.forEach((file) => formData.append("thumbs", file));
    media.keepVideos.forEach((name) => formData.append("videos", name));
    media.videoFiles.forEach((file) => formData.append("videos", file));
}

export function useUpdatePostMutation() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationKey: qk.mutations.updatePost(),
        mutationFn: async ({
            id,
            text,
            layout,
            media,
        }: {
            id: string;
            text: string;
            layout: PostLayout;
            media: PostMediaFields;
        }) => {
            const formData = new FormData();
            formData.append("text", text);
            formData.append("layout", layout);
            appendMediaFields(formData, media);

            // Omitting a field from an update leaves its current files
            // untouched; an empty value is what clears them.
            if (media.keepImages.length === 0 && media.files.length === 0) {
                formData.append("images", "");
            }
            if (media.keepThumbs.length === 0 && media.thumbs.length === 0) {
                formData.append("thumbs", "");
            }
            if (
                media.keepVideos.length === 0 &&
                media.videoFiles.length === 0
            ) {
                formData.append("videos", "");
            }

            const record = await pb
                .collection("posts")
                .update<PostRecord>(id, formData);
            // Same empty-200 trap as create: a save that returns no record
            // never reached the database.
            if (!record?.id) {
                throw new Error("保存失败：服务器没有返回动态");
            }
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: qk.posts.all });
            queryClient.invalidateQueries({ queryKey: qk.homeStats.all });
        },
    });
}

export function useDeletePostMutation() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationKey: qk.mutations.deletePost(),
        mutationFn: async ({ id }: { id: string }) => {
            const deleted = await pb.collection("posts").delete(id);
            if (!deleted) throw new Error("Failed to delete the post " + id);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: qk.posts.all });
            queryClient.invalidateQueries({ queryKey: qk.homeStats.all });
        },
    });
}
