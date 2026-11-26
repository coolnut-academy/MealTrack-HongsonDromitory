/** Daily allocations with an effective date. Cache never confirms a cloud save. */
const BudgetSettings = {
    records: [], revision: 0, confirmed: false,
    resolveForDate(date, records = this.records) {
        const eligible = records.filter(r => r.effective_from <= date)
            .sort((a, b) => b.effective_from.localeCompare(a.effective_from) || b.revision - a.revision);
        return eligible.length ? eligible[0].daily_rate : CONFIG.DAILY_BUDGET_RATE;
    },
    sumForDates(dates, records = this.records) {
        return dates.reduce((sum, date) => sum + this.resolveForDate(date, records), 0);
    },
    accept(data) {
        if (!Array.isArray(data?.records) || !Number.isInteger(data.revision) || data.revision < 0) throw new Error('ข้อมูลตั้งค่างบประมาณอ่านไม่ได้');
        const records = data.records.map(record => {
            if (!ReportData.validDate(record.effective_from) || typeof record.daily_rate !== 'number' || !Number.isFinite(record.daily_rate) || record.daily_rate < 0 || !Number.isInteger(record.revision)) throw new Error('พบงบประมาณที่ไม่ถูกต้อง');
            return { ...record };
        });
        this.records = records;
        this.revision = data.revision;
    },
    async load() {
        if (!this.records.length) {
            try {
                const cached = JSON.parse(localStorage.getItem('meal_budget_settings_v1') || 'null');
                if (cached) this.accept(cached);
            } catch (_) { /* Keep the configured default if no valid cache exists. */ }
        }
        try {
            const res = await API.getBudgetSettings();
            if (!res?.success) throw new Error(res?.message || 'โหลดงบประมาณไม่สำเร็จ');
            if (res.data?.revision < this.revision) return { success: this.confirmed };
            this.accept(res.data);
            this.confirmed = true;
            try { localStorage.setItem('meal_budget_settings_v1', JSON.stringify(res.data)); } catch (_) { /* Cloud remains authoritative. */ }
            return { success: true };
        } catch (err) {
            this.confirmed = false;
            return { success: false, message: err.message };
        }
    },
    validate(rate, effectiveDate) {
        if (typeof rate !== 'string' || !/^\d+(?:\.\d{1,2})?$/.test(rate.trim())) throw new Error('กรุณาใส่งบต่อวันเป็นตัวเลขตั้งแต่ 0 ขึ้นไป และทศนิยมไม่เกิน 2 ตำแหน่ง');
        const value = Number(rate);
        if (!Number.isFinite(value) || value > Number.MAX_SAFE_INTEGER / 100) throw new Error('จำนวนเงินมากเกินกว่าที่ระบบรองรับ');
        if (!ReportData.validDate(effectiveDate)) throw new Error('กรุณาเลือกวันที่เริ่มใช้งบ');
        return value;
    },
    async save(rate, effectiveDate, passcode, expectedRevision = this.revision) {
        const dailyRate = this.validate(rate, effectiveDate);
        if (!passcode) throw new Error('กรุณาใส่รหัสผ่านผู้ดูแลเพื่อยืนยัน');
        const res = await API.saveBudgetSettings({ daily_rate: dailyRate, effective_from: effectiveDate, expected_revision: expectedRevision, passcode });
        if (!res?.success) throw new Error(res?.message || 'บันทึกงบประมาณไม่สำเร็จ กรุณาลองใหม่');
        this.accept(res.data);
        this.confirmed = true;
        try { localStorage.setItem('meal_budget_settings_v1', JSON.stringify(res.data)); } catch (_) { /* Do not turn a confirmed cloud write into a failure. */ }
        return res;
    }
};

const BudgetSettingsModal = {
    saving: false,
    close() {
        this.openRequest = (this.openRequest || 0) + 1;
        document.getElementById('budgetPasscode').value = '';
        UI.closeModal('budgetSettingsModal');
    },
    busy(value) {
        ['budgetDailyRate', 'budgetEffectiveDate', 'budgetPasscode', 'budgetSaveButton'].forEach(id => { document.getElementById(id).disabled = value; });
    },
    async open() {
        if (this.saving) { UI.showToast('กำลังบันทึกงบประมาณ กรุณารอสักครู่', 'info'); return; }
        const request = this.openRequest = (this.openRequest || 0) + 1;
        this.busy(true);
        const date = document.getElementById('budgetEffectiveDate');
        date.value = ReportData.today();
        document.getElementById('budgetPasscode').value = '';
        UI.openModal('budgetSettingsModal');
        this.showMessage('กำลังอ่านงบประมาณล่าสุด...');
        const res = await BudgetSettings.load();
        if (request !== this.openRequest) return;
        this.expectedRevision = BudgetSettings.revision;
        document.getElementById('budgetDailyRate').value = BudgetSettings.resolveForDate(date.value).toFixed(2);
        this.showMessage(res.success ? 'แก้ยอดต่อวันและเลือกวันที่เริ่มใช้ แล้วกดบันทึก' : 'ยังอ่านงบล่าสุดไม่ได้ กรุณากดปิดแล้วเปิดใหม่ก่อนบันทึก');
        this.busy(!res.success);
        document.getElementById('budgetSaveButton').disabled = !res.success;
        const history = [...BudgetSettings.records].sort((a, b) => b.revision - a.revision).slice(0, 8);
        document.getElementById('budgetHistory').textContent = history.length ? history.map(r => `${r.effective_from}: ${r.daily_rate.toLocaleString('th-TH', { minimumFractionDigits: 2 })} บาท/วัน`).join('\n') : `ก่อนตั้งค่า ใช้งบเดิม ${CONFIG.DAILY_BUDGET_RATE.toLocaleString('th-TH')} บาท/วัน`;
    },
    showMessage(text) { document.getElementById('budgetSettingsMessage').textContent = text; },
    async save(event) {
        event.preventDefault();
        if (this.saving) return;
        const rate = document.getElementById('budgetDailyRate').value;
        const effectiveDate = document.getElementById('budgetEffectiveDate').value;
        const passcode = document.getElementById('budgetPasscode').value;
        try {
            BudgetSettings.validate(rate, effectiveDate);
            if (effectiveDate < ReportData.today() && !confirm('วันที่เริ่มใช้เป็นวันย้อนหลัง งบประมาณในรายงานตั้งแต่วันนั้นจะเปลี่ยนตาม ต้องการบันทึกหรือไม่?')) return;
            this.saving = true;
            this.busy(true);
            this.showMessage('กำลังบันทึกงบประมาณ...');
            await BudgetSettings.save(rate, effectiveDate, passcode, this.expectedRevision);
            document.getElementById('budgetPasscode').value = '';
            UI.closeModal('budgetSettingsModal');
            UI.showToast('บันทึกงบประมาณเรียบร้อยแล้ว', 'success');
            if (typeof Stats !== 'undefined') Stats.refresh();
            if (typeof DailyExport !== 'undefined' && DailyExport.selectedDate) DailyExport.updateSelectorPreview();
        } catch (err) {
            this.showMessage(err.message);
            UI.showToast(err.message, 'error');
        } finally {
            this.saving = false;
            this.busy(!BudgetSettings.confirmed);
            document.getElementById('budgetPasscode').value = '';
        }
    }
};
