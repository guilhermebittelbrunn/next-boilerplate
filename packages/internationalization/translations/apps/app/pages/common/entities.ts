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
            searchPlaceholder: "Buscar por nome",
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
                documents: "Documentos",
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
            attachments: {
                label: "Anexos",
                choose: "Escolher arquivos",
                drop: "ou arraste para cá",
                dropActive: "Solte para anexar",
                hint: "{formats}. Até {size} cada, no máximo {count}.",
                queued: "Na fila",
                uploading: "Enviando",
                checking: "Conferindo",
                retry: "Tentar de novo",
                retryFile: "Tentar enviar {name} de novo",
                download: "Baixar {name}",
                remove: "Remover {name}",
                cancel: "Cancelar envio de {name}",
                progress: "Envio de {name}",
                attached: "{name} anexado.",
                limitReached: "Limite de {count} arquivos atingido.",
                errors: {
                    tooLarge: "O arquivo passa de {size}.",
                    typeNotAllowed: "Formato não aceito. Envie {formats}.",
                    empty: "O arquivo está vazio.",
                    overflow:
                        "{count} arquivos ficaram de fora por causa do limite.",
                    overflowOne: "1 arquivo ficou de fora por causa do limite.",
                    failed: "Não foi possível enviar o arquivo. Tente de novo.",
                    blocked:
                        "O envio não chegou ao armazenamento. Confira sua conexão e tente de novo. Se continuar, fale com o suporte e informe o código ATTACHMENT_UPLOAD_BLOCKED.",
                    refused:
                        "O armazenamento recusou o arquivo. Tente de novo.",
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
        export: {
            action: "Exportar todas",
            fileName: "entidades",
            success: {
                one: "1 entidade exportada.",
                other: "{count} entidades exportadas.",
            },
            truncated: "O arquivo tem só as {count} entidades mais recentes.",
        },
        import: {
            action: "Importar planilha",
            steps: {
                label: "Etapas da importação",
                file: "Arquivo",
                columns: "Colunas",
                review: "Conferência",
                result: "Resultado",
            },
            file: {
                title: "Escolha o arquivo",
                description:
                    "Envie um CSV com uma linha de cabeçalho e até {max} linhas.",
                choose: "Escolher arquivo",
                replace: "Trocar arquivo",
                hint: "CSV de até 10 MB.",
                template: "Baixar modelo",
                templateFileName: "modelo-entidades",
                columnsTitle: "Colunas do arquivo",
                required: "obrigatória",
                accepts: {
                    name: "Texto de 1 a 255 caracteres.",
                    type: "Franquia, Cliente ou Colaborador.",
                    description: "Texto de até 10.000 caracteres.",
                    genre: "Masculino, Feminino, Outro ou vazio.",
                    birthdate: "AAAA-MM-DD, DD/MM/AAAA ou vazio.",
                    enabled: "Sim ou Não. Vazio vale Sim.",
                },
                errors: {
                    tooLarge: "O arquivo passa de 10 MB.",
                    notText:
                        "Este arquivo não é um CSV. Na planilha, use “Salvar como” e escolha CSV.",
                    empty: "O arquivo não tem linhas para importar.",
                    tooManyRows:
                        "O arquivo tem {count} linhas e o limite é {max}. Divida-o em arquivos menores.",
                    unclosedQuote:
                        "A linha {line} abre aspas que nunca fecham. Corrija o arquivo e envie de novo.",
                    unreadable:
                        "Não foi possível ler o arquivo. Tente de novo.",
                },
            },
            mapping: {
                title: "Confira as colunas",
                description:
                    "Cada campo recebe uma coluna do arquivo. Troque o que a sugestão errou.",
                choose: "Escolha uma coluna",
                skip: "Não importar",
                unnamedColumn: "Coluna {position}",
                sample: "Exemplo: {value}",
                required: "Escolha a coluna deste campo.",
                duplicated: "Esta coluna já foi usada em outro campo.",
                continue: "Conferir linhas",
                back: "Trocar arquivo",
            },
            review: {
                title: "Confira antes de importar",
                totals: {
                    rows: "Linhas no arquivo",
                    ready: "Prontas",
                    invalid: "Com erro",
                },
                columns: {
                    line: "Linha",
                    field: "Campo",
                    problem: "Problema",
                },
                wholeRow: "Linha inteira",
                noInvalid: "Nenhuma linha com erro.",
                noReady: "Nenhuma linha pronta para importar.",
                limit: {
                    one: "Cabe 1 das {total} linhas no seu plano.",
                    other: "Cabem {fit} das {total} linhas no seu plano.",
                },
                creditCost:
                    "Custo da importação: {cost} créditos. Seu saldo: {balance}.",
                creditInsufficient: {
                    title: "Créditos insuficientes",
                    description: {
                        one: "Custo da importação: {cost} créditos. Seu saldo: {balance}. Cabe 1 das {total} linhas.",
                        other: "Custo da importação: {cost} créditos. Seu saldo: {balance}. Cabem {fit} das {total} linhas.",
                    },
                },
                buyCredits: "Ver créditos",
                confirm: {
                    one: "Importar 1 linha",
                    other: "Importar {count} linhas",
                },
                downloadErrors: "Baixar linhas com erro",
                back: "Ajustar colunas",
            },
            rowErrors: {
                type: "Tipo não reconhecido. Use Franquia, Cliente ou Colaborador.",
                genre: "Gênero não reconhecido. Use Masculino, Feminino, Outro ou deixe vazio.",
                birthdate: "Data inválida. Use AAAA-MM-DD ou DD/MM/AAAA.",
                enabled: "Valor não reconhecido. Use Sim, Não ou deixe vazio.",
                extraColumns:
                    "A linha tem mais valores que o cabeçalho. Procure um separador sem aspas.",
                refusedByServer: "A API recusou esta linha.",
                notSent: "A linha não foi enviada.",
                unconfirmed:
                    "O envio caiu antes da resposta. Confira na lista se este registro já entrou antes de enviar de novo.",
            },
            result: {
                title: "Resultado",
                sending: "Importando…",
                progress: "{done} de {total}",
                imported: {
                    one: "1 linha importada",
                    other: "{count} linhas importadas",
                },
                leftOut: {
                    one: "1 linha ficou de fora.",
                    other: "{count} linhas ficaram de fora.",
                },
                interrupted: "A importação parou",
                resume: "Continuar",
                finish: "Encerrar",
                viewList: "Ver entidades",
                errorColumn: "Erro",
                errorLine: "Linha {line}: {message}",
                errorsFileName: "entidades-com-erro",
            },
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
            searchPlaceholder: "Search by name",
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
                documents: "Documents",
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
            attachments: {
                label: "Attachments",
                choose: "Choose files",
                drop: "or drag them here",
                dropActive: "Drop to attach",
                hint: "{formats}. Up to {size} each, {count} at most.",
                queued: "Queued",
                uploading: "Uploading",
                checking: "Checking",
                retry: "Try again",
                retryFile: "Try uploading {name} again",
                download: "Download {name}",
                remove: "Remove {name}",
                cancel: "Cancel upload of {name}",
                progress: "Upload of {name}",
                attached: "{name} attached.",
                limitReached: "Limit of {count} files reached.",
                errors: {
                    tooLarge: "The file is over {size}.",
                    typeNotAllowed: "Format not accepted. Send {formats}.",
                    empty: "The file is empty.",
                    overflow:
                        "{count} files were left out because of the limit.",
                    overflowOne: "1 file was left out because of the limit.",
                    failed: "The file could not be uploaded. Try again.",
                    blocked:
                        "The upload did not reach storage. Check your connection and try again. If it keeps failing, contact support with the code ATTACHMENT_UPLOAD_BLOCKED.",
                    refused: "Storage refused the file. Try again.",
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
        export: {
            action: "Export all",
            fileName: "entities",
            success: {
                one: "1 entity exported.",
                other: "{count} entities exported.",
            },
            truncated: "The file only has the {count} most recent entities.",
        },
        import: {
            action: "Import spreadsheet",
            steps: {
                label: "Import steps",
                file: "File",
                columns: "Columns",
                review: "Review",
                result: "Result",
            },
            file: {
                title: "Choose the file",
                description:
                    "Upload a CSV with a header row and up to {max} rows.",
                choose: "Choose file",
                replace: "Replace file",
                hint: "CSV up to 10 MB.",
                template: "Download template",
                templateFileName: "entities-template",
                columnsTitle: "File columns",
                required: "required",
                accepts: {
                    name: "Text, 1 to 255 characters.",
                    type: "Franchise, Customer or Collaborator.",
                    description: "Text up to 10,000 characters.",
                    genre: "Male, Female, Other or empty.",
                    birthdate: "YYYY-MM-DD, MM/DD/YYYY or empty.",
                    enabled: "Yes or No. Empty means Yes.",
                },
                errors: {
                    tooLarge: "The file is larger than 10 MB.",
                    notText:
                        "This file is not a CSV. In your spreadsheet, use “Save as” and choose CSV.",
                    empty: "The file has no rows to import.",
                    tooManyRows:
                        "The file has {count} rows and the limit is {max}. Split it into smaller files.",
                    unclosedQuote:
                        "Row {line} opens a quote that never closes. Fix the file and upload it again.",
                    unreadable: "Could not read the file. Try again.",
                },
            },
            mapping: {
                title: "Check the columns",
                description:
                    "Each field takes one column of the file. Change what the suggestion got wrong.",
                choose: "Choose a column",
                skip: "Do not import",
                unnamedColumn: "Column {position}",
                sample: "Example: {value}",
                required: "Choose the column for this field.",
                duplicated: "This column is already used by another field.",
                continue: "Check rows",
                back: "Replace file",
            },
            review: {
                title: "Check before importing",
                totals: {
                    rows: "Rows in the file",
                    ready: "Ready",
                    invalid: "With errors",
                },
                columns: {
                    line: "Row",
                    field: "Field",
                    problem: "Problem",
                },
                wholeRow: "Whole row",
                noInvalid: "No rows with errors.",
                noReady: "No rows ready to import.",
                limit: {
                    one: "Only 1 of the {total} rows fits your plan.",
                    other: "Only {fit} of the {total} rows fit your plan.",
                },
                creditCost:
                    "Import cost: {cost} credits. Your balance: {balance}.",
                creditInsufficient: {
                    title: "Not enough credits",
                    description: {
                        one: "Import cost: {cost} credits. Your balance: {balance}. Only 1 of the {total} rows fits.",
                        other: "Import cost: {cost} credits. Your balance: {balance}. Only {fit} of the {total} rows fit.",
                    },
                },
                buyCredits: "View credits",
                confirm: {
                    one: "Import 1 row",
                    other: "Import {count} rows",
                },
                downloadErrors: "Download rows with errors",
                back: "Adjust columns",
            },
            rowErrors: {
                type: "Unknown type. Use Franchise, Customer or Collaborator.",
                genre: "Unknown gender. Use Male, Female, Other or leave it empty.",
                birthdate: "Invalid date. Use YYYY-MM-DD or MM/DD/YYYY.",
                enabled: "Unknown value. Use Yes, No or leave it empty.",
                extraColumns:
                    "The row has more values than the header. Look for a separator without quotes.",
                refusedByServer: "The API refused this row.",
                notSent: "The row was not sent.",
                unconfirmed:
                    "The connection dropped before the answer. Check the list for this record before sending it again.",
            },
            result: {
                title: "Result",
                sending: "Importing…",
                progress: "{done} of {total}",
                imported: {
                    one: "1 row imported",
                    other: "{count} rows imported",
                },
                leftOut: {
                    one: "1 row was left out.",
                    other: "{count} rows were left out.",
                },
                interrupted: "The import stopped",
                resume: "Continue",
                finish: "Finish",
                viewList: "View entities",
                errorColumn: "Error",
                errorLine: "Row {line}: {message}",
                errorsFileName: "entities-with-errors",
            },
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
            searchPlaceholder: "Buscar por nombre",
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
                documents: "Documentos",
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
            attachments: {
                label: "Adjuntos",
                choose: "Elegir archivos",
                drop: "o arrástralos aquí",
                dropActive: "Suelta para adjuntar",
                hint: "{formats}. Hasta {size} cada uno, {count} como máximo.",
                queued: "En cola",
                uploading: "Enviando",
                checking: "Comprobando",
                retry: "Reintentar",
                retryFile: "Reintentar el envío de {name}",
                download: "Descargar {name}",
                remove: "Quitar {name}",
                cancel: "Cancelar el envío de {name}",
                progress: "Envío de {name}",
                attached: "{name} adjuntado.",
                limitReached: "Límite de {count} archivos alcanzado.",
                errors: {
                    tooLarge: "El archivo supera {size}.",
                    typeNotAllowed: "Formato no admitido. Envía {formats}.",
                    empty: "El archivo está vacío.",
                    overflow: "{count} archivos quedaron fuera por el límite.",
                    overflowOne: "1 archivo quedó fuera por el límite.",
                    failed: "No se pudo enviar el archivo. Inténtalo de nuevo.",
                    blocked:
                        "El envío no llegó al almacenamiento. Revisa tu conexión e inténtalo de nuevo. Si continúa, contacta con soporte e indica el código ATTACHMENT_UPLOAD_BLOCKED.",
                    refused:
                        "El almacenamiento rechazó el archivo. Inténtalo de nuevo.",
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
        export: {
            action: "Exportar todas",
            fileName: "entidades",
            success: {
                one: "1 entidad exportada.",
                other: "{count} entidades exportadas.",
            },
            truncated:
                "El archivo solo tiene las {count} entidades más recientes.",
        },
        import: {
            action: "Importar hoja de cálculo",
            steps: {
                label: "Pasos de la importación",
                file: "Archivo",
                columns: "Columnas",
                review: "Revisión",
                result: "Resultado",
            },
            file: {
                title: "Elige el archivo",
                description:
                    "Sube un CSV con una fila de encabezado y hasta {max} filas.",
                choose: "Elegir archivo",
                replace: "Cambiar archivo",
                hint: "CSV de hasta 10 MB.",
                template: "Descargar plantilla",
                templateFileName: "plantilla-entidades",
                columnsTitle: "Columnas del archivo",
                required: "obligatoria",
                accepts: {
                    name: "Texto de 1 a 255 caracteres.",
                    type: "Franquicia, Cliente o Colaborador.",
                    description: "Texto de hasta 10.000 caracteres.",
                    genre: "Masculino, Femenino, Otro o vacío.",
                    birthdate: "AAAA-MM-DD, DD/MM/AAAA o vacío.",
                    enabled: "Sí o No. Vacío vale Sí.",
                },
                errors: {
                    tooLarge: "El archivo supera los 10 MB.",
                    notText:
                        "Este archivo no es un CSV. En la hoja de cálculo, usa “Guardar como” y elige CSV.",
                    empty: "El archivo no tiene filas para importar.",
                    tooManyRows:
                        "El archivo tiene {count} filas y el límite es {max}. Divídelo en archivos más pequeños.",
                    unclosedQuote:
                        "La fila {line} abre comillas que nunca se cierran. Corrige el archivo y súbelo de nuevo.",
                    unreadable:
                        "No se pudo leer el archivo. Inténtalo de nuevo.",
                },
            },
            mapping: {
                title: "Revisa las columnas",
                description:
                    "Cada campo recibe una columna del archivo. Cambia lo que la sugerencia haya errado.",
                choose: "Elige una columna",
                skip: "No importar",
                unnamedColumn: "Columna {position}",
                sample: "Ejemplo: {value}",
                required: "Elige la columna de este campo.",
                duplicated: "Esta columna ya se usó en otro campo.",
                continue: "Revisar filas",
                back: "Cambiar archivo",
            },
            review: {
                title: "Revisa antes de importar",
                totals: {
                    rows: "Filas en el archivo",
                    ready: "Listas",
                    invalid: "Con error",
                },
                columns: {
                    line: "Fila",
                    field: "Campo",
                    problem: "Problema",
                },
                wholeRow: "Fila completa",
                noInvalid: "Ninguna fila con error.",
                noReady: "Ninguna fila lista para importar.",
                limit: {
                    one: "Cabe 1 de las {total} filas en tu plan.",
                    other: "Caben {fit} de las {total} filas en tu plan.",
                },
                creditCost:
                    "Costo de la importación: {cost} créditos. Tu saldo: {balance}.",
                creditInsufficient: {
                    title: "Créditos insuficientes",
                    description: {
                        one: "Costo de la importación: {cost} créditos. Tu saldo: {balance}. Cabe 1 de las {total} filas.",
                        other: "Costo de la importación: {cost} créditos. Tu saldo: {balance}. Caben {fit} de las {total} filas.",
                    },
                },
                buyCredits: "Ver créditos",
                confirm: {
                    one: "Importar 1 fila",
                    other: "Importar {count} filas",
                },
                downloadErrors: "Descargar filas con error",
                back: "Ajustar columnas",
            },
            rowErrors: {
                type: "Tipo no reconocido. Usa Franquicia, Cliente o Colaborador.",
                genre: "Género no reconocido. Usa Masculino, Femenino, Otro o déjalo vacío.",
                birthdate: "Fecha no válida. Usa AAAA-MM-DD o DD/MM/AAAA.",
                enabled: "Valor no reconocido. Usa Sí, No o déjalo vacío.",
                extraColumns:
                    "La fila tiene más valores que el encabezado. Busca un separador sin comillas.",
                refusedByServer: "La API rechazó esta fila.",
                notSent: "La fila no se envió.",
                unconfirmed:
                    "El envío se cortó antes de la respuesta. Revisa en la lista si este registro ya entró antes de enviarlo de nuevo.",
            },
            result: {
                title: "Resultado",
                sending: "Importando…",
                progress: "{done} de {total}",
                imported: {
                    one: "1 fila importada",
                    other: "{count} filas importadas",
                },
                leftOut: {
                    one: "1 fila quedó fuera.",
                    other: "{count} filas quedaron fuera.",
                },
                interrupted: "La importación se detuvo",
                resume: "Continuar",
                finish: "Terminar",
                viewList: "Ver entidades",
                errorColumn: "Error",
                errorLine: "Fila {line}: {message}",
                errorsFileName: "entidades-con-error",
            },
        },
    },
};
