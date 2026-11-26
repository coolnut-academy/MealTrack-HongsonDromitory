/** Pure compatibility and report calculations. Reads never reprice saved meals. */
const CategoryPolicy = {
    groups: [
        { id: 'meat', name: 'เนื้อสัตว์', icon: '🥩' },
        { id: 'rice_dry', name: 'ข้าวสาร เครื่องปรุง และอาหารแห้ง', icon: '🧂' },
        { id: 'produce', name: 'ผักและผลไม้', icon: '🥬' }
    ],
    gas: { id: 'cooking_gas', name: 'แก๊สหุงต้ม (ค่าใช้จ่ายแยก)', icon: '🔥' },
    normalize(value) {
        return typeof value === 'string' ? value.trim().normalize('NFC').toLowerCase() : '';
    },
    classify(name, category, categoryId) {
        const n = this.normalize(name);
        if (categoryId === 'cooking_gas' || n === 'แก๊สหุงต้ม' || this.normalize(category).includes('แก๊ส')) return this.gas;
        if (n === 'ข้าวสาร' || n === 'ไข่ไก่') return this.groups[1];
        if (categoryId && this.groups.some(g => g.id === categoryId)) return this.groups.find(g => g.id === categoryId);
        const label = this.normalize(category);
        if (['อาหารแห้ง/เครื่องปรุง', 'ข้าวสาร เครื่องปรุง และอาหารแห้ง'].includes(label)) return this.groups[1];
        if (['ผักสดและผลไม้', 'ผักและผลไม้'].includes(label)) return this.groups[2];
        const proteins = [
            'ไก่บด', 'ไก่สับ', 'ไก่ชิ้น', 'เนื้อไก่', 'เลือดไก่',
            'ลูกชิ้นหมู', 'หมูแดง', 'หมูบด', 'หมูสับ', 'หมูสด', 'หมูยอ', 'ไส้กรอก', 'กระดูกหมู',
            'ปลาทู', 'ปลานิล', 'ปลาดุก', 'ปลาสวาย'
        ];
        if (label === 'เนื้อสัตว์' || proteins.includes(n)) return this.groups[0];
        return { id: 'review', name: category || 'รอตรวจสอบหมวด', icon: '📋', review: true };
    },
    projectMaster(data) {
        const result = { ...data, categories: this.groups.map(g => ({ ...g, items: [] })) };
        result.categories.push({ ...this.gas, items: [] });
        const review = { id: 'review', name: 'รายการที่ต้องตรวจหมวด', icon: '📋', items: [] };
        for (const cat of (data?.categories || [])) {
            for (const item of (Array.isArray(cat.items) ? cat.items : [])) {
                const group = this.classify(item.name, cat.name, item.category_id || cat.id);
                const target = result.categories.find(c => c.id === group.id) || review;
                target.items.push(group.review ? { ...item, legacy_category: item.legacy_category || cat.name } : { ...item });
            }
        }
        if (review.items.length) result.categories.push(review);
        return result;
    },
    legacyMaster(data) {
        // Keep legacy bucket names on the wire so older clients cannot re-add
        // all defaults merely because a category was renamed in the new UI.
        const labels = { meat: 'อาหารสด', rice_dry: 'อาหารแห้ง/เครื่องปรุง', produce: 'ผักสดและผลไม้', cooking_gas: 'แก๊สหุงต้ม' };
        const groups = new Map();
        for (const cat of data.categories) for (const item of cat.items) {
            const name = labels[cat.id] || item.legacy_category || cat.name;
            if (!groups.has(name)) groups.set(name, { name, icon: cat.icon, items: [] });
            groups.get(name).items.push({ ...item, category_id: cat.id });
        }
        for (const [id, name] of Object.entries(labels)) if (!groups.has(name)) groups.set(name, { name, icon: id === 'cooking_gas' ? '🔥' : this.groups.find(g => g.id === id).icon, items: [] });
        return { ...data, metadata_version: 1, categories: [...groups.values()] };
    }
};

