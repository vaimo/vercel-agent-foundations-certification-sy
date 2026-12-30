import { tool } from "ai";
import { z } from "zod";
import { ApiRequestError, getBackOfficeReturns, getBackOfficeSales, getBackOfficeStock, getBackOfficeSupportTickets } from "@/lib/api";
import { catalogTools, retryTransient } from "@/lib/tools";
import { formatPrice } from "@/lib/format";
import { getSandbox, saveAdminMemory, saveData, SandboxWriteError } from "@/lib/sandbox";

const date = z.union([z.iso.date(), z.iso.datetime({ offset: true })]).optional();
const range = { from: date, to: date };
const limit = z.number().int().min(1).max(500).optional();
const productId = z.string().trim().min(1);

function failure(error: unknown) {
  retryTransient(error);
  if (error instanceof SandboxWriteError) {
    return { error: "Could not save data in Sandbox. Calculation unavailable." };
  }
  if (error instanceof ApiRequestError && error.status === 404) return { error: "Record not found." };
  if (error instanceof ApiRequestError && [400, 422].includes(error.status)) return { error: "Check filters and date range." };
  return { error: "Store data is temporarily unavailable." };
}

export const adminTools = {
  saveMemory: tool({
    description: "Save one durable store preference, correction or business rule for future admin chats. Reuse its existing key to correct it.",
    inputSchema: z.object({
      key: z.string().regex(/^[a-z][a-z0-9_]{0,63}$/),
      value: z.string().trim().min(1).max(500),
    }),
    execute: async ({ key, value }) => {
      "use step";
      try {
        await saveAdminMemory(key, value);
        return { saved: true };
      } catch (error) {
        retryTransient(error);
        return { error: "Could not confirm that the preference was saved." };
      }
    },
  }),
  bash: tool({
    description: "Run a bash command in an isolated sandbox without network. Write scripts with node -e, not jq. Data tools save JSON files shaped { meta, data } at the returned `file` path, with money in cents.",
    inputSchema: z.object({ command: z.string().min(1).max(10_000) }),
    execute: async ({ command }) => {
      "use step";

      try {
        const sandbox = await getSandbox();
        const result = await sandbox.runCommand({ cmd: "bash", args: ["-c", command], timeoutMs: 60_000 });
        return {
          exitCode: result.exitCode,
          stdout: (await result.stdout()).slice(0, 10_000),
          stderr: (await result.stderr()).slice(0, 2_000),
        };
      } catch (error) {
        retryTransient(error);
        return { error: "The sandbox is unavailable." };
      }
    },
  }),
  getAllCategories: catalogTools.getAllCategories,
  searchProducts: catalogTools.searchProducts,
  getSupportTickets: tool({
    description: "List support tickets. Defaults to 25 results over 30 days.",
    inputSchema: z.object({
      ...range, limit,
      status: z.enum(["open", "pending", "resolved", "closed"]).optional(),
      priority: z.enum(["low", "normal", "high", "urgent"]).optional(),
      category: z.enum(["shipping", "returns", "product_quality", "sizing", "billing", "payment", "account", "other"]).optional(),
      assignee: z.string().trim().min(1).optional(),
    }),
    execute: async (filters, { toolCallId }) => {
      "use step";

      try {
        const { data, meta } = await getBackOfficeSupportTickets(filters);
        const tickets = data.map(({ customerEmail, ...ticket }) => ticket);
        return { file: await saveData(toolCallId, { meta, data: tickets }), meta, data: tickets };
      } catch (error) { return failure(error); }
    },
  }),
  getReturnsHistory: tool({
    description: "List historical returns including order and refund details. Defaults to 25 results over 30 days.",
    inputSchema: z.object({
      ...range, limit,
      status: z.enum(["pending", "processing", "completed"]).optional(),
      decision: z.enum(["approved", "rejected", "needs_info"]).optional(),
    }),
    execute: async (filters, { toolCallId }) => {
      "use step";

      try {
        const { data, meta } = await getBackOfficeReturns(filters);
        const file = await saveData(toolCallId, { meta, data: data.map(({ callback, ...entry }) => entry) });
        return { file, meta, data: data.map(({ callback, order, refundAmount, ...entry }) => ({
          ...entry,
          order: order && { id: order.id, status: order.status, total: formatPrice(order.total) },
          refundAmount: refundAmount == null ? null : formatPrice(refundAmount),
        })) };
      } catch (error) { return failure(error); }
    },
  }),
  getInventoryStock: tool({
    description: "Read stock. Low stock means 1–5 units. Use pagination to browse further pages.",
    inputSchema: z.object({
      productIds: z.array(productId).min(1).optional(),
      lowStock: z.boolean().optional(),
      inStock: z.boolean().optional(),
      page: z.number().int().positive().optional(),
      limit: z.number().int().min(1).max(200).optional(),
    }),
    execute: async (filters, { toolCallId }) => {
      "use step";

      try {
        const stock = await getBackOfficeStock(filters);
        return { file: await saveData(toolCallId, stock), ...stock };
      } catch (error) { return failure(error); }
    },
  }),
  getSalesAnalytics: tool({
    description: "Get per-product sales, revenue and store totals for a date range. Defaults to 30 days.",
    inputSchema: z.object({ ...range, productId: productId.optional() }),
    execute: async (filters, { toolCallId }) => {
      "use step";

      try {
        const { data, meta } = await getBackOfficeSales(filters);
        return {
          file: await saveData(toolCallId, { meta, data }),
          meta: { ...meta, totals: { ...meta.totals, revenue: formatPrice(meta.totals.revenue, meta.currency) } },
          data: data.map(({ product, revenue, ...row }) => ({
            ...row, product: product.name, revenue: formatPrice(revenue, row.currency),
          })),
        };
      } catch (error) { return failure(error); }
    },
  }),
};
