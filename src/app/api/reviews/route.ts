import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getAuthenticatedDbUser } from "@/lib/server/auth";

function parseRating(v: unknown): number | null {
  const n = typeof v === "number" ? v : Number.parseInt(String(v ?? ""), 10);
  if (!Number.isInteger(n) || n < 1 || n > 5) return null;
  return n;
}

async function isAuthorizedModerator(
  pool: NonNullable<Awaited<ReturnType<typeof getAuthenticatedDbUser>>["pool"]>,
  session: Awaited<ReturnType<typeof getAuthenticatedDbUser>>["session"]
): Promise<boolean> {
  if (!session || session.kind !== "admin") return false;
  const res = await pool.query(
    `select is_main_admin, permissions, is_active from staff_access_grants where id = $1`,
    [session.id]
  );
  const row = res.rows[0];
  if (!row || !row.is_active) return false;
  const perms = (row.permissions ?? []) as string[];
  return (
    Boolean(row.is_main_admin) ||
    perms.includes("forum_moderation") ||
    perms.includes("case_oversight")
  );
}

export async function GET(request: Request) {
  const { pool, session, user } = await getAuthenticatedDbUser();
  if (!pool) {
    return NextResponse.json(
      { ok: false, error: "Database not configured (`DATABASE_URL`)." },
      { status: 503 }
    );
  }

  const { searchParams } = new URL(request.url);
  const moderationMode = searchParams.get("moderation") === "1";
  const caseLinkId = (searchParams.get("caseLinkId") ?? "").trim();
  const lawyerId = (searchParams.get("lawyerId") ?? "").trim();

  // 1. Admin Moderation Queue
  if (moderationMode) {
    if (!(await isAuthorizedModerator(pool, session))) {
      return NextResponse.json(
        { ok: false, error: "Moderator authorization required." },
        { status: 403 }
      );
    }

    const repRes = await pool.query(
      `select r.report_id, r.review_id, r.reason, r.status as report_status,
              r.moderator_note, r.created_at as report_created_at, r.reviewed_at,
              lr.overall_rating, lr.communication_rating, lr.professionalism_rating,
              lr.responsiveness_rating, lr.fee_transparency_rating,
              lr.review_text, lr.moderation_status, lr.created_at as review_created_at,
              lu.full_name as lawyer_name, lu.unique_code as lawyer_code,
              ru.full_name as reporter_name, ru.role as reporter_role
       from lawyer_review_reports r
       join lawyer_reviews lr on lr.review_id = r.review_id
       join registered_users lu on lu.id = lr.lawyer_id
       join registered_users ru on ru.id = r.reporter_user_id
       order by case when r.status = 'open' then 0 else 1 end, r.created_at desc`
    );

    return NextResponse.json({
      ok: true,
      reports: repRes.rows.map((r) => ({
        reportId: r.report_id,
        reviewId: r.review_id,
        reason: r.reason,
        reportStatus: r.report_status,
        moderatorNote: r.moderator_note ?? "",
        reportCreatedAt: new Date(r.report_created_at).toISOString(),
        reviewedAt: r.reviewed_at ? new Date(r.reviewed_at).toISOString() : null,
        overallRating: Number(r.overall_rating),
        reviewText: r.review_text ?? "",
        moderationStatus: r.moderation_status,
        lawyerName: r.lawyer_name,
        lawyerCode: r.lawyer_code,
        reporterName: r.reporter_name,
        reporterRole: r.reporter_role,
      })),
    });
  }

  // 2. Single CaseLink Eligibility & Existing Review Lookup (Citizen Workspace)
  if (caseLinkId) {
    if (!user) {
      return NextResponse.json(
        { ok: false, error: "Authentication required." },
        { status: 401 }
      );
    }
    const cwRes = await pool.query(
      `select cw.id, cw.lawyer_id, lu.full_name as lawyer_name
       from case_workspaces cw
       join case_participants cp on cp.case_id = cw.id
       join registered_users lu on lu.id = cw.lawyer_id
       where cw.id = $1
         and cw.citizen_id = $2
         and cp.user_id = $2
         and cp.role = 'citizen'
         and cp.consent_status = 'granted'
         and cp.access_level <> 'revoked'`,
      [caseLinkId, user.id]
    );
    if (cwRes.rows.length === 0) {
      return NextResponse.json({
        ok: true,
        eligible: false,
        reason:
          "Only the authorised citizen participant of an established CaseLink may rate this advocate.",
      });
    }

    const revRes = await pool.query(
      `select review_id, overall_rating, communication_rating, professionalism_rating,
              responsiveness_rating, fee_transparency_rating, review_text,
              show_client_name, edited_at, created_at, updated_at
       from lawyer_reviews
       where case_link_id = $1 and client_id = $2`,
      [caseLinkId, user.id]
    );

    const existing = revRes.rows[0]
      ? {
          reviewId: revRes.rows[0].review_id,
          caseLinkId,
          overallRating: Number(revRes.rows[0].overall_rating),
          communicationRating: Number(revRes.rows[0].communication_rating),
          professionalismRating: Number(revRes.rows[0].professionalism_rating),
          responsivenessRating: Number(revRes.rows[0].responsiveness_rating),
          feeTransparencyRating: Number(revRes.rows[0].fee_transparency_rating),
          reviewText: revRes.rows[0].review_text ?? "",
          showClientName: Boolean(revRes.rows[0].show_client_name),
          isEdited: Boolean(revRes.rows[0].edited_at),
          createdAt: new Date(revRes.rows[0].created_at).toISOString(),
          updatedAt: new Date(revRes.rows[0].updated_at).toISOString(),
        }
      : null;

    return NextResponse.json({
      ok: true,
      eligible: user.role === "citizen",
      lawyerId: cwRes.rows[0].lawyer_id,
      lawyerName: cwRes.rows[0].lawyer_name,
      existingReview: existing,
    });
  }

  // 3. Public Advocate Profile Ratings & Citizen Eligibility Check
  if (!lawyerId) {
    return NextResponse.json(
      { ok: false, error: "lawyerId or caseLinkId parameter is required." },
      { status: 400 }
    );
  }

  const reviewsRes = await pool.query(
    `select lr.review_id, lr.lawyer_id, lr.overall_rating, lr.communication_rating,
            lr.professionalism_rating, lr.responsiveness_rating, lr.fee_transparency_rating,
            lr.review_text, lr.show_client_name, lr.moderation_status,
            lr.edited_at, lr.created_at, lr.updated_at,
            cu.full_name as client_full_name
     from lawyer_reviews lr
     join registered_users cu on cu.id = lr.client_id
     where lr.lawyer_id = $1
       and lr.moderation_status <> 'hidden_by_admin'
     order by lr.created_at desc`,
    [lawyerId]
  );

  // Privacy guard: NEVER expose case_link_id, case_reference, case_description, or client_id publicly!
  const publicReviews = reviewsRes.rows.map((r) => ({
    reviewId: r.review_id,
    lawyerId: r.lawyer_id,
    overallRating: Number(r.overall_rating),
    communicationRating: Number(r.communication_rating),
    professionalismRating: Number(r.professionalism_rating),
    responsivenessRating: Number(r.responsiveness_rating),
    feeTransparencyRating: Number(r.fee_transparency_rating),
    reviewText: r.review_text ?? "",
    displayAuthor: r.show_client_name ? r.client_full_name : "Verified NYAY Client",
    isVerifiedCaseLink: true,
    isEdited: Boolean(r.edited_at),
    editedAt: r.edited_at ? new Date(r.edited_at).toISOString() : null,
    createdAt: new Date(r.created_at).toISOString(),
    moderationStatus: r.moderation_status,
  }));

  const count = publicReviews.length;
  const avg = (picker: (r: (typeof publicReviews)[number]) => number) =>
    count > 0
      ? Number(
          (publicReviews.reduce((acc, item) => acc + picker(item), 0) / count).toFixed(2)
        )
      : null;

  let canRate = false;
  let eligibilityMessage =
    "Only clients who have an established CaseLink with this advocate can submit a verified review.";
  let eligibleCaseLinkId: string | null = null;
  let myExistingReview: {
    reviewId: string;
    caseLinkId: string;
    overallRating: number;
    communicationRating: number;
    professionalismRating: number;
    responsivenessRating: number;
    feeTransparencyRating: number;
    reviewText: string;
    showClientName: boolean;
    isEdited: boolean;
  } | null = null;

  if (user) {
    if (user.id === lawyerId || user.role === "lawyer") {
      canRate = false;
      eligibilityMessage =
        "Advocate accounts cannot submit or modify client ratings.";
    } else if (user.role === "citizen") {
      const linkRes = await pool.query(
        `select cw.id,
                lr.review_id, lr.overall_rating, lr.communication_rating,
                lr.professionalism_rating, lr.responsiveness_rating,
                lr.fee_transparency_rating, lr.review_text,
                lr.show_client_name, lr.edited_at
         from case_workspaces cw
         join case_participants cp on cp.case_id = cw.id
         left join lawyer_reviews lr on lr.case_link_id = cw.id and lr.client_id = $1
         where cw.citizen_id = $1
           and cw.lawyer_id = $2
           and cp.user_id = $1
           and cp.role = 'citizen'
           and cp.consent_status = 'granted'
           and cp.access_level <> 'revoked'
         order by case when lr.review_id is null then 0 else 1 end, cw.created_at desc`,
        [user.id, lawyerId]
      );

      if (linkRes.rows.length > 0) {
        canRate = true;
        const firstUnreviewed = linkRes.rows.find((row) => !row.review_id);
        const target = firstUnreviewed ?? linkRes.rows[0];
        eligibleCaseLinkId = target.id;

        if (target.review_id) {
          eligibilityMessage =
            "You have already submitted your Verified Client Review for this CaseLink. You can edit your existing review below.";
          myExistingReview = {
            reviewId: target.review_id,
            caseLinkId: target.id,
            overallRating: Number(target.overall_rating),
            communicationRating: Number(target.communication_rating),
            professionalismRating: Number(target.professionalism_rating),
            responsivenessRating: Number(target.responsiveness_rating),
            feeTransparencyRating: Number(target.fee_transparency_rating),
            reviewText: target.review_text ?? "",
            showClientName: Boolean(target.show_client_name),
            isEdited: Boolean(target.edited_at),
          };
        } else {
          eligibilityMessage =
            "You have an established CaseLink with this advocate and are eligible to submit one Verified Client Review.";
        }
      }
    }
  }

  return NextResponse.json({
    ok: true,
    summary: {
      averageOverall: avg((r) => r.overallRating),
      totalReviews: count,
      breakdown: {
        communication: avg((r) => r.communicationRating),
        professionalism: avg((r) => r.professionalismRating),
        responsiveness: avg((r) => r.responsivenessRating),
        feeTransparency: avg((r) => r.feeTransparencyRating),
      },
    },
    reviews: publicReviews,
    eligibility: {
      isAuthenticated: Boolean(user),
      canRate,
      eligibleCaseLinkId,
      myExistingReview,
      message: eligibilityMessage,
    },
  });
}

