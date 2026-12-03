import i18next from 'i18next';
import ar from './navigation-i18n/ar';
import en from './navigation-i18n/en';
import tr from './navigation-i18n/tr';

i18next.addResourceBundle('en', 'navigation', en);
i18next.addResourceBundle('tr', 'navigation', tr);
i18next.addResourceBundle('ar', 'navigation', ar);

const navAdminConfig = [
    {
        id: 'Administrativo',
        title: 'Administrativo',
        subtitle: '',
        type: 'group',
        icon: '',
        children: [
            {
                id: 'Home-component',
                title: 'Permissionário',
                translate: 'Permissionário',
                type: 'item',
                icon: 'heroicons-outline:home',
                url: 'admin',

            },
            {
                id: 'upload-component',
                title: 'Upload',
                translate: 'Upload',
                type: 'item',
                icon: 'heroicons-outline:upload',
                url: 'upload',
            },
            {
                id: 'trigger-component',
                title: 'trigger',
                translate: 'Disparo',
                type: 'item',
                icon: 'heroicons-solid:mail',
                url: 'disparo',
            },
            {
                id: 'report-component',
                title: 'report',
                translate: 'Relatórios',
                type: 'collapse',
                icon: 'heroicons-outline:document-report',
                children: [
                    {
                        id: 'report-permissionario-component',
                        title: 'Permissionário',
                        translate: 'Permissionário',
                        type: 'item',
                        icon: 'material-symbols-outlined:airport_shuttle',
                        url: 'relatorio/permissionario',
                    },
                    {
                        id: 'report-guardador-component',
                        title: 'Guardador',
                        translate: 'Guardador',
                        type: 'item',
                        icon: 'material-symbols-outlined:parking_sign',
                        url: 'relatorio/guardador',
                    },
                ],
            },
            {
                id: 'agentes-component',
                title: 'Guardador',
                translate: 'Guardador',
                type: 'item',
                icon: 'heroicons-outline:chart-bar',
                url: 'agentes',
            },
            {
                id: 'support',
                title: 'Suporte',
                translate: 'Suporte',
                type: 'item',
                icon: 'material-outline:contact_support',
                target: '_blank',
                url: 'https://transportes.prefeitura.rio/atendimentodigital/',
            },
        ]

    },
    {
        id: 'Financeiro',
        title: 'Financeiro',
        subtitle: '',
        type: 'collapse',
        icon: 'heroicons-outline:currency-dollar',
        children: [
            {
                id: 'ordem-pagamento-component',
                title: 'Ordens de Pagamento',
                translate: 'Ordens de Pagamento',
                type: 'collapse',
                icon: 'heroicons-outline:credit-card',
                children: [
                    {
                        id: 'ordem-pagamento-permissionario-component',
                        title: 'Permissionário',
                        translate: 'Permissionário',
                        type: 'item',
                        icon: 'material-symbols-outlined:airport_shuttle',
                        url: 'ordem-pagamento/permissionario',
                    },
                    {
                        id: 'ordem-pagamento-guardador-component',
                        title: 'Guardador',
                        translate: 'Guardador',
                        type: 'item',
                        icon: 'material-symbols-outlined:parking_sign',
                        url: 'ordem-pagamento/guardador',
                    },
                ],
            },
        ],
    },
    {
        id: 'Configuracoes',
        title: 'Configurações',
        subtitle: '',
        type: 'collapse',
        icon: 'heroicons-outline:cog',
        children: [
            {
                id: 'change-password-component',
                title: 'Alterar Senha',
                translate: 'Alterar Senha',
                type: 'item',
                icon: 'heroicons-outline:key',
                url: 'change-password',
            },
        ],
    },
];

export default navAdminConfig;
