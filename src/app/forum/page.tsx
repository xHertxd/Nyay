"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUp,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  MessageSquare,
  Plus,
  Search,
  SlidersHorizontal,
  Tag,
  User,
  X,
} from "lucide-react";
import { useNyaya } from "@/lib/nyaya-context";
import { formatDateTime } from "@/lib/format";
import { ForumDmDrawer } from "@/components/forum/ForumDmDrawer";

const FORUM_CATEGORIES = [
  "All",
  "Tenancy & Property",
  "Employment Disputes",
  "Consumer Protection",
  "Real Estate & RERA",
  "Civil Recovery",
  "Family Law",
  "Cyber & IP",
  "Other",
] as const;

export const FORUM_FLAIRS = [
  "Seeking Guidance",
  "Urgent Time-Sensitive",
  "Notice / Filing Help",
  "Eviction / Deposit",
  "Workplace / HR",
  "Consumer Dispute",
  "Case Law Discussion",
  "Resolved",
] as const;

export default function ForumPage() {
  const {
    state,
    activeUser,
    getProfile,
    createForumPost,
    toggleForumPostHelpful,
  } = useNyaya();

  const [tab, setTab] = useState<"feed" | "mine" | "dms">("feed");
  const [category, setCategory] = useState<string>("All");
  const [flairFilter, setFlairFilter] = useState<string>("All");
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<"recent" | "helpful">("recent");
  const [revealedNsfwIds, setRevealedNsfwIds] = useState<string[]>([]);

  // New post modal
  const [composeOpen, setComposeOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [postCat, setPostCat] = useState("Consumer Protection");
  const [city, setCity] = useState(activeUser.city || "New Delhi");
  const [flair, setFlair] = useState<string>("Seeking Guidance");
  const [customFlair, setCustomFlair] = useState("");
  const [isNsfw, setIsNsfw] = useState(false);
  const [body, setBody] = useState("");
  const [isAnonymous, setIsAnonymous] = useState(true);

  // DM drawer state
  const [dmTarget, setDmTarget] = useState<{
    otherUserId: string;
    postId?: string | null;
    defaultAnonymous?: boolean;
  } | null>(null);

  const myPostsCount = useMemo(
    () => state.forumPosts.filter((p) => p.authorId === activeUser.id).length,
    [state.forumPosts, activeUser.id]
  );

  const posts = useMemo(() => {
    return state.forumPosts
      .filter((p) => {
        if (tab === "mine" && p.authorId !== activeUser.id) return false;
        const matchCat = category === "All" || p.category === category;
        const matchFlair =
          flairFilter === "All" ||
          (flairFilter === "NSFW" ? Boolean(p.isNsfw) : p.flair === flairFilter);
        const matchSearch =
          !search.trim() ||
          p.title.toLowerCase().includes(search.toLowerCase()) ||
          p.body.toLowerCase().includes(search.toLowerCase()) ||
          (p.flair ?? "").toLowerCase().includes(search.toLowerCase()) ||
          p.jurisdictionCity.toLowerCase().includes(search.toLowerCase());
        return matchCat && matchFlair && matchSearch;
      })
      .sort((a, b) => {
        if (sortBy === "helpful") {
          return b.helpfulVoterIds.length - a.helpfulVoterIds.length;
        }
        return b.createdAt.localeCompare(a.createdAt);
      });
  }, [
    state.forumPosts,
    tab,
    activeUser.id,
    category,
    flairFilter,
    search,
    sortBy,
  ]);

  // Build DM conversation list for activeUser
  const dmConversations = useMemo(() => {
    const map = new Map<
      string,
      {
        otherUserId: string;
        lastMessage: (typeof state.forumDms)[number];
        unreadCount: number;
      }
    >();
    const sorted = [...state.forumDms].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
    for (const dm of sorted) {
      if (dm.senderId !== activeUser.id && dm.recipientId !== activeUser.id) {
        continue;
      }
      const otherId =
        dm.senderId === activeUser.id ? dm.recipientId : dm.senderId;
      const existing = map.get(otherId);
      const isUnread = dm.recipientId === activeUser.id && !dm.readAt;
      if (!existing) {
        map.set(otherId, {
          otherUserId: otherId,
          lastMessage: dm,
          unreadCount: isUnread ? 1 : 0,
        });
      } else if (isUnread) {
        existing.unreadCount += 1;
      }
    }
    return Array.from(map.values());
  }, [state, activeUser.id]);

  const totalUnreadDms = dmConversations.reduce(
    (acc, c) => acc + c.unreadCount,
    0
  );

  const toggleRevealNsfw = (postId: string) => {
    setRevealedNsfwIds((prev) =>
      prev.includes(postId)
        ? prev.filter((id) => id !== postId)
        : [...prev, postId]
    );
  };

  const handlePublish = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    const finalFlair =
      flair === "__custom__" ? customFlair.trim() : flair;
    createForumPost({
      title,
      category: postCat,
      jurisdictionCity: city,
      body,
      isAnonymous,
      flair: finalFlair,
      isNsfw,
    });
    setTitle("");
    setBody("");
    setCustomFlair("");
    setIsNsfw(false);
    setComposeOpen(false);
    setTab("feed");
  };

  return (
    <div className="space-y-8 nyaya-enter">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E5E2DA] pb-6">
        <div className="space-y-1">
          <h1 className="font-editorial text-[34px] font-normal text-[#15191F]">
            Legal Forum
          </h1>
          <p className="text-[14px] text-[#555961]">
            Post case questions anonymously or with your name, attach flairs or
            NSFW warnings, manage your own posts as OP, and message counsel
          </p>
        </div>

        <button
          type="button"
          onClick={() => setComposeOpen(true)}
          className="nyaya-interactive h-9 px-4 rounded-md bg-[#14243A] text-white text-[13px] font-medium inline-flex items-center gap-1.5 hover:bg-[#1E3352] cursor-pointer w-fit"
        >
          <Plus className="w-3.5 h-3.5" strokeWidth={1.6} />
          New post
        </button>
      </div>

      {/* Underline Tab Bar */}
      <div className="flex items-center justify-between gap-4 border-b border-[#E5E2DA]">
        <div className="flex items-center gap-6">
          <button
            type="button"
            onClick={() => setTab("feed")}
            className={`pb-3 -mb-px text-[14px] border-b-2 cursor-pointer transition-colors ${
              tab === "feed"
                ? "border-[#14243A] text-[#15191F] font-medium"
                : "border-transparent text-[#7C8088] hover:text-[#15191F]"
            }`}
          >
            All discussions ({state.forumPosts.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("mine")}
            className={`pb-3 -mb-px text-[14px] border-b-2 cursor-pointer transition-colors ${
              tab === "mine"
                ? "border-[#14243A] text-[#15191F] font-medium"
                : "border-transparent text-[#7C8088] hover:text-[#15191F]"
            }`}
          >
            My posts ({myPostsCount})
          </button>
          <button
            type="button"
            onClick={() => setTab("dms")}
            className={`pb-3 -mb-px text-[14px] border-b-2 cursor-pointer transition-colors inline-flex items-center gap-2 ${
              tab === "dms"
                ? "border-[#14243A] text-[#15191F] font-medium"
                : "border-transparent text-[#7C8088] hover:text-[#15191F]"
            }`}
          >
            Direct messages ({dmConversations.length})
            {totalUnreadDms > 0 && (
              <span className="w-1.5 h-1.5 rounded-full bg-[#9A742B]" />
            )}
          </button>
        </div>

        {tab !== "dms" && (
          <div className="hidden sm:flex items-center gap-3 pb-2 text-[12px]">
            <button
              type="button"
              onClick={() => setSortBy("recent")}
              className={`cursor-pointer ${
                sortBy === "recent"
                  ? "text-[#15191F] font-medium"
                  : "text-[#7C8088]"
              }`}
            >
              Recent
            </button>
            <button
              type="button"
              onClick={() => setSortBy("helpful")}
              className={`cursor-pointer ${
                sortBy === "helpful"
                  ? "text-[#15191F] font-medium"
                  : "text-[#7C8088]"
              }`}
            >
              Most helpful
            </button>
          </div>
        )}
      </div>

      {tab !== "dms" ? (
        <div className="space-y-5">
          {/* Filters */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-4 overflow-x-auto pb-1 text-[13px]">
              {FORUM_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`whitespace-nowrap cursor-pointer transition-colors ${
                    category === cat
                      ? "text-[#15191F] font-medium"
                      : "text-[#7C8088] hover:text-[#15191F]"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <select
                aria-label="Filter by flair or NSFW"
                value={flairFilter}
                onChange={(e) => setFlairFilter(e.target.value)}
                className="h-8 px-2.5 rounded-md border border-[#E5E2DA] bg-white text-[12px] text-[#555961]"
              >
                <option value="All">All flairs</option>
                {FORUM_FLAIRS.map((fl) => (
                  <option key={fl} value={fl}>
                    Flair: {fl}
                  </option>
                ))}
                <option value="NSFW">NSFW tagged only</option>
              </select>

              <div className="relative md:w-56">
                <Search
                  className="w-3.5 h-3.5 text-[#7C8088] absolute left-3 top-2.5"
                  strokeWidth={1.5}
                />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search discussions"
                  className="w-full h-8 pl-8 pr-3 rounded-md border border-[#E5E2DA] bg-white text-[13px]"
                />
              </div>
            </div>
          </div>

          {/* Reddit-style Ruled Thread List */}
          {posts.length === 0 ? (
            <div className="py-12 text-center text-[14px] text-[#7C8088]">
              {tab === "mine"
                ? "You have not published any forum discussions yet."
                : "No case discussions match your filter."}
            </div>
          ) : (
            <div className="divide-y divide-[#E5E2DA] border-t border-b border-[#E5E2DA]">
              {posts.map((post) => {
                const author = getProfile(post.authorId);
                const isOp = post.authorId === activeUser.id;
                const commentCount = state.forumComments.filter(
                  (c) => c.postId === post.id
                ).length;
                const lawyerReplies = state.forumComments.filter((c) => {
                  if (c.postId !== post.id) return false;
                  return getProfile(c.authorId)?.role === "lawyer";
                }).length;
                const voted = post.helpfulVoterIds.includes(activeUser.id);
                const nsfwHidden =
                  Boolean(post.isNsfw) &&
                  !isOp &&
                  !revealedNsfwIds.includes(post.id);

                return (
                  <div
                    key={post.id}
                    className="py-5 flex items-start gap-4 sm:gap-5"
                  >
                    {/* Left Upvote Column */}
                    <button
                      type="button"
                      aria-label={`Mark post helpful (${post.helpfulVoterIds.length})`}
                      onClick={() => toggleForumPostHelpful(post.id)}
                      className={`w-11 py-1.5 rounded-lg border flex flex-col items-center justify-center gap-0.5 shrink-0 transition-colors cursor-pointer ${
                        voted
                          ? "border-[#14243A] bg-[#14243A] text-white"
                          : "border-[#E5E2DA] bg-white text-[#555961] hover:border-[#14243A]/40"
                      }`}
                    >
                      <ArrowUp className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span className="font-mono-meta text-[12px] tabular-nums">
                        {post.helpfulVoterIds.length}
                      </span>
                    </button>

                    {/* Post Body */}
                    <div className="min-w-0 flex-1 space-y-2">
                      {/* Meta & Flair Bar */}
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-[12px] text-[#7C8088]">
                        <span className="inline-flex items-center gap-1 font-medium text-[#15191F]">
                          {post.isAnonymous ? (
                            <>
                              <EyeOff
                                className="w-3.5 h-3.5 text-[#9A742B]"
                                strokeWidth={1.5}
                              />
                              <span>Anonymous Citizen</span>
                              {isOp && (
                                <span className="text-[#9A742B] font-normal">
                                  · Posted by you ({author?.fullName})
                                </span>
                              )}
                            </>
                          ) : (
                            <>
                              <User
                                className="w-3.5 h-3.5 text-[#7C8088]"
                                strokeWidth={1.5}
                              />
                              <span>{author?.fullName ?? "Citizen"}</span>
                            </>
                          )}
                        </span>

                        {isOp && (
                          <span className="px-1.5 py-0.5 rounded bg-[#14243A] text-white text-[10px] font-mono-meta">
                            OP
                          </span>
                        )}

                        {post.isNsfw && (
                          <span className="px-1.5 py-0.5 rounded border border-[#9E2A2B]/35 bg-[#FBF0F0] text-[#9E2A2B] text-[10px] font-mono-meta font-medium">
                            NSFW
                          </span>
                        )}

                        {post.flair && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#EFEDE7] text-[#15191F] text-[11px] font-medium">
                            <Tag className="w-2.5 h-2.5 text-[#9A742B]" strokeWidth={1.6} />
                            {post.flair}
                          </span>
                        )}

                        {post.isResolved && (
                          <span className="inline-flex items-center gap-1 text-[#2D6A4F] text-[11px] font-medium">
                            <CheckCircle2 className="w-3 h-3" strokeWidth={1.75} />
                            Resolved
                          </span>
                        )}

                        {post.isLocked && (
                          <span className="inline-flex items-center gap-1 text-[#7C8088] text-[11px]">
                            <Lock className="w-3 h-3" strokeWidth={1.5} />
                            Locked
                          </span>
                        )}

                        <span>·</span>
                        <span className="text-[#9A742B]">{post.category}</span>
                        <span>·</span>
                        <span>{post.jurisdictionCity}</span>
                        <span>·</span>
                        <span className="font-mono-meta">
                          {formatDateTime(post.createdAt)}
                        </span>
                      </div>

                      <Link
                        href={`/forum/${post.id}`}
                        className="block group space-y-1"
                      >
                        <h2 className="font-editorial text-[21px] leading-snug font-normal text-[#15191F] group-hover:text-[#9A742B] transition-colors">
                          {post.title}
                        </h2>
                        {nsfwHidden ? (
                          <p className="text-[13px] text-[#9E2A2B]/90 italic">
                            NSFW / sensitive details hidden. Open discussion or
                            reveal below.
                          </p>
                        ) : (
                          <p className="text-[14px] text-[#555961] line-clamp-2 leading-relaxed">
                            {post.body}
                          </p>
                        )}
                      </Link>

                      <div className="flex flex-wrap items-center gap-4 pt-1 text-[12px] text-[#7C8088]">
                        <Link
                          href={`/forum/${post.id}`}
                          className="inline-flex items-center gap-1.5 text-[#555961] hover:text-[#15191F] font-medium"
                        >
                          <MessageSquare className="w-3.5 h-3.5" strokeWidth={1.5} />
                          {commentCount} comment{commentCount === 1 ? "" : "s"}
                          {lawyerReplies > 0 && (
                            <span className="text-[#2D6A4F]">
                              · {lawyerReplies} advocate{" "}
                              {lawyerReplies === 1 ? "reply" : "replies"}
                            </span>
                          )}
                        </Link>

                        {post.isNsfw && !isOp && (
                          <button
                            type="button"
                            onClick={() => toggleRevealNsfw(post.id)}
                            className="inline-flex items-center gap-1 text-[#9E2A2B] hover:text-[#15191F] font-medium cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" strokeWidth={1.5} />
                            {revealedNsfwIds.includes(post.id)
                              ? "Hide NSFW text"
                              : "Reveal NSFW text"}
                          </button>
                        )}

                        {isOp && (
                          <Link
                            href={`/forum/${post.id}?manage=1`}
                            className="inline-flex items-center gap-1 text-[#14243A] hover:text-[#9A742B] font-medium"
                          >
                            <SlidersHorizontal className="w-3.5 h-3.5" strokeWidth={1.5} />
                            Manage post
                          </Link>
                        )}

                        {!isOp && activeUser.role === "lawyer" && (
                          <button
                            type="button"
                            onClick={() =>
                              setDmTarget({
                                otherUserId: post.authorId,
                                postId: post.id,
                                defaultAnonymous: post.isAnonymous,
                              })
                            }
                            className="text-[#15191F] hover:text-[#9A742B] font-medium cursor-pointer"
                          >
                            DM OP
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* Direct Messages Inbox */
        <div className="space-y-4">
          {dmConversations.length === 0 ? (
            <div className="py-12 text-center text-[14px] text-[#7C8088]">
              No direct messages yet. Open any discussion and click DM on an
              advocate comment to start a private conversation.
            </div>
          ) : (
            <div className="divide-y divide-[#E5E2DA] border-t border-b border-[#E5E2DA]">
              {dmConversations.map((conv) => {
                const other = getProfile(conv.otherUserId);
                const otherMasked =
                  other?.role === "citizen" &&
                  conv.lastMessage.senderMaskedAsAnonymous;
                const displayName = otherMasked
                  ? "Anonymous OP"
                  : other?.fullName ?? "User";

                return (
                  <button
                    key={conv.otherUserId}
                    type="button"
                    onClick={() =>
                      setDmTarget({
                        otherUserId: conv.otherUserId,
                        postId: conv.lastMessage.postId,
                        defaultAnonymous:
                          conv.lastMessage.senderMaskedAsAnonymous,
                      })
                    }
                    className="w-full text-left py-4 px-2 -mx-2 rounded-lg hover:bg-[#EFEDE7]/50 flex items-start justify-between gap-4 transition-colors cursor-pointer"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[15px] font-medium text-[#15191F]">
                          {displayName}
                        </span>
                        {other?.role === "lawyer" && (
                          <span className="font-mono-meta text-[11px] text-[#7C8088]">
                            {other.barCouncilId}
                          </span>
                        )}
                        {conv.unreadCount > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-[#9A742B] text-white text-[10px] font-mono-meta">
                            {conv.unreadCount} new
                          </span>
                        )}
                      </div>
                      <p className="text-[13px] text-[#555961] truncate">
                        {conv.lastMessage.message}
                      </p>
                    </div>
                    <span className="font-mono-meta text-[11px] text-[#7C8088] shrink-0">
                      {formatDateTime(conv.lastMessage.createdAt)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Modal: New Case Post (with Flair + NSFW Tag) */}
      {composeOpen && (
        <div className="fixed inset-0 z-50 bg-[#15191F]/35 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="nyaya-pop bg-white rounded-xl border border-[#E5E2DA] nyaya-shadow-float max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="font-editorial text-[24px] font-normal text-[#15191F]">
                  Post to Legal Forum
                </h2>
                <p className="text-[13px] text-[#555961]">
                  You stay the OP and can manage, edit, or delete your post
                  anytime — even when posted anonymously.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setComposeOpen(false)}
                className="p-1 text-[#7C8088] cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            <form onSubmit={handlePublish} className="space-y-4">
              {/* Anonymous vs Normal Toggle */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsAnonymous(true)}
                  className={`p-3 rounded-lg border text-left cursor-pointer transition-colors ${
                    isAnonymous
                      ? "border-[#14243A] bg-[#14243A] text-white"
                      : "border-[#E5E2DA] bg-[#F7F6F2] text-[#15191F]"
                  }`}
                >
                  <div className="text-[13px] font-medium flex items-center gap-1.5">
                    <EyeOff className="w-3.5 h-3.5" strokeWidth={1.5} />
                    Post anonymously
                  </div>
                  <div
                    className={`text-[11px] mt-0.5 ${
                      isAnonymous ? "text-white/75" : "text-[#7C8088]"
                    }`}
                  >
                    Others see Anonymous; you remain OP
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setIsAnonymous(false)}
                  className={`p-3 rounded-lg border text-left cursor-pointer transition-colors ${
                    !isAnonymous
                      ? "border-[#14243A] bg-[#14243A] text-white"
                      : "border-[#E5E2DA] bg-[#F7F6F2] text-[#15191F]"
                  }`}
                >
                  <div className="text-[13px] font-medium flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5" strokeWidth={1.5} />
                    Post normally
                  </div>
                  <div
                    className={`text-[11px] mt-0.5 ${
                      !isAnonymous ? "text-white/75" : "text-[#7C8088]"
                    }`}
                  >
                    Shown as {activeUser.fullName}
                  </div>
                </button>
              </div>

              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Clear title, e.g. Employer delaying relieving letter after notice period"
                className="w-full h-10 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[14px]"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  value={postCat}
                  onChange={(e) => setPostCat(e.target.value)}
                  className="h-10 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[13px]"
                >
                  {FORUM_CATEGORIES.filter((c) => c !== "All").map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <input
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="City / jurisdiction"
                  className="h-10 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[13px]"
                />
              </div>

              {/* Post Flair Selector */}
              <div className="space-y-2">
                <label className="block text-[12px] font-medium text-[#15191F]">
                  Post flair
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {FORUM_FLAIRS.map((fl) => (
                    <button
                      key={fl}
                      type="button"
                      onClick={() => setFlair(fl)}
                      className={`h-7 px-2.5 rounded-full text-[11px] font-medium cursor-pointer transition-colors ${
                        flair === fl
                          ? "bg-[#14243A] text-white"
                          : "border border-[#E5E2DA] bg-[#F7F6F2] text-[#555961] hover:text-[#15191F]"
                      }`}
                    >
                      {fl}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setFlair("__custom__")}
                    className={`h-7 px-2.5 rounded-full text-[11px] font-medium cursor-pointer transition-colors ${
                      flair === "__custom__"
                        ? "bg-[#14243A] text-white"
                        : "border border-[#E5E2DA] bg-[#F7F6F2] text-[#555961] hover:text-[#15191F]"
                    }`}
                  >
                    + Custom flair
                  </button>
                </div>

                {flair === "__custom__" && (
                  <input
                    maxLength={28}
                    value={customFlair}
                    onChange={(e) => setCustomFlair(e.target.value)}
                    placeholder="Enter custom flair (max 28 characters)"
                    className="w-full h-9 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[13px]"
                  />
                )}
              </div>

              <textarea
                required
                rows={5}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Explain the timeline and question clearly. Avoid sharing Aadhaar, phone numbers, or exact addresses."
                className="w-full p-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[14px]"
              />

              {/* NSFW Warning Toggle */}
              <label className="flex items-start gap-2.5 rounded-lg border border-[#E5E2DA] bg-[#FBF0F0]/50 p-3 text-[13px] text-[#15191F] cursor-pointer">
                <input
                  type="checkbox"
                  checked={isNsfw}
                  onChange={(e) => setIsNsfw(e.target.checked)}
                  className="mt-1 accent-[#9E2A2B]"
                />
                <div className="space-y-0.5">
                  <div className="font-medium text-[#9E2A2B] inline-flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5" strokeWidth={1.6} />
                    Mark post as NSFW / Sensitive content
                  </div>
                  <div className="text-[11px] text-[#555961]">
                    Applies an NSFW tag and hides body text behind a click-to-reveal
                    warning in the forum feed.
                  </div>
                </div>
              </label>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setComposeOpen(false)}
                  className="h-9 px-3.5 rounded-md border border-[#E5E2DA] text-[13px] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="nyaya-interactive h-9 px-4 rounded-md bg-[#14243A] text-white text-[13px] font-medium cursor-pointer"
                >
                  Publish post
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ForumDmDrawer
        open={Boolean(dmTarget)}
        onClose={() => setDmTarget(null)}
        otherUserId={dmTarget?.otherUserId ?? null}
        postId={dmTarget?.postId ?? null}
        defaultAnonymous={dmTarget?.defaultAnonymous ?? false}
      />
    </div>
  );
}
