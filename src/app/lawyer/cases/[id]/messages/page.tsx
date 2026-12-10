"use client";

import React, { use } from "react";
import { useNyaya } from "@/lib/nyaya-context";
import { CaseSubNav } from "@/components/caselink/CaseSubNav";
import { CaseMessagesView } from "@/components/caselink/CaseMessagesView";
import { AccessRestricted } from "@/components/ui/AccessRestricted";

export default function LawyerCaseMessagesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { state, activeUser, isCaseLawyer } = useNyaya();
  const caseItem = state.cases.find((c) => c.id === id);

  if (!caseItem || !isCaseLawyer(id, activeUser.id)) {
    return <AccessRestricted backHref="/lawyer/cases" />;
  }

  return (
    <div className="space-y-6 nyaya-enter">
      <CaseSubNav caseItem={caseItem} mode="lawyer" />
      <CaseMessagesView
        caseId={id}
        mode="lawyer"
        isClosed={caseItem.connectionStatus === "closed"}
      />
    </div>
  );
}