export async function POST(request: Request) {
  const { pool, user } = await getAuthenticatedDbUser();
  if (!pool) {
    return NextResponse.json(
      { ok: false, error: "Database not configured (`DATABASE_URL`)." },
      { status: 503 }
    );
  }
  if (!user) {
    return NextResponse.json(
      { ok: false, error: "Authentication required." },
      { status: 401 }
    );
  }

  try {
    const body = (await request.json()) as {
      action?: "report";
      reviewId?: string;
      reason?: string;
      caseLinkId?: string;
      overallRating?: unknown;
      communicationRating?: unknown;
      professionalismRating?: unknown;
      responsivenessRating?: unknown;
      feeTransparencyRating?: unknown;
      reviewText?: string;
      showClientName?: boolean;
    };

    // Report abusive / fraudulent review for Admin moderation
    if (body.action === "report") {
      const reviewId = (body.reviewId ?? "").trim();
      const reason = (body.reason ?? "").trim();
      if (!reviewId || reason.length < 8) {
        return NextResponse.json(
          {
            ok: false,
            error: "Provide a clear reason (at least 8 characters) to report a review.",
          },
          { status: 400 }
        );
      }

      const revExists = await pool.query(
        `select review_id, moderation_status from lawyer_reviews where review_id = $1`,
        [reviewId]
      );
      if (revExists.rows.length === 0) {
        return NextResponse.json(
          { ok: false, error: "Review not found." },
          { status: 404 }
        );
      }

      const reportId = `rep_${crypto.randomUUID().slice(0, 12)}`;
      await pool.query(
        `insert into lawyer_review_reports (report_id, review_id, reporter_user_id, reason)
         values ($1, $2, $3, $4)`,
        [reportId, reviewId, user.id, reason.slice(0, 800)]
      );

      // Mark reported for moderator attention WITHOUT hiding negative reviews automatically
      if (revExists.rows[0].moderation_status === "published") {
        await pool.query(
          `update lawyer_reviews set moderation_status = 'reported' where review_id = $1`,
          [reviewId]
        );
      }

      return NextResponse.json({ ok: true, reportId });
    }

    // Create a Verified Client Review — strictly requires an established CaseLink client
    if (user.role !== "citizen") {
      return NextResponse.json(
        {
          ok: false,
          error: "Only authorised citizen clients can submit advocate ratings.",
        },
        { status: 403 }
      );
    }

    const caseLinkId = (body.caseLinkId ?? "").trim();
    if (!caseLinkId) {
      return NextResponse.json(
        {
          ok: false,
          error: "An established CaseLink workspace ID is required to rate an advocate.",
        },
        { status: 400 }
      );
    }

    const overallRating = parseRating(body.overallRating);
    const communicationRating = parseRating(body.communicationRating);
    const professionalismRating = parseRating(body.professionalismRating);
    const responsivenessRating = parseRating(body.responsivenessRating);
    const feeTransparencyRating = parseRating(body.feeTransparencyRating);

    if (
      !overallRating ||
      !communicationRating ||
      !professionalismRating ||
      !responsivenessRating ||
      !feeTransparencyRating
    ) {
      return NextResponse.json(
        { ok: false, error: "All 5 rating metrics must be integers from 1 to 5." },
        { status: 400 }
      );
    }

    // Verify established CaseLink ownership on server (never trust client-supplied lawyerId)
    const linkRes = await pool.query(
      `select cw.id, cw.lawyer_id
       from case_workspaces cw
       join case_participants cp on cp.case_id = cw.id
       where cw.id = $1
         and cw.citizen_id = $2
         and cw.lawyer_id <> $2
         and cp.user_id = $2
         and cp.role = 'citizen'
         and cp.consent_status = 'granted'
         and cp.access_level <> 'revoked'`,
      [caseLinkId, user.id]
    );

    if (linkRes.rows.length === 0) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Not eligible: no authorised CaseLink exists between your citizen account and this advocate.",
        },
        { status: 403 }
      );
    }

    const verifiedLawyerId = linkRes.rows[0].lawyer_id as string;
    const reviewText = (body.reviewText ?? "").trim().slice(0, 1500);
    const showClientName = Boolean(body.showClientName);
    const reviewId = `rev_${crypto.randomUUID().slice(0, 12)}`;

    try {
      await pool.query(
        `insert into lawyer_reviews
         (review_id, case_link_id, lawyer_id, client_id, overall_rating, communication_rating, professionalism_rating, responsiveness_rating, fee_transparency_rating, review_text, show_client_name)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
        [
          reviewId,
          caseLinkId,
          verifiedLawyerId,
          user.id,
          overallRating,
          communicationRating,
          professionalismRating,
          responsivenessRating,
          feeTransparencyRating,
          reviewText,
          showClientName,
        ]
      );
    } catch (err) {
      const pgCode = (err as { code?: string })?.code;
      if (pgCode === "23505") {
        return NextResponse.json(
          {
            ok: false,
            error:
              "Only one review is permitted per CaseLink. Please edit your existing review instead.",
          },
          { status: 409 }
        );
      }
      throw err;
    }

    return NextResponse.json({
      ok: true,
      reviewId,
      lawyerId: verifiedLawyerId,
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Could not submit review." },
      { status: 400 }
    );
  }
}

export async function PATCH(request: Request) {
  const { pool, session, user } = await getAuthenticatedDbUser();
  if (!pool) {
    return NextResponse.json(
      { ok: false, error: "Database not configured (`DATABASE_URL`)." },
      { status: 503 }
    );
  }

  try {
    const body = (await request.json()) as {
      action?: "moderate";
      reportId?: string;
      reviewId?: string;
      decision?: "dismiss_report" | "hide_abusive";
      moderatorNote?: string;
      overallRating?: unknown;
      communicationRating?: unknown;
      professionalismRating?: unknown;
      responsivenessRating?: unknown;
      feeTransparencyRating?: unknown;
      reviewText?: string;
      showClientName?: boolean;
    };

    // 1. Admin Moderation Decision
    if (body.action === "moderate") {
      if (!(await isAuthorizedModerator(pool, session))) {
        return NextResponse.json(
          { ok: false, error: "Moderator authorization required." },
          { status: 403 }
        );
      }

      const reviewId = (body.reviewId ?? "").trim();
      const reportId = (body.reportId ?? "").trim();
      const note = (body.moderatorNote ?? "").trim();
      if (!reviewId || !body.decision || note.length < 5) {
        return NextResponse.json(
          {
            ok: false,
            error:
              "Select a moderation decision and enter an audit note (at least 5 characters).",
          },
          { status: 400 }
        );
      }

      const nextReviewStatus =
        body.decision === "hide_abusive" ? "hidden_by_admin" : "published";
      const nextReportStatus =
        body.decision === "hide_abusive" ? "actioned" : "dismissed";

      await pool.query(
        `update lawyer_reviews set moderation_status = $1 where review_id = $2`,
        [nextReviewStatus, reviewId]
      );
      if (reportId) {
        await pool.query(
          `update lawyer_review_reports
           set status = $1, reviewed_by = $2, moderator_note = $3, reviewed_at = now()
           where report_id = $4`,
          [nextReportStatus, session!.id, note, reportId]
        );
      }
      await pool.query(
        `insert into admin_audit_logs (id, action, actor_label)
         values ($1, $2, $3)`,
        [
          `log_${crypto.randomUUID().slice(0, 12)}`,
          `Review ${reviewId} moderation: ${body.decision} (${note})`,
          session!.id,
        ]
      );

      return NextResponse.json({
        ok: true,
        moderationStatus: nextReviewStatus,
      });
    }

    // 2. Client Edit Own Review (Lawyers NEVER permitted to edit or delete!)
    if (!user || user.role !== "citizen") {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Only the reviewing citizen client may edit their own review. Advocates cannot alter or remove client reviews.",
        },
        { status: 403 }
      );
    }

    const reviewId = (body.reviewId ?? "").trim();
    if (!reviewId) {
      return NextResponse.json(
        { ok: false, error: "reviewId is required." },
        { status: 400 }
      );
    }

    const overallRating = parseRating(body.overallRating);
    const communicationRating = parseRating(body.communicationRating);
    const professionalismRating = parseRating(body.professionalismRating);
    const responsivenessRating = parseRating(body.responsivenessRating);
    const feeTransparencyRating = parseRating(body.feeTransparencyRating);

    if (
      !overallRating ||
      !communicationRating ||
      !professionalismRating ||
      !responsivenessRating ||
      !feeTransparencyRating
    ) {
      return NextResponse.json(
        { ok: false, error: "All 5 rating metrics must be integers from 1 to 5." },
        { status: 400 }
      );
    }

    const updateRes = await pool.query(
      `update lawyer_reviews
       set overall_rating = $1,
           communication_rating = $2,
           professionalism_rating = $3,
           responsiveness_rating = $4,
           fee_transparency_rating = $5,
           review_text = $6,
           show_client_name = $7,
           edited_at = now(),
           updated_at = now()
       where review_id = $8
         and client_id = $9
       returning review_id, lawyer_id, edited_at`,
      [
        overallRating,
        communicationRating,
        professionalismRating,
        responsivenessRating,
        feeTransparencyRating,
        (body.reviewText ?? "").trim().slice(0, 1500),
        Boolean(body.showClientName),
        reviewId,
        user.id,
      ]
    );

    if (updateRes.rows.length === 0) {
      return NextResponse.json(
        {
          ok: false,
          error: "Review not found or you are not the original client author.",
        },
        { status: 403 }
      );
    }

    return NextResponse.json({
      ok: true,
      reviewId,
      editedAt: new Date(updateRes.rows[0].edited_at).toISOString(),
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Could not update review." },
      { status: 400 }
    );
  }
}
