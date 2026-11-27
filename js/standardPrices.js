/**
 * Monthly Standard Prices Management System
 * Handles price templates, monthly cloning, auto-suggestions, and price updates.
 */

const DEFAULT_STANDARD_PRICES = {
    categories: [
        {
            name: "แก๊สหุงต้ม",
            icon: "🔥",
            items: [
                { name: "แก๊สหุงต้ม", unit: "ถัง", price: 650 }
            ]
        },
        {
            name: "อาหารสด",
            icon: "🥩",
            items: [
                { name: "ไก่บด", unit: "กิโลกรัม", price: 95 },
                { name: "ไก่สับ", unit: "กิโลกรัม", price: 90 },
                { name: "ลูกชิ้นหมู", unit: "กิโลกรัม", price: 95 },
                { name: "หมูแดง", unit: "กิโลกรัม", price: 165 },
                { name: "หมูบด", unit: "กิโลกรัม", price: 165 },
                { name: "หมูยอ", unit: "กิโลกรัม", price: 80 },
                { name: "ไส้กรอก", unit: "กิโลกรัม", price: 90 },
                { name: "ปลาทู", unit: "เข่ง", price: 30 },
                { name: "กระดูกหมู", unit: "กิโลกรัม", price: 80 }
            ]
        },
        {
            name: "ผักสดและผลไม้",
            icon: "🥬",
            items: [
                { name: "กระเทียม", unit: "กิโลกรัม", price: 100 },
                { name: "กระหล่ำปลี", unit: "กิโลกรัม", price: 40 },
                { name: "กะเพรา", unit: "มัด", price: 5 },
                { name: "กะหล่ำดอก", unit: "กิโลกรัม", price: 60 },
                { name: "ข่า+ตระไคร้", unit: "มัด", price: 5 },
                { name: "ข้าวโพดอ่อน", unit: "กิโลกรัม", price: 60 },
                { name: "คืนฉ่าย", unit: "มัด", price: 5 },
                { name: "แครอท", unit: "กิโลกรัม", price: 60 },
                { name: "ต้นหอม/ผักชี", unit: "มัด", price: 5 },
                { name: "แตงกวา", unit: "กิโลกรัม", price: 35 },
                { name: "ถั่วฝักยาว", unit: "กิโลกรัม", price: 50 },
                { name: "ถั่วพู", unit: "ก้อน", price: 10 },
                { name: "บวบ", unit: "กิโลกรัม", price: 50 },
                { name: "ผักกวางตุ้ง", unit: "กิโลกรัม", price: 35 },
                { name: "ผักกาดขาว", unit: "กิโลกรัม", price: 40 },
                { name: "ผักกาดดอง", unit: "ปี๊ป", price: 350 },
                { name: "ผักบุ้ง", unit: "กิโลกรัม", price: 30 },
                { name: "พริกสด", unit: "กิโลกรัม", price: 70 },
                { name: "พริกหยวก", unit: "กิโลกรัม", price: 50 },
                { name: "ฟักทอง", unit: "กิโลกรัม", price: 40 },
                { name: "มะเขือเทศ", unit: "กิโลกรัม", price: 50 },
                { name: "มะเขือเปราะ", unit: "กิโลกรัม", price: 40 },
                { name: "มะเขือพวง", unit: "กิโลกรัม", price: 30 },
                { name: "มะเขือยาว", unit: "กิโลกรัม", price: 40 },
                { name: "มะนาว", unit: "กิโลกรัม", price: 60 },
                { name: "มะระหวาน", unit: "กิโลกรัม", price: 40 },
                { name: "มันฝรั่ง", unit: "กิโลกรัม", price: 50 },
                { name: "หน่อไม้", unit: "กิโลกรัม", price: 60 },
                { name: "หอมหัวใหญ่", unit: "กิโลกรัม", price: 60 },
                { name: "หอมแดง", unit: "กิโลกรัม", price: 50 },
                { name: "หัวไซเท้า", unit: "กิโลกรัม", price: 60 },
                { name: "โหระพา", unit: "มัด", price: 5 },
                { name: "มะม่วง", unit: "กิโลกรัม", price: 40 },
                { name: "แตงโม", unit: "กิโลกรัม", price: 35 },
                { name: "เงาะ", unit: "กิโลกรัม", price: 35 },
                { name: "ฝรั่ง", unit: "กิโลกรัม", price: 45 },
                { name: "ลิ้นจี่", unit: "กิโลกรัม", price: 50 },
                { name: "ลำไย", unit: "กิโลกรัม", price: 50 }
            ]
        },
        {
            name: "อาหารแห้ง/เครื่องปรุง",
            icon: "🧂",
            items: [
                { name: "กะทิ", unit: "กล่อง", price: 90 },
                { name: "กะปิ", unit: "กิโลกรัม", price: 30 },
                { name: "เกลือ", unit: "กิโลกรัม", price: 30 },
                { name: "ซอสหอยนางรม", unit: "ขวด", price: 60 },
                { name: "ซีอิ๊วขาว", unit: "ขวด", price: 60 },
                { name: "ซีอิ๊วดำ", unit: "ขวด", price: 50 },
                { name: "ซุปไก่ก้อน", unit: "กล่อง", price: 20 },
                { name: "น้ำตาลทราย", unit: "กิโลกรัม", price: 35 },
                { name: "น้ำตาลปิ๊บ", unit: "กิโลกรัม", price: 40 },
                { name: "น้ำปลา", unit: "ขวด", price: 30 },
                { name: "น้ำมันพืช", unit: "ขวด", price: 70 },
                { name: "น้ำส้มสายชู", unit: "ขวด", price: 30 },
                { name: "ปลากระป๋อง", unit: "กระป๋อง", price: 25 },
                { name: "ผงพะโล้", unit: "ซอง", price: 20 },
                { name: "ผงวุ้น", unit: "ซอง", price: 50 },
                { name: "พริกลาบ", unit: "ซอง", price: 20 },
                { name: "พริกแกง", unit: "กิโลกรัม", price: 80 },
                { name: "พริกไทยป่น", unit: "ขวด", price: 30 },
                { name: "รสดี (ใหญ่)", unit: "กิโลกรัม", price: 120 },
                { name: "วุ้นเส้นสด", unit: "ถุง", price: 30 },
                { name: "สาคู", unit: "ถุง", price: 20 },
                { name: "สีผสมอาหาร", unit: "ซอง", price: 10 },
                { name: "ข้าวสาร", unit: "กิโลกรัม", price: 40 },
                { name: "ไข่ไก่", unit: "แผง", price: 140 }
            ]
        }
    ]
};

