
window.Vault = (() => {

    'use strict';

    // ================= DOM AND STATE =================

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

    // ================= UTILITY FUNCTIONS =================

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

    // ================= BACKEND CONFIGURATION =================

    const apiBase = (
        document.querySelector(
            'meta[name="vault-api-base"]'
        )?.content || 'http://localhost:8081'
    ).replace(/\/+$/, '');

    const member = document.body.dataset.member
        ?.trim()
        .toLowerCase();

    // ================= INDIVIDUAL MEMBER APIs =================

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

    // ================= REST API =================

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
                    '. Check whether the backend is running and CORS is configured.'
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

        // ================= NORMALIZE PAGINATION =================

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

        // ================= FETCH MASTER TABLE =================

        async page(key, page, size) {

            const params = new URLSearchParams({
                page,
                size
            });

            // ARAVINTH, KAVYA AND SRISHTI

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

            // ALTAMASH - VENDOR BRANCHES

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

            // SONALI - VENDORS

            if (
                member === 'sonali' &&
                key === 'vendors'
            ) {

                const vendors = await this.request(
                    '/sonali/vendors'
                );

                if (!Array.isArray(vendors)) {

                    throw new Error(
                        'Invalid vendor response.'
                    );
                }

                vendors.sort(
                    (a, b) => a.vendorId - b.vendorId
                );

                const start = page * size;

                return {

                    rows: vendors.slice(
                        start,
                        start + size
                    ),

                    page,

                    size,

                    total: vendors.length,

                    totalPages: Math.ceil(
                        vendors.length / size
                    )
                };
            }

            // No MasterTableController fallback

            throw new Error(
                'Unsupported member or module.'
            );
        },

        // ================= VENDOR DROPDOWN =================

        async options(key) {

            if (key !== 'vendors') {

                throw new Error(
                    'Unsupported dropdown: ' + key
                );
            }

            // Use Sonali's existing API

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
                    .filter(
                        name =>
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

        // ================= ADD AND UPDATE =================

        save(key, id, values) {

            let endpoint;

            // ARAVINTH, KAVYA AND SRISHTI

            if (
                key === 'users' &&
                userEndpoints[member]
            ) {

                endpoint = userEndpoints[member];

                // Edit user name and email only

                if (id != null) {

                    values = {

                        name: values.name,

                        email: values.email

                    };
                }
            }

            // SONALI

            else if (
                member === 'sonali' &&
                key === 'vendors'
            ) {

                endpoint = '/sonali';
            }

            // ALTAMASH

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

            // Append record ID for update

            if (id != null) {

                endpoint +=
                    '/' + encodeURIComponent(id);
            }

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

    // ================= DATA FORMATTING =================

    function format(f, v) {

        if (v == null || v === '') {
            return '—';
        }

        // Currency

        if (f.kind === 'money') {

            return '₹' + Number(v).toLocaleString('en-IN', {

                minimumFractionDigits: 2,

                maximumFractionDigits: 2

            });
        }

        // Numbers

        if (f.kind === 'number') {

            return Number(v).toLocaleString('en-IN', {

                minimumFractionDigits: 2,

                maximumFractionDigits: 2

            });
        }

        // Date

        if (f.kind === 'date') {

            return String(v)
                .replace('T', ' ')
                .slice(0, 19);
        }

        return String(v);
    }

    // ================= TOAST NOTIFICATION =================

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

    // ================= CREATE BUTTON =================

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

    // ================= SVG ICONS =================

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

    const walletIcon = svg(`

        <path d="M20 8V6a2 2 0 0 0-2-2H5a2 2 0 0 0 0 4h15a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a3 3 0 0 1-3-3V6"/>

        <path d="M22 12h-5a2 2 0 0 0 0 4h5"/>

        <circle cx="17" cy="14" r=".5"/>

    `);

    const physicalIcon = svg(`

        <path d="m3 16 3-8h12l3 8H3Z"/>

        <path d="m6 8 3 8"/>

        <path d="m18 8-3 8"/>

    `);

    const coinIcon = svg(`

        <circle cx="9" cy="9" r="6"/>

        <path d="M9 6v6"/>

        <path d="M15.1 9.5A6 6 0 1 1 9.5 15.1"/>

        <path d="M16 14v3"/>

    `);

    const branchIcon = svg(`

        <rect x="9" y="2"
              width="6" height="6" rx="1"/>

        <path d="M12 8v5M5 16v-3h14v3"/>

        <rect x="2" y="16"
              width="6" height="6" rx="1"/>

        <rect x="16" y="16"
              width="6" height="6" rx="1"/>

    `);

    const transactionIcon = svg(`

        <path d="M4 7h16"/>

        <path d="m16 3 4 4-4 4"/>

        <path d="M20 17H4"/>

        <path d="m8 13-4 4 4 4"/>

    `);

    // ================= DETAIL PAGE LINK =================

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

    // ================= SRISHTI GOLD PAGE =================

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

    // ================= INITIALIZE MODULE =================

    function init(module) {

        m = module;

        current = 0;

        data = null;

        $('pageSize').value = '10';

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

        // Create table headings

        $('tableHead').replaceChildren(

            ...tableFields().map(
                f => text('th', f.label)
            ),

            text('th', 'Actions')

        );

        // Register event listeners once

        if (!initialized) {

            initialized = true;

            $('pageSize').addEventListener(
                'change',
                () => load(0)
            );

            $('addRecord').addEventListener(
                'click',
                () => open('add')
            );

            $('closeDialog').addEventListener(
                'click',
                close
            );

            $('cancelDialog').addEventListener(
                'click',
                close
            );

            $('recordForm').addEventListener(
                'submit',
                save
            );

            $('recordDialog').addEventListener(
                'close',
                () => {

                    if (!$('recordDialog').open) {

                        dialogSeq++;
                    }
                }
            );
        }

        load(0);
    }

    // ================= LOAD DATABASE RECORDS =================

    async function load(page) {

        const token = ++seq;

        const module = m;

        const size = Number(
            $('pageSize').value
        );

        empty('Loading records…');

        $('pagination').replaceChildren();

        $('range').textContent = 'Loading…';

        $('total').textContent = '— records';

        try {

            const result = await api.page(
                module.key,
                page,
                size
            );

            // Ignore outdated requests

            if (token !== seq) {
                return;
            }

            if (
                result.totalPages > 0 &&
                page >= result.totalPages
            ) {

                return load(
                    result.totalPages - 1
                );
            }

            data = result;

            current = result.page;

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

    // ================= EMPTY TABLE =================

    function empty(message, error = false) {

        const tr = document.createElement('tr');

        const td = text(

            'td',

            message,

            'empty' + (error ? ' error' : '')

        );

        td.colSpan = tableFields().length + 1;

        tr.append(td);

        $('tableBody').replaceChildren(tr);
    }

    // ================= RENDER TABLE =================

    function render() {

        const tbody = $('tableBody');

        tbody.replaceChildren();

        if (!data.rows.length) {

            empty(
                'No records found. Add a record to get started.'
            );
        }

        for (const row of data.rows) {

            const tr = document.createElement('tr');

            // ================= TABLE COLUMNS =================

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

                // SRISHTI - CLICKABLE USERNAME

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

                // Other member names remain normal text

                tr.append(td);
            }

            // ================= ACTION BUTTONS =================

            const td = document.createElement('td');

            const actions = document.createElement('div');

            actions.className = 'actions';

            // ==========================================
            // ARAVINTH - PAYMENT HISTORY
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

            // DEFAULT VIEW BUTTON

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

            // ================= EDIT BUTTON =================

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

        // ================= RECORD COUNT =================

        $('total').textContent =
            data.total + ' records';

        $('range').textContent = data.total

            ? `Showing ${data.page * data.size + 1}–${Math.min(

                (data.page + 1) * data.size,

                data.total

            )} of ${data.total} records`

            : 'Showing 0 records';

        renderPagination();
    }

    // ================= PAGINATION =================

    function renderPagination() {

        const nav = $('pagination');

        nav.replaceChildren();

        const n = data.totalPages;

        if (!n) {
            return;
        }

        // Previous page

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

        // Generate page numbers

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

        // Next page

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

    // ================= CLOSE POPUP =================

    function close() {

        dialogSeq++;

        $('recordDialog').close();
    }

    // ================= ACTIVE FORM FIELDS =================

    function getActiveFields(action) {

        // Add form uses createFields

        if (
            action === 'add' &&
            m.createFields
        ) {

            return m.createFields;
        }

        // Altamash uses the same fields for Add and Edit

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

    // ================= OPEN POPUP =================

    async function open(action, row) {

        const token = ++dialogSeq;

        mode = action;

        selected = row || null;

        $('formError').hidden = true;

        // Dialog title

        $('dialogTitle').textContent = (

            action === 'add'

                ? 'Add new '

                : action === 'edit'

                    ? 'Edit '

                    : 'View '

        ) + m.singular;

        // Dialog description

        $('dialogSubtitle').textContent =

            action === 'view'

                ? 'Record details from ' + m.table + '.'

                : action === 'add'

                    ? 'Enter the details below to create a record.'

                    : 'Update the editable record details.';

        $('cancelDialog').textContent =

            action === 'view' ? 'Close' : 'Cancel';

        $('saveRecord').hidden =
            action === 'view';

        $('saveRecord').disabled = true;

        const fields = $('formFields');

        fields.replaceChildren();

        if (!$('recordDialog').open) {

            $('recordDialog').showModal();
        }

        const active = getActiveFields(action);

        // ================= GENERATE FORM FIELDS =================

        for (const f of active) {

            // Section heading

            if (f.section) {

                fields.append(

                    text(

                        'h3',

                        f.section,

                        'form-section'

                    )
                );
            }

            const wrap = document.createElement('div');

            wrap.className = 'field' +

                (f.kind === 'textarea' ? ' full' : '');

            const lab = text('label', f.label);

            wrap.append(lab);

            // View mode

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

            const value = row

                ? row[f.key]

                : f.defaultValue;

            // ================= DROPDOWN =================

            if (f.kind === 'select') {

                control = document.createElement('select');

                const placeholder = f.required

                    ? 'Select ' + f.label.toLowerCase()

                    : 'No ' + f.label.toLowerCase();

                control.append(

                    new Option(

                        placeholder,

                        ''

                    )
                );

                control.disabled = true;
            }

            // ================= TEXTAREA =================

            else if (f.kind === 'textarea') {

                control = document.createElement('textarea');

                control.rows = 3;
            }

            // ================= INPUT FIELD =================

            else {

                control = document.createElement('input');

                control.type = {

                    money: 'number',

                    number: 'number',

                    email: 'email',

                    url: 'url'

                }[f.kind] || 'text';

                if (
                    ['money', 'number'].includes(f.kind)
                ) {

                    control.step = '0.01';

                    control.min = '0';

                    control.max = '9999999999999999.99';
                }
            }

            // Input attributes

            control.id = 'field-' + f.key;

            control.name = f.key;

            control.required =
                Boolean(f.required);

            if (
                f.maxLength &&
                f.kind !== 'select'
            ) {

                control.maxLength = f.maxLength;
            }

            lab.htmlFor = control.id;

            if (f.required) {

                lab.append(
                    text('span', ' *')
                );
            }

            if (f.kind !== 'select') {

                control.value = value ?? '';
            }

            wrap.append(control);

            fields.append(wrap);
        }

        if (action === 'view') {
            return;
        }

        // ================= LOAD DROPDOWNS =================

        try {

            await Promise.all(

                active

                    .filter(f => f.kind === 'select')

                    .map(async f => {

                        const opts = await api.options(
                            f.lookup
                        );

                        if (token !== dialogSeq) {
                            return;
                        }

                        const control = $(
                            'field-' + f.key
                        );

                        for (const o of opts) {

                            control.append(

                                new Option(

                                    o.label,

                                    String(o.value ?? o.id)

                                )
                            );
                        }

                        // Preselect existing vendor during Edit

                        control.value = String(

                            row?.[f.key] ?? ''

                        );

                        control.disabled = false;
                    })
            );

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

    // ================= PREPARE USER ADDRESS =================

    function prepareAddress(values) {

        const address = {};

        const addressKeys = [

            'street',

            'city',

            'state',

            'postalCode',

            'country'

        ];

        for (const key of addressKeys) {

            address[key] =
                values[key]?.trim() || '';

            if (!address[key]) {

                throw new Error(
                    'Please enter all address details.'
                );
            }

            delete values[key];
        }

        values.address = address;

        return values;
    }

    // ================= SAVE RECORD =================

    async function save(event) {

        event.preventDefault();

        if (
            mode === 'view' ||
            $('saveRecord').disabled
        ) {

            return;
        }

        const token = dialogSeq;

        const module = m;

        const id = selected?.[idField()] ?? null;

        const values = Object.fromEntries(

            new FormData(

                $('recordForm')

            ).entries()

        );

        const active = getActiveFields(mode);

        // Normalize form values

        for (const f of active) {

            if (!(f.key in values)) {
                continue;
            }

            if (typeof values[f.key] === 'string') {

                values[f.key] =
                    values[f.key].trim();
            }

            if (values[f.key] === '') {

                values[f.key] = null;
            }

            // Preserve vendorName as a string

            else if (

                f.kind === 'select' &&

                f.valueType !== 'string'

            ) {

                values[f.key] =
                    Number(values[f.key]);
            }
        }

        $('saveRecord').disabled = true;

        $('formError').hidden = true;

        try {

            // New users require a nested address object.
            // Altamash requires flat address fields.

            if (
                module.key === 'users' &&
                id == null
            ) {

                prepareAddress(values);
            }

            const result = await api.save(

                module.key,

                id,

                values

            );

            if (token !== dialogSeq) {
                return;
            }

            close();

            toast(

                result?.message ||

                'Record saved successfully'

            );

            load(
                id == null ? 0 : current
            );

        } catch (e) {

            if (token !== dialogSeq) {
                return;
            }

            $('formError').textContent =
                e.message;

            $('formError').hidden = false;

            $('saveRecord').disabled = false;
        }
    }

    // ================= PUBLIC METHODS =================

    return {

        init

    };

})();
