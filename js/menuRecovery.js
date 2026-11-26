/** Read-only preview of historical recipes. A separate click creates each recipe. */
const MenuRecovery = {
    candidates: [], busy: false,
    scan(records, existing) {
        const known = new Set(existing.map(menu => FavoriteMenus.normalizeName(menu.name)));
        const grouped = new Map();
        let skipped = 0, invalid = 0;
        const sorted = [...records].sort((a, b) => String(a?.date || '').localeCompare(String(b?.date || '')));
        for (const rec of sorted) {
            const name = typeof rec?.menu_name === 'string' ? rec.menu_name.trim().normalize('NFC') : '';
            if (!name || rec.status === 'DRAFT') { invalid++; continue; }
            const key = FavoriteMenus.normalizeName(name);
            if (known.has(key)) { skipped++; continue; }
            const rawItems = ReportData.parseItems(rec.items);
            if (!rawItems?.length || rawItems.some(it => !it || typeof it.item !== 'string' || !it.item.trim() || ReportData.number(it.qty) === null || Number(it.qty) < 0 || ReportData.number(it.price) === null || Number(it.price) < 0)) { invalid++; continue; }
            const items = rawItems.map(it => ({ ...it, qty: Number(it.qty), price: Number(it.price), total: ReportData.number(it.total) ?? Number(it.qty) * Number(it.price) }));
            if (items.some(it => !Number.isFinite(it.total) || it.total < 0)) { invalid++; continue; }
            const shape = JSON.stringify(items.map(it => [FavoriteMenus.normalizeName(it.item), it.qty, ReportData.unit(it.unit)]).sort((a, b) => a[0].localeCompare(b[0], 'th')));
            if (grouped.has(key)) {
                if (grouped.get(key).shape !== shape) grouped.get(key).ambiguous = true;
            } else grouped.set(key, { name, items, total_cost: ReportData.number(rec.total_cost) ?? items.reduce((sum, it) => sum + it.total, 0), date: rec.date, meal: rec.meal_type, shape, ambiguous: false });
        }
        return { candidates: [...grouped.values()], skipped, invalid };
    },
    async open() {
        if (this.busy) return;
        this.busy = true; this.candidates = [];
        UI.openModal('menuRecoveryModal');
        this.render('กำลังตรวจเมนูจากมื้ออาหารที่บันทึกไว้...');
        const year = currentYear, month = currentMonth;
        try {
            const res = await API.getMonthData(year, month);
            if (!res?.success || !Array.isArray(res.data)) throw new Error('อ่านมื้ออาหารไม่สำเร็จ ยังไม่ได้เพิ่มหรือแก้สูตรใด');
            await FavoriteMenus.fetchAll();
            const result = this.scan(res.data, FavoriteMenus.getAll());
            this.candidates = result.candidates;
            this.render(`เดือน ${month}/${year + 543}: พบ ${result.candidates.length} เมนูที่ยังไม่มีในคลัง • ข้ามมื้อที่มีสูตรแล้ว ${result.skipped} • ข้อมูลไม่ครบ ${result.invalid} รายการ`);
        } catch (err) { this.render(err.message); }
        finally { this.busy = false; }
    },
    render(message) {
        if (message) document.getElementById('menuRecoveryStatus').textContent = message;
        document.getElementById('menuRecoveryList').innerHTML = this.candidates.map((menu, index) => `<div class="p-3 border border-slate-200 rounded-lg space-y-2">
            <p class="font-semibold">${escapeHtml(menu.name)}</p><p class="text-xs text-slate-500">จากวันที่ ${escapeHtml(menu.date)} ${escapeHtml(menu.meal || '')} • ${menu.items.length} วัตถุดิบ</p>
            <p class="text-xs">${escapeHtml(menu.items.map(it => `${it.item} ${it.qty} ${it.unit || '(ไม่ระบุหน่วย)'}`).join(', '))}</p>
            ${menu.ambiguous ? '<p class="text-xs text-amber-800">ชื่อนี้มีหลายสูตร กรุณาตรวจมื้อเดิมแล้วเพิ่มสูตรเอง ไม่เลือกแทนให้</p>' : `<button type="button" ${menu.saved ? 'disabled' : ''} onclick="MenuRecovery.save(${index})" class="px-3 py-2 bg-emerald-850 text-white rounded-lg text-xs">${menu.saved ? 'เก็บสูตรแล้ว' : 'เก็บสูตรนี้ในเมนูยอดฮิต'}</button>`}
        </div>`).join('') || '<p class="text-sm text-slate-500">ยังไม่มีเมนูที่ต้องเพิ่มจากข้อมูลที่ตรวจได้</p>';
    },
    async save(index) {
        const menu = this.candidates[index];
        if (this.busy || !menu || menu.ambiguous || menu.saved) return;
        this.busy = true;
        try {
            const res = await FavoriteMenus.save({ name: menu.name, items: menu.items, total_cost: menu.total_cost, only_if_absent: true });
            if (!res.success) throw new Error(res.message);
            menu.saved = true; this.render();
            FavoriteMenusModal.render();
            UI.showToast(res.created === false ? 'มีสูตรชื่อนี้ในคลังแล้ว คงสูตรเดิมไว้โดยไม่เขียนทับ' : 'เก็บสูตรแล้ว โดยไม่ได้แก้มื้ออาหารเดิม', 'success');
        } catch (err) { UI.showToast(err.message, 'error'); }
        finally { this.busy = false; }
    }
};
