"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import ReactMarkdown from "react-markdown";
import {
  IconAlertTriangle,
  IconCoin,
  IconGauge,
  IconInfoCircle,
  IconRefresh,
  IconSparkles,
  IconThumbDown,
  IconThumbUp,
} from "@tabler/icons-react";

import { CustomerAvatar } from "@/components/custom/customer-avatar";
import { ProductCarousel } from "@/components/custom/product-carousel";
import { TestChatInput } from "@/components/custom/knowledge/test-ai/test-chat-input";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Spinner } from "@/components/ui/spinner";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { BADGE_TONE_STYLES } from "@/lib/badge-tones";
import {
  KNOWLEDGE_TEST_CHAT_NOTICE,
  KNOWLEDGE_TEST_PRODUCT_SOURCE_LABEL,
  KNOWLEDGE_TEST_SENDERS,
} from "@/lib/config";
import { getKnowledgeItemHref } from "@/lib/helpers";
import { remarkTables } from "@/lib/remark-tables";
import { cn } from "@/lib/utils";
import {
  SetTestAnswerStatus,
  type TestMessage,
  type TestQuestionStatus,
} from "@/redux/api-slice/knowledge-test-ai-slice";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { AI_CALL_COST_LABEL, AI_CALL_COST_CLASS } from "@/lib/config";

/** What the user asked, on the right like a sent message, with their profile icon (their initials). */
function QuestionBubble({ children }: { children: string }) {
  const { data: session } = useSession();
  const { name, email } = session?.user ?? {};
  return (
    <div className="ml-auto flex max-w-[85%] items-start gap-2">
      <div className="rounded-2xl rounded-tr-sm bg-primary px-3.5 py-2 text-sm break-words text-primary-foreground">
        {children}
      </div>
      <CustomerAvatar name={name || email} size="h-7 w-7" />
    </div>
  );
}

/** The AI's side of the chat: its avatar and a bubble holding the reply. */
function AnswerBubble({
  children,
  className,
  role,
}: {
  children: React.ReactNode;
  className?: string;
  role?: "status" | "alert";
}) {
  return (
    <div className="flex max-w-[92%] items-start gap-2">
      <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
        <IconSparkles className="size-4" />
      </span>
      <div
        role={role}
        className={cn(
          "min-w-0 rounded-2xl rounded-tl-sm border bg-muted/40 px-3.5 py-2.5 text-sm",
          className,
        )}
      >
        {children}
      </div>
    </div>
  );
}

/** The AI credit an answer cost (every question Test AI runs is charged). */
function CreditChip() {
  return (
    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
      <IconCoin className="size-3.5" />
      <span
        className={cn(
          "hidden text-xs font-normal xl:inline",
          AI_CALL_COST_CLASS,
        )}
      >
        {AI_CALL_COST_LABEL}
      </span>
    </span>
  );
}

/** How confident the answer is, as a percentage (the backend works it out from how closely the knowledge matched). */
function ConfidenceChip({ confidence }: { confidence: number }) {
  return (
    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
      <IconGauge className="size-3.5" />
      Confidence: {Math.round(confidence * 100)}%
    </span>
  );
}

/**
 * Whether the knowledge answered the question. It starts unmarked: the user
 * presses a button to mark the answer, and the coverage counts it. Only for the store's test questions: a typed question
 * is not saved, so it has no mark.
 */
function StatusMark({ item }: { item: TestMessage }) {
  const dispatch = useAppDispatch();
  const storeCode = useAppSelector(
    (state) => state.GetStoresReducer.selectedStore,
  );
  if (!storeCode) return null;

  const mark = (status: TestQuestionStatus) => {
    if (item.status === status) return;
    dispatch(
      SetTestAnswerStatus({
        storeCode,
        messageId: item.id,
        testQuestionId: item.testQuestionId,
        status,
        previous: item.status,
      }),
    );
  };

  return (
    <span
      role="group"
      aria-label="Mark this answer"
      className="flex items-center gap-1.5"
    >
      <span className="text-xs text-muted-foreground">Status:</span>
      {(
        [
          {
            status: "answered",
            label: "Answered",
            Icon: IconThumbUp,
            tone: BADGE_TONE_STYLES.success,
          },
          {
            status: "unanswered",
            label: "Not answered",
            Icon: IconThumbDown,
            tone: BADGE_TONE_STYLES.danger,
          },
        ] as const
      ).map(({ status, label, Icon, tone }) => (
        <Tooltip key={status}>
          <TooltipTrigger asChild>
            <Button
              variant="outline"
              size="icon-xs"
              aria-label={label}
              aria-pressed={item.status === status}
              onClick={() => mark(status)}
              className={cn(
                item.status === status ? tone : "text-muted-foreground",
              )}
            >
              <Icon />
            </Button>
          </TooltipTrigger>
          <TooltipContent>{label}</TooltipContent>
        </Tooltip>
      ))}
    </span>
  );
}

