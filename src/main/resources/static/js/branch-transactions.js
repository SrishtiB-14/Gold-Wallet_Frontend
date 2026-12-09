
(() => {

    'use strict';

    // ================= DOM REFERENCES =================

    const $ = id => document.getElementById(id);

    const branchId = document.body.dataset.branchId;

    // ================= BACKEND URL =================

    const apiBase = (

        document.querySelector(
            'meta[name="vault-api-base"]'
        )?.content

        || 'http://localhost:8081'

    ).replace(/\/+$/, '');

    // ================= PAGINATION STATE =================

    let transactions = [];

    let currentPage = 0;

    const pageSize = 10;

    // ================= FORMAT AMOUNT =================

    function formatAmount(value) {

        if (
            value == null ||
            value === '' ||
            !Number.isFinite(Number(value))
        ) {

            return '—';
        }

        return new Intl.NumberFormat('en-IN', {

            style: 'currency',

            currency: 'INR',

            minimumFractionDigits: 2,

            maximumFractionDigits: 2

        }).format(Number(value));
    }

    // ================= FORMAT GOLD QUANTITY =================

    function formatQuantity(value) {

        if (
            value == null ||
            value === '' ||
            !Number.isFinite(Number(value))
        ) {

            return '—';
        }

        return Number(value).toLocaleString('en-IN', {

            minimumFractionDigits: 2,

            maximumFractionDigits: 2

        }) + ' g';
    }

    // ================= FORMAT ENUM VALUES =================

    function formatValue(value) {

        if (!value) {

            return '—';
        }

        return String(value)

            .replaceAll('_', ' ')

            .toLowerCase()

            .replace(/\b\w/g, c => c.toUpperCase());
    }

    // ================= FORMAT DATE AND TIME =================

    function formatDate(value) {

        if (!value) {

            return '—';
        }

        const date = new Date(value);

        if (Number.isNaN(date.getTime())) {

            return String(value)
                .replace('T', ' ');
        }

        return new Intl.DateTimeFormat('en-IN', {

            day: '2-digit',

            month: 'short',

            year: 'numeric',

            hour: '2-digit',

            minute: '2-digit',

            second: '2-digit',

            hour12: true

        }).format(date);
    }

    // ================= CREATE TABLE CELL =================

    function cell(value, className = '') {

        const td = document.createElement('td');

        td.textContent = value ?? '—';

        td.className = className;

        return td;
    }

    // ================= TRANSACTION STATUS =================

    function createStatus(status) {

        const td = document.createElement('td');

        const badge = document.createElement('span');

        badge.className = 'history-status';

        badge.textContent =
            formatValue(status);

        const normalized = String(status ?? '')

            .trim()

            .toUpperCase();

        if (normalized === 'SUCCESS') {

            badge.classList.add(
                'history-success'
            );

        } else if (normalized === 'FAILED') {

            badge.classList.add(
                'history-failed'
            );

        } else {

            badge.classList.add(
                'history-neutral'
            );
        }

        td.append(badge);

        return td;
    }

    // ================= EMPTY AND LOADING STATE =================

    function showMessage(message) {

        const tr = document.createElement('tr');

        const td = cell(

            message,

            'payment-empty'

        );

        td.colSpan = 5;

        tr.append(td);

        $('transactionTableBody')
            .replaceChildren(tr);
    }

    // ================= RENDER TRANSACTIONS =================

    function renderTransactions() {

        const tbody = $('transactionTableBody');

        tbody.replaceChildren();

        // No transactions available

        if (transactions.length === 0) {

            showMessage(

                'No transactions found for this branch.'

            );

            $('transactionPagination')
                .replaceChildren();

            return;
        }

        // Get current page records

        const start = currentPage * pageSize;

        const end = start + pageSize;

        const records = transactions.slice(
            start,
            end
        );

        for (const transaction of records) {

            const tr = document.createElement('tr');

            tr.append(

                // Transaction type

                cell(

                    formatValue(
                        transaction.transactionType
                    ),

                    'transaction-type'

                ),

                // Transaction status

                createStatus(
                    transaction.transactionStatus
                ),

                // Gold quantity

                cell(

                    formatQuantity(
                        transaction.quantity
                    ),

                    'transaction-quantity'

                ),

                // Transaction amount

                cell(

                    formatAmount(
                        transaction.amount
                    ),

                    'payment-amount'

                ),

                // Date and time

                cell(

                    formatDate(

                        transaction.createdAt ??
                        transaction.CreatedAt

                    ),

                    'transaction-date'

                )

            );

            tbody.append(tr);
        }

        renderPagination();
    }

    // ================= PAGINATION BUTTON =================

    function pageButton(
        label,
        page,
        disabled = false
    ) {

        const button = document.createElement('button');

        button.type = 'button';

        button.className = 'history-page-btn';

        button.textContent = label;

        button.disabled = disabled;

        button.addEventListener('click', () => {

            currentPage = page;

            renderTransactions();

        });

        return button;
    }

    // ================= RENDER PAGINATION =================

    function renderPagination() {

        const nav = $('transactionPagination');

        nav.replaceChildren();

        const totalPages = Math.ceil(

            transactions.length / pageSize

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

        // Generate page numbers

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

            if (
                previous >= 0 &&
                page > previous + 1
            ) {

                const dots = document.createElement('span');

                dots.textContent = '…';

                nav.append(dots);
            }

            const button = pageButton(

                page + 1,

                page

            );

            // Highlight current page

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

    // ================= LOAD BRANCH TRANSACTIONS =================

    async function loadTransactions() {

        $('branchError').hidden = true;

        try {

            // Validate branch ID

            if (
                !branchId ||
                !/^\d+$/.test(branchId)
            ) {

                throw new Error(
                    'Invalid branch ID.'
                );
            }

            // ==========================================
            // ALTAMASH'S ACTUAL BACKEND API
            // ==========================================

            const response = await fetch(

                `${apiBase}/altamash/${encodeURIComponent(branchId)}`

            );

            // Handle errors

            if (!response.ok) {

                if (response.status === 404) {

                    throw new Error(

                        'Vendor branch not found.'

                    );
                }

                throw new Error(

                    `Unable to load transactions (${response.status}).`

                );
            }

            const result = await response.json();

            // ==========================================
            // ACTUAL BACKEND RESPONSE STRUCTURE
            // ==========================================

            const branch = result?.vendorBranch;

            if (

                !branch ||

                !Array.isArray(result.transactionHistory)

            ) {

                throw new Error(

                    'Invalid transaction history response.'

                );
            }

            // ================= BRANCH NAME =================

            const branchName = [

                    branch.vendorName,

                    branch.city

                ]

                    .filter(Boolean)

                    .join(' - ')

                || 'Vendor branch';

            // ================= COMPLETE ADDRESS =================

            const address = [

                branch.street,

                branch.city,

                branch.state,

                branch.postalCode,

                branch.country

            ]

                .filter(Boolean)

                .join(', ');

            // ================= DISPLAY BRANCH DETAILS =================

            $('branchName').textContent =
                branchName;

            $('branchAddress').textContent =
                address || '—';

            $('branchIdentifier').textContent =

                `Branch ID: ${branch.branchId ?? branchId}`;

            // Update browser tab title

            document.title =

                `${branchName} | Transactions`;

            // ================= STORE TRANSACTIONS =================

            transactions = result.transactionHistory;

            currentPage = 0;

            renderTransactions();

        } catch (error) {

            $('branchName').textContent =

                'Unable to load branch';

            $('branchAddress').textContent = '—';

            $('branchIdentifier').textContent = '';

            $('branchError').textContent =
                error.message;

            $('branchError').hidden = false;

            $('transactionPagination')
                .replaceChildren();

            showMessage(

                'Branch transactions unavailable.'

            );
        }
    }

    // ================= INITIALIZE PAGE =================

    loadTransactions();

})();
