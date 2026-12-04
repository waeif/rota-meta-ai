import { postStatusMeta, type PostStatus } from "@/lib/posts/types";
import { Badge } from "@/components/ui/badge";

export function PostStatusBadge({ status }: { status: PostStatus }) {
  const meta = postStatusMeta[status];
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
}
