const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');

function sandbox(files = []) {
    const elements = new Map();
    const store = new Map();
    const messages = [];
    const context = vm.createContext({
        console, Date, Intl, setTimeout, clearTimeout, AbortController, Blob,
        confirm: () => true,
        fetch: () => { throw new Error('Network disabled in unit tests'); },
        localStorage: {
            getItem: key => store.get(key) ?? null,
            setItem: (key, value) => store.set(key, String(value)),
            removeItem: key => store.delete(key)
        },
        document: {
            getElementById: id => elements.get(id) || null,
            querySelectorAll: () => [],
            addEventListener() {},
            body: { classList: { add() {}, remove() {} } }
        },
        UI: {
            showToast: (message, type) => messages.push({ message, type }),
            showConfirmToast() {}, openModal() {}, closeModal() {}
        },
        API: {}, monthData: {}, currentYear: 2026, currentMonth: 11,
        _saveToLocalCache() {}, renderCalendarGrid() {},
        renderMobileAgendaView() {}, calculateAndRenderStats() {},
        escapeHtml: text => String(text || '')
    });
    context.window = context;
    for (const file of files) {
        vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context, { filename: file });
    }
    return {
        context, elements, store, messages,
        run: source => vm.runInContext(source, context),
        json: source => JSON.parse(vm.runInContext(`JSON.stringify(${source})`, context))
    };
}

module.exports = { sandbox, root };
