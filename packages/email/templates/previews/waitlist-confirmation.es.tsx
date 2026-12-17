import { waitlistConfirmationPreviewData } from "../../preview-data";
import WaitlistConfirmationEmail from "../waitlist-confirmation";

const WaitlistConfirmationEmailEs = () => (
    <WaitlistConfirmationEmail
        data={waitlistConfirmationPreviewData}
        locale="es"
    />
);

export default WaitlistConfirmationEmailEs;
