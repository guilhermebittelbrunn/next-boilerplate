export const commonEntitiesPageTranslations = {
    "pt-br": {
        list: {
            bulk: {
                label: "Ações em lote",
                selected: "{count} selecionadas",
                selectedOne: "1 selecionada",
                cleared: "Seleção limpa",
                overLimit: "Máximo de {limit} por vez",
                enable: "Ativar",
                disable: "Desativar",
                delete: "Excluir",
                clear: "Limpar seleção",
                confirmTitle: "Excluir {count} entidades?",
                confirmTitleOne: "Excluir 1 entidade?",
                confirmDescription:
                    "Depois de excluir, você tem alguns segundos para desfazer.",
                confirmCancel: "Cancelar",
            },
            searchPlaceholder: "Buscar por nome ou descrição",
            enabledToggle: "Entidade ativa: {name}",
            usage: "{used} de {limit} entidades no seu plano",
            empty: "Nenhuma entidade cadastrada.",
            columns: {
                photo: "Foto",
                name: "Nome",
                type: "Tipo",
                enabled: "Ativo",
                createdAt: "Criado em",
                actions: "Ações",
            },
            typeLabels: {
                franchise: "Franquia",
                customer: "Cliente",
                collaborator: "Colaborador",
            },
            enabledLabels: {
                yes: "Sim",
                no: "Não",
            },
        },
        form: {
            name: "Nome",
            description: "Descrição",
            type: "Tipo",
            photo: "Foto (URL)",
            photoPlaceholder: "https://",
            photoHint:
                "Informe a URL pública da imagem. Em produção, substitua por upload para storage.",
            genre: "Gênero",
            genreUnset: "Não informar",
            birthdate: "Data de nascimento",
            enabled: "Ativo",
            createdAt: "Criado em",
            sections: {
                identity: "Identificação",
                profile: "Dados pessoais",
                status: "Situação",
            },
            save: "Salvar",
            genreOptions: {
                male: "Masculino",
                female: "Feminino",
                other: "Outro",
            },
            photoUpload: {
                label: "Foto",
                choose: "Escolher imagem",
                replace: "Trocar imagem",
                remove: "Remover imagem",
                uploading: "Enviando…",
                hint: "JPG, PNG ou WebP, até 4 MB.",
                alt: "Pré-visualização da foto",
                errors: {
                    tooLarge: "A imagem excede 4 MB.",
                    typeNotAllowed:
                        "Formato não aceito. Escolha JPG, PNG ou WebP.",
                    failed: "Não foi possível enviar a imagem. Tente de novo.",
                },
            },
            validation: {
                nameRequired: "Informe o nome.",
                nameMax: "O nome pode ter no máximo 255 caracteres.",
                descriptionMax:
                    "A descrição pode ter no máximo 10.000 caracteres.",
                typeInvalid: "Selecione um tipo válido.",
                photoReference:
                    "Envie uma imagem ou informe uma URL válida (http ou https).",
                photoMax: "A URL da foto é longa demais.",
                genreMax: "Valor inválido para gênero.",
                birthdateInvalid: "Informe uma data válida (AAAA-MM-DD).",
            },
        },
        messages: {
            bulk: {
                deleted: {
                    other: "{count} entidades excluídas.",
                    one: "1 entidade excluída.",
                    partial:
                        "Entidades excluídas: {applied} de {total}. Não encontradas: {missing}.",
                },
                enabled: {
                    other: "{count} entidades ativadas.",
                    one: "1 entidade ativada.",
                    partial:
                        "Entidades ativadas: {applied} de {total}. Não encontradas: {missing}.",
                },
                disabled: {
                    other: "{count} entidades desativadas.",
                    one: "1 entidade desativada.",
                    partial:
                        "Entidades desativadas: {applied} de {total}. Não encontradas: {missing}.",
                },
                restored: {
                    other: "{count} entidades restauradas.",
                    one: "1 entidade restaurada.",
                    partial:
                        "Entidades restauradas: {applied} de {total}. Não voltaram: {missing}.",
                },
            },
            created: "Entidade criada com sucesso.",
            updated: "Entidade atualizada com sucesso.",
            deleted: "Entidade removida com sucesso.",
            restored: "Entidade restaurada.",
            undo: "Desfazer",
            loadError: "Não foi possível carregar a entidade.",
        },
    },
    en: {
        list: {
            bulk: {
                label: "Bulk actions",
                selected: "{count} selected",
                selectedOne: "1 selected",
                cleared: "Selection cleared",
                overLimit: "Up to {limit} at a time",
                enable: "Activate",
                disable: "Deactivate",
                delete: "Delete",
                clear: "Clear selection",
                confirmTitle: "Delete {count} entities?",
                confirmTitleOne: "Delete 1 entity?",
                confirmDescription:
                    "After deleting, you have a few seconds to undo.",
                confirmCancel: "Cancel",
            },
            searchPlaceholder: "Search by name or description",
            enabledToggle: "Entity enabled: {name}",
            usage: "{used} of {limit} entities on your plan",
            empty: "No entities yet.",
            columns: {
                photo: "Photo",
                name: "Name",
                type: "Type",
                enabled: "Active",
                createdAt: "Created",
                actions: "Actions",
            },
            typeLabels: {
                franchise: "Franchise",
                customer: "Customer",
                collaborator: "Collaborator",
            },
            enabledLabels: {
                yes: "Yes",
                no: "No",
            },
        },
        form: {
            name: "Name",
            description: "Description",
            type: "Type",
            photo: "Photo (URL)",
            photoPlaceholder: "https://",
            photoHint:
                "Enter a public image URL. In production, replace with storage upload.",
            genre: "Gender",
            genreUnset: "Prefer not to say",
            birthdate: "Birth date",
            enabled: "Active",
            createdAt: "Created at",
            sections: {
                identity: "Basics",
                profile: "Personal details",
                status: "Status",
            },
            save: "Save",
            genreOptions: {
                male: "Male",
                female: "Female",
                other: "Other",
            },
            photoUpload: {
                label: "Photo",
                choose: "Choose image",
                replace: "Replace image",
                remove: "Remove image",
                uploading: "Uploading…",
                hint: "JPG, PNG or WebP, up to 4 MB.",
                alt: "Photo preview",
                errors: {
                    tooLarge: "The image exceeds 4 MB.",
                    typeNotAllowed:
                        "Format not accepted. Choose JPG, PNG or WebP.",
                    failed: "Could not upload the image. Try again.",
                },
            },
            validation: {
                nameRequired: "Name is required.",
                nameMax: "Name must be at most 255 characters.",
                descriptionMax:
                    "Description must be at most 10,000 characters.",
                typeInvalid: "Select a valid type.",
                photoReference:
                    "Upload an image or enter a valid URL (http or https).",
                photoMax: "Photo URL is too long.",
                genreMax: "Invalid gender value.",
                birthdateInvalid: "Enter a valid date (YYYY-MM-DD).",
            },
        },
        messages: {
            bulk: {
                deleted: {
                    other: "{count} entities deleted.",
                    one: "1 entity deleted.",
                    partial:
                        "Entities deleted: {applied} of {total}. Not found: {missing}.",
                },
                enabled: {
                    other: "{count} entities activated.",
                    one: "1 entity activated.",
                    partial:
                        "Entities activated: {applied} of {total}. Not found: {missing}.",
                },
                disabled: {
                    other: "{count} entities deactivated.",
                    one: "1 entity deactivated.",
                    partial:
                        "Entities deactivated: {applied} of {total}. Not found: {missing}.",
                },
                restored: {
                    other: "{count} entities restored.",
                    one: "1 entity restored.",
                    partial:
                        "Entities restored: {applied} of {total}. Not restored: {missing}.",
                },
            },
            created: "Entity created successfully.",
            updated: "Entity updated successfully.",
            deleted: "Entity removed successfully.",
            restored: "Entity restored.",
            undo: "Undo",
            loadError: "Could not load the entity.",
        },
    },
    es: {
        list: {
            bulk: {
                label: "Acciones en lote",
                selected: "{count} seleccionadas",
                selectedOne: "1 seleccionada",
                cleared: "Selección borrada",
                overLimit: "Máximo {limit} por vez",
                enable: "Activar",
                disable: "Desactivar",
                delete: "Eliminar",
                clear: "Borrar selección",
                confirmTitle: "¿Eliminar {count} entidades?",
                confirmTitleOne: "¿Eliminar 1 entidad?",
                confirmDescription:
                    "Después de eliminar, tienes unos segundos para deshacer.",
                confirmCancel: "Cancelar",
            },
            searchPlaceholder: "Buscar por nombre o descripción",
            enabledToggle: "Entidad activa: {name}",
            usage: "{used} de {limit} entidades en tu plan",
            empty: "No hay entidades registradas.",
            columns: {
                photo: "Foto",
                name: "Nombre",
                type: "Tipo",
                enabled: "Activo",
                createdAt: "Creado",
                actions: "Acciones",
            },
            typeLabels: {
                franchise: "Franquicia",
                customer: "Cliente",
                collaborator: "Colaborador",
            },
            enabledLabels: {
                yes: "Sí",
                no: "No",
            },
        },
        form: {
            name: "Nombre",
            description: "Descripción",
            type: "Tipo",
            photo: "Foto (URL)",
            photoPlaceholder: "https://",
            photoHint:
                "Indica la URL pública de la imagen. En producción, sustituye por subida a almacenamiento.",
            genre: "Género",
            genreUnset: "Prefiero no decir",
            birthdate: "Fecha de nacimiento",
            enabled: "Activo",
            createdAt: "Creado el",
            sections: {
                identity: "Identificación",
                profile: "Datos personales",
                status: "Estado",
            },
            save: "Guardar",
            genreOptions: {
                male: "Masculino",
                female: "Femenino",
                other: "Otro",
            },
            photoUpload: {
                label: "Foto",
                choose: "Elegir imagen",
                replace: "Cambiar imagen",
                remove: "Quitar imagen",
                uploading: "Subiendo…",
                hint: "JPG, PNG o WebP, hasta 4 MB.",
                alt: "Vista previa de la foto",
                errors: {
                    tooLarge: "La imagen supera los 4 MB.",
                    typeNotAllowed:
                        "Formato no aceptado. Elige JPG, PNG o WebP.",
                    failed: "No se pudo subir la imagen. Inténtalo de nuevo.",
                },
            },
            validation: {
                nameRequired: "Indica el nombre.",
                nameMax: "El nombre puede tener como máximo 255 caracteres.",
                descriptionMax:
                    "La descripción puede tener como máximo 10.000 caracteres.",
                typeInvalid: "Selecciona un tipo válido.",
                photoReference:
                    "Sube una imagen o introduce una URL válida (http o https).",
                photoMax: "La URL de la foto es demasiado larga.",
                genreMax: "Valor de género no válido.",
                birthdateInvalid: "Introduce una fecha válida (AAAA-MM-DD).",
            },
        },
        messages: {
            bulk: {
                deleted: {
                    other: "{count} entidades eliminadas.",
                    one: "1 entidad eliminada.",
                    partial:
                        "Entidades eliminadas: {applied} de {total}. No encontradas: {missing}.",
                },
                enabled: {
                    other: "{count} entidades activadas.",
                    one: "1 entidad activada.",
                    partial:
                        "Entidades activadas: {applied} de {total}. No encontradas: {missing}.",
                },
                disabled: {
                    other: "{count} entidades desactivadas.",
                    one: "1 entidad desactivada.",
                    partial:
                        "Entidades desactivadas: {applied} de {total}. No encontradas: {missing}.",
                },
                restored: {
                    other: "{count} entidades restauradas.",
                    one: "1 entidad restaurada.",
                    partial:
                        "Entidades restauradas: {applied} de {total}. No restauradas: {missing}.",
                },
            },
            created: "Entidad creada correctamente.",
            updated: "Entidad actualizada correctamente.",
            deleted: "Entidad eliminada correctamente.",
            restored: "Entidad restaurada.",
            undo: "Deshacer",
            loadError: "No se pudo cargar la entidad.",
        },
    },
};