/** One saved AI answer: its text, the products it used, whether the knowledge answered it (the user can change that), the credit it cost and its sources. */
function AnswerMessage({ item }: { item: TestMessage }) {
  const hasProducts = item.products.length > 0;
  // Several passages can come from one knowledge item: list each item once.
  const sources = [
    ...new Map(
      item.citations
        .filter((citation) => citation.id !== null)
        .map((citation) => [citation.id, citation]),
    ).values(),
  ];
  return (
    <AnswerBubble className={hasProducts ? "flex-1" : undefined}>
      {/* The AI writes Markdown: bold, lists and tables. The id gives it the
          same list, heading and table styles as a customer chat; a single
          line break stays a line break, as in the chat widget. */}
      <div
        id="markdown-message-bubble"
        className="min-w-0 leading-relaxed wrap-anywhere [&_p+p]:mt-2 [&_p]:whitespace-pre-line"
      >
        <ReactMarkdown remarkPlugins={[remarkTables]}>
          {item.message}
        </ReactMarkdown>
      </div>
      {hasProducts && (
        <ProductCarousel
          products={item.products}
          comparisonBlock={item.comparisonBlock}
          alignStart
          twoPerRow
        />
      )}
      <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t pt-2.5">
        {/* Only a test question can be marked: it is the one that is saved. A
            question Test AI does not run has nothing to mark either. */}
        {!item.blocked && item.testQuestionId !== null && (
          <StatusMark item={item} />
        )}
        {item.confidence !== null && (
          <ConfidenceChip confidence={item.confidence} />
        )}
        <CreditChip />
      </div>
      {(sources.length > 0 || hasProducts) && (
        <p className="mt-1.5 text-xs text-muted-foreground">
          Source:{" "}
          {[
            ...sources.map((source) => (
              <Link
                key={source.id}
                href={getKnowledgeItemHref(source.id as number)}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-primary hover:underline"
              >
                {source.title || "Knowledge Item"}
              </Link>
            )),
            ...(hasProducts ? [KNOWLEDGE_TEST_PRODUCT_SOURCE_LABEL] : []),
          ].map((part, index) => (
            <span key={index}>
              {index > 0 && ", "}
              {part}
            </span>
          ))}
        </p>
      )}
    </AnswerBubble>
  );
}

/**
 * The Test AI chat: the questions the user tried, each followed by the answer the AI
 * gave from the store's knowledge, the credits it cost, and what it was based
 * on. The question being answered shows a loading bubble, and a failed one the
 * error with a retry.
 */
export function TestChatPanel({
  onAsk,
  isAsking,
}: {
  /** Asks the AI a question: one the user typed, or a failed one again. */
  onAsk: (question: string) => void;
  /** True while the AI is answering a question. */
  isAsking: boolean;
}) {
  const {
    TestChatItems: messages,
    TestChatPendingQuestion: pendingQuestion,
    TestChatError: error,
    TestChatNotice: notice,
  } = useAppSelector((state) => state.GetKnowledgeTestAiReducer.TestChatState);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Keep the newest exchange in view as it is added.
  useEffect(() => {
    const element = scrollRef.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [messages.length, pendingQuestion, error]);

  const isEmpty = messages.length === 0 && pendingQuestion === null;

  return (
    <section
      aria-label="AI Test Chat"
      className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden rounded-xl border bg-card"
    >
      <header className="flex items-start justify-between gap-3 border-b px-3 py-2.5 sm:px-4 sm:py-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h3 className="text-sm font-semibold">AI Test Chat</h3>
          <p className="text-xs text-muted-foreground">
            Answers come from your knowledge and products.{" "}
            {KNOWLEDGE_TEST_CHAT_NOTICE}
          </p>
        </div>
      </header>
      {notice && (
        <p
          role="status"
          className="flex items-start gap-2 border-b bg-muted/40 px-3 py-2 text-xs text-muted-foreground sm:px-4"
        >
          <IconInfoCircle className="mt-0.5 size-3.5 shrink-0" />
          {notice}
        </p>
      )}

      <div
        ref={scrollRef}
        className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-3 sm:gap-5 sm:p-4"
      >
        {isEmpty ? (
          <Empty className="my-auto">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <IconSparkles />
              </EmptyMedia>
              <EmptyTitle>Test Your AI</EmptyTitle>
              <EmptyDescription>
                Pick a question from the list, or type your own below, to see
                how your AI answers it from your knowledge and products.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <>
            {messages.map((item) =>
              item.sender === KNOWLEDGE_TEST_SENDERS.user ? (
                <QuestionBubble key={item.id}>{item.message}</QuestionBubble>
              ) : (
                <AnswerMessage key={item.id} item={item} />
              ),
            )}

            {pendingQuestion !== null && (
              <div className="flex flex-col gap-2">
                <QuestionBubble>{pendingQuestion}</QuestionBubble>
                {error ? (
                  <AnswerBubble
                    role="alert"
                    className="border-destructive/30 bg-destructive/5"
                  >
                    <span className="flex items-start gap-2 text-destructive">
                      <IconAlertTriangle className="mt-0.5 size-4 shrink-0" />
                      {error}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      className="mt-3"
                      onClick={() => onAsk(pendingQuestion)}
                    >
                      <IconRefresh className="size-4" />
                      Try again
                    </Button>
                  </AnswerBubble>
                ) : (
                  <AnswerBubble role="status" className="w-72 max-w-full">
                    <span className="flex items-center gap-2 text-muted-foreground">
                      <Spinner />
                      Generating answer…
                    </span>
                  </AnswerBubble>
                )}
              </div>
            )}
          </>
        )}
      </div>
      <TestChatInput onAsk={onAsk} isAsking={isAsking} />
    </section>
  );
}
