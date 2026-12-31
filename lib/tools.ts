import { getStepMetadata } from "workflow";
import { start } from "workflow/api";
import { HookConflictError } from "workflow/errors";
import { returnFlow } from "@/lib/workflows/return-flow";
import { tool } from "ai";
import { z } from "zod";
import { ApiRequestError, getOrder, getCategories, getProductById, getProducts, getProductStock } from "@/lib/api";
import { formatPrice } from "@/lib/format";

export function retryTransient(error: unknown) {
  if (error instanceof ApiRequestError && error.status >= 400 && error.status < 500 && ![408, 429].includes(error.status)) return;

  const { attempt, maxAttempts } = getStepMetadata();
  if (attempt < maxAttempts) throw new Error("Temporary catalog failure");
}

export const catalogTools = {
  getAllCategories: tool({
    description: "List current store categories, slugs and product counts.",
    inputSchema: z.object({}),
    execute: async () => {
      "use step";

      try {
        return { categories: await getCategories() };
      } catch (error) {
        retryTransient(error);
        return { error: "Categories are temporarily unavailable." };
      }
    },
  }),

  searchProducts: tool({
    description: "Browse 8 products per page. Use no filters for the full catalog, or filter by English keywords and/or a category slug from getAllCategories.",
    inputSchema: z.object({
      search: z.string().trim().min(1).nullish().describe("One keyword, such as hoodie. Phrases must match exactly."),
      category: z.string().trim().min(1).nullish(),
      page: z.number().int().positive().nullish().describe("Starts at 1. Omit for the first page."),
    }),
    execute: async ({ search, category, page }) => {
      "use step";

      try {
        const products = await getProducts({
          search: search ?? undefined,
          category: category ?? undefined,
          page: page ?? 1,
          limit: 8,
        });
        return {
          page: page ?? 1,
          hasMorePages: products.length === 8,
          products: products.map(({ id, name, images, price, currency }) => ({
            id, name, image: images[0], price: formatPrice(price, currency),
          })),
        };
      } catch (error) {
        retryTransient(error);
        return { error: error instanceof ApiRequestError && error.status === 422
          ? "Please try a different search term."
          : "Product search is temporarily unavailable." };
      }
    },
  }),

  getProductDetails: tool({
    description: "Get a product's description, images, price and live availability using its catalog ID or slug.",
    inputSchema: z.object({ id: z.string().regex(/^[a-zA-Z0-9_-]+$/) }),
    execute: async ({ id }) => {
      "use step";

      try {
        const product = await getProductById(id);
        const stock = await getProductStock(product.id).catch((error) => {
          retryTransient(error);
          return null;
        });

        return {
          id: product.id,
          name: product.name,
          description: product.description,
          images: product.images,
          price: formatPrice(product.price, product.currency),
          inStock: stock?.inStock ?? null,
        };
      } catch (error) {
        retryTransient(error);

        return { error: error instanceof ApiRequestError && error.status === 404
          ? "Product not found."
          : "Product details are temporarily unavailable." };
      }
    },
  }),
};

export const shoppingTools = {
  ...catalogTools,
  returnOrder: tool({
    description: "Submit a full-order return only when explicitly requested. Use the shopper's order ID and stated reason.",
    inputSchema: z.object({
      orderId: z.string().trim().regex(/^[a-zA-Z0-9_-]+$/),
      reason: z.string().trim().min(3).max(500),
    }),
    execute: async ({ orderId, reason }) => {
      "use step";

      try {
        const order = await getOrder(orderId);
        if (order.status !== "fulfilled") return { error: "Only fulfilled orders can be returned." };
        const items = order.items.map(({ productId, quantity }) => ({ productId, quantity }));

        if (!items.length) return { error: "This order contains no items." };

        await start(returnFlow, [order.id, items, reason], {
          hook: { token: `return:${order.id}`, minRetention: "24 hours" },
        });

        return { status: "submitted" as const };
      } catch (error) {
        if (HookConflictError.is(error)) return { status: "already_requested" as const };
        if (error instanceof ApiRequestError && error.status === 404) {
          return { error: "Order not found. Please check the order ID." };
        }

        retryTransient(error);
        return { error: "Could not confirm the return request." };
      }
    },
  }),
};
