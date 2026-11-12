import { Badge, type BadgeTone } from "@/components/ui/Badge";
import { STATUS_LABEL } from "@/lib/format";
import type { PaymentStatus } from "@/lib/types";

export const STATUS_TONE: Record<PaymentStatus, BadgeTone> = {
  success: "success",
  pending: "warning",
  failed: "danger",
  refunded: "neutral",
};

export function StatusBadge({ status }: { status: PaymentStatus }) {
  return (
    <Badge tone={STATUS_TONE[status]} dot>
      {STATUS_LABEL[status]}
    </Badge>
  );
}
