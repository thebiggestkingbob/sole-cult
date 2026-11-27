# SOLE CULT

SOLE CULT is a sneaker storefront with a WebGL campaign on the Shop homepage and a seven-product catalogue.

## Development

```bash
npm ci
npm run dev
```

This repository is public. Never commit Shopify private credentials or environment secrets.

## Campaign preview

The homepage wordmark is rendered with Three.js using editable procedural glyph geometry, studio reflections and separate ivory, chrome and leather materials. The camera and glyphs respond to pointer movement and catalogue navigation. Reduced-motion and no-WebGL modes retain catalogue and storefront controls.

The shoe assets in `public/shoes` are derived from illustrative review images in the earlier `dev/sole-cult-verified-20261111` branch, documented there in `public/reference/ASSETS.md`. The six-shoe sheet was separated into individual transparent images, with stray background pixels removed. Replace these with verified merchant photos or accurate 3D product media for a production campaign. These files are retained as design references. Live catalogue rendering uses only media explicitly verified in the product data.

Run `npm ci`, `npm run lint`, and `npm run build` to check the preview. The shopping bag is stored in the browser, orders are enquiries via WhatsApp, and the account panel retains the Shopify availability notice.

## Catalogue feedback preview

The catalogue keeps all seven existing listings and prices. Every current listing is enquiry-only pending verified media. The showroom and thumbnails use the same verified media field. Each replacement needs a supplier or brand reference for the exact stock item and approved photos before being assigned to that field.

| Listing | Reference needed |
| --- | --- |
| adidas Suede Mule · Beige Suede | Priority item. Confirm exact adidas model, article code, and photos showing the open heel, upper and outsole. |
| Nike Dunk Low · Brown / Sail | Exact style code and colourway, plus approved lateral photo. |
| Nike Air Force 1 ’07 · Beige Suede / White | Exact style code and suede/white colourway reference. |
| New Balance 9060 · Baby Blue / Cream | Exact style code and blue/cream colourway reference. |
| Nike P-6000 · Metallic Silver / Brown | Exact style code and silver/brown colourway reference. |
| Nike Air Zoom Vomero 5 · White / Silver | Exact style code and white/silver colourway reference. |
| adidas Samba · White / Black / Gum | Exact Samba variant, article code and white/black/gum colourway reference. |

### Enquiry and delivery configuration

Set the delivery area and limits from the store’s actual policy in `SOLE_CULT_DELIVERY_AREA` and `SOLE_CULT_DELIVERY_LIMITS`. An eligible checkout summary adds R0 delivery. The existing WhatsApp handoff still requires staff to confirm address eligibility and availability before payment. This storefront has no online payment integration.

For enquiries, configure `SOLE_CULT_ENQUIRY_URL` and `SOLE_CULT_ENQUIRY_TOKEN` for an approved private HTTPS service accessible by SOLE CULT staff. It receives authenticated multipart requests with `name`, `channel`, `contact`, `system`, `size`, optional `model`, `notes`, `link`, and an optional validated `photo`. The service must keep the data and photos private, restrict retrieval to staff, and respond with HTTP 2xx and `{"received":true}` only after saving or privately delivering the request. The storefront does not persist or expose uploads. With no inbox configured, shoppers can send their photo or link directly through the existing WhatsApp contact.

## Reference landing

The opening uses the supplied editorial Panda artwork, with the original UI removed from the artwork and rebuilt as live storefront navigation and accessible campaign controls. Its product link opens a Panda enquiry. The Panda is not a verified catalogue item. Swiping or selecting a catalogue product stays in the reference-inspired campaign layout. The Panda cutout animates out in 2.5D, and the next listing uses the matching artwork backdrop and its verified-media status.

The catalogue review deployment can display the existing illustrative cutouts in the rail and hero when `VERCEL_ENV=preview`. Illustrations are labelled and do not enable add-to-bag. Production listings continue to require verified media.
