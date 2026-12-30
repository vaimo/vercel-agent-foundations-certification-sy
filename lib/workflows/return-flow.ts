import { FatalError } from "workflow";
import { ApiRequestError, createReturn, notifyReturnInProcess, preauthorizeRefund } from "@/lib/api";

type Item = { productId: string; quantity: number };

async function notify(orderId: string) {
  "use step";

  await notifyReturnInProcess(orderId);
}

function failAction(error: unknown): never {
  if (error instanceof ApiRequestError && error.status >= 400 && error.status < 500 && ![408, 429].includes(error.status)) {
    throw new FatalError("Store rejected this return action.");
  }
  throw new Error("Return service temporarily unavailable.");
}

async function authorize(orderId: string) {
  "use step";

  try {
    await preauthorizeRefund(orderId);
  } catch (error) {
    failAction(error);
  }
}

async function file(orderId: string, items: Item[], reason: string) {
  "use step";

  try {
    await createReturn({ orderId, items, reason });
  } catch (error) {
    failAction(error);
  }
}

export async function returnFlow(orderId: string, items: Item[], reason: string) {
  "use workflow";

  await notify(orderId);
  await authorize(orderId);
  await file(orderId, items, reason);
}