const StandardPrices = {
    memory: {},
    getStorageKey(year, month) {
        return `std_prices_${year}_${month}`;
    },

    /**
     * Ensures data contains all default categories and default items from DEFAULT_STANDARD_PRICES
     */
    mergeWithDefaults(data) {
        if (!data || !Array.isArray(data.categories) || data.categories.length === 0) {
            return CategoryPolicy.projectMaster(JSON.parse(JSON.stringify(DEFAULT_STANDARD_PRICES)));
        }

        const merged = CategoryPolicy.projectMaster(JSON.parse(JSON.stringify(data)));
        const defaults = CategoryPolicy.projectMaster(DEFAULT_STANDARD_PRICES).categories;

        defaults.forEach(defCat => {
            let catObj = merged.categories.find(c => c.id === defCat.id);
            if (!catObj) {
                catObj = JSON.parse(JSON.stringify(defCat));
                merged.categories.push(catObj);
            } else {
                if (!Array.isArray(catObj.items)) catObj.items = [];
                // Existing monthly catalogs are authoritative; defaults seed absent groups only.
            }
        });

        return merged;
    },

    /**
     * Retrieves standard prices for a specific year & month.
     * If absent for the given month, it clones from previous month or default template.
     */
    getForMonth(year, month) {
        const key = this.getStorageKey(year, month);
        let saved = this.memory[key] ? JSON.stringify(this.memory[key]) : null;
        if (!saved) try { saved = localStorage.getItem(key); } catch (_) {}
        let data = null;

        if (saved) {
            try {
                data = JSON.parse(saved);
            } catch (_) {}
        }

        if (!data) {
            // Search for previous month data to clone from
            let prevYear = year;
            let prevMonth = month - 1;
            if (prevMonth < 1) {
                prevMonth = 12;
                prevYear--;
            }

            const prevKey = this.getStorageKey(prevYear, prevMonth);
            const prevSaved = localStorage.getItem(prevKey);
            if (prevSaved) {
                try {
                    data = JSON.parse(prevSaved);
                } catch (_) {}
            }
        }

        data = this.mergeWithDefaults(data);
        data.year = year;
        data.month = month;
        this.memory[key] = JSON.parse(JSON.stringify(data));
        try { localStorage.setItem(key, JSON.stringify(data)); } catch (_) {}
        return data;
    },

    async saveForMonth(year, month, data) {
        const normalized = this.mergeWithDefaults(data);
        normalized.year = year; normalized.month = month;
        const res = await API.saveStandardPrices(year, month, CategoryPolicy.legacyMaster(normalized));
        if (!res?.success) throw new Error(res?.message || 'บันทึกราคากลางไม่สำเร็จ');
        this.memory[this.getStorageKey(year, month)] = JSON.parse(JSON.stringify(normalized));
        try { localStorage.setItem(this.getStorageKey(year, month), JSON.stringify(normalized)); } catch (_) {}
        return normalized;
    },

    async fetchRemoteForMonth(year, month) {
        const res = await API.getStandardPrices(year, month);
        if (!res?.success) throw new Error('ยังอ่านราคากลางส่วนกลางไม่ได้ กรุณาปิดแล้วเปิดใหม่ก่อนแก้ไข');
        if (res.data === null) return this.getForMonth(year, month);
        if (!Array.isArray(res.data?.categories)) throw new Error('ข้อมูลราคากลางอ่านไม่ได้ กรุณาให้ผู้ดูแลตรวจสอบ');
        const data = this.mergeWithDefaults(res.data);
        data.year = year; data.month = month;
        this.memory[this.getStorageKey(year, month)] = JSON.parse(JSON.stringify(data));
        try { localStorage.setItem(this.getStorageKey(year, month), JSON.stringify(data)); } catch (_) {}
        return data;
    },

    /**
     * Search items matching keyword for standard prices of year & month
     */
    searchItems(keyword, year, month) {
        if (!keyword || !keyword.trim()) return [];
        const cleanKeyword = keyword.trim().toLowerCase();
        const data = this.getForMonth(year, month);
        const results = [];

        if (data && Array.isArray(data.categories)) {
            data.categories.forEach(cat => {
                if (Array.isArray(cat.items)) {
                    cat.items.forEach(item => {
                        const itemName = (item.name || '').toLowerCase();
                        const catName = (cat.name || '').toLowerCase();
                        const nameMatch = itemName.includes(cleanKeyword);
                        const catMatch = catName.includes(cleanKeyword);

                        if (nameMatch || catMatch) {
                            let score = 0;
                            if (itemName === cleanKeyword) score = 100;
                            else if (itemName.startsWith(cleanKeyword)) score = 80;
                            else if (nameMatch) score = 60;
                            else if (catMatch) score = 20;

                            results.push({
                                ...item,
                                category: cat.name,
                        category_id: cat.id,
                                icon: cat.icon || "📦",
                                _score: score
                            });
                        }
                    });
                }
            });
        }

        results.sort((a, b) => b._score - a._score);
        return results;
    },

    /**
     * Helper to lookup metadata (unit, category, icon) for an item name
     */
    getItemMeta(itemName, year, month) {
        if (!itemName) return { unit: "กิโลกรัม", category: "อื่นๆ", icon: "📦" };
        const cleanName = itemName.trim().toLowerCase();
        
        let targetYear = year;
        let targetMonth = month;
        if (!targetYear || !targetMonth) {
            if (typeof currentYear !== 'undefined' && typeof currentMonth !== 'undefined') {
                targetYear = currentYear;
                targetMonth = currentMonth;
            } else {
                const now = new Date();
                targetYear = now.getFullYear();
                targetMonth = now.getMonth() + 1;
            }
        }

        const data = this.getForMonth(targetYear, targetMonth);
        if (data && Array.isArray(data.categories)) {
            for (const cat of data.categories) {
                if (Array.isArray(cat.items)) {
                    for (const item of cat.items) {
                        if ((item.name || '').trim().toLowerCase() === cleanName) {
                            return {
                                unit: item.unit || "กิโลกรัม",
                                category: cat.name || "รอตรวจสอบหมวด",
                                category_id: cat.id,
                                icon: cat.icon || "📦"
                            };
                        }
                    }
                }
            }
        }

        return { unit: '', category: 'รอตรวจสอบหมวด', icon: '📋' };
    },

    // Repricing historical meals is deliberately not part of standard-price saving.

};

