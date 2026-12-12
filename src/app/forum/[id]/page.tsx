"use client";

import React, { use, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowUp,
  EyeOff,
  Mail,
  MessageSquare,
  Send,
  ShieldCheck,
  User,
} from "lucide-react";
import { useNyaya } from "@/lib/nyaya-context";
import { formatDateTime } from "@/lib/format";
import { ForumDmDrawer } from "@/components/forum/ForumDmDrawer";
import type { ForumComment } from "@/types/nyaya";

export default function ForumThreadPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const {
    state,
    activeUser,
    getProfile,
    toggleForumPostHelpful,
    addForumComment,
    toggleForumCommentHelpful,
  } = useNyaya();

  const [commentText, setCommentText] = useState("");
  const [replyingToId, setReplyingToId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [dmTarget, setDmTarget] = useState<{
    otherUserId: string;
    defaultAnonymous: boolean;
  } | null>(null);

  const post = state.forumPosts.find((p) => p.id === id);

  if (!post) {
    return (
      <div className="max-w-xl mx-auto my-12 space-y-3">
        <h1 className="font-editorial text-[26px] font-normal text-[#15191F]">
          Discussion not found
        </h1>
        <Link
          href="/forum"
          className="text-[13px] text-[#555961] hover:text-[#15191F] inline-flex items-center gap-1"
        >
          <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
          Back to Forum
        </Link>
      </div>
    );
  }

  const postAuthor = getProfile(post.authorId);
  const isUserOp = post.authorId === activeUser.id;
  const votedPost = post.helpfulVoterIds.includes(activeUser.id);

  const allComments = state.forumComments
    .filter((c) => c.postId === post.id)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  const rootComments = allComments.filter((c) => !c.parentCommentId);
  const childrenOf = (parentId: string) =>
    allComments.filter((c) => c.parentCommentId === parentId);

  const handleTopComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    addForumComment(post.id, commentText, null);
    setCommentText("");
  };

  const handleReplySubmit = (e: React.FormEvent, parentId: string) => {
    e.preventDefault();
    if (!replyText.trim()) return;
    addForumComment(post.id, replyText, parentId);
    setReplyText("");
    setReplyingToId(null);
  };

  const renderComment = (comment: ForumComment, depth = 0) => {
    const commenter = getProfile(comment.authorId);
    const isCommentOp = comment.authorId === post.authorId;
    const isLawyer = commenter?.role === "lawyer";
    const voted = comment.helpfulVoterIds.includes(activeUser.id);
    const replies = childrenOf(comment.id);
    const canDm = comment.authorId !== activeUser.id && (isLawyer || isCommentOp);

    return (
      <div
        key={comment.id}
        className={
          depth > 0 ? "mt-4 pl-4 border-l border-[#E5E2DA]" : "py-4"
        }
      >
        <div className="space-y-2">
          {/* Comment Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-medium text-[#15191F]">
                {comment.isAnonymousOp
                  ? "Anonymous Citizen"
                  : commenter?.fullName ?? "User"}
              </span>

              {isCommentOp && (
                <span className="px-1.5 py-0.5 rounded bg-[#14243A] text-white text-[10px] font-mono-meta">
                  OP
                </span>
              )}

              {isLawyer && (
                <span className="inline-flex items-center gap-1 text-[#2D6A4F] font-medium">
                  <ShieldCheck className="w-3.5 h-3.5" strokeWidth={1.5} />
                  Advocate ·{" "}
                  <span className="font-mono-meta text-[#7C8088]">
                    {commenter?.barCouncilId}
                  </span>
                </span>
              )}
            </div>

            <span className="font-mono-meta text-[#7C8088]">
              {formatDateTime(comment.createdAt)}
            </span>
          </div>

          {/* Comment Body */}
          <p className="text-[14px] text-[#15191F] leading-relaxed whitespace-pre-wrap">
            {comment.body}
          </p>

          {/* Comment Actions */}
          <div className="flex flex-wrap items-center gap-4 text-[12px] text-[#7C8088]">
            <button
              type="button"
              onClick={() => toggleForumCommentHelpful(comment.id)}
              className={`inline-flex items-center gap-1 cursor-pointer ${
                voted ? "text-[#15191F] font-medium" : "hover:text-[#15191F]"
              }`}
            >
              <ArrowUp className="w-3.5 h-3.5" strokeWidth={1.6} />
              Helpful ({comment.helpfulVoterIds.length})
            </button>

            <button
              type="button"
              onClick={() =>
                setReplyingToId(replyingToId === comment.id ? null : comment.id)
              }
              className="inline-flex items-center gap-1 hover:text-[#15191F] cursor-pointer"
            >
              <MessageSquare className="w-3.5 h-3.5" strokeWidth={1.5} />
              Reply
            </button>

            {canDm && (
              <button
                type="button"
                onClick={() =>
                  setDmTarget({
                    otherUserId: comment.authorId,
                    defaultAnonymous: isUserOp && post.isAnonymous,
                  })
                }
                className="inline-flex items-center gap-1 text-[#9A742B] hover:text-[#15191F] font-medium cursor-pointer"
              >
                <Mail className="w-3.5 h-3.5" strokeWidth={1.5} />
                {isLawyer ? "DM Advocate" : "DM OP"}
              </button>
            )}
          </div>

          {/* Inline Reply Box */}
          {replyingToId === comment.id && (
            <form
              onSubmit={(e) => handleReplySubmit(e, comment.id)}
              className="pt-2 space-y-2"
            >
              <textarea
                rows={2}
                autoFocus
                required
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder={
                  isUserOp && post.isAnonymous
                    ? "Reply as OP (Anonymous Citizen)..."
                    : `Reply as ${activeUser.fullName}...`
                }
                className="w-full p-2.5 rounded-lg border border-[#E5E2DA] bg-white text-[13px]"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReplyingToId(null)}
                  className="h-8 px-3 rounded-md text-[12px] text-[#7C8088] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-8 px-3.5 rounded-md bg-[#14243A] text-white text-[12px] font-medium cursor-pointer"
                >
                  Post reply
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Nested Replies */}
        {replies.length > 0 && (
          <div className="space-y-2">
            {replies.map((child) => renderComment(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="max-w-3xl mx-auto space-y-8 nyaya-enter">
      <Link
        href="/forum"
        className="inline-flex items-center gap-1.5 text-[13px] text-[#555961] hover:text-[#15191F]"
      >
        <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
        All forum discussions
      </Link>

      {/* Main Post Folio */}
      <article className="nyaya-surface rounded-xl p-6 sm:p-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#7C8088] border-b border-[#E5E2DA] pb-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 font-medium text-[#15191F]">
              {post.isAnonymous ? (
                <>
                  <EyeOff className="w-3.5 h-3.5 text-[#9A742B]" strokeWidth={1.5} />
                  Anonymous Citizen
                </>
              ) : (
                <>
                  <User className="w-3.5 h-3.5" strokeWidth={1.5} />
                  {postAuthor?.fullName ?? "Citizen"}
                </>
              )}
            </span>
            <span>·</span>
            <span className="text-[#9A742B]">{post.category}</span>
            <span>·</span>
            <span>{post.jurisdictionCity}</span>
          </div>
          <span className="font-mono-meta">
            {formatDateTime(post.createdAt)}
          </span>
        </div>

        <h1 className="font-editorial text-[28px] sm:text-[32px] leading-snug font-normal text-[#15191F]">
          {post.title}
        </h1>

        <p className="text-[15px] leading-[1.7] text-[#15191F] whitespace-pre-wrap">
          {post.body}
        </p>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#E5E2DA]">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => toggleForumPostHelpful(post.id)}
              className={`h-8 px-3 rounded-md border text-[13px] inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                votedPost
                  ? "border-[#14243A] bg-[#14243A] text-white"
                  : "border-[#E5E2DA] bg-[#F7F6F2] text-[#15191F]"
              }`}
            >
              <ArrowUp className="w-3.5 h-3.5" strokeWidth={1.6} />
              Helpful ({post.helpfulVoterIds.length})
            </button>

            <span className="text-[13px] text-[#7C8088]">
              {allComments.length} comment{allComments.length === 1 ? "" : "s"}
            </span>
          </div>

          {!isUserOp && activeUser.role === "lawyer" && (
            <button
              type="button"
              onClick={() =>
                setDmTarget({
                  otherUserId: post.authorId,
                  defaultAnonymous: post.isAnonymous,
                })
              }
              className="h-8 px-3 rounded-md border border-[#E5E2DA] bg-white hover:bg-[#F7F6F2] text-[13px] font-medium text-[#15191F] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Mail className="w-3.5 h-3.5 text-[#9A742B]" strokeWidth={1.5} />
              DM OP
            </button>
          )}
        </div>
      </article>

      {/* Comment Composer */}
      <form onSubmit={handleTopComment} className="space-y-3">
        <div className="flex items-center justify-between text-[13px]">
          <span className="font-medium text-[#15191F]">
            {isUserOp && post.isAnonymous
              ? "Add a comment as OP (Anonymous Citizen)"
              : `Comment as ${activeUser.fullName}${
                  activeUser.role === "lawyer" ? " (Verified Advocate)" : ""
                }`}
          </span>
          <span className="text-[12px] text-[#7C8088]">
            General procedural context only — not formal legal advice
          </span>
        </div>

        <textarea
          required
          rows={3}
          value={commentText}
          onChange={(e) => setCommentText(e.target.value)}
          placeholder={
            activeUser.role === "lawyer"
              ? "Share statutory context, forum guidance, or clarifying questions..."
              : "Add follow-up facts or respond to advocate comments..."
          }
          className="w-full p-3.5 rounded-xl border border-[#E5E2DA] bg-white text-[14px]"
        />

        <div className="flex justify-end">
          <button
            type="submit"
            className="h-9 px-4 rounded-md bg-[#14243A] text-white text-[13px] font-medium inline-flex items-center gap-1.5 hover:bg-[#1E3352] cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" strokeWidth={1.5} />
            Post comment
          </button>
        </div>
      </form>

      {/* Threaded Comments */}
      <section className="space-y-2">
        <h2 className="text-[13px] text-[#7C8088] border-b border-[#E5E2DA] pb-2">
          Thread ({allComments.length})
        </h2>

        {rootComments.length === 0 ? (
          <p className="py-8 text-center text-[14px] text-[#7C8088]">
            No comments yet. Advocates or the OP can start the discussion above.
          </p>
        ) : (
          <div className="divide-y divide-[#E5E2DA]">
            {rootComments.map((c) => renderComment(c, 0))}
          </div>
        )}
      </section>

      <ForumDmDrawer
        open={Boolean(dmTarget)}
        onClose={() => setDmTarget(null)}
        otherUserId={dmTarget?.otherUserId ?? null}
        postId={post.id}
        defaultAnonymous={dmTarget?.defaultAnonymous ?? false}
      />
    </div>
  );
}
