"use client";

import React, { use, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUp,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  MessageSquare,
  Pencil,
  Send,
  ShieldCheck,
  Tag,
  Trash2,
  Unlock,
  User,
} from "lucide-react";
import { useNyaya } from "@/lib/nyaya-context";
import { formatDateTime } from "@/lib/format";
import { ForumDmDrawer } from "@/components/forum/ForumDmDrawer";
import { FORUM_FLAIRS } from "@/app/forum/page";
import type { ForumComment } from "@/types/nyaya";

export default function ForumThreadPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const searchParams = useSearchParams();

  const {
    state,
    activeUser,
    getProfile,
    toggleForumPostHelpful,
    updateForumPost,
    deleteForumPost,
    addForumComment,
    deleteForumComment,
    toggleForumCommentHelpful,
  } = useNyaya();

  const post = state.forumPosts.find((p) => p.id === id);

  const [commentText, setCommentText] = useState("");
  const [replyingToId, setReplyingToId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [nsfwRevealed, setNsfwRevealed] = useState(false);

  const [manageOpen, setManageOpen] = useState(
    () => searchParams.get("manage") === "1"
  );
  const [confirmDelete, setConfirmDelete] = useState(false);

  // OP Editor draft state
  const [editTitle, setEditTitle] = useState(post?.title ?? "");
  const [editBody, setEditBody] = useState(post?.body ?? "");
  const [editCity, setEditCity] = useState(post?.jurisdictionCity ?? "");
  const [editFlair, setEditFlair] = useState(post?.flair ?? "Seeking Guidance");
  const [editIsNsfw, setEditIsNsfw] = useState(Boolean(post?.isNsfw));
  const [editIsAnon, setEditIsAnon] = useState(Boolean(post?.isAnonymous));

  const [dmTarget, setDmTarget] = useState<{
    otherUserId: string;
    defaultAnonymous: boolean;
  } | null>(null);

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
  const hideNsfwBody = Boolean(post.isNsfw) && !isUserOp && !nsfwRevealed;

  const allComments = state.forumComments
    .filter((c) => c.postId === post.id)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  const rootComments = allComments.filter((c) => !c.parentCommentId);
  const childrenOf = (parentId: string) =>
    allComments.filter((c) => c.parentCommentId === parentId);

  const openEditor = () => {
    setEditTitle(post.title);
    setEditBody(post.body);
    setEditCity(post.jurisdictionCity);
    setEditFlair(post.flair ?? "Seeking Guidance");
    setEditIsNsfw(Boolean(post.isNsfw));
    setEditIsAnon(post.isAnonymous);
    setManageOpen(true);
  };

  const handleSaveOpEdit = (e: React.FormEvent) => {
    e.preventDefault();
    updateForumPost(post.id, {
      title: editTitle,
      body: editBody,
      jurisdictionCity: editCity,
      flair: editFlair,
      isNsfw: editIsNsfw,
      isAnonymous: editIsAnon,
    });
    setManageOpen(false);
  };

  const handleDeletePost = () => {
    const res = deleteForumPost(post.id);
    if (res.ok) {
      router.push("/forum");
    }
  };

  const handleTopComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim() || post.isLocked) return;
    addForumComment(post.id, commentText, null);
    setCommentText("");
  };

  const handleReplySubmit = (e: React.FormEvent, parentId: string) => {
    e.preventDefault();
    if (!replyText.trim() || post.isLocked) return;
    addForumComment(post.id, replyText, parentId);
    setReplyText("");
    setReplyingToId(null);
  };

  const renderComment = (comment: ForumComment, depth = 0) => {
    const commenter = getProfile(comment.authorId);
    const isCommentOp = comment.authorId === post.authorId;
    const isMyComment = comment.authorId === activeUser.id;
    const isLawyer = commenter?.role === "lawyer";
    const voted = comment.helpfulVoterIds.includes(activeUser.id);
    const replies = childrenOf(comment.id);
    const canDm = comment.authorId !== activeUser.id && (isLawyer || isCommentOp);
    const canDeleteComment = isMyComment || isUserOp;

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
                  ? isMyComment
                    ? `Anonymous Citizen · You (${commenter?.fullName})`
                    : "Anonymous Citizen"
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

            {!post.isLocked && (
              <button
                type="button"
                onClick={() =>
                  setReplyingToId(
                    replyingToId === comment.id ? null : comment.id
                  )
                }
                className="inline-flex items-center gap-1 hover:text-[#15191F] cursor-pointer"
              >
                <MessageSquare className="w-3.5 h-3.5" strokeWidth={1.5} />
                Reply
              </button>
            )}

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

            {canDeleteComment && (
              <button
                type="button"
                onClick={() => deleteForumComment(comment.id)}
                className="inline-flex items-center gap-1 text-[#9E2A2B]/80 hover:text-[#9E2A2B] cursor-pointer"
              >
                <Trash2 className="w-3 h-3" strokeWidth={1.5} />
                Delete
              </button>
            )}
          </div>

          {/* Inline Reply Box */}
          {replyingToId === comment.id && !post.isLocked && (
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
                    ? `Reply as OP (${postAuthor?.fullName} — hidden as Anonymous Citizen)...`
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
                  <span>Anonymous Citizen</span>
                  {isUserOp && (
                    <span className="text-[#9A742B] font-normal">
                      · Posted by you ({postAuthor?.fullName})
                    </span>
                  )}
                </>
              ) : (
                <>
                  <User className="w-3.5 h-3.5" strokeWidth={1.5} />
                  <span>{postAuthor?.fullName ?? "Citizen"}</span>
                </>
              )}
            </span>

            {isUserOp && (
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

            <span>·</span>
            <span className="text-[#9A742B]">{post.category}</span>
            <span>·</span>
            <span>{post.jurisdictionCity}</span>
          </div>

          <span className="font-mono-meta">
            {formatDateTime(post.createdAt)}
            {post.editedAt ? " (edited)" : ""}
          </span>
        </div>

        <h1 className="font-editorial text-[28px] sm:text-[32px] leading-snug font-normal text-[#15191F]">
          {post.title}
        </h1>

        {hideNsfwBody ? (
          <div className="rounded-lg border border-[#9E2A2B]/30 bg-[#FBF0F0]/60 p-5 space-y-3">
            <div className="flex items-center gap-2 text-[13px] font-medium text-[#9E2A2B]">
              <AlertTriangle className="w-4 h-4" strokeWidth={1.6} />
              This post is tagged NSFW / sensitive content
            </div>
            <p className="text-[13px] text-[#555961]">
              The original poster marked this discussion as containing sensitive
              or graphic legal details.
            </p>
            <button
              type="button"
              onClick={() => setNsfwRevealed(true)}
              className="h-8 px-3 rounded-md bg-white border border-[#9E2A2B]/30 text-[12px] font-medium text-[#9E2A2B] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" strokeWidth={1.5} />
              Show content
            </button>
          </div>
        ) : (
          <p className="text-[15px] leading-[1.7] text-[#15191F] whitespace-pre-wrap">
            {post.body}
          </p>
        )}

        {/* OP Post Management Controls (strictly visible to the OP / poster) */}
        {isUserOp && (
          <div className="rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-[12px] font-medium text-[#15191F]">
                Original Poster (OP) controls
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    manageOpen ? setManageOpen(false) : openEditor()
                  }
                  className="h-8 px-3 rounded-md border border-[#E5E2DA] bg-white hover:bg-[#EFEDE7] text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Pencil className="w-3 h-3" strokeWidth={1.5} />
                  {manageOpen ? "Close editor" : "Edit post & flair"}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    updateForumPost(post.id, {
                      isResolved: !post.isResolved,
                      flair: !post.isResolved ? "Resolved" : "Seeking Guidance",
                    })
                  }
                  className="h-8 px-3 rounded-md border border-[#E5E2DA] bg-white hover:bg-[#EFEDE7] text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-3 h-3 text-[#2D6A4F]" strokeWidth={1.5} />
                  {post.isResolved ? "Reopen" : "Mark resolved"}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    updateForumPost(post.id, { isLocked: !post.isLocked })
                  }
                  className="h-8 px-3 rounded-md border border-[#E5E2DA] bg-white hover:bg-[#EFEDE7] text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {post.isLocked ? (
                    <>
                      <Unlock className="w-3 h-3" strokeWidth={1.5} />
                      Unlock replies
                    </>
                  ) : (
                    <>
                      <Lock className="w-3 h-3" strokeWidth={1.5} />
                      Lock replies
                    </>
                  )}
                </button>

                {!confirmDelete ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="h-8 px-3 rounded-md border border-[#9E2A2B]/30 bg-[#FBF0F0] text-[#9E2A2B] text-[12px] font-medium inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" strokeWidth={1.5} />
                    Delete post
                  </button>
                ) : (
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleDeletePost}
                      className="h-8 px-3 rounded-md bg-[#9E2A2B] text-white text-[12px] font-medium cursor-pointer"
                    >
                      Confirm delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="h-8 px-2.5 text-[12px] text-[#555961] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            </div>

            {manageOpen && (
              <form
                onSubmit={handleSaveOpEdit}
                className="pt-3 border-t border-[#E5E2DA] space-y-3"
              >
                <input
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full h-9 px-3 rounded-md border border-[#E5E2DA] bg-white text-[13px] font-medium"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    required
                    value={editCity}
                    onChange={(e) => setEditCity(e.target.value)}
                    placeholder="City / jurisdiction"
                    className="h-9 px-3 rounded-md border border-[#E5E2DA] bg-white text-[13px]"
                  />
                  <select
                    value={editFlair}
                    onChange={(e) => setEditFlair(e.target.value)}
                    className="h-9 px-3 rounded-md border border-[#E5E2DA] bg-white text-[13px]"
                  >
                    <option value="">No flair</option>
                    {FORUM_FLAIRS.map((fl) => (
                      <option key={fl} value={fl}>
                        {fl}
                      </option>
                    ))}
                  </select>
                </div>
                <textarea
                  required
                  rows={4}
                  value={editBody}
                  onChange={(e) => setEditBody(e.target.value)}
                  className="w-full p-3 rounded-md border border-[#E5E2DA] bg-white text-[13px]"
                />
                <div className="flex flex-wrap items-center gap-5 text-[12px]">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editIsAnon}
                      onChange={(e) => setEditIsAnon(e.target.checked)}
                      className="accent-[#14243A]"
                    />
                    Post anonymously (hide my name publicly)
                  </label>
                  <label className="inline-flex items-center gap-2 text-[#9E2A2B] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editIsNsfw}
                      onChange={(e) => setEditIsNsfw(e.target.checked)}
                      className="accent-[#9E2A2B]"
                    />
                    NSFW / Sensitive tag
                  </label>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setManageOpen(false)}
                    className="h-8 px-3 rounded-md border border-[#E5E2DA] bg-white text-[12px] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="h-8 px-3.5 rounded-md bg-[#14243A] text-white text-[12px] font-medium cursor-pointer"
                  >
                    Save changes
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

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
      {post.isLocked ? (
        <div className="rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] px-4 py-3 text-[13px] text-[#555961] flex items-center gap-2">
          <Lock className="w-4 h-4 text-[#7C8088]" strokeWidth={1.5} />
          The original poster has locked new comments on this thread.
        </div>
      ) : (
        <form onSubmit={handleTopComment} className="space-y-3">
          <div className="flex items-center justify-between text-[13px]">
            <span className="font-medium text-[#15191F]">
              {isUserOp && post.isAnonymous
                ? `Add a comment as OP (${postAuthor?.fullName} — hidden as Anonymous Citizen)`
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
              className="nyaya-interactive h-9 px-4 rounded-md bg-[#14243A] text-white text-[13px] font-medium inline-flex items-center gap-1.5 hover:bg-[#1E3352] cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" strokeWidth={1.5} />
              Post comment
            </button>
          </div>
        </form>
      )}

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
