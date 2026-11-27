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
        const raw = typeof value === 'string' ? value.trim().normalize('NFC') : '';
        return ['กก.', 'กก', 'kg', 'kg.', 'กิโลกรัม'].includes(raw.toLowerCase()) ? 'กิโลกรัม' : raw;
    },
    multiply(qty, price) {
        const product = qty * price;
        if (!Number.isFinite(product)) return null;
        return Math.round(product * 1e10) / 1e10;
    },
    getMasterIndex(master) {
        if (!master || typeof master !== 'object' || !Array.isArray(master.categories)) return null;
        const byId = new Map();
        const byName = new Map();
        const byNameUnidentified = new Map();
        for (const cat of master.categories) {
            if (!cat || !Array.isArray(cat.items)) continue;
            for (const item of cat.items) {
                if (!item || typeof item !== 'object') continue;
                const entry = { item, category: cat };
                const rawId = item.ingredient_id ?? item.id;
                const id = rawId != null && String(rawId).trim() ? String(rawId).trim() : null;
                if (id) {
                    if (!byId.has(id)) byId.set(id, []);
                    byId.get(id).push(entry);
                }
                const normName = CategoryPolicy.normalize(item.name);
                if (normName) {
                    if (!byName.has(normName)) byName.set(normName, []);
                    byName.get(normName).push(entry);
                    if (!id) {
                        if (!byNameUnidentified.has(normName)) byNameUnidentified.set(normName, []);
                        byNameUnidentified.get(normName).push(entry);
                    }
                }
            }
        }
        return { byId, byName, byNameUnidentified };
    },
    matchMasterItems(master, name, ingredientId = null, prebuiltIndex = null) {
        const index = prebuiltIndex || this.getMasterIndex(master);
        if (!index) return [];
        const id = ingredientId != null && String(ingredientId).trim() ? String(ingredientId).trim() : null;
        if (id) {
            const byId = index.byId.get(id);
            if (byId && byId.length) return byId;
            const targetName = CategoryPolicy.normalize(name);
            return targetName ? (index.byNameUnidentified.get(targetName) || []) : [];
        }
        const targetName = CategoryPolicy.normalize(name);
        return targetName ? (index.byName.get(targetName) || []) : [];
    },
    previousMonth(monthKey) {
        let [year, month] = monthKey.split('-').map(Number);
        if (--month < 1) { month = 12; year--; }
        return { year, month, key: `${year}-${String(month).padStart(2, '0')}` };
    },
    resolveReferenceCatalog(scope, masters = {}, allowDefaultTemplate = false) {
        const startMonth = scope.start.slice(0, 7);
        const endMonth = scope.end.slice(0, 7);
        const savedMonths = Object.keys(masters || {})
            .filter(key => /^\d{4}-\d{2}$/.test(key) && key >= startMonth && key <= endMonth && masters[key] && Array.isArray(masters[key].categories))
            .sort();
        if (savedMonths.length) {
            const primaryMonth = savedMonths[savedMonths.length - 1];
            return { primaryMonth, primaryMaster: masters[primaryMonth], source: 'monthly_master', savedMonths };
        }
        const priorMonths = Object.keys(masters || {})
            .filter(key => /^\d{4}-\d{2}$/.test(key) && key < startMonth && masters[key] && Array.isArray(masters[key].categories))
            .sort();
        if (priorMonths.length) {
            const primaryMonth = priorMonths[priorMonths.length - 1];
            return { primaryMonth, primaryMaster: masters[primaryMonth], source: 'prior_monthly_master', savedMonths: [primaryMonth] };
        }
        if (allowDefaultTemplate && typeof DEFAULT_STANDARD_PRICES !== 'undefined' && Array.isArray(DEFAULT_STANDARD_PRICES?.categories)) {
            return { primaryMonth: null, primaryMaster: DEFAULT_STANDARD_PRICES, source: 'default_template', savedMonths: [] };
        }
        return { primaryMonth: null, primaryMaster: null, source: 'none', savedMonths: [] };
    },
    lookupReferenceInMaster(master, name, unit, ingredientId = null, prebuiltIndex = null) {
        if (!master && !prebuiltIndex) return { price: null, status: 'missing', masterUnit: null };
        if (!unit || unit === 'ไม่ทราบหน่วย') return { price: null, status: 'unknown_unit', masterUnit: null };
        const candidates = this.matchMasterItems(master, name, ingredientId, prebuiltIndex);
        if (!candidates.length) return { price: null, status: 'missing', masterUnit: null };
        const targetUnit = CategoryPolicy.normalize(this.unit(unit));
        const unitMatches = candidates.filter(({ item }) => CategoryPolicy.normalize(this.unit(item.unit)) === targetUnit);
        if (!unitMatches.length) {
            const units = [...new Set(candidates.map(({ item }) => this.unit(item.unit)).filter(Boolean))];
            return { price: null, status: 'unit_mismatch', masterUnit: units.join(', ') || null };
        }
        const validPrices = [];
        for (const { item } of unitMatches) {
            const p = this.number(item.price);
            if (p !== null && p >= 0 && !validPrices.some(existing => Math.abs(existing - p) <= 1e-10)) {
                validPrices.push(p);
            }
        }
        if (!validPrices.length) return { price: null, status: 'missing', masterUnit: null };
        if (validPrices.length > 1) return { price: null, status: 'ambiguous', masterUnit: this.unit(unit) };
        return { price: validPrices[0], status: 'matched', masterUnit: this.unit(unit) };
    },
    referencePriceText(row) {
        if (!row) return 'ยังไม่กำหนดราคากลาง';
        if (row.referencePriceStatus === 'unit_mismatch') return 'หน่วยไม่ตรงราคากลาง';
        if (row.referencePriceStatus === 'ambiguous') return 'ราคากลางซ้ำไม่ตรงกัน';
        if (row.referencePriceStatus === 'unknown_unit') return 'ไม่ทราบหน่วย (เทียบราคากลางไม่ได้)';
        return 'ยังไม่กำหนดราคากลาง';
    },
    rowNotes(row) {
        const notes = [...(row.reviewReasons || [])];
        const add = text => { if (text && !notes.includes(text)) notes.push(text); };
        if (row.referencePriceStatus === 'missing') add('ยังไม่กำหนดราคากลาง');
        if (row.referencePriceStatus === 'invalid_qty') add('ปริมาณไม่สมบูรณ์ ไม่สามารถคำนวณยอดตามราคากลาง');
        if (row.referencePriceChangedAcrossMonths && row.referencePriceMonth) add(`ราคากลางเปลี่ยนในช่วงนี้ อ้างอิงเดือน ${row.referencePriceMonth}`);
        if (row.referenceTotal !== null && row.recordedTotal !== null && Math.abs(row.referenceTotal - row.recordedTotal) > 0.005) {
            if (row.historicalUnitPrice !== null) {
                const histStr = row.historicalUnitPrice.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
                add(row.historicalPriceBasis === 'weighted' ? `ยอดบันทึกจริงต่างจากราคากลาง (เฉลี่ยอดีต ${histStr} บ.)` : `ยอดบันทึกจริงต่างจากราคากลาง (ราคาอดีต ${histStr} บ.)`);
            } else {
                add('ยอดบันทึกจริงต่างจากราคากลาง');
            }
        } else if (row.referenceUnitPrice === null && row.historicalPriceBasis === 'weighted' && row.historicalUnitPrice !== null) {
            const histStr = row.historicalUnitPrice.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
            add(`ราคาบันทึกอดีตเฉลี่ยถ่วงน้ำหนัก ${histStr} บ. (ไม่นำมาแทนราคากลาง)`);
        }
        if ((row.metadataProvenance || []).some(p => p !== 'snapshot')) add('หน่วยจากข้อมูลอ้างอิง');
        return notes;
    },
    summarizeRows(rows, totalItemCost = 0, unknownItemAmounts = 0) {
        const list = Array.isArray(rows) ? rows : [];
        const missingReferenceCount = list.filter(row => row.referenceUnitPrice === null || row.referenceTotal === null).length;
        const pricedCount = list.length - missingReferenceCount;
        const referenceTotal = pricedCount > 0 ? (this.multiply(list.reduce((sum, row) => sum + (row.referenceTotal ?? 0), 0), 1) ?? 0) : (list.length === 0 ? 0 : null);
        const recordedComplete = !list.some(row => row.recordedTotal === null);
        const recordedTotal = recordedComplete ? (this.multiply(list.reduce((sum, row) => sum + (row.recordedTotal ?? 0), 0), 1) ?? 0) : null;
        const share = recordedComplete && !unknownItemAmounts && totalItemCost > 0 ? recordedTotal / totalItemCost : null;
        return {
            count: list.length,
            pricedCount,
            missingReferenceCount,
            referenceComplete: missingReferenceCount === 0,
            referenceTotal,
            recordedComplete,
            recordedTotal,
            share
        };
    },
    parseItems(value) {
        if (Array.isArray(value)) return value;
        if (typeof value === 'string') {
            try { const parsed = JSON.parse(value); return Array.isArray(parsed) ? parsed : null; } catch (_) { return null; }
        }
        return value == null ? [] : null;
    },
    metadata(row, date, masters, masterIndexes = null, defaultIndex = null) {
        const monthKey = date.slice(0, 7);
        const master = masters?.[monthKey];
        const mIndex = masterIndexes ? masterIndexes.get(monthKey) : null;
        const matches = this.matchMasterItems(master, row.item, row.ingredient_id, mIndex);
        let item = matches[0]?.item;
        let category = matches[0]?.category;
        let provenance = 'snapshot';
        if (!row.unit) provenance = item ? 'monthly_master' : 'unknown';
        if (!item && typeof DEFAULT_STANDARD_PRICES !== 'undefined') {
            const defMatches = this.matchMasterItems(DEFAULT_STANDARD_PRICES, row.item, row.ingredient_id, defaultIndex);
            if (defMatches.length) {
                item = defMatches[0].item;
                category = defMatches[0].category;
                if (!row.unit) provenance = 'reference_default';
            }
        }
        const ambiguousUnit = !row.unit && new Set(matches.map(match => this.unit(match.item.unit))).size > 1;
        if (ambiguousUnit) provenance = 'unknown';
        const unit = ambiguousUnit ? '' : this.unit(row.unit || item?.unit);
        const group = CategoryPolicy.classify(row.item, row.category || item?.legacy_category || category?.name, row.category_id || item?.category_id || category?.id);
        return { unit, group, provenance };
    },
    buildReportSnapshot(records, scope, masters = {}, budgets, options = {}) {
        if (!this.validDate(scope.start) || !this.validDate(scope.end) || scope.start > scope.end) throw new Error('กรุณาเลือกวันที่เริ่มและวันที่สิ้นสุดให้ถูกต้อง');
        const groups = new Map(), meals = [], diagnostics = [], recordedDates = new Set(), seenMeals = new Map();
        let storedMealTotal = 0, unknownMealAmounts = 0, unknownItemAmounts = 0;
        const addNote = note => { if (!diagnostics.includes(note)) diagnostics.push(note); };
        const catalog = this.resolveReferenceCatalog(scope, masters, !!options.allowDefaultTemplate);
        const masterIndexes = new Map();
        for (const [k, m] of Object.entries(masters || {})) {
            if (m && Array.isArray(m.categories)) masterIndexes.set(k, this.getMasterIndex(m));
        }
        const defaultIndex = typeof DEFAULT_STANDARD_PRICES !== 'undefined' ? this.getMasterIndex(DEFAULT_STANDARD_PRICES) : null;
        const primaryIndex = (catalog.source === 'monthly_master' || catalog.source === 'prior_monthly_master')
            ? masterIndexes.get(catalog.primaryMonth)
            : catalog.source === 'default_template' ? defaultIndex : null;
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
                const meta = this.metadata({ ...raw, item: name }, date, masters, masterIndexes, defaultIndex);
                const ingredientId = raw.ingredient_id != null && String(raw.ingredient_id).trim() ? String(raw.ingredient_id).trim() : null;
                const identity = ingredientId ? `id:${ingredientId}` : `name:${CategoryPolicy.normalize(name) || '(unnamed)'}`;
                const key = `${identity}|${meta.unit || '(unknown)'}`;
                if (!groups.has(key)) groups.set(key, {
                    identityKey: key, ingredientId, name: name || '(ไม่ระบุชื่อวัตถุดิบ)', categoryId: meta.group.id,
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
        const rows = [...groups.values()].sort((a, b) => (b.total ?? -Infinity) - (a.total ?? -Infinity) || a.name.localeCompare(b.name, 'th'));
        const itemTotal = rows.reduce((sum, row) => sum + (row.amountKnown ? row.total : 0), 0);
        for (const row of rows) {
            const historicalUnitPrice = row.quantityKnown && row.amountKnown && row.positiveQuantities && row.qty > 0 && row.unit !== 'ไม่ทราบหน่วย' ? row.total / row.qty : null;
            const historicalPriceBasis = historicalUnitPrice === null ? 'unknown' : row.prices.length > 1 ? 'weighted' : 'single';
            row.historicalUnitPrice = historicalUnitPrice;
            row.historicalPriceBasis = historicalPriceBasis;
            row.unitPrice = historicalUnitPrice;
            row.priceBasis = historicalPriceBasis;
            row.share = unknownItemAmounts === 0 && itemTotal > 0 && row.amountKnown ? row.total / itemTotal : null;
            if (!row.quantityKnown) row.qty = null;
            if (!row.amountKnown) row.total = null;
            row.recordedTotal = row.total;

            const ref = this.lookupReferenceInMaster(catalog.primaryMaster, row.name, row.unit, row.ingredientId, primaryIndex);
            row.referenceUnitPrice = ref.price;
            row.referencePriceStatus = ref.status;
            row.referenceMasterUnit = ref.masterUnit;
            row.referencePriceMonth = ref.status === 'matched' ? catalog.primaryMonth : null;
            row.referencePriceSource = ref.status === 'matched' ? catalog.source : 'none';
            row.referencePriceChangedAcrossMonths = false;
            if (ref.status === 'matched' && catalog.savedMonths.length > 1) {
                const distinctMonthPrices = [];
                for (const monthKey of catalog.savedMonths) {
                    const monthRef = this.lookupReferenceInMaster(masters[monthKey], row.name, row.unit, row.ingredientId, masterIndexes.get(monthKey));
                    if (monthRef.status === 'matched' && !distinctMonthPrices.some(p => Math.abs(p - monthRef.price) <= 1e-10)) {
                        distinctMonthPrices.push(monthRef.price);
                    }
                }
                if (distinctMonthPrices.length > 1) row.referencePriceChangedAcrossMonths = true;
            }
            if (row.referenceUnitPrice !== null) {
                if (row.quantityKnown && row.positiveQuantities && row.qty !== null && row.qty >= 0) {
                    row.referenceTotal = this.multiply(row.qty, row.referenceUnitPrice);
                } else {
                    row.referenceTotal = null;
                    row.referencePriceStatus = 'invalid_qty';
                }
            } else {
                row.referenceTotal = null;
            }
            if (ref.status === 'unit_mismatch') {
                const reason = `หน่วยไม่ตรงกับราคากลาง (ราคากลางใช้หน่วย ${ref.masterUnit || 'ไม่ระบุ'})`;
                if (!row.reviewReasons.includes(reason)) row.reviewReasons.push(reason);
            } else if (ref.status === 'ambiguous') {
                const reason = 'พบราคากลางซ้ำและไม่เท่ากันในหน่วยเดียวกัน';
                if (!row.reviewReasons.includes(reason)) row.reviewReasons.push(reason);
            }
        }
        const sum = list => list.reduce((value, row) => value + (row.total ?? 0), 0);
        const missingRef = list => list.filter(row => row.referenceUnitPrice === null || row.referenceTotal === null);
        const ingredientRows = rows.filter(row => !row.expenseKind);
        const gasRows = rows.filter(row => row.expenseKind === 'cooking_gas');
        const missingIngredientRef = missingRef(ingredientRows);
        const missingGasRef = missingRef(gasRows);
        const missingAllRef = missingRef(rows);
        const ingRefSummary = this.summarizeRows(ingredientRows, itemTotal, unknownItemAmounts);
        const gasRefSummary = this.summarizeRows(gasRows, itemTotal, unknownItemAmounts);
        const allRefSummary = this.summarizeRows(rows, itemTotal, unknownItemAmounts);
        const referenceIngredient = ingRefSummary.referenceTotal;
        const referenceGas = gasRefSummary.referenceTotal;
        const referenceItem = allRefSummary.referenceTotal;
        const referenceIngredientIncomplete = missingIngredientRef.length > 0;
        const referenceIncomplete = missingAllRef.length > 0;
        const ingredientTotal = sum(ingredientRows);
        const gasTotal = sum(gasRows);
        const referenceIngredientDelta = (!referenceIngredientIncomplete && referenceIngredient !== null && !unknownItemAmounts) ? this.multiply(referenceIngredient - ingredientTotal, 1) : null;
        const referenceItemDelta = (!referenceIncomplete && referenceItem !== null && !unknownItemAmounts) ? this.multiply(referenceItem - itemTotal, 1) : null;
        const dates = [...recordedDates].sort();
        const budget = typeof BudgetSettings !== 'undefined' ? BudgetSettings.sumForDates(dates, budgets) : dates.length * CONFIG.DAILY_BUDGET_RATE;
        if (catalog.source === 'prior_monthly_master' && catalog.primaryMonth && rows.length) addNote(`ยังไม่พบราคากลางของเดือนในช่วงรายงาน จึงยกยอดราคากลางจากเดือน ${catalog.primaryMonth} บนเซิร์ฟเวอร์`);
        if (catalog.source === 'default_template' && rows.length) addNote('ยังไม่พบราคากลางที่บันทึกบนเซิร์ฟเวอร์ในช่วงนี้ จึงอ้างอิงชุดราคากลางเริ่มต้นของระบบ');
        if (missingIngredientRef.length) addNote(`มีวัตถุดิบ ${missingIngredientRef.length} รายการที่ยังไม่มีราคากลางหรือหน่วยไม่ตรงราคากลาง ยอดตามราคากลางยังไม่สมบูรณ์`);
        if (rows.some(row => row.metadataProvenance.some(p => p !== 'snapshot'))) addNote('ข้อมูลเก่าบางแถวใช้หน่วยจากรายการอ้างอิง ไม่ใช่หน่วยที่บันทึกไว้ในมื้อ');
        if (rows.some(row => row.reviewReasons.length)) addNote('มีรายการที่ต้องตรวจสอบ ดูหมายเหตุในแถววัตถุดิบ');
        const delta = unknownMealAmounts || unknownItemAmounts ? null : storedMealTotal - itemTotal;
        if (delta !== null && Math.abs(delta) > 0.005) addNote('ยอดมื้ออาหารกับยอดรวมวัตถุดิบเดิมไม่ตรงกัน ระบบเก็บยอดเดิมไว้ให้ตรวจสอบ');
        const mealOrder = { 'มื้อเช้า': 0, 'มื้อเที่ยง': 1, 'มื้อเย็น': 2 };
        meals.sort((a, b) => a.date.localeCompare(b.date) || (mealOrder[a.meal_type] ?? 3) - (mealOrder[b.meal_type] ?? 3));
        return {
            scope: { ...scope }, complete: scope.complete !== false,
            generatedAt: new Date().toISOString(), rows, ingredientRows, gasRows, meals, dates, diagnostics,
            referencePriceMonth: catalog.primaryMonth,
            referencePriceSource: catalog.source,
            totals: {
                ingredient: ingredientTotal, gas: gasTotal, item: itemTotal, meal: storedMealTotal, delta, budget,
                unknownItemAmounts, unknownMealAmounts, incomplete: !!(unknownItemAmounts || unknownMealAmounts),
                referenceIngredient, referenceGas, referenceItem,
                referenceIngredientDelta, referenceItemDelta,
                missingReferenceIngredientCount: missingIngredientRef.length,
                missingReferenceGasCount: missingGasRef.length,
                missingReferenceCount: missingAllRef.length,
                missingReferenceItems: missingAllRef.map(row => ({ name: row.name, unit: row.unit, status: row.referencePriceStatus, masterUnit: row.referenceMasterUnit, expenseKind: row.expenseKind })),
                referenceIngredientIncomplete, referenceIncomplete
            }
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
        const records = [], masters = {}, missing = [], missingPrices = [];
        let cursor = 0;
        const worker = async () => {
            while (cursor < months.length) {
                const { year: y, month: m } = months[cursor++];
                const key = `${y}-${String(m).padStart(2, '0')}`;
                try {
                    const res = await API.getMonthData(y, m);
                    if (!res?.success || !Array.isArray(res.data)) { missing.push(key); continue; }
                    records.push(...res.data);
                } catch (_) { missing.push(key); continue; }
                try {
                    const prices = await API.getStandardPrices(y, m);
                    if (!prices?.success) { missingPrices.push(key); }
                    else if (prices.data === null) { masters[key] = null; }
                    else if (Array.isArray(prices.data?.categories)) { masters[key] = prices.data; }
                    else { missingPrices.push(key); }
                } catch (_) { missingPrices.push(key); }
            }
        };
        await Promise.all([worker(), worker()]);
        const hasSavedInRange = Object.values(masters).some(m => m && Array.isArray(m.categories));
        if (!hasSavedInRange && !missingPrices.length && months.length) {
            const prev = this.previousMonth(start.slice(0, 7));
            try {
                const prevPrices = await API.getStandardPrices(prev.year, prev.month);
                if (prevPrices?.success && Array.isArray(prevPrices.data?.categories)) {
                    masters[prev.key] = prevPrices.data;
                }
            } catch (_) { /* Keep fallback to default template when optional prior-month lookup is unavailable. */ }
        }
        const complete = !missing.length && !missingPrices.length;
        const snapshot = this.buildReportSnapshot(records, { start, end, complete }, masters, undefined, { allowDefaultTemplate: !missingPrices.length });
        snapshot.missingMonths = missing.sort();
        snapshot.missingPriceMonths = missingPrices.sort();
        if (missingPrices.length) snapshot.diagnostics.unshift(`ยังโหลดราคากลางไม่ครบ: ${missingPrices.sort().join(', ')} กรุณาลองใหม่ก่อนดาวน์โหลด`);
        if (missing.length) snapshot.diagnostics.unshift(`ยังโหลดข้อมูลไม่ครบ: ${missing.sort().join(', ')} กรุณาลองใหม่ก่อนดาวน์โหลด`);
        return snapshot;
    }
};
