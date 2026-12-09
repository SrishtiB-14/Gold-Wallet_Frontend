window.Vault = (() => {

    'use strict';

    // ======================================================
    // DOM AND APPLICATION STATE
    // ======================================================

    const $ = id => document.getElementById(id);
    const icons = window.VAULT_ICONS;

    let m;
    let data;
    let current = 0;
    let mode;
    let selected;
    let seq = 0;
    let dialogSeq = 0;
    let initialized = false;
    let toastTimer;

    let searchTerm = '';
    let searchTimer;

    // ======================================================
    // UTILITY FUNCTIONS
    // ======================================================

    function text(tag, content, cls) {
        const e = document.createElement(tag);

        e.textContent = content ?? '';

        if (cls) {
            e.className = cls;
        }

        return e;
    }

    const idField = () => m.fields[0].key;

    const tableFields = () =>
        m.fields.filter(f => f.showInTable !== false);


    // ======================================================
    // BACKEND CONFIGURATION
    // ======================================================

    const apiBase = (
        document.querySelector(
            'meta[name="vault-api-base"]'
        )?.content || 'http://localhost:8081'
    ).replace(/\/+$/, '');

    const member = document.body.dataset.member
        ?.trim()
        .toLowerCase();


    // ======================================================
    // MEMBER API ENDPOINTS
    // ======================================================

    const userEndpoints = {
        aravinth: '/aravinth/users',
        kavya: '/kavya/Users',
        srishti: '/srishti/users'
    };

    const usesUserApi = () =>
        m.key === 'users' &&
        Boolean(userEndpoints[member]);

    const isGoldModule = () =>
        member === 'srishti' &&
        m.key === 'users';

    const isVendorModule = () =>
        member === 'sonali' &&
        m.key === 'vendors';

    const isBranchModule = () =>
        member === 'altamash' &&
        m.key === 'branches';


    // ======================================================
    // REST API IMPLEMENTATION
    // ======================================================

    const api = window.VAULT_ADAPTER || {

        async request(url, opts) {

            let response;

            try {

                response = await fetch(
                    apiBase + url,
                    opts
                );

            } catch (error) {

                throw new Error(
                    'Cannot reach the backend at ' +
                    apiBase +
                    '. Check whether the backend is running ' +
                    'and CORS is configured.'
                );
            }

            const body = await response.text();

            let json;

            try {
                json = JSON.parse(body);
            } catch {
                json = body;
            }

            if (!response.ok) {

                throw new Error(
                    json?.message ||
                    json?.detail ||
                    (typeof json === 'string' && json) ||
                    `Request failed (${response.status}).`
                );
            }

            return json;
        },


        // ==================================================
        // NORMALIZE PAGINATED API RESPONSE
        // ==================================================

        normalizePage(
            result,
            page,
            size,
            mapper = row => row
        ) {

            if (!Array.isArray(result?.content)) {

                throw new Error(
                    'Invalid paginated response.'
                );
            }

            return {

                rows: result.content.map(mapper),

                page: result.number ??
                      result.page?.number ??
                      page,

                size: result.size ??
                      result.page?.size ??
                      size,

                total: result.totalElements ??
                       result.page?.totalElements ??
                       0,

                totalPages: result.totalPages ??
                            result.page?.totalPages ??
                            0
            };
        },


        // ==================================================
        // FETCH MASTER TABLE WITH SEARCH
        // ==================================================

        async page(key, page, size, search = '') {

            const params = new URLSearchParams({
                page,
                size
            });

            if (search.trim()) {
                params.set('search', search.trim());
            }


            // ==============================================
            // ARAVINTH, KAVYA AND SRISHTI
            // SERVER-SIDE SEARCH AND PAGINATION
            // ==============================================

            if (
                key === 'users' &&
                userEndpoints[member]
            ) {

                const result = await this.request(
                    `${userEndpoints[member]}/page?${params}`
                );

                return this.normalizePage(
                    result,
                    page,
                    size,
                    user => ({
                        ...user,
                        name: user.name ?? user.username
                    })
                );
            }


            // ==============================================
            // ALTAMASH - VENDOR BRANCHES
            // SERVER-SIDE SEARCH AND PAGINATION
            // ==============================================

            if (
                member === 'altamash' &&
                key === 'branches'
            ) {

                const result = await this.request(
                    `/api/vendor-branches?${params}`
                );

                return this.normalizePage(
                    result,
                    page,
                    size,
                    branch => ({

                        ...branch,

                        addressLabel:
                            branch.addressLabel ??
                            [
                                branch.street,
                                branch.city,
                                branch.state,
                                branch.postalCode,
                                branch.country
                            ]
                                .filter(Boolean)
                                .join(', ')
                    })
                );
            }


            // ==============================================
            // SONALI - VENDORS
            // FRONTEND SEARCH AND PAGINATION
            // ==============================================

            if (
                member === 'sonali' &&
                key === 'vendors'
            ) {

                // Use the existing backend API.
                // No /sonali/vendors/page endpoint required.

                const result = await this.request(
                    '/sonali/vendors'
                );

                if (!Array.isArray(result)) {

                    throw new Error(
                        'Invalid vendor list response.'
                    );
                }

                const keyword = String(search ?? '')
                    .trim()
                    .toLowerCase();


                // Search across all vendor records

                const filtered = result.filter(vendor => {

                    if (!keyword) {
                        return true;
                    }

                    return [

                        vendor.vendorId,

                        vendor.vendorName,

                        vendor.contactPersonName,

                        vendor.contactEmail,

                        vendor.contactPhone,

                        vendor.description,

                        vendor.websiteUrl

                    ].some(value =>

                        String(value ?? '')
                            .toLowerCase()
                            .includes(keyword)
                    );
                });


                // Sort vendors by ID

                filtered.sort(
                    (a, b) =>
                        Number(a.vendorId) -
                        Number(b.vendorId)
                );


                // Calculate pagination

                const total = filtered.length;

                const totalPages = Math.ceil(
                    total / size
                );

                const safePage = Math.min(
                    Math.max(page, 0),
                    Math.max(totalPages - 1, 0)
                );

                const start = safePage * size;


                // Return paginated results

                return {

                    rows: filtered.slice(
                        start,
                        start + size
                    ),

                    page: safePage,

                    size,

                    total,

                    totalPages
                };
            }


            throw new Error(
                'Unsupported member or module.'
            );
        },


        // ==================================================
        // VENDOR DROPDOWN OPTIONS
        // ==================================================

        async options(key) {

            if (key !== 'vendors') {

                throw new Error(
                    'Unsupported dropdown: ' + key
                );
            }

            const vendors = await this.request(
                '/sonali/vendors'
            );

            if (!Array.isArray(vendors)) {

                throw new Error(
                    'Invalid vendor list.'
                );
            }

            return [...new Set(

                vendors
                    .map(v => v.vendorName)
                    .filter(name =>
                        typeof name === 'string' &&
                        name.trim()
                    )

            )]
                .sort((a, b) => a.localeCompare(b))
                .map(name => ({
                    value: name,
                    label: name
                }));
        },


        // ==================================================
        // CREATE OR UPDATE RECORD
        // ==================================================

        save(key, id, values) {

            let endpoint;


            // Users

            if (
                key === 'users' &&
                userEndpoints[member]
            ) {

                endpoint = userEndpoints[member];
            }


            // Sonali

            else if (
                member === 'sonali' &&
                key === 'vendors'
            ) {

                endpoint = '/sonali';
            }


            // Altamash

            else if (
                member === 'altamash' &&
                key === 'branches'
            ) {

                endpoint = '/api/vendor-branches';
            }

            else {

                throw new Error(
                    'Unsupported member or module.'
                );
            }


            // Append record ID during editing

            if (id != null) {

                endpoint +=
                    '/' + encodeURIComponent(id);
            }


            // POST or PUT

            return this.request(endpoint, {

                method: id == null
                    ? 'POST'
                    : 'PUT',

                headers: {
                    'Content-Type': 'application/json'
                },

                body: JSON.stringify(values)

            });
        }

    };


    // ======================================================
    // FORMAT TABLE VALUES
    // ======================================================

    function format(f, v) {

        if (v == null || v === '') {
            return '—';
        }


        // Currency

        if (f.kind === 'money') {

            return '₹' + Number(v).toLocaleString(
                'en-IN',
                {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2
                }
            );
        }


        // Numeric values

        if (f.kind === 'number') {

            return Number(v).toLocaleString(
                'en-IN',
                {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2
                }
            );
        }


        // Date and time

        if (f.kind === 'date') {

            return String(v)
                .replace('T', ' ')
                .slice(0, 19);
        }

        return String(v);
    }


    // ======================================================
    // TOAST NOTIFICATION
    // ======================================================

    function toast(message, error = false) {

        const e = $('toast');

        e.textContent = message;

        e.className = error ? 'error' : '';

        e.hidden = false;

        clearTimeout(toastTimer);

        toastTimer = setTimeout(() => {

            e.hidden = true;

        }, 3500);
    }


    // ======================================================
    // CREATE BUTTON
    // ======================================================

    function button(label, icon, cls, fn) {

        const b = document.createElement('button');

        b.type = 'button';

        b.className = cls;

        b.innerHTML = icons[icon] || '';

        b.append(
            document.createTextNode(label)
        );

        b.addEventListener('click', fn);

        return b;
    }


    // ======================================================
    // SVG ICON HELPER
    // ======================================================

    const svg = content => `

        <svg viewBox="0 0 24 24"
             fill="none"
             stroke="currentColor"
             stroke-width="1.7"
             stroke-linecap="round"
             stroke-linejoin="round"
             aria-hidden="true">

            ${content}

        </svg>

    `;


    // ======================================================
    // PAYMENTS ICON
    // ======================================================

    const walletIcon = svg(`

        <path d="M20 8V6a2 2 0 0 0-2-2H5
                 a2 2 0 0 0 0 4h15
                 a2 2 0 0 1 2 2v8
                 a2 2 0 0 1-2 2H5
                 a3 3 0 0 1-3-3V6"/>

        <path d="M22 12h-5a2 2 0 0 0 0 4h5"/>

        <circle cx="17" cy="14" r=".5"/>

    `);


    // ======================================================
    // PHYSICAL GOLD ICON
    // ======================================================

    const physicalIcon = svg(`

        <path d="m3 16 3-8h12l3 8H3Z"/>

        <path d="m6 8 3 8"/>

        <path d="m18 8-3 8"/>

    `);


    // ======================================================
    // VIRTUAL GOLD ICON
    // ======================================================

    const coinIcon = svg(`

        <circle cx="9" cy="9" r="6"/>

        <path d="M9 6v6"/>

        <path d="M15.1 9.5A6 6 0 1 1 9.5 15.1"/>

        <path d="M16 14v3"/>

    `);


    // ======================================================
    // VENDOR BRANCH ICON
    // ======================================================

    const branchIcon = svg(`

        <rect x="9" y="2"
              width="6" height="6" rx="1"/>

        <path d="M12 8v5M5 16v-3h14v3"/>

        <rect x="2" y="16"
              width="6" height="6" rx="1"/>

        <rect x="16" y="16"
              width="6" height="6" rx="1"/>

    `);


    // ======================================================
    // TRANSACTION ICON
    // ======================================================

    const transactionIcon = svg(`

        <path d="M4 7h16"/>

        <path d="m16 3 4 4-4 4"/>

        <path d="M20 17H4"/>

        <path d="m8 13-4 4 4 4"/>

    `);


    // ======================================================
    // CREATE DETAILS PAGE LINK
    // ======================================================

    function detailLink(
        label,
        icon,
        cls,
        href,
        title
    ) {

        const link = document.createElement('a');

        link.className = 'action ' + cls;

        link.href = href;

        link.title = title;

        link.innerHTML = icon;

        link.append(
            text('span', label)
        );

        return link;
    }


    // ======================================================
    // SRISHTI - VIRTUAL GOLD DETAILS
    // ======================================================

    function openGoldDetails(row) {

        if (
            !isGoldModule() ||
            row.userId == null
        ) {
            return;
        }

        window.location.href =
            `/modules/srishti/users/${encodeURIComponent(row.userId)}/gold`;
    }


    // ======================================================
    // INITIALIZE MASTER TABLE
    // ======================================================

    function init(module) {

        m = module;

        current = 0;

        data = null;

        $('pageSize').value = '10';


        // ==============================================
        // INITIALIZE SEARCH
        // ==============================================

        searchTerm = '';

        $('masterSearch').value = '';

        $('clearMasterSearch').hidden = true;


        // Search placeholder for each module

        const placeholders = {

            users: 'Search name or email...',

            vendors: 'Search vendor or contact...',

            branches: 'Search vendor or address...'
        };

        $('masterSearch').placeholder =
            placeholders[m.key] ||
            'Search records...';


        // ==============================================
        // INITIALIZE PAGE CONTENT
        // ==============================================

        $('moduleTitle').textContent =
            m.title;

        $('moduleDescription').textContent =
            m.description;

        $('headingIcon').innerHTML =
            icons.users;

        $('addLabel').textContent =
            'Add ' + m.singular;

        $('tableName').textContent =
            'Table: ' + m.table;

        $('sourceNote').textContent =
            window.VAULT_ADAPTER

                ? 'Preview data · Changes stay in this browser session.'

                : 'Records are loaded through the backend REST API.';


        // ==============================================
        // GENERATE TABLE HEADINGS
        // ==============================================

        $('tableHead').replaceChildren(

            ...tableFields().map(
                f => text('th', f.label)
            ),

            text('th', 'Actions')
        );


        // ==============================================
        // REGISTER EVENT LISTENERS
        // ==============================================

        if (!initialized) {

            initialized = true;


            // ==========================================
            // SEARCH INPUT
            // ==========================================

            $('masterSearch').addEventListener(
                'input',
                () => {

                    const input = $('masterSearch');

                    const next = input.value.trim();

                    $('clearMasterSearch').hidden =
                        !input.value;


                    // Avoid duplicate requests

                    if (next === searchTerm) {
                        return;
                    }

                    searchTerm = next;


                    // Cancel previous search timer

                    clearTimeout(searchTimer);


                    // Ignore previous API responses

                    ++seq;


                    // Display searching state

                    empty('Searching records…');

                    $('pagination').replaceChildren();

                    $('range').textContent =
                        'Searching…';

                    $('total').textContent =
                        '— records';


                    // Search after 300ms

                    searchTimer = setTimeout(
                        () => load(0),
                        300
                    );

                }
            );


            // ==========================================
            // CLEAR SEARCH
            // ==========================================

            $('clearMasterSearch').addEventListener(
                'click',
                () => {

                    $('masterSearch').value = '';

                    $('clearMasterSearch').hidden = true;

                    searchTerm = '';

                    load(0);

                    $('masterSearch').focus();
                }
            );


            // ==========================================
            // ROWS PER PAGE
            // ==========================================

            $('pageSize').addEventListener(
                'change',
                () => load(0)
            );


            // ==========================================
            // ADD RECORD
            // ==========================================

            $('addRecord').addEventListener(
                'click',
                () => open('add')
            );


            // ==========================================
            // CLOSE DIALOG
            // ==========================================

            $('closeDialog').addEventListener(
                'click',
                close
            );

            $('cancelDialog').addEventListener(
                'click',
                close
            );


            // ==========================================
            // SAVE RECORD
            // ==========================================

            $('recordForm').addEventListener(
                'submit',
                save
            );


            // ==========================================
            // DIALOG CLOSE EVENT
            // ==========================================

            $('recordDialog').addEventListener(
                'close',
                () => {

                    if (!$('recordDialog').open) {
                        dialogSeq++;
                    }
                }
            );

        }


        // Load first page

        load(0);
    }


    // ======================================================
    // LOAD DATABASE RECORDS
    // ======================================================

    async function load(page) {

        clearTimeout(searchTimer);

        const token = ++seq;

        const module = m;

        const size = Number(
            $('pageSize').value
        );


        // ==============================================
        // LOADING STATE
        // ==============================================

        empty('Loading records…');

        $('pagination').replaceChildren();

        $('range').textContent =
            'Loading…';

        $('total').textContent =
            '— records';


        try {

            // Fetch records with search keyword

            const result = await api.page(
                module.key,
                page,
                size,
                searchTerm
            );


            // Ignore outdated responses

            if (token !== seq) {
                return;
            }


            // Handle invalid page numbers

            if (
                result.totalPages > 0 &&
                page >= result.totalPages
            ) {

                return load(
                    result.totalPages - 1
                );
            }


            // Store result

            data = result;

            current = result.page;


            // Display table

            render();

        } catch (e) {

            if (token !== seq) {
                return;
            }

            empty(e.message, true);

            $('range').textContent =
                'Unable to load records';
        }
    }


    // ======================================================
    // EMPTY TABLE MESSAGE
    // ======================================================

    function empty(message, error = false) {

        const tr = document.createElement('tr');

        const td = text(
            'td',
            message,
            'empty' + (error ? ' error' : '')
        );

        td.colSpan =
            tableFields().length + 1;

        tr.append(td);

        $('tableBody').replaceChildren(tr);
    }


    // ======================================================
    // RENDER MASTER TABLE
    // ======================================================

    function render() {

        const tbody = $('tableBody');

        tbody.replaceChildren();


        // No records

        if (!data.rows.length) {

            empty(

                searchTerm

                    ? 'No matching records found.'

                    : 'No records found. Add a record to get started.'
            );
        }


        // ==============================================
        // GENERATE TABLE ROWS
        // ==============================================

        for (const row of data.rows) {

            const tr = document.createElement('tr');


            // ==========================================
            // GENERATE TABLE COLUMNS
            // ==========================================

            for (const f of tableFields()) {

                const value = format(
                    f,
                    row[f.key]
                );

                const td = text(
                    'td',
                    value,

                    f.kind === 'id'

                        ? 'id-cell'

                        : f.kind === 'money'

                            ? 'money-cell'

                            : f.key === 'name' ||
                              f.key === 'vendorName'

                                ? 'name-cell'

                                : ''
                );

                td.title = value;


                // ======================================
                // SRISHTI - CLICKABLE USER NAME
                // ======================================

                if (
                    isGoldModule() &&
                    f.key === 'name' &&
                    row.userId != null
                ) {

                    const nameButton = text(
                        'button',
                        value,
                        'gold-user-link'
                    );

                    nameButton.type = 'button';

                    nameButton.title =
                        'View virtual gold holdings';

                    nameButton.addEventListener(
                        'click',
                        () => openGoldDetails(row)
                    );

                    td.replaceChildren(nameButton);
                }

                tr.append(td);
            }


            // ==========================================
            // ACTION BUTTONS
            // ==========================================

            const td = document.createElement('td');

            const actions = document.createElement('div');

            actions.className = 'actions';


            // ==========================================
            // ARAVINTH - PAYMENTS
            // ==========================================

            if (
                member === 'aravinth' &&
                m.key === 'users' &&
                row.userId != null
            ) {

                actions.append(

                    detailLink(
                        'Payments',
                        walletIcon,
                        'payment-action',

                        `/modules/aravinth/users/${encodeURIComponent(row.userId)}/payments`,

                        'View user payment history'
                    )
                );
            }


            // ==========================================
            // KAVYA - PHYSICAL GOLD
            // ==========================================

            else if (
                member === 'kavya' &&
                m.key === 'users' &&
                row.userId != null
            ) {

                actions.append(

                    detailLink(
                        'Physical Gold',
                        physicalIcon,
                        'physical-action',

                        `/modules/kavya/users/${encodeURIComponent(row.userId)}/physical-gold`,

                        'View physical gold transactions'
                    )
                );
            }


            // ==========================================
            // SRISHTI - GOLD HOLDINGS
            // ==========================================

            else if (
                isGoldModule() &&
                row.userId != null
            ) {

                actions.append(

                    detailLink(
                        'Gold Holdings',
                        coinIcon,
                        'gold-action',

                        `/modules/srishti/users/${encodeURIComponent(row.userId)}/gold`,

                        'View virtual gold holdings'
                    )
                );
            }


            // ==========================================
            // SONALI - VENDOR BRANCHES
            // ==========================================

            else if (
                isVendorModule() &&
                row.vendorId != null
            ) {

                actions.append(

                    detailLink(
                        'Branches',
                        branchIcon,
                        'branch-action',

                        `/modules/sonali/vendors/${encodeURIComponent(row.vendorId)}/branches`,

                        'View vendor branches'
                    )
                );
            }


            // ==========================================
            // ALTAMASH - BRANCH TRANSACTIONS
            // ==========================================

            else if (
                isBranchModule() &&
                row.branchId != null
            ) {

                actions.append(

                    detailLink(
                        'Transactions',
                        transactionIcon,
                        'transaction-action',

                        `/modules/altamash/branches/${encodeURIComponent(row.branchId)}/transactions`,

                        'View branch transaction history'
                    )
                );
            }


            // ==========================================
            // DEFAULT VIEW BUTTON
            // ==========================================

            else {

                actions.append(

                    button(
                        'View',
                        'eye',
                        'action',
                        () => open('view', row)
                    )
                );
            }


            // ==========================================
            // EDIT BUTTON
            // ==========================================

            actions.append(

                button(
                    'Edit',
                    'edit',
                    'action edit',
                    () => open('edit', row)
                )
            );


            td.append(actions);

            tr.append(td);

            tbody.append(tr);
        }


        // ==============================================
        // TOTAL RECORD COUNT
        // ==============================================

        $('total').textContent =
            data.total + ' records';


        // ==============================================
        // RECORD RANGE
        // ==============================================

        $('range').textContent = data.total

            ? `Showing ${data.page * data.size + 1}–${Math.min(
                (data.page + 1) * data.size,
                data.total
            )} of ${data.total} records`

            : 'Showing 0 records';


        // Render pagination

        renderPagination();
    }


    // ======================================================
    // PAGINATION
    // ======================================================

    function renderPagination() {

        const nav = $('pagination');

        nav.replaceChildren();

        const n = data.totalPages;

        if (!n) {
            return;
        }


        // ==============================================
        // PREVIOUS PAGE
        // ==============================================

        const prev = button(
            '',
            'left',
            'page-btn',
            () => load(current - 1)
        );

        prev.disabled = current === 0;

        prev.setAttribute(
            'aria-label',
            'Previous page'
        );

        nav.append(prev);


        // ==============================================
        // PAGE NUMBERS
        // ==============================================

        const pages = [...new Set([

            0,

            n - 1,

            current - 2,

            current - 1,

            current,

            current + 1,

            current + 2

        ].filter(
            x => x >= 0 && x < n

        ))].sort((a, b) => a - b);


        let last = -1;


        for (const p of pages) {

            if (
                last >= 0 &&
                p > last + 1
            ) {

                nav.append(
                    text('span', '…', 'ellipsis')
                );
            }


            const b = text(
                'button',
                p + 1,
                'page-btn'
            );

            b.type = 'button';

            b.setAttribute(
                'aria-label',
                `Page ${p + 1}`
            );


            // Highlight current page

            if (p === current) {

                b.setAttribute(
                    'aria-current',
                    'page'
                );
            }


            b.addEventListener(
                'click',
                () => load(p)
            );

            nav.append(b);

            last = p;
        }


        // ==============================================
        // NEXT PAGE
        // ==============================================

        const next = button(
            '',
            'right',
            'page-btn',
            () => load(current + 1)
        );

        next.disabled = current >= n - 1;

        next.setAttribute(
            'aria-label',
            'Next page'
        );

        nav.append(next);
    }


    // ======================================================
    // CLOSE RECORD DIALOG
    // ======================================================

    function close() {

        dialogSeq++;

        $('recordDialog').close();
    }


    // ======================================================
    // GET ACTIVE FORM FIELDS
    // ======================================================

    function getActiveFields(action) {

        // Add form

        if (
            action === 'add' &&
            m.createFields
        ) {

            return m.createFields;
        }


        // Edit form with user address

        if (
            action === 'edit' &&
            m.editFields
        ) {

            return m.editFields;
        }


        // Altamash branch edit form

        if (
            isBranchModule() &&
            action === 'edit'
        ) {

            return m.createFields;
        }


        // Other modules

        return m.fields.filter(f => {

            if (
                usesUserApi() &&
                ['addressId', 'createdAt'].includes(f.key)
            ) {

                return false;
            }

            return action === 'view' ||

                (
                    !f.readOnly &&
                    !['id', 'date'].includes(f.kind)
                );

        });
    }


    // ======================================================
    // OPEN ADD / EDIT / VIEW DIALOG
    // ======================================================

    async function open(action, row) {

        const token = ++dialogSeq;

        mode = action;

        selected = row || null;

        $('formError').hidden = true;


        // ==============================================
        // DIALOG TITLE
        // ==============================================

        $('dialogTitle').textContent = (

            action === 'add'

                ? 'Add new '

                : action === 'edit'

                    ? 'Edit '

                    : 'View '

        ) + m.singular;


        // ==============================================
        // DIALOG DESCRIPTION
        // ==============================================

        $('dialogSubtitle').textContent =

            action === 'view'

                ? 'Record details from ' + m.table + '.'

                : action === 'add'

                    ? 'Enter the details below to create a record.'

                    : 'Update the editable record details.';


        $('cancelDialog').textContent =
            action === 'view'
                ? 'Close'
                : 'Cancel';


        $('saveRecord').hidden =
            action === 'view';

        $('saveRecord').disabled = true;


        // ==============================================
        // CLEAR EXISTING FORM
        // ==============================================

        const fields = $('formFields');

        fields.replaceChildren();


        if (!$('recordDialog').open) {

            $('recordDialog').showModal();
        }


        // Get active fields

        const active = getActiveFields(action);


        // ==============================================
        // GENERATE FORM FIELDS
        // ==============================================

        for (const f of active) {


            // Form section heading

            if (f.section) {

                fields.append(

                    text(
                        'h3',
                        f.section,
                        'form-section'
                    )
                );
            }


            // Field wrapper

            const wrap = document.createElement('div');

            wrap.className = 'field' +

                (f.kind === 'textarea'
                    ? ' full'
                    : '');


            // Field label

            const lab = text(
                'label',
                f.label
            );

            wrap.append(lab);


            // ==========================================
            // VIEW MODE
            // ==========================================

            if (action === 'view') {

                wrap.append(

                    text(
                        'div',
                        format(f, row[f.key]),
                        'detail'
                    )
                );

                fields.append(wrap);

                continue;
            }


            let control;


            // ==========================================
            // POPULATE EXISTING ADDRESS DETAILS
            // ==========================================

            const value = row

                ? (

                    usesUserApi() &&

                    [
                        'street',
                        'city',
                        'state',
                        'postalCode',
                        'country'
                    ].includes(f.key)

                        ? row.address?.[f.key] ??
                          f.defaultValue

                        : row[f.key]

                )

                : f.defaultValue;


            // ==========================================
            // SELECT FIELD
            // ==========================================

            if (f.kind === 'select') {

                control = document.createElement(
                    'select'
                );

                const placeholder = f.required

                    ? 'Select ' +
                      f.label.toLowerCase()

                    : 'No ' +
                      f.label.toLowerCase();


                control.append(

                    new Option(
                        placeholder,
                        ''
                    )
                );

                control.disabled = true;
            }


            // ==========================================
            // TEXTAREA FIELD
            // ==========================================

            else if (f.kind === 'textarea') {

                control = document.createElement(
                    'textarea'
                );

                control.rows = 3;
            }


            // ==========================================
            // INPUT FIELD
            // ==========================================

            else {

                control = document.createElement(
                    'input'
                );

                control.type = {

                    money: 'number',

                    number: 'number',

                    email: 'email',

                    url: 'url'

                }[f.kind] || 'text';


                // Number validation

                if (
                    ['money', 'number'].includes(f.kind)
                ) {

                    control.step = '0.01';

                    control.min = '0';

                    control.max = '9999999999999999.99';
                }
            }


            // ==========================================
            // FIELD ATTRIBUTES
            // ==========================================

            control.id = 'field-' + f.key;

            control.name = f.key;

            control.required =
                Boolean(f.required);


            // Maximum field length

            if (
                f.maxLength &&
                f.kind !== 'select'
            ) {

                control.maxLength = f.maxLength;
            }


            lab.htmlFor = control.id;


            // Required field indicator

            if (f.required) {

                lab.append(
                    text('span', ' *')
                );
            }


            // Populate field value

            if (f.kind !== 'select') {

                control.value = value ?? '';
            }


            wrap.append(control);

            fields.append(wrap);
        }


        // View mode does not require save button

        if (action === 'view') {
            return;
        }


        // ==============================================
        // LOAD DROPDOWN OPTIONS
        // ==============================================

        try {

            await Promise.all(

                active

                    .filter(
                        f => f.kind === 'select'
                    )

                    .map(async f => {

                        const opts = await api.options(
                            f.lookup
                        );


                        // Ignore closed dialog

                        if (token !== dialogSeq) {
                            return;
                        }


                        const control = $(
                            'field-' + f.key
                        );


                        // Add dropdown options

                        for (const o of opts) {

                            control.append(

                                new Option(
                                    o.label,
                                    String(o.value ?? o.id)
                                )
                            );
                        }


                        // Select existing value

                        control.value = String(
                            row?.[f.key] ?? ''
                        );

                        control.disabled = false;
                    })
            );


            // Enable save button

            if (token === dialogSeq) {

                $('saveRecord').disabled = false;
            }

        } catch (e) {

            if (token === dialogSeq) {

                $('formError').textContent =

                    'Could not load linked records: ' +
                    e.message;

                $('formError').hidden = false;
            }
        }
    }


    // ======================================================
    // PREPARE USER ADDRESS
    // ======================================================

    function prepareAddress(values) {

        const address = {};

        const addressKeys = [

            'street',

            'city',

            'state',

            'postalCode',

            'country'
        ];


        // Collect address fields

        for (const key of addressKeys) {

            address[key] =
                values[key]?.trim() || '';


            // Validate required address fields

            if (!address[key]) {

                throw new Error(
                    'Please enter all address details.'
                );
            }


            // Remove individual fields

            delete values[key];
        }


        // Create nested address object

        values.address = address;

        return values;
    }


    // ======================================================
    // SAVE NEW OR EXISTING RECORD
    // ======================================================

    async function save(event) {

        event.preventDefault();


        // Prevent duplicate submissions

        if (
            mode === 'view' ||
            $('saveRecord').disabled
        ) {

            return;
        }


        const token = dialogSeq;

        const module = m;

        const id = selected?.[idField()] ?? null;


        // ==============================================
        // READ FORM DATA
        // ==============================================

        const values = Object.fromEntries(

            new FormData(
                $('recordForm')
            ).entries()
        );


        const active = getActiveFields(mode);


        // ==============================================
        // NORMALIZE FORM VALUES
        // ==============================================

        for (const f of active) {

            if (!(f.key in values)) {
                continue;
            }


            // Trim string values

            if (
                typeof values[f.key] === 'string'
            ) {

                values[f.key] =
                    values[f.key].trim();
            }


            // Convert empty values to null

            if (values[f.key] === '') {

                values[f.key] = null;
            }


            // Convert numeric dropdown values

            else if (
                f.kind === 'select' &&
                f.valueType !== 'string'
            ) {

                values[f.key] =
                    Number(values[f.key]);
            }
        }


        // ==============================================
        // SAVING STATE
        // ==============================================

        $('saveRecord').disabled = true;

        $('formError').hidden = true;


        try {


            // ==========================================
            // USER ADDRESS FOR ADD AND EDIT
            // ==========================================

            if (module.key === 'users') {

                prepareAddress(values);
            }


            // Altamash uses flat address fields.
            // Sonali uses the existing Vendor entity fields.


            // ==========================================
            // SEND POST OR PUT REQUEST
            // ==========================================

            const result = await api.save(
                module.key,
                id,
                values
            );


            // Ignore outdated dialog

            if (token !== dialogSeq) {
                return;
            }


            // Close popup

            close();


            // Success notification

            toast(

                result?.message ||

                'Record saved successfully'
            );


            // ==========================================
            // RELOAD TABLE WITH CURRENT SEARCH
            // ==========================================

            load(
                id == null
                    ? 0
                    : current
            );

        } catch (e) {

            if (token !== dialogSeq) {
                return;
            }


            // Display API or validation error

            $('formError').textContent =
                e.message;

            $('formError').hidden = false;

            $('saveRecord').disabled = false;
        }
    }


    // ======================================================
    // PUBLIC MODULE INITIALIZATION
    // ======================================================

    return {
        init
    };

})();