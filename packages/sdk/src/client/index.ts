/** biome-ignore-all lint/complexity/noUselessConstructor: subclasses wire action modules */

import { UserRoleLevel } from "@repo/auth/types";
import AccountActions from "../actions/account/action";
import AiActions from "../actions/ai/action";
import AnnouncementActions from "../actions/announcement/action";
import ApplicationActions from "../actions/application/application";
import AttachmentActions from "../actions/attachment/action";
import AuditActions from "../actions/audit/action";
import AuthActions from "../actions/auth/action";
import ClientErrorActions from "../actions/client-error/action";
import ContactActions from "../actions/contact/action";
import EntityActions from "../actions/entity/action";
import FeatureFlagActions from "../actions/feature-flag/action";
import FeedbackActions from "../actions/feedback/action";
import FileActions from "../actions/file/action";
import JobActions from "../actions/job/action";
import NotificationActions from "../actions/notification/action";
import OrganizationActions from "../actions/organization/action";
import PaymentsActions from "../actions/payments/action";
import UserActions from "../actions/user/user/action";
import WaitlistActions from "../actions/waitlist/action";
import BaseClient, { type Config } from "./base";

export class Client extends BaseClient {
    application!: ApplicationActions;
    attachment!: AttachmentActions;
    authApi!: AuthActions;
    user!: UserActions;
    entity!: EntityActions;
    featureFlag!: FeatureFlagActions;
    file!: FileActions;
    job!: JobActions;
    feedback!: FeedbackActions;
    account!: AccountActions;
    ai!: AiActions;
    announcement!: AnnouncementActions;
    audit!: AuditActions;
    payments!: PaymentsActions;
    clientError!: ClientErrorActions;
    contact!: ContactActions;
    notification!: NotificationActions;
    organization!: OrganizationActions;
    waitlist!: WaitlistActions;

    constructor(config: Config) {
        super(config);
        this.account = new AccountActions(this);
        this.ai = new AiActions(this);
        this.announcement = new AnnouncementActions(this);
        this.application = new ApplicationActions(this);
        this.attachment = new AttachmentActions(this);
        this.authApi = new AuthActions(this);
        this.user = new UserActions(this);
        this.entity = new EntityActions(this);
        this.featureFlag = new FeatureFlagActions(this);
        this.file = new FileActions(this);
        this.job = new JobActions(this);
        this.feedback = new FeedbackActions(this);
        this.audit = new AuditActions(this);
        this.payments = new PaymentsActions(this);
        this.clientError = new ClientErrorActions(this);
        this.contact = new ContactActions(this);
        this.notification = new NotificationActions(this);
        this.organization = new OrganizationActions(this);
        this.waitlist = new WaitlistActions(this);
    }

    get isAdminContext(): boolean {
        return this.config.context === "admin";
    }

    get isCommonContext(): boolean {
        return this.config.context === "common";
    }

    changeToAdminContext(): void {
        this.config.context = "admin";
        this.setHeader("x-role", UserRoleLevel.ADMIN);
    }

    changeToCommonContext(): void {
        this.config.context = "common";
        this.setHeader("x-role", UserRoleLevel.COMMON);
    }

    ensureIsAdminContext(): void {
        if (this.config.context !== "admin") {
            throw new Error(
                "Change SDK context to ADMIN to access this action"
            );
        }
    }

    ensureIsCommonContext(): void {
        if (this.config.context !== "common") {
            throw new Error(
                "Change SDK context to COMMON to access this action"
            );
        }
    }
}
