"use client";

import React, { use } from "react";
import { useNyaya } from "@/lib/nyaya-context";
import { CaseSubNav } from "@/components/caselink/CaseSubNav";
import { CaseDocumentsView } from "@/components/caselink/CaseDocumentsView";
import { AccessRestricted } from "@/components/ui/AccessRestricted";

export default function CitizenCaseDocumentsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { state, activeUser, canAccessCase } = useNyaya();
  const caseItem = state.cases.find((c) => c.id === id);

  if (!caseItem || !canAccessCase(id, activeUser.id)) {
    return <AccessRestricted backHref="/cases" />;
  }

  return (
    <div className="space-y-6 nyaya-enter">
      <CaseSubNav caseItem={caseItem} mode="citizen" />
      <CaseDocumentsView
        caseId={id}
        isClosed={caseItem.connectionStatus === "closed"}
      />
    </div>
  );
}
