import type { Metadata } from "next";
import { PoliciesPageView } from "@/components/journal-policies-section";
import type { PolicyKey } from "@/components/store-context";

export const metadata: Metadata = {
  title: "Kiểm định 7 bước & Chính sách",
  description:
    "Quy trình kiểm định 7 bước, chính sách bảo mật dữ liệu, đổi trả B2C & C2C và cơ chế giải quyết tranh chấp ký quỹ Escrow 48 giờ tại Hype2Hand.",
};

const VALID_POLICY_TABS: readonly PolicyKey[] = [
  "inspection",
  "privacy",
  "returns",
  "disputes",
];

function resolveInitialPolicyTab(raw?: string): PolicyKey {
  if (raw && (VALID_POLICY_TABS as readonly string[]).includes(raw)) {
    return raw as PolicyKey;
  }
  return "inspection";
}

export default async function PoliciesPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const params = await searchParams;
  const initialTab = resolveInitialPolicyTab(params.tab);

  return <PoliciesPageView initialTab={initialTab} />;
}
