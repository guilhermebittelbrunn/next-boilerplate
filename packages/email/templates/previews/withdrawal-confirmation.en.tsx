import { withdrawalConfirmationPreviewData } from "../../preview-data";
import WithdrawalConfirmationEmail from "../withdrawal-confirmation";

const WithdrawalConfirmationEmailEn = () => (
    <WithdrawalConfirmationEmail
        data={withdrawalConfirmationPreviewData}
        locale="en"
    />
);

export default WithdrawalConfirmationEmailEn;
