import { verificationCodePreviewData } from "../../preview-data";
import VerificationCodeEmail from "../verification-code";

const VerificationCodeEmailEn = () => (
    <VerificationCodeEmail data={verificationCodePreviewData} locale="en" />
);

export default VerificationCodeEmailEn;
