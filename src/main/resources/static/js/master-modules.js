(() => {

    // ================= FIELD HELPERS =================

    const field = (
        key,
        label,
        kind = 'text',
        options = {}
    ) => ({
        key,
        label,
        kind,
        ...options
    });

    const id = (key, label) =>
        field(key, label, 'id');

    const date = field(
        'createdAt',
        'Created at',
        'date',
        {
            showInTable: false
        }
    );


    // ================= ADDRESS FIELDS =================

    const addressFields = () => [

        field('street', 'Street address', 'textarea', {
            required: true,
            maxLength: 255,
            section: 'Address details'
        }),

        field('city', 'City', 'text', {
            required: true,
            maxLength: 200
        }),

        field('state', 'State', 'text', {
            required: true,
            maxLength: 200
        }),

        field('postalCode', 'Postal code', 'text', {
            required: true,
            maxLength: 20
        }),

        field('country', 'Country', 'text', {
            required: true,
            maxLength: 100,
            defaultValue: 'India'
        })

    ];


    // ================= USER FORM FIELDS =================

    const userFormFields = [

        field('name', 'Name', 'text', {
            required: true,
            maxLength: 100
        }),

        field('email', 'Email', 'email', {
            required: true,
            maxLength: 100
        }),

        ...addressFields()

    ];


    // ================= MODULE DEFINITIONS =================

    const modules = {

        // ==========================================
        // ARAVINTH, KAVYA AND SRISHTI
        // ==========================================

        users: {

            key: 'users',

            title: 'Users',

            singular: 'user',

            table: 'users',

            description:
                'Manage user records in the shared database.',

            // ADD USER FORM

            createFields: userFormFields,

            // EDIT USER FORM

            editFields: userFormFields,

            // TABLE COLUMNS

            fields: [

                id('userId', 'User ID'),

                field('name', 'Name', 'text', {
                    required: true,
                    maxLength: 100
                }),

                field('email', 'Email', 'email', {
                    required: true,
                    maxLength: 100
                }),

                field('balance', 'Wallet balance', 'money', {
                    readOnly: true
                }),

                date

            ]

        },


        // ==========================================
        // SONALI - VENDORS MODULE
        // ==========================================

        vendors: {

            key: 'vendors',

            title: 'Vendors',

            singular: 'vendor',

            table: 'vendors',

            description:
                'Manage vendor contact details, gold quantity and prices.',

            fields: [

                id('vendorId', 'Vendor ID'),

                field('vendorName', 'Vendor name', 'text', {
                    required: true,
                    maxLength: 100
                }),

                // Hidden from table.
                // Available in Add and Edit forms.

                field('description', 'Description', 'textarea', {
                    maxLength: 16000,
                    showInTable: false
                }),

                field('contactPersonName', 'Contact person', 'text', {
                    maxLength: 100
                }),

                field('contactEmail', 'Contact email', 'email', {
                    maxLength: 100
                }),

                field('contactPhone', 'Contact phone', 'text', {
                    maxLength: 20
                }),

                // Hidden from table.
                // Available in Add and Edit forms.

                field('websiteUrl', 'Website URL', 'url', {
                    maxLength: 255,
                    showInTable: false
                }),

                field('totalGoldQuantity', 'Gold quantity (g)', 'number', {
                    required: true,
                    defaultValue: '0.00'
                }),

                field('currentGoldPrice', 'Gold price (₹)', 'money', {
                    required: true
                }),

                date

            ]

        },


        // ==========================================
        // ALTAMASH - VENDOR BRANCHES MODULE
        // ==========================================

        branches: {

            key: 'branches',

            title: 'Vendor Branches',

            singular: 'vendor branch',

            table: 'vendor_branches',

            description:
                'Manage vendor branches, addresses and gold inventory.',

            // ADD AND EDIT FORM

            createFields: [

                field('vendorName', 'Vendor', 'select', {
                    required: true,
                    lookup: 'vendors',
                    valueType: 'string'
                }),

                field('quantity', 'Gold quantity (g)', 'number', {
                    required: true,
                    defaultValue: '0.00'
                }),

                ...addressFields()

            ],

            // TABLE COLUMNS

            fields: [

                id('branchId', 'Branch ID'),

                field('vendorName', 'Vendor name', 'text', {
                    readOnly: true
                }),

                field('addressLabel', 'Address', 'text', {
                    readOnly: true
                }),

                field('quantity', 'Gold quantity (g)', 'number', {
                    required: true,
                    defaultValue: '0.00'
                }),

                date

            ]

        }

    };


    // ================= INITIALIZE SELECTED MODULE =================

    const module = modules[
        document.body.dataset.module
        ];

    if (module) {

        window.Vault.init(module);

    }

})();