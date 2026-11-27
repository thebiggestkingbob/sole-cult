import Shop from './shop';
import { deliverySettings, enquiryEndpoint } from './store-settings';

export const dynamic = 'force-dynamic';

export default function Page() {
  return <Shop delivery={deliverySettings()} acceptsEnquiries={Boolean(enquiryEndpoint())} showIllustrations={process.env.VERCEL_ENV === 'preview'} />;
}
