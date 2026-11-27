export type Delivery = { area: string; limits: string };

export function deliverySettings(): Delivery | null {
  const area = process.env.SOLE_CULT_DELIVERY_AREA?.trim();
  const limits = process.env.SOLE_CULT_DELIVERY_LIMITS?.trim();
  return area && limits ? { area, limits } : null;
}

export function enquiryEndpoint() {
  const token = process.env.SOLE_CULT_ENQUIRY_TOKEN;
  try {
    const url = new URL(process.env.SOLE_CULT_ENQUIRY_URL ?? '');
    if (token && url.protocol === 'https:' && !url.username && !url.password) return { url, token };
  } catch {}
  return null;
}
