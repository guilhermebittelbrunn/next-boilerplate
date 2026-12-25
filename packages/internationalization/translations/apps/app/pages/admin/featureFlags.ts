// The flag names and descriptions reach every browser with the rest of the dictionary,
// so they must not carry customer names or anything confidential.
export const adminFeatureFlagsPageTranslations = {
    "pt-br": {
        title: "Chaves de recurso",
        description:
            "Escolha quem usa cada recurso. A mudança vale em até um minuto, sem deploy.",
        flags: {
            playgroundExample: {
                name: "Exemplo do playground",
                description:
                    "Mostra uma seção de demonstração no playground e libera a rota que ela chama.",
            },
        },
        mode: {
            label: "Quem tem acesso",
            off: "Desligada",
            on: "Ligada para todos",
            selected: "Ligada para contas escolhidas",
        },
        accounts: {
            label: "Adicionar conta",
            placeholder: "Busque pelo e-mail",
            add: "Adicionar",
            clear: "Limpar escolha",
            remove: "Remover",
            removeLabel: "Remover {account}",
            archived: "Conta arquivada ({id})",
            teamHint: "A liberação vale para toda a organização da pessoa.",
            listLabel: "Contas liberadas",
            loadError:
                "Não foi possível carregar as pessoas. As contas já salvas continuam editáveis.",
        },
        badges: {
            codeDefault: "Padrão do código",
            reviewOverdue: "Revisão vencida",
        },
        reviewBy: "Revisar até {date}",
        empty: {
            title: "Nenhuma chave declarada",
            description:
                "Declare a primeira no registro de chaves do SDK e ela aparece aqui.",
        },
        actions: { save: "Salvar" },
        success: "Chave salva.",
        validations: {
            accountsRequired: "Adicione ao menos uma conta.",
            accountsMax: "Escolha no máximo {max} contas.",
            pickPending:
                "Clique em Adicionar para incluir a pessoa escolhida, ou limpe a escolha.",
        },
    },
    en: {
        title: "Feature flags",
        description:
            "Choose who gets each feature. Changes take effect within a minute, with no deploy.",
        flags: {
            playgroundExample: {
                name: "Playground example",
                description:
                    "Shows a demo section in the playground and opens the route it calls.",
            },
        },
        mode: {
            label: "Who has access",
            off: "Off",
            on: "On for everyone",
            selected: "On for chosen accounts",
        },
        accounts: {
            label: "Add an account",
            placeholder: "Search by email",
            add: "Add",
            clear: "Clear choice",
            remove: "Remove",
            removeLabel: "Remove {account}",
            archived: "Archived account ({id})",
            teamHint: "Access applies to the person's whole organization.",
            listLabel: "Accounts with access",
            loadError:
                "Could not load people. Accounts already saved can still be edited.",
        },
        badges: {
            codeDefault: "Code default",
            reviewOverdue: "Review overdue",
        },
        reviewBy: "Review by {date}",
        empty: {
            title: "No flags declared",
            description:
                "Declare the first one in the SDK flag registry and it shows up here.",
        },
        actions: { save: "Save" },
        success: "Flag saved.",
        validations: {
            accountsRequired: "Add at least one account.",
            accountsMax: "Choose at most {max} accounts.",
            pickPending:
                "Click Add to include the chosen person, or clear the choice.",
        },
    },
    es: {
        title: "Control de funciones",
        description:
            "Elige quién usa cada función. El cambio se aplica en un minuto como máximo, sin despliegue.",
        flags: {
            playgroundExample: {
                name: "Ejemplo del playground",
                description:
                    "Muestra una sección de demostración en el playground y habilita la ruta que llama.",
            },
        },
        mode: {
            label: "Quién tiene acceso",
            off: "Desactivada",
            on: "Activada para todos",
            selected: "Activada para cuentas elegidas",
        },
        accounts: {
            label: "Agregar cuenta",
            placeholder: "Busca por correo",
            add: "Agregar",
            clear: "Limpiar selección",
            remove: "Quitar",
            removeLabel: "Quitar {account}",
            archived: "Cuenta archivada ({id})",
            teamHint: "El acceso vale para toda la organización de la persona.",
            listLabel: "Cuentas con acceso",
            loadError:
                "No se pudieron cargar las personas. Las cuentas ya guardadas se pueden editar.",
        },
        badges: {
            codeDefault: "Valor del código",
            reviewOverdue: "Revisión vencida",
        },
        reviewBy: "Revisar a más tardar el {date}",
        empty: {
            title: "Ningún control declarado",
            description:
                "Declara el primero en el registro de controles del SDK y aparecerá aquí.",
        },
        actions: { save: "Guardar" },
        success: "Control guardado.",
        validations: {
            accountsRequired: "Agrega al menos una cuenta.",
            accountsMax: "Elige como máximo {max} cuentas.",
            pickPending:
                "Haz clic en Agregar para incluir a la persona elegida, o limpia la selección.",
        },
    },
};
