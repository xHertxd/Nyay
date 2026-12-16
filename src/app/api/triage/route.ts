import { NextResponse } from "next/server";
import { triageLegalProblem } from "@/lib/server/ai";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      description?: string;
      isImmediateDanger?: boolean;
      stateUt?: string;
      cannotAffordLawyer?: boolean;
    };

    const description = (body.description ?? "").trim();
    if (description.length < 10 && !body.isImmediateDanger) {
      return NextResponse.json(
        {
          error:
            "Please describe your situation in at least a short sentence so NYAYA can guide you properly.",
        },
        { status: 400 }
      );
    }

    const result = await triageLegalProblem({
      description:
        description ||
        "User indicated immediate safety danger or emergency situation.",
      isImmediateDanger: Boolean(body.isImmediateDanger),
      stateUt: body.stateUt?.trim() || undefined,
      cannotAffordLawyer: Boolean(body.cannotAffordLawyer),
    });

    return NextResponse.json({ ok: true, ...result });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Could not complete guided problem triage." },
      { status: 400 }
    );
  }
}
