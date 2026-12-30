import {
  ArrowUpRight, ChartNoAxesCombined, CircleDollarSign, Gift, LayoutGrid,
  PackageSearch, RotateCcw, ShoppingBag, TrendingUp,
} from "lucide-react";
import { ConversationEmptyState } from "@/components/ai-elements/conversation";
import { Suggestion } from "@/components/ai-elements/suggestion";

const welcome = {
  shopping: {
    icon: ShoppingBag,
    title: "What are you looking for?",
    description: "I can help you find a product, check availability or start a return.",
    prompts: [
      { icon: LayoutGrid, text: "Browse all categories" },
      { icon: Gift, text: "Find a gift under $50" },
      { icon: RotateCcw, text: "Help me return an order" },
    ],
  },
  admin: {
    icon: ChartNoAxesCombined,
    title: "How’s the store doing?",
    description: "Ask about sales, inventory, returns or support tickets.",
    prompts: [
      { icon: PackageSearch, text: "Show me low-stock items" },
      { icon: TrendingUp, text: "What were yesterday’s top sellers?" },
      { icon: CircleDollarSign, text: "Summarize this week’s revenue" },
    ],
  },
};

export function ChatWelcome({ agent, onSelect }: {
  agent: keyof typeof welcome;
  onSelect: (text: string) => void;
}) {
  const { icon: Icon, title, description, prompts } = welcome[agent];

  return (
    <ConversationEmptyState className="m-auto h-auto max-w-sm gap-0 px-1 py-6">
      <div className="mb-4 grid size-12 place-items-center rounded-2xl bg-foreground text-background">
        <Icon className="size-6" strokeWidth={1.7} aria-hidden />
      </div>
      <h2 className="text-xl font-semibold tracking-tight text-balance">{title}</h2>
      <p className="mt-1.5 max-w-xs text-sm text-balance text-muted-foreground">{description}</p>
      <div className="mt-6 grid w-full gap-2">
        {prompts.map(({ icon: PromptIcon, text }) => (
          <Suggestion
            key={text}
            suggestion={text}
            onClick={onSelect}
            className="group h-auto min-h-12 justify-start gap-3 rounded-xl py-3 text-left whitespace-normal shadow-none"
          >
            <PromptIcon className="text-muted-foreground" aria-hidden />
            {text}
            <ArrowUpRight className="ml-auto text-muted-foreground group-hover:text-foreground" aria-hidden />
          </Suggestion>
        ))}
      </div>
    </ConversationEmptyState>
  );
}
