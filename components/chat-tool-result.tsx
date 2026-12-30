import Image from "next/image";
import Link from "next/link";
import { isToolUIPart } from "ai";
import type { ShoppingMessage } from "@/lib/agent";

type Part = ShoppingMessage["parts"][number];

const note = "text-sm text-muted-foreground";

export function ChatToolResult({ part }: { part: Part }) {
  if (!isToolUIPart(part) || part.type === "dynamic-tool") return null;

  if (part.state === "input-streaming" || part.state === "input-available") {
    return <p role="status" className={note}>{part.type === "tool-returnOrder" ? "Submitting return…" : "Looking up the catalog…"}</p>;
  }
  if (part.state === "output-error") {
    return <p role="alert" className={note}>Couldn’t complete this request.</p>;
  }
  if (part.state !== "output-available") return null;
  if ("error" in part.output) {
    return <p role="alert" className={note}>{part.output.error}</p>;
  }

  if (part.type === "tool-returnOrder") {
    return (
      <p role="status" className={note}>
        {part.output.status === "submitted"
          ? "Return request submitted for processing."
          : "A return was already requested for this order."}
      </p>
    );
  }

  if (part.type === "tool-searchProducts" && "products" in part.output) {
    const { products } = part.output;

    if (!products.length) return <p className={note}>No products found.</p>;

    return (
      <ul className="grid grid-cols-2 gap-2">
        {products.map((product) => (
          <li key={product.id}>
            <Link
              href={`/products/${product.id}`}
              className="block h-full overflow-hidden rounded-lg border bg-card hover:border-foreground/20"
            >
              {product.image && (
                <Image src={product.image} alt="" width={200} height={200} className="aspect-square w-full object-cover" />
              )}
              <div className="p-2 text-sm">
                <p className="font-medium">{product.name}</p>
                <p className="text-muted-foreground">{product.price}</p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    );
  }

  if (part.type === "tool-getProductDetails" && "description" in part.output) {
    const { id, name, description, images, price, inStock } = part.output;
    return (
      <article className="overflow-hidden rounded-lg border bg-card text-sm">
        {images.map((image) => (
          <Image key={image} src={image} alt={name} width={400} height={400} className="aspect-square w-full object-cover" />
        ))}
        <div className="space-y-2 p-3">
          <h3 className="font-medium">{name}</h3>
          <p>
            {price} · {inStock === null ? "Availability unknown" : inStock ? "In stock" : "Out of stock"}
          </p>
          <p className="text-muted-foreground">{description}</p>
          <Link href={`/products/${id}`} className="underline">View product page</Link>
        </div>
      </article>
    );
  }

  return null;
}
