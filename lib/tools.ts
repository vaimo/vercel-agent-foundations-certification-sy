import { getStepMetadata } from "workflow";
import { tool } from "ai";
import { z } from "zod";
import { ApiRequestError, getCategories, getProductById, getProducts, getProductStock } from "@/lib/api";
import { formatPrice } from "@/lib/format";

function retryTransient(error: unknown) {
  if (error instanceof ApiRequestError && error.status < 500 && ![408, 429].includes(error.status)) return;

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
      page: z.number().int().positive().nullish(),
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
