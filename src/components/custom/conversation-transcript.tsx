import type { ComponentProps } from "react";

import {
  MessagePan,
  type MessageHighlight,
} from "@/components/custom/message-pan";
import { LoadingState } from "@/components/custom/loading-state";
import { ThreadCard } from "@/components/custom/thread-card";
import type { ThreadMessage } from "@/redux/api-slice/thread-slice";

type MessagePanProps = ComponentProps<typeof MessagePan>;

export function ConversationTranscript({
  messages,
  totalMessages,
  loading,
  handlerEvents,
  customerName,
  closedAt,
  closedCartItemCount,
  highlight,
}: {
  messages: ThreadMessage[];
  totalMessages?: number;
  loading: boolean;
  handlerEvents: MessagePanProps["handlerEvents"];
  customerName: string;
  closedAt: MessagePanProps["closedAt"];
  closedCartItemCount: number;
  /** A resolution's question and answer to mark (Resolutions card). */
  highlight?: MessageHighlight | null;
}) {
  return (
    <ThreadCard
      title={
        <div className="flex items-center justify-between gap-3">
          <span>Conversation</span>
          <span className="text-sm font-normal text-muted-foreground">
            {totalMessages ?? messages.length} Messages · Full Transcript
          </span>
        </div>
      }
    >
      {loading ? (
        <LoadingState label="Loading conversation…" />
      ) : messages.length ? (
        <div className="p-3">
          <MessagePan
            messages={messages}
            handlerEvents={handlerEvents}
            customerName={customerName}
            closedAt={closedAt}
            closedCartItemCount={closedCartItemCount}
            highlight={highlight}
          />
        </div>
      ) : (
        <div className="p-10 text-center text-sm text-muted-foreground">
          No messages in this conversation
        </div>
      )}
    </ThreadCard>
  );
}

export default ConversationTranscript;
