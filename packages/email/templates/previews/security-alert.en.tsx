import { securityAlertPreviewData } from "../../preview-data";
import SecurityAlertEmail from "../security-alert";

const SecurityAlertEmailEn = () => (
    <SecurityAlertEmail data={securityAlertPreviewData} locale="en" />
);

export default SecurityAlertEmailEn;
