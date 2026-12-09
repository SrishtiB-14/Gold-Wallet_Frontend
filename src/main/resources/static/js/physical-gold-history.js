
(() => {
    'use strict';

    const $ = id => document.getElementById(id);

    const userId = document.body.dataset.userId;

    const apiBase = (
        document.querySelector(
            'meta[name="vault-api-base"]'
        )?.content || 'http://localhost:8081'
    ).replace(/\/+$/, '');

    let transactions = [];
    let currentPage = 0;

    const pageSize = 10;

    // Create table cell

    function cell(value, className = '') {

        const td = document.createElement('td');

        td.textContent = value ?? '—';
        td.className = className;

        return td;
    }

    // Format gold quantity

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

    // Format date and time

    function createDateTime(value) {

        const td = cell('', 'physical-datetime');

        if (!value) {
            td.textContent = '—';
            return td;
        }

        // Support LocalDateTime array format

        if (Array.isArray(value)) {

            const [
                y, m, d, h = 0, min = 0, s = 0
            ] = value;

            const pad = n =>
                String(n).padStart(2, '0');

            value =
                `${y}-${pad(m)}-${pad(d)}` +
                `T${pad(h)}:${pad(min)}:${pad(s)}`;
        }

        const match = String(value).match(
            /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/
        );

        if (!match) {

            td.textContent = String(value);
            return td;
        }

        const [
            , year, month, day,
            hour, minute, second = '00'
        ] = match;

        const months = [
            'Jan', 'Feb', 'Mar', 'Apr',
            'May', 'Jun', 'Jul', 'Aug',
            'Sep', 'Oct', 'Nov', 'Dec'
        ];

        const date = document.createElement('strong');

        date.textContent =
            `${day} ${months[Number(month) - 1]} ${year}`;

        const hours = Number(hour);

        const period = hours >= 12 ? 'PM' : 'AM';

        const formattedHour = String(
            hours % 12 || 12
        ).padStart(2, '0');

        const time = document.createElement('span');

        time.textContent =
            `${formattedHour}:${minute}:${second} ${period}`;

        td.append(date, time);

        return td;
    }

    // Display loading or empty message

    function showMessage(message) {

        const tr = document.createElement('tr');

        const td = cell(message, 'physical-empty');

        td.colSpan = 5;

        tr.append(td);

        $('physicalRows').replaceChildren(tr);
    }

    // Render physical gold transactions

    function renderTransactions() {

        const tbody = $('physicalRows');

        tbody.replaceChildren();

        if (!transactions.length) {

            showMessage(
                'No physical gold transactions found.'
            );

            $('physicalPagination').hidden = true;

            return;
        }

        const start = currentPage * pageSize;

        const records = transactions.slice(
            start,
            start + pageSize
        );

        records.forEach(transaction => {

            const tr = document.createElement('tr');

            const branchName =
                transaction.branchName ?? '—';

            const branchLabel =
                transaction.branchId == null
                    ? branchName
                    : `${branchName} (#${transaction.branchId})`;

            tr.append(

                cell(transaction.transactionId),

                cell(
                    branchLabel,
                    'physical-branch'
                ),

                cell(
                    formatQuantity(transaction.quantity),
                    'physical-quantity'
                ),

                cell(transaction.deliveryAddress),

                createDateTime(
                    transaction.createdAt ??
                    transaction.CreatedAt
                )
            );

            tbody.append(tr);
        });

        renderPagination();
    }

    // Render pagination

    function renderPagination() {

        const nav = $('physicalPagination');

        nav.replaceChildren();

        const totalPages = Math.ceil(
            transactions.length / pageSize
        );

        nav.hidden = totalPages <= 1;

        if (totalPages <= 1) {
            return;
        }

        function createButton(
            label,
            targetPage,
            disabled = false,
            active = false
        ) {

            const button =
                document.createElement('button');

            button.type = 'button';
            button.className = 'page-btn';
            button.textContent = label;
            button.disabled = disabled;

            if (active) {

                button.setAttribute(
                    'aria-current',
                    'page'
                );
            }

            button.addEventListener('click', () => {

                currentPage = targetPage;

                renderTransactions();
            });

            nav.append(button);
        }

        // Previous button

        createButton(
            '‹',
            currentPage - 1,
            currentPage === 0
        );

        const pages = [...new Set([
            0,
            currentPage - 1,
            currentPage,
            currentPage + 1,
            totalPages - 1
        ])]
            .filter(p => p >= 0 && p < totalPages)
            .sort((a, b) => a - b);

        let previous = -1;

        for (const page of pages) {

            if (
                previous >= 0 &&
                page > previous + 1
            ) {
                nav.append(
                    document.createTextNode('…')
                );
            }

            createButton(
                page + 1,
                page,
                false,
                page === currentPage
            );

            previous = page;
        }

        // Next button

        createButton(
            '›',
            currentPage + 1,
            currentPage === totalPages - 1
        );
    }

    // Load physical gold details

    async function loadTransactions() {

        const controller = new AbortController();

        const timeout = setTimeout(
            () => controller.abort(),
            30000
        );

        try {

            $('physicalError').hidden = true;

            showMessage('Loading transactions...');

            if (!userId || !/^\d+$/.test(userId)) {

                throw new Error('Invalid user ID.');
            }

            // Existing Kavya backend endpoint

            const url =
                `${apiBase}/kavya/Users/${encodeURIComponent(userId)}`;

            console.log('Fetching physical gold:', url);

            const response = await fetch(url, {
                method: 'GET',
                cache: 'no-store',
                signal: controller.signal
            });

            if (!response.ok) {

                throw new Error(
                    `Backend returned HTTP ${response.status}`
                );
            }

            const result = await response.json();

            console.log('Physical gold response:', result);

            if (!Array.isArray(result?.transactions)) {

                throw new Error(
                    'Transactions array missing from API response.'
                );
            }

            // Display user information

            $('physicalName').textContent =
                result.name ?? '—';

            $('physicalEmail').textContent =
                result.email ?? '—';

            document.title =
                `${result.name ?? 'User'} | Physical Gold Transactions`;

            // Store transaction details

            transactions = result.transactions;

            currentPage = 0;

            renderTransactions();

        } catch (error) {

            console.error(
                'Physical gold loading error:',
                error
            );

            $('physicalName').textContent =
                'Unavailable';

            $('physicalEmail').textContent = '—';

            $('physicalError').textContent =
                error.name === 'AbortError'
                    ? 'Backend request timed out.'
                    : error.message;

            $('physicalError').hidden = false;

            $('physicalPagination').hidden = true;

            $('physicalPagination').replaceChildren();

            showMessage(
                'Unable to load physical gold transactions.'
            );

        } finally {

            clearTimeout(timeout);
        }
    }

    // Initialize after HTML is loaded

    if (document.readyState === 'loading') {

        document.addEventListener(
            'DOMContentLoaded',
            loadTransactions,
            { once: true }
        );

    } else {

        loadTransactions();
    }

})();
