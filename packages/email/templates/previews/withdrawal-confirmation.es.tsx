import { withdrawalConfirmationPreviewData } from "../../preview-data";
import WithdrawalConfirmationEmail from "../withdrawal-confirmation";

const WithdrawalConfirmationEmailEs = () => (
    <WithdrawalConfirmationEmail
        data={withdrawalConfirmationPreviewData}
        locale="es"
    />
);

export default WithdrawalConfirmationEmailEs;
