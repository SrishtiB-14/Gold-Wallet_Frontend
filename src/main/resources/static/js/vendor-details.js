(() => {

    'use strict';


    // ================= DOM REFERENCES =================

    const $ = id => document.getElementById(id);

    const vendorId = document.body.dataset.vendorId;
    (() => {

        'use strict';


        // ================= DOM REFERENCES =================

        const $ = id => document.getElementById(id);

        const vendorId = document.body.dataset.vendorId;


        // ================= BACKEND URL =================

        const apiBase = (

            document.querySelector(
                'meta[name="vault-api-base"]'
            )?.content

            || 'http://localhost:8081'

        ).replace(/\/+$/, '');


        // ================= PAGINATION STATE =================

        let branches = [];

        let currentPage = 0;

        const pageSize = 10;


        // ================= FORMAT GOLD QUANTITY =================

        function formatQuantity(value) {

            if (value == null || value === '') {

                return '—';

            }

            const quantity = Number(value);

            if (!Number.isFinite(quantity)) {

                return '—';

            }

            return quantity.toLocaleString('en-IN', {

                minimumFractionDigits: 2,

                maximumFractionDigits: 8

            }) + ' g';

        }


        // ================= CREATE TABLE CELL =================

        function cell(value, className = '') {

            const td = document.createElement('td');

            td.textContent = value ?? '—';

            td.className = className;

            return td;

        }


        // ================= DISPLAY MESSAGE =================

        function showMessage(message) {

            const tr = document.createElement('tr');

            const td = cell(message, 'vendor-empty');

            td.colSpan = 7;

            tr.append(td);

            $('branchTableBody').replaceChildren(tr);

        }


        // ================= DISPLAY VENDOR INFORMATION =================

        function renderVendorInformation(vendor) {

            // Vendor name

            $('vendorName').textContent =

                vendor.vendorName ?? '—';


            // Vendor email

            $('vendorEmail').textContent =

                vendor.contactEmail ?? '—';


            // Vendor description

            $('vendorDescription').textContent =

                vendor.description?.trim()

                || 'No description available.';


            // Vendor website

            const website = $('vendorWebsite');

            const websiteUrl = vendor.websiteUrl?.trim();

            website.removeAttribute('href');

            if (!websiteUrl) {

                website.textContent =

                    'Website not available.';

                return;

            }

            website.textContent = websiteUrl;

            try {

                const url = new URL(websiteUrl);

                if (

                    url.protocol === 'http:' ||

                    url.protocol === 'https:'

                ) {

                    website.href = url.href;

                }

            } catch {

                // Invalid URLs are displayed as plain text.

            }

        }


        // ================= RENDER BRANCHES =================

        function renderBranches() {

            const tbody = $('branchTableBody');

            tbody.replaceChildren();

            if (branches.length === 0) {

                showMessage(
                    'No branches found for this vendor.'
                );

                $('branchRange').textContent =

                    'Showing 0 records';

                $('branchPagination').replaceChildren();

                return;

            }

            const start = currentPage * pageSize;

            const end = Math.min(

                start + pageSize,

                branches.length

            );

            const records = branches.slice(start, end);

            for (const branch of records) {

                const tr = document.createElement('tr');

                tr.append(

                    cell(
                        branch.branchId,
                        'branch-id-cell'
                    ),

                    cell(
                        branch.street,
                        'branch-street-cell'
                    ),

                    cell(branch.city),

                    cell(branch.state),

                    cell(branch.postalCode),

                    cell(branch.country),

                    cell(

                        formatQuantity(branch.quantity),

                        'branch-quantity-cell'

                    )

                );

                tbody.append(tr);

            }

            $('branchRange').textContent =

                `Showing ${start + 1}–${end} of ` +

                `${branches.length} records`;

            renderPagination();

        }


        // ================= PAGINATION BUTTON =================

        function pageButton(label, page, disabled = false) {

            const button = document.createElement('button');

            button.type = 'button';

            button.className = 'branch-page-btn';

            button.textContent = label;

            button.disabled = disabled;

            button.addEventListener('click', () => {

                currentPage = page;

                renderBranches();

            });

            return button;

        }


        // ================= RENDER PAGINATION =================

        function renderPagination() {

            const nav = $('branchPagination');

            nav.replaceChildren();

            const totalPages = Math.ceil(

                branches.length / pageSize

            );

            if (totalPages <= 1) {

                return;

            }

            // Previous page

            nav.append(

                pageButton(

                    '‹',

                    currentPage - 1,

                    currentPage === 0

                )

            );


            // Page numbers

            const pages = [...new Set([

                0,

                currentPage - 1,

                currentPage,

                currentPage + 1,

                totalPages - 1

            ].filter(

                page => page >= 0 && page < totalPages

            ))].sort((a, b) => a - b);

            let previous = -1;

            for (const page of pages) {

                if (previous >= 0 && page > previous + 1) {

                    const dots = document.createElement('span');

                    dots.textContent = '…';

                    nav.append(dots);

                }

                const button = pageButton(

                    page + 1,

                    page

                );

                if (page === currentPage) {

                    button.classList.add('active');

                    button.setAttribute(

                        'aria-current',

                        'page'

                    );

                }

                nav.append(button);

                previous = page;

            }


            // Next page

            nav.append(

                pageButton(

                    '›',

                    currentPage + 1,

                    currentPage === totalPages - 1

                )

            );

        }


        // ================= FETCH VENDOR DETAILS =================

        async function loadVendorDetails() {

            $('vendorError').hidden = true;

            try {

                if (!vendorId || !/^\d+$/.test(vendorId)) {

                    throw new Error('Invalid vendor ID.');

                }

                const response = await fetch(

                    `${apiBase}/sonali/${encodeURIComponent(vendorId)}/branches`

                );

                if (!response.ok) {

                    if (response.status === 404) {

                        throw new Error('Vendor not found.');

                    }

                    throw new Error(

                        `Unable to load vendor details (${response.status}).`

                    );

                }

                const result = await response.json();

                if (!Array.isArray(result?.branches)) {

                    throw new Error(

                        'Invalid vendor branch response.'

                    );

                }


                // Display vendor information

                renderVendorInformation(result);


                // Set browser title

                document.title =

                    `${result.vendorName || 'Vendor'} | Branch Details`;


                // Store branch records

                branches = result.branches;

                currentPage = 0;


                // Display branch table

                renderBranches();

            } catch (error) {

                // Reset vendor details

                $('vendorName').textContent =

                    'Unable to load vendor';

                $('vendorEmail').textContent = '—';

                $('vendorDescription').textContent =

                    'Description unavailable.';

                $('vendorWebsite').textContent =

                    'Website unavailable.';

                $('vendorWebsite').removeAttribute('href');


                // Display error message

                $('vendorError').textContent =

                    error.message;

                $('vendorError').hidden = false;


                // Reset branch records

                branches = [];

                currentPage = 0;

                $('branchRange').textContent =

                    'Unable to load records';

                $('branchPagination').replaceChildren();

                showMessage(

                    'Vendor branch records unavailable.'

                );

            }

        }


        // ================= INITIALIZE PAGE =================

        loadVendorDetails();

    })();

    // ================= BACKEND URL =================

    const apiBase = (

        document.querySelector(
            'meta[name="vault-api-base"]'
        )?.content

        || 'http://localhost:8081'

    ).replace(/\/+$/, '');


    // ================= PAGINATION STATE =================

    let branches = [];

    let currentPage = 0;

    const pageSize = 10;


    // ================= FORMAT GOLD QUANTITY =================

    function formatQuantity(value) {

        if (value == null || value === '') {

            return '—';

        }

        const quantity = Number(value);

        if (!Number.isFinite(quantity)) {

            return '—';

        }

        return quantity.toLocaleString('en-IN', {

            minimumFractionDigits: 2,

            maximumFractionDigits: 8

        }) + ' g';

    }


    // ================= CREATE TABLE CELL =================

    function cell(value, className = '') {

        const td = document.createElement('td');

        td.textContent = value ?? '—';

        td.className = className;

        return td;

    }


    // ================= DISPLAY MESSAGE =================

    function showMessage(message) {

        const tr = document.createElement('tr');

        const td = cell(message, 'vendor-empty');

        td.colSpan = 7;

        tr.append(td);

        $('branchTableBody').replaceChildren(tr);

    }


    // ================= DISPLAY VENDOR INFORMATION =================

    function renderVendorInformation(vendor) {

        // Vendor name

        $('vendorName').textContent =

            vendor.vendorName ?? '—';


        // Vendor email

        $('vendorEmail').textContent =

            vendor.contactEmail ?? '—';


        // Vendor description

        $('vendorDescription').textContent =

            vendor.description?.trim()

            || 'No description available.';


        // Vendor website

        const website = $('vendorWebsite');

        const websiteUrl = vendor.websiteUrl?.trim();

        website.removeAttribute('href');

        if (!websiteUrl) {

            website.textContent =

                'Website not available.';

            return;

        }

        website.textContent = websiteUrl;

        try {

            const url = new URL(websiteUrl);

            if (

                url.protocol === 'http:' ||

                url.protocol === 'https:'

            ) {

                website.href = url.href;

            }

        } catch {

            // Invalid URLs are displayed as plain text.

        }

    }


    // ================= RENDER BRANCHES =================

    function renderBranches() {

        const tbody = $('branchTableBody');

        tbody.replaceChildren();

        if (branches.length === 0) {

            showMessage(
                'No branches found for this vendor.'
            );

            $('branchRange').textContent =

                'Showing 0 records';

            $('branchPagination').replaceChildren();

            return;

        }

        const start = currentPage * pageSize;

        const end = Math.min(

            start + pageSize,

            branches.length

        );

        const records = branches.slice(start, end);

        for (const branch of records) {

            const tr = document.createElement('tr');

            tr.append(

                cell(
                    branch.branchId,
                    'branch-id-cell'
                ),

                cell(
                    branch.street,
                    'branch-street-cell'
                ),

                cell(branch.city),

                cell(branch.state),

                cell(branch.postalCode),

                cell(branch.country),

                cell(

                    formatQuantity(branch.quantity),

                    'branch-quantity-cell'

                )

            );

            tbody.append(tr);

        }

        $('branchRange').textContent =

            `Showing ${start + 1}–${end} of ` +

            `${branches.length} records`;

        renderPagination();

    }


    // ================= PAGINATION BUTTON =================

    function pageButton(label, page, disabled = false) {

        const button = document.createElement('button');

        button.type = 'button';

        button.className = 'branch-page-btn';

        button.textContent = label;

        button.disabled = disabled;

        button.addEventListener('click', () => {

            currentPage = page;

            renderBranches();

        });

        return button;

    }


    // ================= RENDER PAGINATION =================

    function renderPagination() {

        const nav = $('branchPagination');

        nav.replaceChildren();

        const totalPages = Math.ceil(

            branches.length / pageSize

        );

        if (totalPages <= 1) {

            return;

        }

        // Previous page

        nav.append(

            pageButton(

                '‹',

                currentPage - 1,

                currentPage === 0

            )

        );


        // Page numbers

        const pages = [...new Set([

            0,

            currentPage - 1,

            currentPage,

            currentPage + 1,

            totalPages - 1

        ].filter(

            page => page >= 0 && page < totalPages

        ))].sort((a, b) => a - b);

        let previous = -1;

        for (const page of pages) {

            if (previous >= 0 && page > previous + 1) {

                const dots = document.createElement('span');

                dots.textContent = '…';

                nav.append(dots);

            }

            const button = pageButton(

                page + 1,

                page

            );

            if (page === currentPage) {

                button.classList.add('active');

                button.setAttribute(

                    'aria-current',

                    'page'

                );

            }

            nav.append(button);

            previous = page;

        }


        // Next page

        nav.append(

            pageButton(

                '›',

                currentPage + 1,

                currentPage === totalPages - 1

            )

        );

    }


    // ================= FETCH VENDOR DETAILS =================

    async function loadVendorDetails() {

        $('vendorError').hidden = true;

        try {

            if (!vendorId || !/^\d+$/.test(vendorId)) {

                throw new Error('Invalid vendor ID.');

            }

            const response = await fetch(

                `${apiBase}/sonali/${encodeURIComponent(vendorId)}/branches`

            );

            if (!response.ok) {

                if (response.status === 404) {

                    throw new Error('Vendor not found.');

                }

                throw new Error(

                    `Unable to load vendor details (${response.status}).`

                );

            }

            const result = await response.json();

            if (!Array.isArray(result?.branches)) {

                throw new Error(

                    'Invalid vendor branch response.'

                );

            }


            // Display vendor information

            renderVendorInformation(result);


            // Set browser title

            document.title =

                `${result.vendorName || 'Vendor'} | Branch Details`;


            // Store branch records

            branches = result.branches;

            currentPage = 0;


            // Display branch table

            renderBranches();

        } catch (error) {

            // Reset vendor details

            $('vendorName').textContent =

                'Unable to load vendor';

            $('vendorEmail').textContent = '—';

            $('vendorDescription').textContent =

                'Description unavailable.';

            $('vendorWebsite').textContent =

                'Website unavailable.';

            $('vendorWebsite').removeAttribute('href');


            // Display error message

            $('vendorError').textContent =

                error.message;

            $('vendorError').hidden = false;


            // Reset branch records

            branches = [];

            currentPage = 0;

            $('branchRange').textContent =

                'Unable to load records';

            $('branchPagination').replaceChildren();

            showMessage(

                'Vendor branch records unavailable.'

            );

        }

    }


    // ================= INITIALIZE PAGE =================

    loadVendorDetails();

})();