/**
 * Standard Prices Modal Controller
 */
const StandardPricesModal = {
    currentYear: new Date().getFullYear(),
    currentMonth: new Date().getMonth() + 1,
    activeCategory: "ทั้งหมด",
    searchFilter: "",

    busy(value) {
        this.saving = value;
        document.querySelectorAll('#standardPricesModal input, #standardPricesModal select, #standardPricesModal button, #addStandardItemModal input, #addStandardItemModal select, #addStandardItemModal button').forEach(el => {
            if (el.getAttribute('onclick')?.includes('.close()') || el.getAttribute('onclick')?.includes('.closeAddItemModal()')) return;
            el.disabled = value;
        });
    },

    async open(year = null, month = null) {
        if (this.saving) { UI.showToast('กำลังอ่านหรือบันทึกราคากลาง กรุณารอสักครู่', 'info'); return; }
        if (year && month) {
            this.currentYear = Number(year);
            this.currentMonth = Number(month);
        } else {
            if (typeof currentYear !== 'undefined') this.currentYear = currentYear;
            if (typeof currentMonth !== 'undefined') this.currentMonth = currentMonth;
        }
        this.render(); UI.openModal('standardPricesModal');
        await this.loadMonth();
    },

    close() { UI.closeModal('standardPricesModal'); },

    async loadMonth() {
        this.busy(true);
        let ready = false;
        try {
            await StandardPrices.fetchRemoteForMonth(this.currentYear, this.currentMonth);
            ready = true;
            this.render();
        } catch (err) { UI.showToast(err.message, 'error'); }
        finally {
            this.busy(false);
            if (!ready) {
                document.querySelectorAll('#standardPricesModal input, #standardPricesModal select, #standardPricesModal button').forEach(el => { el.disabled = true; });
                // The close action remains usable when loading fails.
                document.querySelectorAll('#standardPricesModal button[onclick="StandardPricesModal.close()"] ').forEach(el => { el.disabled = false; });
            }
            this.ready = ready;
        }
    },

    async changeMonth(year, month) {
        if (this.saving) return;
        this.currentYear = Number(year); this.currentMonth = Number(month);
        this.render(); await this.loadMonth();
    },

    async persist(data, message) {
        if (this.saving || !this.ready) { UI.showToast('กรุณารอให้ราคากลางพร้อมก่อนบันทึก', 'warning'); return false; }
        this.busy(true);
        try {
            await StandardPrices.saveForMonth(this.currentYear, this.currentMonth, data);
            this.render();
            UI.showToast(message, 'success');
            if (typeof Stats !== 'undefined' && Stats.isOpen) Stats.refresh();
            return true;
        } catch (err) { UI.showToast(err.message, 'error'); this.render(); return false; }
        finally { this.busy(false); }
    },

    setCategoryFilter(catName) {
        this.activeCategory = catName;
        const stdData = StandardPrices.getForMonth(this.currentYear, this.currentMonth);
        this.renderCategoriesNav(stdData);
        this.renderItemsList();
    },

    setSearchFilter(val) {
        this.searchFilter = val.trim().toLowerCase();
        this.renderItemsList();
    },

    render() {
        const stdData = StandardPrices.getForMonth(this.currentYear, this.currentMonth);
        const thaiYear = this.currentYear + 543;
        const thaiMonthStr = CONFIG.THAI_MONTHS[this.currentMonth - 1];

        // Render Month Selector Options
        const monthSelect = document.getElementById('stdPricesMonthSelect');
        if (monthSelect) {
            monthSelect.innerHTML = '';
            // Generate list of months for current year and adjacent years
            for (let y = this.currentYear - 1; y <= this.currentYear + 1; y++) {
                for (let m = 1; m <= 12; m++) {
                    const opt = document.createElement('option');
                    opt.value = `${y}-${m}`;
                    opt.innerText = `${CONFIG.THAI_MONTHS[m - 1]} ${y + 543}`;
                    if (y === this.currentYear && m === this.currentMonth) {
                        opt.selected = true;
                    }
                    monthSelect.appendChild(opt);
                }
            }
        }

        const titleEl = document.getElementById('stdPricesTitle');
        if (titleEl) {
            titleEl.innerText = `ราคากลางวัตถุดิบ — ประจำเดือน ${thaiMonthStr} ${thaiYear}`;
        }

        this.renderCategoriesNav(stdData);
        this.renderItemsList();
    },

    renderCategoriesNav(stdData) {
        const nav = document.getElementById('stdPricesCategoryNav');
        if (!nav) return;

        nav.innerHTML = '';

        // "ทั้งหมด" Button
        const allBtn = document.createElement('button');
        allBtn.className = `px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 whitespace-nowrap ${
            this.activeCategory === 'ทั้งหมด' 
                ? 'bg-emerald-850 text-white shadow-xs' 
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
        }`;
        allBtn.innerHTML = `<span>📦 ทั้งหมด</span>`;
        allBtn.onclick = () => this.setCategoryFilter('ทั้งหมด');
        nav.appendChild(allBtn);

        stdData.categories.forEach(cat => {
            const btn = document.createElement('button');
            btn.className = `px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 whitespace-nowrap ${
                this.activeCategory === cat.name 
                    ? 'bg-emerald-850 text-white shadow-xs' 
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`;
            btn.innerHTML = `<span>${cat.icon || ''} ${cat.name}</span>`;
            btn.onclick = () => this.setCategoryFilter(cat.name);
            nav.appendChild(btn);
        });
    },

    renderItemsList() {
        const tbody = document.getElementById('stdPricesTableBody');
        if (!tbody) return;

        tbody.innerHTML = '';
        const stdData = StandardPrices.getForMonth(this.currentYear, this.currentMonth);
        let count = 0;

        stdData.categories.forEach((cat, catIdx) => {
            if (this.activeCategory !== 'ทั้งหมด' && this.activeCategory !== cat.name) {
                return;
            }

            cat.items.forEach((item, itemIdx) => {
                if (this.searchFilter) {
                    const matchName = item.name.toLowerCase().includes(this.searchFilter);
                    const matchCat = cat.name.toLowerCase().includes(this.searchFilter);
                    if (!matchName && !matchCat) return;
                }

                count++;
                const tr = document.createElement('tr');
                tr.className = 'hover:bg-slate-50 border-b border-slate-100 transition';
                tr.innerHTML = `
                    <td class="py-2 px-3 text-center text-slate-400 font-medium text-xs">${count}</td>
                    <td class="py-2 px-3 text-xs font-medium text-slate-500">
                        <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200">
                            ${cat.icon || ''} ${cat.name}
                        </span>
                    </td>
                    <td class="py-2 px-3">
                        <input type="text" value="${escapeHtml(item.name)}" 
                            onchange="StandardPricesModal.updateItem(${catIdx}, ${itemIdx}, 'name', this.value)"
                            class="w-full px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-semibold focus:ring-2 focus:ring-emerald-700 focus:outline-none transition">
                    </td>
                    <td class="py-2 px-3">
                        <input type="text" value="${escapeHtml(item.unit || 'กิโลกรัม')}" 
                            onchange="StandardPricesModal.updateItem(${catIdx}, ${itemIdx}, 'unit', this.value)"
                            class="w-24 text-center px-2 py-1 rounded-lg border border-slate-200 text-xs focus:ring-2 focus:ring-emerald-700 focus:outline-none transition">
                    </td>
                    <td class="py-2 px-3">
                        <div class="relative flex items-center justify-end">
                            <input type="number" step="any" min="0" value="${item.price}" 
                                onchange="StandardPricesModal.updateItem(${catIdx}, ${itemIdx}, 'price', this.value)"
                                class="w-28 text-right font-bold text-emerald-850 px-2.5 py-1 rounded-lg border border-emerald-300 bg-emerald-50/30 text-xs focus:ring-2 focus:ring-emerald-700 focus:outline-none transition">
                            <span class="ml-1 text-xs text-slate-400">฿</span>
                        </div>
                    </td>
                    <td class="py-2 px-2 text-center">
                        <button type="button" onclick="StandardPricesModal.removeItem(${catIdx}, ${itemIdx})" 
                            class="text-slate-300 hover:text-red-600 transition p-1" title="ลบรายการนี้">
                            <i class="fa-solid fa-trash-can text-xs"></i>
                        </button>
                    </td>
                `;
                tbody.appendChild(tr);
            });
        });

        if (count === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="6" class="py-8 text-center text-slate-400 text-xs font-medium">
                        ไม่พบรายการวัตถุดิบตามเงื่อนไขที่เลือก
                    </td>
                </tr>
            `;
        }
    },

    async updateItem(catIdx, itemIdx, field, val) {
        if (this.saving || !this.ready) return;
        const stdData = StandardPrices.getForMonth(this.currentYear, this.currentMonth);
        if (stdData.categories[catIdx] && stdData.categories[catIdx].items[itemIdx]) {
            if (field === 'price') {
                if (val === '' || !Number.isFinite(Number(val)) || Number(val) < 0) { UI.showToast('กรุณาใส่ราคาตั้งแต่ 0 ขึ้นไป', 'warning'); this.render(); return; }
                stdData.categories[catIdx].items[itemIdx][field] = Number(val);
            } else {
                if (!val.trim()) { UI.showToast('ชื่อและหน่วยต้องไม่ว่าง', 'warning'); this.render(); return; }
                stdData.categories[catIdx].items[itemIdx][field] = val.trim();
            }
            await this.persist(stdData, 'บันทึกราคากลางแล้ว (ใช้กับมื้อใหม่และคอลัมน์ราคากลางในรายงาน ไม่เปลี่ยนยอดมื้อที่บันทึกไว้)');
        }
    },

    async removeItem(catIdx, itemIdx) {
        if (this.saving || !this.ready) return;
        const stdData = StandardPrices.getForMonth(this.currentYear, this.currentMonth);
        if (stdData.categories[catIdx] && stdData.categories[catIdx].items[itemIdx]) {
            const itemName = stdData.categories[catIdx].items[itemIdx].name;
            if (confirm(`คุณต้องการลบ "${itemName}" ออกจากราคากลางใช่หรือไม่?`)) {
                stdData.categories[catIdx].items.splice(itemIdx, 1);
                await this.persist(stdData, `ลบ "${itemName}" เรียบร้อยแล้ว`);
            }
        }
    },

    openAddItemModal() {
        if (this.saving || !this.ready) return;
        const stdData = StandardPrices.getForMonth(this.currentYear, this.currentMonth);
        const catSelect = document.getElementById('addItemCategorySelect');
        if (catSelect) {
            catSelect.innerHTML = '';
            stdData.categories.forEach((cat, idx) => {
                const opt = document.createElement('option');
                opt.value = idx;
                opt.innerText = `${cat.icon || '📦'} ${cat.name}`;
                if (this.activeCategory !== 'ทั้งหมด' && this.activeCategory === cat.name) {
                    opt.selected = true;
                }
                catSelect.appendChild(opt);
            });
        }

        const nameInput = document.getElementById('addItemNameInput');
        const unitInput = document.getElementById('addItemUnitInput');
        const priceInput = document.getElementById('addItemPriceInput');

        if (nameInput) nameInput.value = '';
        if (unitInput) unitInput.value = 'กิโลกรัม';
        if (priceInput) priceInput.value = '';

        UI.openModal('addStandardItemModal');
    },

    closeAddItemModal() {
        UI.closeModal('addStandardItemModal');
    },

    async saveNewItemFromModal(e) {
        if (e) e.preventDefault();
        if (this.saving || !this.ready) return;
        const catSelect = document.getElementById('addItemCategorySelect');
        const nameInput = document.getElementById('addItemNameInput');
        const unitInput = document.getElementById('addItemUnitInput');
        const priceInput = document.getElementById('addItemPriceInput');

        if (!catSelect || !nameInput) return;

        const catIdx = parseInt(catSelect.value);
        const name = nameInput.value.trim();
        const unit = unitInput ? unitInput.value.trim() : 'กิโลกรัม';
        const price = priceInput && priceInput.value.trim() ? Number(priceInput.value) : NaN;

        if (!name || !unit || !Number.isFinite(price) || price < 0) {
            UI.showToast('กรุณาใส่ชื่อ หน่วย และราคาตั้งแต่ 0 ขึ้นไป', 'warning');
            return;
        }

        const stdData = StandardPrices.getForMonth(this.currentYear, this.currentMonth);
        if (!stdData.categories[catIdx]) {
            UI.showToast("หมวดหมู่ไม่ถูกต้อง", "error");
            return;
        }

        stdData.categories[catIdx].items.push({
            name: name,
            unit: unit || 'กิโลกรัม',
            price: price
        });

        if (await this.persist(stdData, `เพิ่ม "${name}" เข้าสู่ราคากลางเรียบร้อยแล้ว`)) this.closeAddItemModal();
    }
};
