import { waitlistConfirmationPreviewData } from "../../preview-data";
import WaitlistConfirmationEmail from "../waitlist-confirmation";

const WaitlistConfirmationEmailEn = () => (
    <WaitlistConfirmationEmail
        data={waitlistConfirmationPreviewData}
        locale="en"
    />
);

export default WaitlistConfirmationEmailEn;
