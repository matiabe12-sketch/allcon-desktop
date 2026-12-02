import type { Metadata } from "next";
import { PageBody } from "@/components/shell/page-header";
import { VerificationView } from "@/components/design/verification-view";

export const metadata: Metadata = { title: "Verification" };

/** Published worked examples run through the design tools in the browser, each value beside the published one. */
export default function VerificationPage() {
  return (
    <PageBody>
      <VerificationView version={process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null} />
    </PageBody>
  );
}