const ReportData = {
    number(value) {
        if (value === null || value === undefined || typeof value === 'boolean' || (typeof value === 'string' && !value.trim())) return null;
        const n = Number(value);
        return Number.isFinite(n) ? n : null;
    },
    validDate(value) {
        if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
        const d = new Date(`${value}T12:00:00Z`);
        return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
    },
    today() {
        const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
        const get = key => parts.find(p => p.type === key).value;
        return `${get('year')}-${get('month')}-${get('day')}`;
    },
    unit(value) {
        const raw = typeof value === 'string' ? value.trim() : '';
        return ['กก.', 'กก', 'kg', 'กิโลกรัม'].includes(raw.toLowerCase()) ? 'กิโลกรัม' : raw;
    },
    parseItems(value) {
        if (Array.isArray(value)) return value;
        if (typeof value === 'string') {
            try { const parsed = JSON.parse(value); return Array.isArray(parsed) ? parsed : null; } catch (_) { return null; }
        }
        return value == null ? [] : null;
    },
    metadata(row, date, masters) {
        const master = masters?.[date.slice(0, 7)];
        let item, category;
        const matches = [];
        for (const cat of (master?.categories || [])) {
            if (!cat || !Array.isArray(cat.items)) continue;
            const found = cat.items.find(i => i && CategoryPolicy.normalize(i.name) === CategoryPolicy.normalize(row.item));
            if (found) {
                for (const candidate of cat.items) if (candidate && CategoryPolicy.normalize(candidate.name) === CategoryPolicy.normalize(row.item)) matches.push({ item: candidate, category: cat });
                if (!item) { item = found; category = cat; }
            }
        }
        let provenance = 'snapshot';
        if (!row.unit) provenance = item ? 'monthly_master' : 'unknown';
        if (!item && typeof DEFAULT_STANDARD_PRICES !== 'undefined') {
            for (const cat of DEFAULT_STANDARD_PRICES.categories) {
                const found = cat.items.find(i => CategoryPolicy.normalize(i.name) === CategoryPolicy.normalize(row.item));
                if (found) { item = found; category = cat; if (!row.unit) provenance = 'reference_default'; break; }
            }
        }
        const ambiguousUnit = !row.unit && new Set(matches.map(match => this.unit(match.item.unit))).size > 1;
        if (ambiguousUnit) provenance = 'unknown';
        const unit = ambiguousUnit ? '' : this.unit(row.unit || item?.unit);
        const group = CategoryPolicy.classify(row.item, row.category || item?.legacy_category || category?.name, row.category_id || item?.category_id || category?.id);
        return { unit, group, provenance };
    },
    buildReportSnapshot(records, scope, masters = {}, budgets) {
        if (!this.validDate(scope.start) || !this.validDate(scope.end) || scope.start > scope.end) throw new Error('กรุณาเลือกวันที่เริ่มและวันที่สิ้นสุดให้ถูกต้อง');
        const groups = new Map(), meals = [], diagnostics = [], recordedDates = new Set(), seenMeals = new Map();
        let storedMealTotal = 0, unknownMealAmounts = 0, unknownItemAmounts = 0;
        const addNote = note => { if (!diagnostics.includes(note)) diagnostics.push(note); };
        for (const [recordIndex, original] of records.entries()) {
            if (!original || typeof original !== 'object') { addNote('พบรายการมื้ออาหารที่อ่านไม่ได้'); unknownMealAmounts++; continue; }
            const date = typeof original.date === 'string' ? original.date.split('T')[0] : '';
            if (!this.validDate(date)) { addNote('พบวันที่มื้ออาหารไม่ถูกต้อง'); unknownMealAmounts++; continue; }
            if (date < scope.start || date > scope.end) continue;
            if (original._pending || original.status === 'DRAFT') { addNote('ไม่นำรายการร่างหรือรายการที่ยังไม่ส่งสำเร็จมารวม'); continue; }
            const mealType = original.meal_type === 'มื้อกลางวัน' ? 'มื้อเที่ยง' : original.meal_type;
            const mealKey = `${date}|${mealType}`;
            const fingerprint = JSON.stringify(original);
            if (seenMeals.has(mealKey)) {
                if (seenMeals.get(mealKey) === fingerprint) continue;
                addNote(`พบมื้อซ้ำวันที่ ${date} ${mealType} ต้องตรวจสอบก่อนยืนยันยอด`);
                unknownMealAmounts++;
            }
            seenMeals.set(mealKey, fingerprint);
            const items = this.parseItems(original.items);
            if (!items) { addNote(`อ่านวัตถุดิบวันที่ ${date} ${mealType} ไม่ได้`); unknownItemAmounts++; }
            let itemCost = 0, itemCostKnown = !!items;
            for (const [itemIndex, raw] of (items || []).entries()) {
                if (!raw || typeof raw !== 'object') { unknownItemAmounts++; itemCostKnown = false; addNote('พบแถววัตถุดิบที่อ่านไม่ได้'); continue; }
                const name = typeof raw.item === 'string' ? raw.item.trim().normalize('NFC') : '';
                const qty = this.number(raw.qty), price = this.number(raw.price);
                let amount = this.number(raw.total);
                if (amount === null && qty !== null && price !== null) amount = qty * price;
                if (amount !== null && !Number.isFinite(amount)) amount = null;
                if (!name && (amount === 0 || amount === null) && (qty === 0 || qty === null)) continue;
                if (amount === null) { unknownItemAmounts++; itemCostKnown = false; } else itemCost += amount;
                const meta = this.metadata({ ...raw, item: name }, date, masters);
                const identity = raw.ingredient_id ? `id:${String(raw.ingredient_id)}` : `name:${CategoryPolicy.normalize(name) || '(unnamed)'}`;
                const key = `${identity}|${meta.unit || '(unknown)'}`;
                if (!groups.has(key)) groups.set(key, {
                    identityKey: key, name: name || '(ไม่ระบุชื่อวัตถุดิบ)', categoryId: meta.group.id,
                    category: meta.group.name, icon: meta.group.icon,
                    expenseKind: meta.group.id === 'cooking_gas' ? 'cooking_gas' : null,
                    qty: 0, unit: meta.unit || 'ไม่ทราบหน่วย', total: 0,
                    sourceRefs: [], prices: [], metadataProvenance: [], reviewReasons: [],
                    quantityKnown: true, amountKnown: true, positiveQuantities: true
                });
                const row = groups.get(key);
                const unusedZero = qty === 0 && amount === 0;
                if (qty === null) row.quantityKnown = false; else row.qty += qty;
                if (!unusedZero && (qty === null || qty <= 0)) row.positiveQuantities = false;
                if (amount === null) row.amountKnown = false; else row.total += amount;
                if (!unusedZero && price !== null && !row.prices.includes(price)) row.prices.push(price);
                row.sourceRefs.push({ recordIndex, itemIndex, date, mealType });
                if (!row.metadataProvenance.includes(meta.provenance)) row.metadataProvenance.push(meta.provenance);
                const reasons = [];
                if (meta.group.review) reasons.push('ต้องตรวจสอบหมวด');
                if (!meta.unit) reasons.push('ไม่ทราบหน่วย');
                if (!name) reasons.push('ไม่ระบุชื่อ');
                if (!unusedZero && (qty === null || qty <= 0)) reasons.push('ปริมาณไม่เป็นจำนวนบวก');
                if (amount === null) reasons.push('ไม่ทราบยอดเงิน');
                if (qty !== null && qty < 0 || amount !== null && amount < 0) reasons.push('รายการติดลบ ต้องตรวจสอบ');
                if (row.categoryId !== meta.group.id) {
                    reasons.push('หมวดในประวัติไม่ตรงกัน');
                    row.categoryId = 'review';
                    row.category = 'หมวดไม่ตรงกัน (รอตรวจสอบ)';
                }
                reasons.forEach(reason => { if (!row.reviewReasons.includes(reason)) row.reviewReasons.push(reason); });
            }
            let total = this.number(original.total_cost);
            if (total === null && itemCostKnown) total = itemCost;
            if (total === null) unknownMealAmounts++; else storedMealTotal += total;
            recordedDates.add(date);
            meals.push({ date, meal_type: mealType || 'ไม่ระบุมื้อ', source_meal_type: original.meal_type, menu_name: typeof original.menu_name === 'string' ? original.menu_name : '', total_cost: total });
        }
        const rows = [...groups.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'th'));
        const itemTotal = rows.reduce((sum, row) => sum + row.total, 0);
        for (const row of rows) {
            row.unitPrice = row.quantityKnown && row.amountKnown && row.positiveQuantities && row.qty > 0 && row.unit !== 'ไม่ทราบหน่วย' ? row.total / row.qty : null;
            row.priceBasis = row.unitPrice === null ? 'unknown' : row.prices.length > 1 ? 'weighted' : 'single';
            row.share = unknownItemAmounts === 0 && itemTotal > 0 ? row.total / itemTotal : null;
            if (!row.quantityKnown) row.qty = null;
            if (!row.amountKnown) row.total = null;
        }
        const sum = list => list.reduce((value, row) => value + (row.total ?? 0), 0);
        const ingredientRows = rows.filter(row => !row.expenseKind);
        const gasRows = rows.filter(row => row.expenseKind === 'cooking_gas');
        const dates = [...recordedDates].sort();
        const budget = typeof BudgetSettings !== 'undefined' ? BudgetSettings.sumForDates(dates, budgets) : dates.length * CONFIG.DAILY_BUDGET_RATE;
        if (rows.some(row => row.metadataProvenance.some(p => p !== 'snapshot'))) addNote('ข้อมูลเก่าบางแถวใช้หน่วยจากรายการอ้างอิง ไม่ใช่หน่วยที่บันทึกไว้ในมื้อ');
        if (rows.some(row => row.reviewReasons.length)) addNote('มีรายการที่ต้องตรวจสอบ ดูหมายเหตุในแถววัตถุดิบ');
        const delta = unknownMealAmounts || unknownItemAmounts ? null : storedMealTotal - itemTotal;
        if (delta !== null && Math.abs(delta) > 0.005) addNote('ยอดมื้ออาหารกับยอดรวมวัตถุดิบเดิมไม่ตรงกัน ระบบเก็บยอดเดิมไว้ให้ตรวจสอบ');
        const mealOrder = { 'มื้อเช้า': 0, 'มื้อเที่ยง': 1, 'มื้อเย็น': 2 };
        meals.sort((a, b) => a.date.localeCompare(b.date) || (mealOrder[a.meal_type] ?? 3) - (mealOrder[b.meal_type] ?? 3));
        return {
            scope: { ...scope }, complete: scope.complete !== false,
            generatedAt: new Date().toISOString(), rows, ingredientRows, gasRows, meals, dates, diagnostics,
            totals: { ingredient: sum(ingredientRows), gas: sum(gasRows), item: itemTotal, meal: storedMealTotal, delta, budget,
                unknownItemAmounts, unknownMealAmounts, incomplete: !!(unknownItemAmounts || unknownMealAmounts) }
        };
    },
    selectIngredientRows(snapshot, category = 'ทั้งหมด', keyword = '') {
        const search = CategoryPolicy.normalize(keyword);
        return snapshot.ingredientRows.filter(row => (category === 'ทั้งหมด' || row.categoryId === category) && (!search || CategoryPolicy.normalize(row.name).includes(search)));
    },
    async loadRange(start, end) {
        if (!this.validDate(start) || !this.validDate(end) || start > end) throw new Error('วันที่เริ่มต้องไม่อยู่หลังวันที่สิ้นสุด');
        const months = [];
        let [year, month] = start.slice(0, 7).split('-').map(Number);
        while (`${year}-${String(month).padStart(2, '0')}` <= end.slice(0, 7)) {
            months.push({ year, month });
            if (++month === 13) { month = 1; year++; }
            if (months.length > 120) throw new Error('กรุณาเลือกช่วงรายงานไม่เกิน 10 ปีต่อครั้ง');
        }
        const records = [], masters = {}, missing = [];
        let cursor = 0;
        const worker = async () => {
            while (cursor < months.length) {
                const { year: y, month: m } = months[cursor++];
                const key = `${y}-${String(m).padStart(2, '0')}`;
                try {
                    const res = await API.getMonthData(y, m);
                    if (!res?.success || !Array.isArray(res.data)) { missing.push(key); continue; }
                    records.push(...res.data);
                    const prices = await API.getStandardPrices(y, m);
                    if (prices?.success && Array.isArray(prices.data?.categories)) masters[key] = prices.data;
                } catch (_) { missing.push(key); }
            }
        };
        await Promise.all([worker(), worker()]);
        const snapshot = this.buildReportSnapshot(records, { start, end, complete: !missing.length }, masters);
        snapshot.missingMonths = missing.sort();
        if (missing.length) snapshot.diagnostics.unshift(`ยังโหลดข้อมูลไม่ครบ: ${missing.sort().join(', ')} กรุณาลองใหม่ก่อนดาวน์โหลด`);
        return snapshot;
    }
};
