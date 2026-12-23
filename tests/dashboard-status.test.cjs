const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../dashboard.html'), 'utf8');
const i18nSource = fs.readFileSync(path.join(__dirname, '../operartis-dashboard-i18n.js'), 'utf8');
const helpers = source.slice(source.indexOf('        function normalizeStatus('), source.indexOf('        function jobSourceLabel('));
const { statusCountEntries, statusLabel } = new Function('dt', helpers + '; return {statusCountEntries, statusLabel};')(key => key === 'admin_status.canceled' ? 'Canceled' : key);

test('cancellation spellings combine without changing other counts or source data', () => {
    const values = { completed: 884, failed: 12, cancelled: 3, canceled: 11 };
    const entries = statusCountEntries(values);
    assert.deepEqual(entries, [['completed', 884], ['failed', 12], ['canceled', 14]]);
    assert.equal(entries.reduce((sum, [, count]) => sum + count, 0), 910);
    assert.equal(values.cancelled, 3);
    assert.equal(values.canceled, 11);
});

test('either spelling alone and casing variants use one translated label', () => {
    for (const key of ['canceled', 'cancelled', ' CANCELLED ']) {
        assert.deepEqual(statusCountEntries({ [key]: 3 }), [['canceled', 3]]);
        assert.equal(statusLabel(key), 'Canceled');
    }
    assert.deepEqual(statusCountEntries(), []);
    assert.deepEqual(statusCountEntries({ custom_status: 2 }), [['custom_status', 2]]);
});

test('personal API key table never exposes an organization owner column', () => {
    const personalPanel = source.slice(
        source.indexOf('<div id="security-api-panel"'),
        source.indexOf('<section id="section-settings"'),
    );
    assert.ok(personalPanel.includes('<tbody id="api-keys-body"></tbody>'));
    assert.equal(personalPanel.includes('api-key-owner-col'), false);
    assert.ok(source.includes("state.apiKeys = Array.isArray(apiKeys) ? apiKeys : [];"));
});

test('admin user profiles render and revoke only that user API keys', () => {
    assert.ok(source.includes('<tbody id="admin-user-api-keys-body"></tbody>'));
    assert.ok(source.includes("dataset: {\n                            action: 'revoke-admin-api-key'"));
    assert.ok(source.includes("`/auth/admin/users/${encodeURIComponent(userId)}/api-keys/${encodeURIComponent(keyId)}`"));
});

test('personal and admin API key descriptions are translated', () => {
    let language = 'en';
    const context = { window: { getOperartisLang: () => language } };
    vm.runInNewContext(i18nSource, context);
    for (language of ['en', 'vi', 'de']) {
        for (const key of ['sections.security.api_keys_sub', 'admin_api_keys.title', 'admin_api_keys.description', 'admin_api_keys.loading', 'admin_api_keys.error']) {
            const translated = context.window.OperartisDashboardI18n.t(key);
            assert.equal(typeof translated, 'string');
            assert.notEqual(translated, key);
        }
    }
});

test('ending an account is offered, asked about first and shows when the data goes', () => {
    assert.ok(source.includes("el('option', { value: 'ended', text: statusLabel('ended') })"));
    const save = source.slice(source.indexOf("actionButton.dataset.action === 'save-user'"), source.indexOf("actionButton.dataset.action === 'revoke-invite'"));
    assert.ok(save.indexOf("window.confirm(dt('sections.admin-users.confirm_end'") > 0);
    assert.ok(save.indexOf('window.confirm(') < save.indexOf('await api('));
    let language = 'en';
    const context = { window: { getOperartisLang: () => language } };
    vm.runInNewContext(i18nSource, context);
    const t = context.window.OperartisDashboardI18n.t;
    for (language of ['en', 'vi', 'de']) {
        for (const key of ['admin_status.ended', 'audit_events.account_deleted', 'sections.admin-users.account_ended', 'sections.admin-users.data_deletion', 'sections.admin-users.deleted_account']) {
            assert.notEqual(t(key), key);
        }
        assert.match(t('sections.admin-users.data_deleted_on', { date: '2027-03-17' }), /2027-03-17/);
        const question = t('sections.admin-users.confirm_end', { email: 'person@example.com' });
        assert.match(question, /person@example\.com/);
        // The privacy policy and the terms name the same number of days.
        assert.match(question, /90/);
    }
});
