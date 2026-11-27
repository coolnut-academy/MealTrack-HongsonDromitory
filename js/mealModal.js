/**
 * Meal Modal Controller & Dynamic Ingredients Table with Autocomplete
 */
const MealModal = {
    selectedDateStr: "",
    selectedMealType: "มื้อเช้า",
    activeRecord: null,
    selectedFavoriteMenuId: null,

    openForDate(dateStr) {
        this.selectedDateStr = dateStr;
        const parts = dateStr.split('-');
        const yearThai = parseInt(parts[0]) + 543;
        const monthThai = CONFIG.THAI_MONTHS[parseInt(parts[1]) - 1];
        const dayNum = parseInt(parts[2]);

        const titleEl = document.getElementById('modalDateTitle');
        if (titleEl) {
            titleEl.innerText = `รายการอาหารประจำวันที่ ${dayNum} ${monthThai} ${yearThai}`;
        }

        this.switchMealTab("มื้อเช้า");
        UI.openModal('mealModal');
    },

    close() {
        UI.closeModal('mealModal');
    },

    switchMealTab(mealType) {
        this.selectedMealType = mealType;
        this.selectedFavoriteMenuId = null;
        this.invalidStoredItems = false;

        // Highlight Tab Buttons
        document.querySelectorAll('.meal-tab').forEach(btn => {
            btn.classList.remove('border-emerald-850', 'text-emerald-850', 'bg-white', 'shadow-xs');
            btn.classList.add('border-transparent', 'text-slate-500');
        });

        const activeTab = document.getElementById(`tab-${mealType}`);
        if (activeTab) {
            activeTab.classList.remove('border-transparent', 'text-slate-500');
            activeTab.classList.add('border-emerald-850', 'text-emerald-850', 'bg-white', 'shadow-xs');
        }

        // Load record from monthData cache or create initial template
        const dayEntries = monthData[this.selectedDateStr] || {};
        let recKey = mealType;
        if (mealType === 'มื้อเที่ยง' && !dayEntries['มื้อเที่ยง'] && dayEntries['มื้อกลางวัน']) {
            recKey = 'มื้อกลางวัน';
        }

        this.activeRecord = dayEntries[recKey] ? JSON.parse(JSON.stringify(dayEntries[recKey])) : {
            date: this.selectedDateStr,
            meal_type: mealType,
            menu_name: "",
            items: [
                { item: "ข้าวสาร", qty: 12, price: 40, total: 480 },
                { item: "", qty: 1, price: 0, total: 0 }
            ],
            total_cost: 480,
            status: "DRAFT"
        };

        let pendingRecord = null;
        try {
            pendingRecord = JSON.parse(localStorage.getItem(this.pendingKey(this.selectedDateStr, mealType)) || 'null');
            if (pendingRecord && Array.isArray(pendingRecord.items)) {
                this.activeRecord = pendingRecord;
                UI.showToast('พบร่างในเครื่องที่ยังไม่ยืนยันการบันทึกส่วนกลาง กรุณาตรวจสอบก่อนกดบันทึก', 'warning');
            }
        } catch (_) {}

        // Check if current menu matches a favorite menu
        if (this.activeRecord.menu_name && typeof FavoriteMenus !== 'undefined') {
            const match = FavoriteMenus.getAll().find(m => (m.name || "").trim().toLowerCase() === (this.activeRecord.menu_name || "").trim().toLowerCase());
            if (match) this.selectedFavoriteMenuId = match.id;
        }

        // Ensure default items use active month's standard price if available
        const [year, month] = this.selectedDateStr.split('-').map(Number);
        const stdPrices = StandardPrices.getForMonth(year, month);
        const priceMap = {};
        stdPrices.categories.forEach(cat => {
            cat.items.forEach(it => {
                priceMap[it.name.trim()] = Number(it.price) || 0;
            });
        });

        if (Array.isArray(this.activeRecord.items)) {
            if (this.activeRecord.items.some(row => !row || typeof row !== 'object' || typeof row.item !== 'string')) {
                this.invalidStoredItems = true;
                this.activeRecord.items = this.activeRecord.items.filter(row => row && typeof row === 'object' && typeof row.item === 'string');
                UI.showToast('วัตถุดิบเดิมบางแถวอ่านไม่ได้ ระบบไม่ให้บันทึกทับ กรุณาให้ผู้ดูแลตรวจข้อมูล', 'error');
            }
            if (!dayEntries[recKey] && !pendingRecord) this.activeRecord.items.forEach(row => {
                const itemName = (row.item || "").trim();
                if (priceMap.hasOwnProperty(itemName)) {
                    row.price = priceMap[itemName];
                }
                const q = Number(row.qty) || 0;
                const p = Number(row.price) || 0;
                row.total = q * p;
            });
        } else {
            const parsed = ReportData.parseItems(this.activeRecord.items);
            if (parsed) this.activeRecord.items = parsed;
            else {
                this.invalidStoredItems = true;
                this.activeRecord.items = [];
                UI.showToast('วัตถุดิบเดิมอ่านไม่ได้ ระบบยังไม่ให้บันทึกทับ กรุณาให้ผู้ดูแลตรวจข้อมูล', 'error');
            }
        }

        const menuInput = document.getElementById('menuNameInput');
        if (menuInput) menuInput.value = this.activeRecord.menu_name || "";

        this.renderIngredientsRows();
        const saveButton = document.getElementById('mealSaveButton');
        if (saveButton) saveButton.disabled = this.invalidStoredItems || !!this.saving;
    },

    renderIngredientsRows() {
        const tbody = document.getElementById('ingredientsTableBody');
        if (!tbody) return;

        tbody.innerHTML = '';
        const items = this.activeRecord.items || [];

        items.forEach((row, idx) => {
            const tr = document.createElement('tr');
            tr.className = 'hover:bg-slate-50/80 transition group';
            tr.innerHTML = `
                <td class="py-2.5 px-3 text-center text-slate-400 font-medium text-xs">${idx + 1}</td>
                <td class="py-2 px-2 relative">
                    <input type="text" value="${escapeHtml(row.item || '')}" 
                        oninput="MealModal.handleItemInput(${idx}, this)" 
                        onfocus="MealModal.handleItemInput(${idx}, this)"
                        onblur="setTimeout(() => MealModal.closeAutocomplete(${idx}), 200)"
                        placeholder="พิมพ์เพื่อค้นหา (เช่น หมูบด, ผัก)" 
                        class="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-xs focus:ring-2 focus:ring-emerald-700 focus:outline-none transition font-medium">
                    <div id="autocomplete-dropdown-${idx}" class="autocomplete-dropdown hidden"></div>
                </td>
                <td class="py-2 px-2">
                    <input type="number" step="any" min="0" value="${row.qty !== undefined ? row.qty : 1}" 
                        onchange="MealModal.updateItemRow(${idx}, 'qty', this.value)" 
                        class="w-full px-2 py-1.5 rounded-lg border border-slate-200 text-xs text-center focus:ring-2 focus:ring-emerald-700 focus:outline-none transition">
                </td>
                <td class="py-2 px-2">
                    <input type="text" aria-label="หน่วยนับวัตถุดิบ" placeholder="เช่น กิโลกรัม" value="${escapeHtml(row.unit || StandardPrices.getItemMeta(row.item, ...this.selectedDateStr.split('-').map(Number)).unit || '')}"
                        onchange="MealModal.updateItemRow(${idx}, 'unit', this.value)" class="w-24 px-2 py-1.5 rounded-lg border border-slate-200 text-xs text-center">
                </td>
                <td class="py-2 px-2">
                    <input type="number" id="item-price-input-${idx}" step="any" min="0" value="${row.price !== undefined ? row.price : 0}" 
                        onchange="MealModal.updateItemRow(${idx}, 'price', this.value)" 
                        class="w-full px-2 py-1.5 rounded-lg border border-slate-200 text-xs text-center font-bold text-emerald-850 focus:ring-2 focus:ring-emerald-700 focus:outline-none transition">
                </td>
                <td class="py-2 px-3 text-right font-bold text-slate-700 text-xs" id="item-total-display-${idx}">
                    ${(Number(row.total) || 0).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </td>
                <td class="py-2 px-2 text-center">
                    <button type="button" onclick="MealModal.removeIngredientRow(${idx})" class="text-slate-300 hover:text-red-600 transition p-1.5" title="ลบรายการนี้">
                        <i class="fa-solid fa-trash-can text-xs"></i>
                    </button>
                </td>
            `;
            tbody.appendChild(tr);
        });

        this.calculateMealGrandTotal();
    },

    handleItemInput(idx, inputEl) {
        const val = inputEl.value;
        if (!this.activeRecord.items[idx]) return;
        if (this.activeRecord.items[idx].item !== val) {
            ['unit', 'category_id', 'expense_kind', 'ingredient_id', 'metadata_version'].forEach(key => delete this.activeRecord.items[idx][key]);
        }
        this.activeRecord.items[idx].item = val;

        const [year, month] = this.selectedDateStr.split('-').map(Number);
        const results = StandardPrices.searchItems(val, year, month);

        const dropdown = document.getElementById(`autocomplete-dropdown-${idx}`);
        if (!dropdown) return;

        if (results.length === 0) {
            dropdown.classList.add('hidden');
            dropdown.innerHTML = '';
            return;
        }

        let html = '';
        results.forEach(res => {
            html += `
                <div class="autocomplete-item px-3 py-2 hover:bg-emerald-50 cursor-pointer flex items-center justify-between border-b border-slate-100 last:border-0"
                    data-result="${escapeHtml(encodeURIComponent(JSON.stringify(res)).replace(/'/g, '%27'))}"
                    onmousedown="MealModal.selectAutocompleteResult(${idx}, this.dataset.result)">
                    <div class="flex items-center gap-1.5 truncate">
                        <span class="text-xs">${res.icon || '📦'}</span>
                        <span class="font-bold text-slate-800 text-xs">${escapeHtml(res.name)}</span>
                        <span class="text-[10px] text-slate-400">(${escapeHtml(res.unit || 'หน่วย')})</span>
                    </div>
                    <div class="text-xs font-bold text-emerald-850 whitespace-nowrap ml-2">
                        ${res.price} ฿
                    </div>
                </div>
            `;
        });

        dropdown.innerHTML = html;
        dropdown.classList.remove('hidden');
    },

    selectAutocompleteResult(idx, encoded) {
        const item = JSON.parse(decodeURIComponent(encoded));
        if (!this.activeRecord.items[idx]) return;
        const group = CategoryPolicy.classify(item.name, item.category, item.category_id);
        const patch = { unit: item.unit, category_id: group.id, expense_kind: group.id === 'cooking_gas' ? 'cooking_gas' : null, metadata_version: 1 };
        const id = item.ingredient_id ?? item.id;
        if (id != null && String(id).trim()) patch.ingredient_id = String(id).trim();
        Object.assign(this.activeRecord.items[idx], patch);
        this.selectAutocompleteItem(idx, item.name, item.price);
    },

    selectAutocompleteItem(idx, itemName, itemPrice) {
        if (!this.activeRecord.items[idx]) return;
        this.activeRecord.items[idx].item = itemName;
        this.activeRecord.items[idx].price = itemPrice;

        const qty = Number(this.activeRecord.items[idx].qty) || 0;
        this.activeRecord.items[idx].total = qty * itemPrice;

        this.renderIngredientsRows();
        this.closeAutocomplete(idx);
    },

    closeAutocomplete(idx) {
        const dropdown = document.getElementById(`autocomplete-dropdown-${idx}`);
        if (dropdown) {
            dropdown.classList.add('hidden');
        }
    },

    updateItemRow(index, field, value) {
        if (!this.activeRecord.items) this.activeRecord.items = [];
        
        if (field === 'qty' || field === 'price') {
            this.activeRecord.items[index][field] = value.trim() === '' ? '' : Number(value);
        } else {
            this.activeRecord.items[index][field] = value;
        }

        const q = this.activeRecord.items[index].qty || 0;
        const p = this.activeRecord.items[index].price || 0;
        this.activeRecord.items[index].total = q * p;

        this.renderIngredientsRows();
    },

    addIngredientRow() {
        if (!this.activeRecord.items) this.activeRecord.items = [];
        this.activeRecord.items.push({ item: "", qty: 1, price: 0, total: 0 });
        this.renderIngredientsRows();
    },

    removeIngredientRow(index) {
        if (this.activeRecord.items && this.activeRecord.items.length > index) {
            this.activeRecord.items.splice(index, 1);
            this.renderIngredientsRows();
        }
    },

    calculateMealGrandTotal() {
        let grandTotal = 0;
        if (this.activeRecord && this.activeRecord.items) {
            grandTotal = this.activeRecord.items.reduce((sum, item) => sum + (Number(item.total) || 0), 0);
        }
        if (this.activeRecord) this.activeRecord.total_cost = grandTotal;

        const display = document.getElementById('mealTotalCostDisplay');
        if (display) {
            display.innerText = grandTotal.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        }
    },

    handleMenuNameInput(inputEl) {
        if (!inputEl) return;
        const val = inputEl.value;
        if (this.activeRecord) this.activeRecord.menu_name = val;

        const dropdown = document.getElementById('menuNameAutocompleteDropdown');
        if (!dropdown || typeof FavoriteMenus === 'undefined') return;

        if (!val || !val.trim()) {
            dropdown.classList.add('hidden');
            dropdown.innerHTML = '';
            return;
        }

        const matches = FavoriteMenus.search(val);
        if (matches.length === 0) {
            dropdown.classList.add('hidden');
            dropdown.innerHTML = '';
            return;
        }

        let html = '';
        matches.forEach(m => {
            const itemsCount = (m.items || []).length;
            const cost = (Number(m.total_cost) || 0).toLocaleString('th-TH', { minimumFractionDigits: 2 });
            html += `
                <div class="autocomplete-item px-3 py-2.5 hover:bg-emerald-50 cursor-pointer flex items-center justify-between border-b border-slate-100 last:border-0"
                    onmousedown="MealModal.selectFavoriteMenu(decodeURIComponent('${encodeURIComponent(String(m.id)).replace(/'/g, '%27')}'))">
                    <div class="flex flex-col truncate pr-2 text-left">
                        <div class="flex items-center gap-1.5 truncate">
                            <span class="text-xs">⭐</span>
                            <span class="font-bold text-slate-800 text-xs truncate">${escapeHtml(m.name)}</span>
                        </div>
                        <span class="text-[10px] text-slate-400 mt-0.5">${itemsCount} วัตถุดิบ | เคยบันทึก ${m.use_count || 1} ครั้ง</span>
                    </div>
                    <div class="text-xs font-bold text-emerald-850 whitespace-nowrap">
                        ~${cost} ฿
                    </div>
                </div>
            `;
        });

        dropdown.innerHTML = html;
        dropdown.classList.remove('hidden');
    },

    selectFavoriteMenu(menuId) {
        if (typeof FavoriteMenus === 'undefined') return;
        const menus = FavoriteMenus.getAll();
        const menu = menus.find(m => m.id === menuId);
        if (!menu) return;

        this.selectedFavoriteMenuId = menu.id;
        const menuInput = document.getElementById('menuNameInput');
        if (menuInput) menuInput.value = menu.name;
        if (this.activeRecord) this.activeRecord.menu_name = menu.name;

        // Populate items with quantities from the favorite menu
        const [year, month] = this.selectedDateStr.split('-').map(Number);
        const stdPrices = StandardPrices.getForMonth(year, month);
        const priceMap = {};
        if (stdPrices && Array.isArray(stdPrices.categories)) {
            stdPrices.categories.forEach(cat => {
                cat.items.forEach(it => {
                    priceMap[it.name.trim()] = Number(it.price) || 0;
                });
            });
        }

        const copiedItems = JSON.parse(JSON.stringify(menu.items || []));
        copiedItems.forEach(row => {
            const name = (row.item || "").trim();
            if (priceMap.hasOwnProperty(name)) {
                row.price = priceMap[name];
            }
            const q = Number(row.qty) || 0;
            const p = Number(row.price) || 0;
            row.total = q * p;
        });

        this.activeRecord.items = copiedItems;
        this.renderIngredientsRows();
        this.closeMenuAutocomplete();
        UI.showToast(`โหลดสูตรเมนู "${menu.name}" เรียบร้อยแล้ว`, "success");
    },

    closeMenuAutocomplete() {
        const dropdown = document.getElementById('menuNameAutocompleteDropdown');
        if (dropdown) dropdown.classList.add('hidden');
    },

    pendingKey(date = this.selectedDateStr, meal = this.selectedMealType) {
        return `meal_pending_${date}_${meal}`;
    },

    async saveRecord() {
        if (!this.activeRecord || this.saving || this.invalidStoredItems) return;
        const date = this.selectedDateStr, selectedMeal = this.selectedMealType;
        const originalDraft = this.activeRecord;
        const menuInput = document.getElementById('menuNameInput');
        const record = JSON.parse(JSON.stringify(originalDraft));
        record.menu_name = menuInput ? menuInput.value.trim().normalize('NFC') : '';
        if (!record.menu_name) { UI.showToast('กรุณาใส่ชื่ออาหารก่อนบันทึก', 'warning'); return; }
        record.items = (record.items || []).filter(it => it && typeof it.item === 'string' && it.item.trim());
        if (!record.items.length || record.items.some(it => !Number.isFinite(Number(it.qty)) || !Number.isFinite(Number(it.price)) || it.qty === '' || it.price === '' || Number(it.qty) < 0 || Number(it.price) < 0)) {
            UI.showToast('กรุณาใส่วัตถุดิบ จำนวน และราคาที่ถูกต้อง (ไม่ติดลบ)', 'warning'); return;
        }
        record.items.forEach(it => {
            it.qty = Number(it.qty); it.price = Number(it.price);
            if (it.total === null || it.total === undefined || it.total === '' || !Number.isFinite(Number(it.total))) it.total = it.qty * it.price;
            else it.total = Number(it.total);
            if (!it.unit && typeof StandardPrices !== 'undefined') {
                const [year, month] = date.split('-').map(Number);
                const match = StandardPrices.searchItems(it.item, year, month).find(item => CategoryPolicy.normalize(item.name) === CategoryPolicy.normalize(it.item));
                if (match) {
                    const group = CategoryPolicy.classify(match.name, match.category, match.category_id);
                    const patch = { unit: match.unit, category_id: group.id, expense_kind: group.id === 'cooking_gas' ? 'cooking_gas' : null, metadata_version: 1 };
                    const id = match.ingredient_id ?? match.id;
                    if (id != null && String(id).trim()) patch.ingredient_id = String(id).trim();
                    Object.assign(it, patch);
                }
            }
        });
        record.total_cost = record.items.reduce((sum, it) => sum + it.total, 0);
        if (!Number.isFinite(record.total_cost)) { UI.showToast('ยอดเงินมากเกินกว่าที่ระบบรองรับ', 'error'); return; }
        record.date = date;
        record.meal_type = originalDraft.meal_type || selectedMeal;
        record.status = 'COMPLETE';
        delete record._pending;
        delete record._localSaveTime;
        const pendingKey = this.pendingKey(date, selectedMeal);
        try { localStorage.setItem(pendingKey, JSON.stringify({ ...record, _pending: true })); } catch (_) { /* Keep the form open if cloud save fails. */ }
        this.saving = true;
        const button = document.getElementById('mealSaveButton');
        if (button) button.disabled = true;
        UI.showToast('กำลังบันทึกมื้ออาหาร...', 'info');
        try {
            const res = await API.saveMealRecord(record);
            if (!res?.success) throw new Error(res?.message || 'ส่งข้อมูลไม่สำเร็จ');
            if (!monthData[date]) monthData[date] = {};
            monthData[date][record.meal_type] = JSON.parse(JSON.stringify(record));
            if (typeof saveMealMonthCache === 'function') {
                const [year, month] = date.split('-').map(Number);
                saveMealMonthCache(year, month);
            } else _saveToLocalCache();
            try { localStorage.removeItem(pendingKey); } catch (_) { /* The confirmed cloud record is retained. */ }
            renderCalendarGrid();
            renderMobileAgendaView();
            if (this.activeRecord === originalDraft && this.selectedDateStr === date && this.selectedMealType === selectedMeal) this.close();
            UI.showToast(`บันทึกข้อมูล ${selectedMeal} เรียบร้อยแล้ว`, 'success');
            if (typeof Stats !== 'undefined') Stats.refresh();
            if (typeof FavoriteMenus !== 'undefined') {
                const existing = FavoriteMenus.getAll().find(m => FavoriteMenus.normalizeName(m.name) === FavoriteMenus.normalizeName(record.menu_name));
                const payload = { id: existing?.id, name: record.menu_name, items: record.items, total_cost: record.total_cost };
                const saveRecipe = async () => {
                    const result = await FavoriteMenus.save(payload);
                    const successMessage = result.created === false ? `พบสูตรเดิมชื่อ "${record.menu_name}" ในคลังแล้ว ไม่ได้เขียนทับสูตรเดิม` : `เก็บสูตร "${record.menu_name}" ในเมนูยอดฮิตแล้ว`;
                    UI.showToast(result.success ? successMessage : `มื้ออาหารบันทึกแล้ว แต่สูตรยังไม่สำเร็จ: ${result.message}`, result.success ? 'success' : 'warning');
                };
                const recipeShape = items => JSON.stringify((items || []).map(it => ({ item: String(it.item || '').trim(), qty: Number(it.qty) || 0, unit: typeof ReportData !== 'undefined' ? ReportData.unit(it.unit) : it.unit })));
                if (existing && recipeShape(existing.items) !== recipeShape(record.items)) {
                    UI.showConfirmToast(`ต้องการอัพเดตสูตร "${record.menu_name}" ด้วยวัตถุดิบชุดนี้หรือไม่?`, 'อัพเดตสูตร', saveRecipe);
                } else {
                    if (!existing) payload.only_if_absent = true;
                    await saveRecipe();
                }
            }
            return { success: true };
        } catch (err) {
            UI.showToast(`ยังบันทึกไปส่วนกลางไม่สำเร็จ เก็บร่างไว้ในเครื่องแล้ว: ${err.message}`, 'warning');
            return { success: false };
        } finally {
            this.saving = false;
            if (button) button.disabled = false;
        }
    },

    async deleteRecord() {
        if (this.saving) return;
        const date = this.selectedDateStr, selectedMeal = this.selectedMealType;
        const day = monthData[date] || {};
        const key = selectedMeal === 'มื้อเที่ยง' && !day[selectedMeal] && day['มื้อกลางวัน'] ? 'มื้อกลางวัน' : selectedMeal;
        const record = day[key];
        if (!record) {
            try { localStorage.removeItem(this.pendingKey(date, selectedMeal)); } catch (_) {}
            this.close(); return;
        }
        if (!confirm(`ต้องการลบ ${selectedMeal} วันที่ ${date} หรือไม่?`)) return;
        this.saving = true;
        try {
            const res = await API.deleteMealRecord(date, record.meal_type || key);
            if (!res?.success) throw new Error(res?.message || 'ลบไม่สำเร็จ');
            delete day[key];
            try { localStorage.removeItem(this.pendingKey(date, selectedMeal)); } catch (_) {}
            if (typeof saveMealMonthCache === 'function') {
                const [year, month] = date.split('-').map(Number); saveMealMonthCache(year, month);
            } else _saveToLocalCache();
            renderCalendarGrid(); renderMobileAgendaView();
            if (this.selectedDateStr === date && this.selectedMealType === selectedMeal) this.close();
            UI.showToast('ลบมื้ออาหารแล้ว สูตรในเมนูยอดฮิตยังเก็บไว้ใช้ครั้งต่อไป', 'info');
            if (typeof Stats !== 'undefined') Stats.refresh();
        } catch (err) { UI.showToast(`ยังลบไม่สำเร็จ: ${err.message}`, 'error'); }
        finally { this.saving = false; }
    }
};
