/**
 * Statistics & Report Controller
 * Handles budget summary, ingredient consumption aggregation, category filtering, and enhanced CSV export.
 */
const Stats = {
    activeTab: 'budget',
    activeIngredientCat: 'ทั้งหมด',
    cachedAggregatedIngredients: [],

    openModal(initialTab = 'budget') {
        this.isOpen = true;
        this.setFilterRange('month');
        this.switchTab(initialTab);
        UI.openModal('statsModal');
    },

    closeModal() {
        this.isOpen = false;
        ++this.request;
        UI.closeModal('statsModal');
    },

    switchTab(tabName) {
        this.activeTab = tabName;

        const budgetBtn = document.getElementById('stats-tab-budget');
        const ingBtn = document.getElementById('stats-tab-ingredients');
        const budgetSec = document.getElementById('statsBudgetSection');
        const ingSec = document.getElementById('statsIngredientsSection');

        if (tabName === 'ingredients') {
            if (budgetBtn) {
                budgetBtn.className = "px-3.5 py-1.5 text-xs font-bold rounded-lg transition flex items-center gap-1.5 hover:bg-slate-100 text-slate-600";
            }
            if (ingBtn) {
                ingBtn.className = "px-3.5 py-1.5 text-xs font-bold rounded-lg transition flex items-center gap-1.5 bg-emerald-850 text-white shadow-xs";
            }
            if (budgetSec) budgetSec.classList.add('hidden');
            if (ingSec) ingSec.classList.remove('hidden');
        } else {
            if (budgetBtn) {
                budgetBtn.className = "px-3.5 py-1.5 text-xs font-bold rounded-lg transition flex items-center gap-1.5 bg-emerald-850 text-white shadow-xs";
            }
            if (ingBtn) {
                ingBtn.className = "px-3.5 py-1.5 text-xs font-bold rounded-lg transition flex items-center gap-1.5 hover:bg-slate-100 text-slate-600";
            }
            if (budgetSec) budgetSec.classList.remove('hidden');
            if (ingSec) ingSec.classList.add('hidden');
        }
    },

    setFilterRange(type) {
        const now = new Date(`${ReportData.today()}T12:00:00`);
        let start = new Date(now);
        let end = new Date(now);

        if (type === 'today') {
            // start & end = today
        } else if (type === 'week') {
            const day = now.getDay();
            start.setDate(now.getDate() - day);
            end.setDate(now.getDate() + (6 - day));
        } else if (type === 'month') {
            start = new Date(currentYear, currentMonth - 1, 1);
            end = new Date(currentYear, currentMonth, 0);
        } else if (type === 'year') {
            start = new Date(currentYear, 0, 1);
            end = new Date(currentYear, 11, 31);
        }

        // Active tab styling
        document.querySelectorAll('.filter-btn').forEach(btn => {
            btn.classList.remove('bg-emerald-850', 'text-white', 'shadow-xs');
            btn.classList.add('hover:bg-slate-100', 'text-slate-600');
        });

        const activeBtn = document.getElementById(`filter-btn-${type}`);
        if (activeBtn) {
            activeBtn.classList.remove('hover:bg-slate-100', 'text-slate-600');
            activeBtn.classList.add('bg-emerald-850', 'text-white', 'shadow-xs');
        }

        const startInput = document.getElementById('statsStartDate');
        const endInput = document.getElementById('statsEndDate');

        if (startInput) startInput.value = this.formatDateISO(start);
        if (endInput) endInput.value = this.formatDateISO(end);

        calculateAndRenderStats();
    },

    formatDateISO(d) {
        const year = d.getFullYear();
        const month = (d.getMonth() + 1).toString().padStart(2, '0');
        const day = d.getDate().toString().padStart(2, '0');
        return `${year}-${month}-${day}`;
    },

    filterIngredientsCategory(catName) {
        this.activeIngredientCat = catName;

        const catMap = {
            'ทั้งหมด': 'ing-cat-all',
            'meat': 'ing-cat-meat',
            'rice_dry': 'ing-cat-seasoning',
            'produce': 'ing-cat-vege',
        };

        document.querySelectorAll('.ing-cat-btn').forEach(btn => {
            btn.className = "ing-cat-btn px-3 py-1.5 font-semibold rounded-lg text-slate-600 hover:bg-slate-100 transition";
        });

        const activeId = catMap[catName];
        if (activeId) {
            const activeBtn = document.getElementById(activeId);
            if (activeBtn) {
                activeBtn.className = "ing-cat-btn px-3 py-1.5 font-bold rounded-lg bg-emerald-850 text-white transition";
            }
        }

        this.renderIngredientTable();
    },

    snapshot: null,
    isOpen: false,
    request: 0,
    loading: false,

    money(value) {
        return value === null || !Number.isFinite(value) ? '—' : value.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    },
    quantity(value) {
        return value === null ? '—' : value.toLocaleString('th-TH', { maximumFractionDigits: 20 });
    },
    async refresh() {
        if (!this.isOpen) return;
        const start = document.getElementById('statsStartDate')?.value;
        const end = document.getElementById('statsEndDate')?.value;
        const request = ++this.request;
        this.loading = true;
        this.snapshot = null;
        this.cachedAggregatedIngredients = [];
        this.setMessage('กำลังอ่านข้อมูลให้ครบทุกเดือนในช่วงที่เลือก...');
        this.renderSnapshot();
        this.updateActions();
        try {
            const budget = await BudgetSettings.load();
            const snapshot = await ReportData.loadRange(start, end);
            if (request !== this.request || !this.isOpen) return;
            snapshot.budgetConfirmed = budget.success;
            if (!budget.success) snapshot.diagnostics.unshift('ยังอ่านงบประมาณล่าสุดไม่ได้ งบที่แสดงเป็นข้อมูลอ้างอิงเดิม กรุณาลองใหม่ก่อนดาวน์โหลด');
            this.snapshot = snapshot;
            this.cachedAggregatedIngredients = snapshot.rows;
            this.renderSnapshot();
            this.setMessage(snapshot.diagnostics.join(' • ') || 'อ่านข้อมูลครบแล้ว พร้อมดูรายงานและดาวน์โหลด');
        } catch (err) {
            if (request !== this.request) return;
            this.setMessage(err.message || 'อ่านรายงานไม่สำเร็จ กรุณาลองใหม่');
        } finally {
            if (request === this.request) { this.loading = false; this.updateActions(); }
        }
    },
    setMessage(message) {
        const el = document.getElementById('reportStatus');
        if (el) el.textContent = message;
    },
    ready() {
        return !!(this.snapshot?.complete && this.snapshot.budgetConfirmed && !this.snapshot.totals.incomplete && !this.loading);
    },
    updateActions() {
        ['statsExcelButton', 'statsPrintButton'].forEach(id => {
            const button = document.getElementById(id);
            if (button) button.disabled = !this.ready() || !!this.exporting;
        });
    },
    renderSnapshot() {
        const report = this.snapshot;
        const set = (id, value) => { const el = document.getElementById(id); if (el) el.textContent = value; };
        const known = report && !report.totals.incomplete;
        set('reportRangeLabel', `ประจำช่วงวันที่ ${document.getElementById('statsStartDate')?.value || '-'} ถึง ${document.getElementById('statsEndDate')?.value || '-'}`);
        set('statTotalSpent', report ? this.money(report.totals.unknownMealAmounts ? null : report.totals.meal) : '—');
        set('statDaysCount', report ? report.dates.length : '—');
        set('statAllocatedBudget', report ? this.money(report.totals.budget) : '—');
        for (const [name, id] of [['มื้อเช้า', 'statBreakfastSpent'], ['มื้อเที่ยง', 'statLunchSpent'], ['มื้อเย็น', 'statDinnerSpent']]) {
            const amount = report?.meals.filter(m => m.meal_type === name).reduce((sum, m) => sum + (m.total_cost ?? 0), 0);
            set(id, known ? `${this.money(amount)} บาท` : '—');
        }
        const ingredients = report?.ingredientRows || [];
        const kgRows = ingredients.filter(row => row.unit === 'กิโลกรัม' && row.qty !== null);
        const rice = kgRows.filter(row => CategoryPolicy.normalize(row.name) === 'ข้าวสาร').reduce((sum, row) => sum + row.qty, 0);
        const pork = kgRows.filter(row => row.categoryId === 'meat' && row.name.includes('หมู'));
        const chicken = kgRows.filter(row => row.categoryId === 'meat' && row.name.startsWith('ไก่'));
        const dry = ingredients.filter(row => row.categoryId === 'rice_dry');
        const sum = (list, key) => list.reduce((n, row) => n + (row[key] ?? 0), 0);
        set('statRiceKg', this.quantity(rice)); set('statRiceBags', (rice / 45).toFixed(1));
        set('statPorkKg', this.quantity(sum(pork, 'qty'))); set('statPorkCost', this.money(sum(pork, 'total')));
        set('statChickenKg', this.quantity(sum(chicken, 'qty'))); set('statChickenCost', this.money(sum(chicken, 'total')));
        set('statSeasoningTypesCount', dry.length); set('statSeasoningCost', this.money(sum(dry, 'total')));
        set('statIngredientSubtotal', report ? this.money(report.totals.ingredient) : '—');
        set('statGasSubtotal', report ? this.money(report.totals.gas) : '—');
        set('statItemGrandTotal', known ? this.money(report.totals.item) : '—');
        set('statReconciliation', report && report.totals.delta !== null ? `ยอดมื้ออาหารต่างจากยอดวัตถุดิบและแก๊ส ${this.money(report.totals.delta)} บาท` : 'ยังตรวจสอบยอดรวมไม่ได้');
        this.renderIngredientTable();
        const gasBody = document.getElementById('gasStatsTableBody');
        if (gasBody) gasBody.innerHTML = report?.gasRows.length ? this.rowsHTML(report.gasRows) : '<tr><td colspan="8" class="p-3 text-center text-slate-500">ไม่มีค่าแก๊สในช่วงวันที่เลือก</td></tr>';
    },
    rowsHTML(rows) {
        return rows.map((row, idx) => {
            const notes = [...row.reviewReasons];
            if (row.priceBasis === 'weighted') notes.push('ราคาเฉลี่ยถ่วงน้ำหนัก');
            if (row.metadataProvenance.some(p => p !== 'snapshot')) notes.push('หน่วยจากข้อมูลอ้างอิง');
            return `<tr class="border-b border-slate-100">
                <td class="p-2 text-center">${idx + 1}</td>
                <td class="p-2 font-semibold">${escapeHtml(row.name)}${notes.length ? `<small class="block text-amber-800 font-normal">${escapeHtml(notes.join(' • '))}</small>` : ''}</td>
                <td class="p-2">${escapeHtml(row.category)}</td>
                <td class="p-2 text-right">${this.quantity(row.qty)}</td>
                <td class="p-2 text-center">${escapeHtml(row.unit)}</td>
                <td class="p-2 text-right">${this.money(row.unitPrice)}</td>
                <td class="p-2 text-right font-semibold">${this.money(row.total)}</td>
                <td class="p-2 text-right">${row.share === null ? '—' : (row.share * 100).toFixed(1) + '%'}</td>
            </tr>`;
        }).join('');
    },
    renderIngredientTable() {
        const body = document.getElementById('ingredientStatsTableBody');
        if (!body) return;
        const keyword = document.getElementById('statsIngredientSearch')?.value || '';
        const rows = this.snapshot ? ReportData.selectIngredientRows(this.snapshot, this.activeIngredientCat, keyword) : [];
        body.innerHTML = rows.length ? this.rowsHTML(rows) : '<tr><td colspan="8" class="p-6 text-center text-slate-500">ไม่มีรายการวัตถุดิบที่ตรงกับช่วงวันที่หรือคำค้น</td></tr>';
        const set = (id, value) => { const el = document.getElementById(id); if (el) el.textContent = value; };
        set('ingredientRowCountBadge', `${rows.length} รายการ`);
        set('statTotalIngQtySum', rows.length.toLocaleString('th-TH'));
        set('statTotalIngCostSum', rows.some(row => row.total === null) ? 'ยังสรุปไม่ได้' : `${this.money(rows.reduce((sum, row) => sum + row.total, 0))} บาท`);
        set('statTotalIngPercent', this.snapshot?.totals.item > 0 && !this.snapshot.totals.unknownItemAmounts ? `${(rows.reduce((sum, row) => sum + (row.total || 0), 0) / this.snapshot.totals.item * 100).toFixed(1)}%` : '—');
        const category = CategoryPolicy.groups.find(g => g.id === this.activeIngredientCat)?.name || 'ทุกหมวดวัตถุดิบ';
        set('reportFilterLabel', `ตารางนี้: ${category}${keyword ? ` • ค้นหา "${keyword}"` : ''} • % เทียบค่าใช้จ่ายทุกหมวดรวมแก๊สในช่วงเดียวกัน`);
    },
    async exportToExcel() {
        if (!this.ready() || this.exporting) { UI.showToast('กรุณารอให้ข้อมูลครบและตรวจสอบยอดก่อนดาวน์โหลด', 'warning'); return; }
        if (!this.snapshot.meals.length) { UI.showToast('ไม่มีข้อมูลในช่วงวันที่เลือก', 'info'); return; }
        this.exporting = true;
        this.updateActions();
        try {
            UI.showToast('กำลังสร้างไฟล์ Excel...', 'info');
            await ExcelExport.download(this.snapshot);
            UI.showToast('สร้างไฟล์ Excel แล้ว กรุณาดูในรายการดาวน์โหลด', 'success');
        } catch (err) { UI.showToast(err.message || 'สร้างไฟล์ Excel ไม่สำเร็จ', 'error'); }
        finally { this.exporting = false; this.updateActions(); }
    },
    printReport() {
        if (!this.ready()) { UI.showToast('กรุณารอให้ข้อมูลครบก่อนพิมพ์', 'warning'); return; }
        document.body.classList.remove('printing-daily');
        document.body.classList.add('printing-stats');
        const cleanup = () => { document.body.classList.remove('printing-stats'); window.removeEventListener('afterprint', cleanup); };
        window.addEventListener('afterprint', cleanup);
        setTimeout(() => { try { window.print(); } finally { cleanup(); } }, 100);
    }
};

function calculateAndRenderStats() { return Stats.refresh(); }
