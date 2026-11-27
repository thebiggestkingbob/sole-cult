# SOLE CULT UX master prompt

Improve the existing SOLE CULT website in `thebiggestkingbob/sole-cult`. Use the existing Vercel project and a review preview. Keep the approved Panda composition, warm ivory materials, and restored swipe transition. Use the supplied screenshot to evaluate the desktop opening. Keep the complete composition and reachable controls on phones.

## Shopper flow

1. **Landing and catalogue.** Give shoppers a clear route from the Panda campaign to the catalogue. The Panda enquiry describes the campaign shoe and asks the store to confirm availability. Preserve the Shop and About navigation, search, account notice, and bag.
2. **Continuous browsing.** Make the catalogue scroll horizontally through the entire assortment and loop in both directions. Touch, trackpad, keyboard, and visible controls should all work. The last-to-first boundary must feel like an ordinary step, with no blank gap or page jump. Keep the existing hero artwork and motion while advancing between shoes. Respect reduced motion and expose each item only once to assistive technology.
3. **Filters and item details.** Default to All brands. Preserve the selected pair when a new filter includes it. Otherwise select the first matching pair. Show a reset and enquiry action for empty results. Use the same active product for photo, name, colourway, price, sizes, and order action. Keep the selected shoe in context as the shopper moves from browsing to sizing.
4. **Media and availability.** Obtain the supplier SKU and approved image for each exact shoe and colourway. Start with the adidas mule and Brown / Sail Dunk. Use approved media across the hero and catalogue, and preserve the product’s actual finish and shape. Show Photos coming soon and make unverified products enquiry-only. Keep the Panda editorial unless the store confirms a real SKU.
5. **Delivery and checkout.** Show free delivery with the confirmed area and limits before payment. Calculate the order total with R0 delivery for eligible addresses. Use the existing WhatsApp handoff until the store confirms a checkout provider and process. Preserve the selected product, size, price, and delivery context in the handoff.
6. **Find a pair.** Put Can’t find your pair? in the catalogue and empty search results. Accept a photo or product link, size system and size, name, reply method, and optional notes. Validate photos on the server. Keep uploads private and report receipt after the approved inbox or backend accepts the enquiry. Keep the entries on retry.

## Inputs needed from SOLE CULT

- Supplier SKU or article code and approved photographs for each listing, especially the adidas mule and Brown / Sail Dunk.
- The eligible delivery area, exclusions and any conditions the shopper must see before payment.
- The private enquiry destination the team monitors, plus access for testing staff retrieval.
- The approved payment and checkout process if the store wants to accept payment directly on the site.

## Acceptance tests

- Compare the 1280 × 720 opening and a 390-pixel-wide phone capture with the supplied reference. Record any visible differences.
- Scroll through every shoe, cross the wrap in both directions without a visible break, and repeat with a two-shoe brand and a one-shoe brand. Check keyboard, touch momentum, reduced motion, and selections driven by search and hero controls.
- Verify the active photo, name, colourway, price, sizes, and enquiry or add-to-bag action belong to the same SKU after each interaction.
- Use a confirmed eligible address to verify the unchanged total and R0 delivery. Show any restriction before handing off for payment.
- Submit one photo and one link enquiry in a test environment. Confirm staff can retrieve both, an unprivileged visitor cannot, and a failed submission can be retried.
- Run lint, TypeScript, a production build, and desktop and phone browser checks. Share the preview URL, tested scenarios, and any remaining dependencies. Promote the preview after approval.
