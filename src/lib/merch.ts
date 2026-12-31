import { content, type LocalPhoto } from "@/content/content";

export type ProductStatus = "open" | "coming_soon" | "sold_out" | "closed";
/** Uploaded in the dashboard. One file, already sized for the web. */
export type UploadedPhoto = { src: string; width: number; height: number };
export type Product = {
  slug: string;
  name: string;
  description: string;
  /** Whole rupees for one piece. */
  price: number;
  status: ProductStatus;
  maxQuantity: number;
  sizes: { name: string; soldOut: boolean }[];
  photos: (LocalPhoto | UploadedPhoto)[];
};
/** What the order form needs beyond the product. The payment details are empty unless it is on sale. */
export type MerchOffer = {
  product: Product;
  eventName: string;
  contactEmail: string;
  pickup: string;
  csrfToken: string;
  upiId: string;
  paymentQuote: string;
};

const statuses: ProductStatus[] = ["open", "coming_soon", "sold_out", "closed"];
const record = (value: unknown) => (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
const list = (value: unknown) => Array.isArray(value) ? value.map(record) : [];
const text = (value: unknown) => typeof value === "string" ? value.trim() : "";
const count = (value: unknown) => typeof value === "number" && Number.isInteger(value) && value > 0 ? value : 0;

export const isPhotoId = (id: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id);
export const isProductSlug = (slug: string) => /^[a-z0-9_-]{1,80}$/i.test(slug);

function parseProduct(data: unknown): Product | null {
  const item = record(data), slug = text(item.slug), name = text(item.name), price = count(item.price);
  const status = statuses.find(status => status === item.status);
  if (!isProductSlug(slug) || !name || !price || !status) return null;
  const uploaded = list(item.images).flatMap(image => {
    const id = text(image.id), width = count(image.width), height = count(image.height);
    return isPhotoId(id) && width && height ? [{ src: `/api/merch/photos/${id}`, width, height }] : [];
  });
  return {
    slug, name, description: text(item.description), price, status,
    maxQuantity: count(item.maxQuantity) || 1,
    sizes: list(item.sizes).map(size => ({ name: text(size.name), soldOut: size.soldOut === true })).filter(size => size.name),
    photos: uploaded.length ? uploaded : Object.hasOwn(content.merchPhotos, slug) ? content.merchPhotos[slug] : [],
  };
}

/** Keeps only the public fields, checked. Null if this is not the backend's answer. */
export function parseCatalogue(data: unknown): Product[] | null {
  const { products } = record(data);
  return Array.isArray(products) ? products.map(parseProduct).filter(product => product !== null) : null;
}

export function parseOffer(data: unknown): MerchOffer | null {
  const offer = record(data), product = parseProduct(offer.product);
  return product && {
    product,
    eventName: text(offer.eventName) || content.event.title,
    contactEmail: text(offer.contactEmail) || content.contact.email,
    pickup: text(offer.pickup),
    csrfToken: text(offer.csrfToken),
    upiId: text(offer.upiId),
    paymentQuote: text(offer.paymentQuote),
  };
}
