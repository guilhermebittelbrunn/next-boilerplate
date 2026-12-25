import type { AttachmentDTO, EntityDTO } from "@repo/sdk/src/types";
import type { CreateRequest } from "../repositories/base.repository";
import type { CreateEntityInput } from "../validation/entity.schema";

/** The document a new entity is stored as, whichever route creates it. */
export function toEntityRecord(
    input: Omit<CreateEntityInput, "photo">,
    owner: {
        organizationId: string;
        userId: string;
        photo: string | null;
        attachments?: AttachmentDTO[];
    }
): CreateRequest<EntityDTO> {
    return {
        organizationId: owner.organizationId,
        userId: owner.userId,
        name: input.name,
        description: input.description,
        type: input.type,
        photo: owner.photo,
        attachments: owner.attachments ?? [],
        genre: input.genre ?? null,
        birthdate: input.birthdate ?? null,
        enabled: input.enabled ?? true,
    };
}
