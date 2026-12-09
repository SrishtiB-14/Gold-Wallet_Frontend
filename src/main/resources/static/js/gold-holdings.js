
(() => {

    'use strict';

    // ================= DOM REFERENCES =================

    const $ = id => document.getElementById(id);

    const userId = document.body.dataset.userId;

    // ================= BACKEND URL =================

    const apiBase = (

        document.querySelector(
            'meta[name="vault-api-base"]'
        )?.content

        || 'http://localhost:8081'

    ).replace(/\/+$/, '');


    // ================= FORMAT WALLET BALANCE =================

    function formatBalance(value) {

        if (value == null || value === '') {
            return '—';
        }

        const amount = Number(value);

        if (!Number.isFinite(amount)) {
            return '—';
        }

        return new Intl.NumberFormat('en-IN', {

            style: 'currency',

            currency: 'INR',

            minimumFractionDigits: 2,

            maximumFractionDigits: 2

        }).format(amount);

    }


    // ================= FORMAT GOLD QUANTITY =================

    function formatGold(value) {

        if (value == null || value === '') {
            return '—';
        }

        const raw = String(value);

        if (!/^\d+(?:\.\d+)?$/.test(raw)) {
            return '—';
        }

        return raw

            .replace(/(\.\d*?[1-9])0+$/, '$1')

            .replace(/\.0+$/, '')

            + ' g';

    }


    // ================= DISPLAY USER DETAILS =================

    function renderDetails(user) {

        const name = user.name ?? user.username ?? '—';

        // Green user banner

        $('profileName').textContent = name;

        $('profileEmail').textContent =
            user.email ?? '—';

        // Wallet balance

        $('walletBalance').textContent =
            formatBalance(user.balance);

        // Total virtual gold holdings

        $('totalGoldHoldings').textContent =
            formatGold(user.totalGoldHoldings);

        // Browser tab title

        document.title =
            `${name} | Virtual Gold Holdings`;

    }


    // ================= ERROR HANDLING =================

    function showError(message) {

        $('goldError').textContent = message;

        $('goldError').hidden = false;

        $('profileName').textContent =
            'Unable to load user';

        $('profileEmail').textContent = '—';

        $('walletBalance').textContent = '—';

        $('totalGoldHoldings').textContent = '—';

    }


    // ================= FETCH USER DETAILS =================

    async function loadGoldHoldings() {

        $('goldError').hidden = true;

        try {

            if (!userId || !/^\d+$/.test(userId)) {

                throw new Error('Invalid user ID.');

            }

            // Existing Srishti backend API

            const response = await fetch(

                `${apiBase}/srishti/users/${encodeURIComponent(userId)}`

            );

            if (!response.ok) {

                if (response.status === 404) {

                    throw new Error('User not found.');

                }

                throw new Error(

                    `Unable to load user details (${response.status}).`

                );

            }

            const user = await response.json();

            if (

                !user ||

                typeof user !== 'object' ||

                !('totalGoldHoldings' in user)

            ) {

                throw new Error(
                    'Invalid virtual gold response.'
                );

            }

            renderDetails(user);

        } catch (error) {

            showError(

                'Could not load virtual gold details: ' +

                error.message

            );

        }

    }


    // ================= INITIALIZE PAGE =================

    loadGoldHoldings();

})();
