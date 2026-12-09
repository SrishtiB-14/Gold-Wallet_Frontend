
(() => {

    'use strict';

    // ================= DOM REFERENCES =================

    const $ = id => document.getElementById(id);

    const userId = document.body.dataset.userId;

    // ================= BACKEND URL =================

    const apiBase = (
        document.querySelector(
            'meta[name="vault-api-base"]'
        )?.content || 'http://localhost:8081'
    ).replace(/\/+$/, '');

    // ================= PAGINATION STATE =================

    let payments = [];

    let currentPage = 0;

    const pageSize = 10;

    // ================= FORMAT PAYMENT AMOUNT =================

    function formatAmount(amount) {

        if (
            amount == null ||
            amount === '' ||
            !Number.isFinite(Number(amount))
        ) {
            return '—';
        }

        return new Intl.NumberFormat('en-IN', {

            style: 'currency',

            currency: 'INR',

            minimumFractionDigits: 2,

            maximumFractionDigits: 2

        }).format(Number(amount));
    }

    // ================= FORMAT ENUM VALUES =================

    function formatValue(value) {

        if (!value) {
            return '—';
        }

        const labels = {

            SUCCESS: 'Success',

            FAILED: 'Failed',

            PENDING: 'Pending',

            CREDITED_TO_WALLET: 'Credited to wallet',

            DEBITED_FROM_WALLET: 'Debited from wallet',

            CREDIT: 'Credit',

            DEBIT: 'Debit',

            GOOGLE_PAY: 'Google Pay',

            PHONE_PE: 'PhonePe',

            PHONEPE: 'PhonePe',

            AMAZON_PAY: 'Amazon Pay',

            PAYTM: 'Paytm',

            UPI: 'UPI',

            CREDIT_CARD: 'Credit Card',

            DEBIT_CARD: 'Debit Card',

            BANK_TRANSFER: 'Bank Transfer'

        };

        const key = String(value)
            .trim()
            .toUpperCase()
            .replaceAll(' ', '_');

        return labels[key] ||

            String(value)
                .replaceAll('_', ' ')
                .toLowerCase()
                .replace(/\b\w/g, c => c.toUpperCase());
    }

    // ================= CREATE TABLE CELL =================

    function cell(value, className = '') {

        const td = document.createElement('td');

        td.textContent = value ?? '—';

        td.className = className;

        return td;
    }

    // ================= FORMAT PAYMENT DATE AND TIME =================

    function createDateTime(value) {

        const td = document.createElement('td');

        td.className = 'payment-datetime-cell';

        // Handle missing timestamps

        if (value == null || value === '') {

            td.textContent = '—';

            return td;
        }

        // Support Spring Boot LocalDateTime array format

        if (Array.isArray(value)) {

            const [
                year,
                month,
                day,
                hour = 0,
                minute = 0,
                second = 0
            ] = value;

            const pad = number =>
                String(number).padStart(2, '0');

            value =
                `${year}-${pad(month)}-${pad(day)}` +
                `T${pad(hour)}:${pad(minute)}:${pad(second)}`;
        }

        // Extract date and time without timezone conversion

        const match = String(value).match(
            /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/
        );

        if (!match) {

            td.textContent = String(value);

            return td;
        }

        const [
            ,
            year,
            month,
            day,
            hour,
            minute,
            second = '00'
        ] = match;

        const months = [

            'Jan',
            'Feb',
            'Mar',
            'Apr',
            'May',
            'Jun',
            'Jul',
            'Aug',
            'Sep',
            'Oct',
            'Nov',
            'Dec'

        ];

        const monthName = months[Number(month) - 1];

        const hours = Number(hour);

        // Convert 24-hour format into 12-hour format

        const period = hours >= 12 ? 'PM' : 'AM';

        const formattedHour = String(
            hours % 12 || 12
        ).padStart(2, '0');

        // Create date element

        const dateElement = document.createElement('div');

        dateElement.className = 'payment-date';

        dateElement.textContent =
            `${day} ${monthName} ${year}`;

        // Create time element

        const timeElement = document.createElement('div');

        timeElement.className = 'payment-time';

        timeElement.textContent =
            `${formattedHour}:${minute}:${second} ${period}`;

        // Display date and time on separate lines

        td.append(
            dateElement,
            timeElement
        );

        return td;
    }

    // ================= LOADING AND EMPTY STATE =================

    function showMessage(message) {

        const tr = document.createElement('tr');

        const td = document.createElement('td');

        td.colSpan = 6;

        td.className = 'payment-empty';

        td.textContent = message;

        tr.append(td);

        $('paymentTableBody').replaceChildren(tr);
    }

    // ================= PAYMENT STATUS BADGE =================

    function createStatus(status) {

        const td = document.createElement('td');

        const badge = document.createElement('span');

        badge.className = 'history-status';

        badge.textContent = formatValue(status);

        const normalized = String(status ?? '')
            .trim()
            .toUpperCase();

        if (normalized === 'SUCCESS') {

            badge.classList.add('history-success');

        } else if (normalized === 'FAILED') {

            badge.classList.add('history-failed');

        } else {

            badge.classList.add('history-neutral');
        }

        td.append(badge);

        return td;
    }

    // ================= RENDER PAYMENT RECORDS =================

    function renderPayments() {

        const tbody = $('paymentTableBody');

        tbody.replaceChildren();

        // No payment records

        if (payments.length === 0) {

            showMessage(
                'No payment records found for this user.'
            );

            $('paymentPagination').replaceChildren();

            return;
        }

        // Calculate current page records

        const start = currentPage * pageSize;

        const end = start + pageSize;

        const records = payments.slice(start, end);

        records.forEach((payment, index) => {

            const tr = document.createElement('tr');

            tr.append(

                // Serial number

                cell(start + index + 1),

                // Payment amount

                cell(
                    formatAmount(payment.amount),
                    'payment-amount'
                ),

                // Payment status

                createStatus(payment.paymentStatus),

                // Transaction type

                cell(
                    formatValue(payment.transactionType)
                ),

                // Payment method

                cell(
                    formatValue(payment.paymentMethod)
                ),

                // Payment date and time
                // Supports both createdAt and CreatedAt

                createDateTime(
                    payment.createdAt ?? payment.CreatedAt
                )

            );

            tbody.append(tr);

        });

        renderPagination();
    }

    // ================= CREATE PAGINATION BUTTON =================

    function createButton(
        label,
        action,
        disabled = false
    ) {

        const button = document.createElement('button');

        button.type = 'button';

        button.className = 'history-page-btn';

        button.textContent = label;

        button.disabled = disabled;

        button.addEventListener('click', action);

        return button;
    }

    // ================= RENDER PAGINATION =================

    function renderPagination() {

        const container = $('paymentPagination');

        container.replaceChildren();

        const totalPages = Math.ceil(
            payments.length / pageSize
        );

        // No pagination required for a single page

        if (totalPages <= 1) {

            return;
        }

        // Previous page button

        const previousButton = createButton(

            '‹',

            () => {

                currentPage--;

                renderPayments();

            },

            currentPage === 0

        );

        previousButton.setAttribute(
            'aria-label',
            'Previous page'
        );

        container.append(previousButton);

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

        for (const i of pages) {

            // Display ellipsis between skipped pages

            if (
                previous >= 0 &&
                i > previous + 1
            ) {

                const dots = document.createElement('span');

                dots.textContent = '…';

                container.append(dots);
            }

            // Page number button

            const button = createButton(

                i + 1,

                () => {

                    currentPage = i;

                    renderPayments();

                }

            );

            button.setAttribute(
                'aria-label',
                `Page ${i + 1}`
            );

            // Highlight active page

            if (i === currentPage) {

                button.classList.add('active');

                button.setAttribute(
                    'aria-current',
                    'page'
                );
            }

            container.append(button);

            previous = i;
        }

        // Next page button

        const nextButton = createButton(

            '›',

            () => {

                currentPage++;

                renderPayments();

            },

            currentPage === totalPages - 1

        );

        nextButton.setAttribute(
            'aria-label',
            'Next page'
        );

        container.append(nextButton);
    }

    // ================= FETCH PAYMENT HISTORY =================

    async function loadPaymentHistory() {

        $('paymentError').hidden = true;

        try {

            // Validate user ID

            if (
                !userId ||
                !/^\d+$/.test(userId)
            ) {

                throw new Error('Invalid user ID.');
            }

            // Fetch payment history from Aravinth's API

            const response = await fetch(

                `${apiBase}/aravinth/users/${encodeURIComponent(userId)}/payments`

            );

            // Handle API errors

            if (!response.ok) {

                if (response.status === 404) {

                    throw new Error('User not found.');
                }

                throw new Error(
                    `Unable to load payment history (${response.status}).`
                );
            }

            const result = await response.json();

            // Validate API response

            if (!Array.isArray(result?.payments)) {

                throw new Error(
                    'Invalid payment response.'
                );
            }

            // Display user details

            $('userName').textContent =
                result.name ?? result.username ?? '—';

            $('userEmail').textContent =
                result.email ?? '—';

            // Update browser tab title

            document.title =
                `${result.name ?? result.username ?? 'User'} | Payment History`;

            // Store payment records

            payments = result.payments;

            currentPage = 0;

            // Render payment table

            renderPayments();

        } catch (error) {

            // Display error information

            $('userName').textContent =
                'Unavailable';

            $('userEmail').textContent = '—';

            $('paymentError').textContent =
                error.message;

            $('paymentError').hidden = false;

            $('paymentPagination').replaceChildren();

            showMessage(
                'Unable to load payment records.'
            );
        }
    }

    // ================= INITIALIZE PAGE =================

    loadPaymentHistory();

})();
