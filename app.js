// Constants
const EXPENSE_CATEGORIES = ['餐饮', '交通', '购物', '娱乐', '医疗', '教育', '住房', '其他'];
const INCOME_CATEGORIES = ['工资', '奖金', '投资', '兼职', '其他'];

const CATEGORY_KEYWORDS = {
    '餐饮': ['吃', '饭', '餐', '喝', '饮', '零食', '水果', '菜', '外卖'],
    '交通': ['车', '打车', '地铁', '公交', '加油', '油费', '停车', '高铁', '飞机', '票'],
    '购物': ['买', '购物', '超市', '淘宝', '京东', '衣服', '鞋', '包', '网购'],
    '娱乐': ['玩', '电影', '游戏', '唱', '旅游', '旅行', '娱乐'],
    '医疗': ['药', '医院', '看病', '体检', '医疗'],
    '教育': ['书', '课', '培训', '学习', '教育', '学费'],
    '住房': ['房租', '房', '水电', '物业', '网费'],
    '工资': ['工资', '薪水', '薪酬'],
    '奖金': ['奖金', '红包', '奖励'],
    '投资': ['理财', '股票', '基金', '收益'],
    '兼职': ['兼职', '外快', '副业']
};

const COLORS = ['#10B981', '#3B82F6', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899', '#06B6D4', '#84CC16'];

// State
let transactions = [];
let currentType = 'expense';
let currentFilter = 'all';
let selectedMonth = new Date();
let editingId = null;
let recognition = null;
let isRecording = false;

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    loadTransactions();
    initNavigation();
    initVoiceRecognition();
    initForms();
    initFilters();
    initModal();
    initStats();
    renderRecords();
    updateStats();
});

// Storage
function loadTransactions() {
    const saved = localStorage.getItem('transactions');
    if (saved) {
        transactions = JSON.parse(saved);
    }
}

function saveTransactions() {
    localStorage.setItem('transactions', JSON.stringify(transactions));
}

// Navigation
function initNavigation() {
    document.querySelectorAll('.nav-item').forEach(btn => {
        btn.addEventListener('click', () => {
            const page = btn.dataset.page;
            switchPage(page);
        });
    });
}

function switchPage(page) {
    // Update nav items
    document.querySelectorAll('.nav-item').forEach(btn => {
        btn.classList.remove('active');
        btn.classList.add('text-gray-500');
        if (btn.dataset.page === page) {
            btn.classList.add('active');
            btn.classList.remove('text-gray-500');
        }
    });

    // Update pages
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.getElementById(`${page}-page`).classList.add('active');

    if (page === 'records') {
        renderRecords();
    } else if (page === 'stats') {
        updateStats();
    }
}

// Voice Recognition
function initVoiceRecognition() {
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        recognition = new SpeechRecognition();
        recognition.continuous = false;
        recognition.interimResults = false;
        recognition.lang = 'zh-CN';

        recognition.onresult = (event) => {
            const transcript = event.results[0][0].transcript;
            handleRecognitionResult(transcript);
        };

        recognition.onerror = (event) => {
            console.error('Speech recognition error:', event.error);
            stopRecording();
            alert('语音识别失败，请重试');
        };

        recognition.onend = () => {
            stopRecording();
        };
    }

    document.getElementById('record-btn').addEventListener('click', () => {
        if (isRecording) {
            recognition?.stop();
        } else {
            startRecording();
        }
    });
}

function startRecording() {
    if (!recognition) {
        alert('您的浏览器不支持语音识别功能，请使用Chrome浏览器');
        return;
    }

    isRecording = true;
    const btn = document.getElementById('record-btn');
    btn.classList.add('recording-pulse', 'bg-red-500');
    btn.classList.remove('bg-emerald-500', 'hover:bg-emerald-600');
    document.getElementById('mic-icon').classList.add('hidden');
    document.getElementById('stop-icon').classList.remove('hidden');
    document.getElementById('recording-status').classList.remove('hidden');

    recognition.start();
}

function stopRecording() {
    isRecording = false;
    const btn = document.getElementById('record-btn');
    btn.classList.remove('recording-pulse', 'bg-red-500');
    btn.classList.add('bg-emerald-500', 'hover:bg-emerald-600');
    document.getElementById('mic-icon').classList.remove('hidden');
    document.getElementById('stop-icon').classList.add('hidden');
    document.getElementById('recording-status').classList.add('hidden');
}

function handleRecognitionResult(text) {
    document.getElementById('recognized-text').textContent = text;
    document.getElementById('result-card').classList.remove('hidden');

    const parsed = parseVoiceText(text);
    
    document.getElementById('amount-input').value = parsed.amount || '';
    document.getElementById('description-input').value = parsed.description || text;
    
    if (parsed.type) {
        setType(parsed.type);
    }
    
    updateCategoryOptions();
    if (parsed.category) {
        document.getElementById('category-select').value = parsed.category;
    }

    document.getElementById('parsed-info').classList.remove('hidden');
}

function parseVoiceText(text) {
    const result = {
        amount: null,
        type: null,
        category: null,
        description: text
    };

    // Extract amount
    const amountMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:元|块|钱)/);
    if (amountMatch) {
        result.amount = parseFloat(amountMatch[1]);
    } else {
        const numberMatch = text.match(/(\d+(?:\.\d+)?)/);
        if (numberMatch) {
            result.amount = parseFloat(numberMatch[1]);
        }
    }

    // Determine type (income/expense)
    const incomeKeywords = ['收入', '赚', '工资', '奖金', '收到', '赚了', '进账', '收益'];
    const expenseKeywords = ['花', '花了', '支出', '用了', '买', '消费', '付款', '付费'];
    
    for (const keyword of incomeKeywords) {
        if (text.includes(keyword)) {
            result.type = 'income';
            break;
        }
    }
    
    if (!result.type) {
        for (const keyword of expenseKeywords) {
            if (text.includes(keyword)) {
                result.type = 'expense';
                break;
            }
        }
    }

    // Default to expense if no type found and amount is present
    if (!result.type && result.amount) {
        result.type = 'expense';
    }

    // Determine category
    for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
        for (const keyword of keywords) {
            if (text.includes(keyword)) {
                result.category = category;
                break;
            }
        }
        if (result.category) break;
    }

    return result;
}

// Forms
function initForms() {
    updateCategoryOptions();
    
    document.getElementById('type-expense').addEventListener('click', () => setType('expense'));
    document.getElementById('type-income').addEventListener('click', () => setType('income'));
    
    document.getElementById('save-btn').addEventListener('click', saveTransaction);
}

function setType(type) {
    currentType = type;
    const expenseBtn = document.getElementById('type-expense');
    const incomeBtn = document.getElementById('type-income');
    
    if (type === 'expense') {
        expenseBtn.classList.add('bg-red-50', 'border-red-500');
        expenseBtn.classList.remove('border-red-200');
        incomeBtn.classList.remove('bg-emerald-50', 'border-emerald-500');
        incomeBtn.classList.add('border-emerald-200');
    } else {
        incomeBtn.classList.add('bg-emerald-50', 'border-emerald-500');
        incomeBtn.classList.remove('border-emerald-200');
        expenseBtn.classList.remove('bg-red-50', 'border-red-500');
        expenseBtn.classList.add('border-red-200');
    }
    
    updateCategoryOptions();
}

function updateCategoryOptions(selectId = 'category-select') {
    const select = document.getElementById(selectId);
    const categories = currentType === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
    select.innerHTML = categories.map(cat => `<option value="${cat}">${cat}</option>`).join('');
}

function saveTransaction() {
    const amount = parseFloat(document.getElementById('amount-input').value);
    const category = document.getElementById('category-select').value;
    const description = document.getElementById('description-input').value;

    if (!amount || amount <= 0) {
        alert('请输入有效金额');
        return;
    }

    const transaction = {
        id: Date.now().toString(),
        amount,
        type: currentType,
        category,
        description,
        date: new Date().toISOString().split('T')[0],
        timestamp: Date.now()
    };

    transactions.push(transaction);
    saveTransactions();
    
    // Reset form
    document.getElementById('amount-input').value = '';
    document.getElementById('description-input').value = '';
    document.getElementById('result-card').classList.add('hidden');
    document.getElementById('parsed-info').classList.add('hidden');
    
    alert('保存成功！');
    renderRecords();
    updateStats();
}

// Records
function initFilters() {
    document.querySelectorAll('.filter-tab').forEach(tab => {
        tab.addEventListener('click', () => {
            currentFilter = tab.dataset.filter;
            document.querySelectorAll('.filter-tab').forEach(t => {
                t.classList.remove('text-gray-800', 'border-emerald-500');
                t.classList.add('text-gray-400', 'border-transparent');
            });
            tab.classList.add('text-gray-800', 'border-emerald-500');
            tab.classList.remove('text-gray-400', 'border-transparent');
            renderRecords();
        });
    });
}

function renderRecords() {
    const list = document.getElementById('records-list');
    const empty = document.getElementById('empty-records');
    
    let filtered = [...transactions];
    if (currentFilter !== 'all') {
        filtered = filtered.filter(t => t.type === currentFilter);
    }
    
    filtered.sort((a, b) => b.timestamp - a.timestamp);
    
    if (filtered.length === 0) {
        list.classList.add('hidden');
        empty.classList.remove('hidden');
        empty.classList.add('flex');
        return;
    }
    
    list.classList.remove('hidden');
    empty.classList.add('hidden');
    empty.classList.remove('flex');
    
    list.innerHTML = filtered.map(t => createRecordCard(t)).join('');
    
    list.querySelectorAll('.record-card').forEach(card => {
        card.addEventListener('click', () => {
            openEditModal(card.dataset.id);
        });
    });
}

function createRecordCard(transaction) {
    const isExpense = transaction.type === 'expense';
    const colorClass = isExpense ? 'text-red-600' : 'text-emerald-600';
    const bgClass = isExpense ? 'bg-red-100' : 'bg-emerald-100';
    const sign = isExpense ? '-' : '+';
    
    return `
        <div class="record-card bg-white border border-gray-100 rounded-2xl p-4 flex items-center justify-between cursor-pointer hover:border-emerald-200 hover:shadow-md transition-all" data-id="${transaction.id}">
            <div class="flex items-center gap-3">
                <div class="${bgClass} w-12 h-12 rounded-xl flex items-center justify-center">
                    ${getCategoryIcon(transaction.category)}
                </div>
                <div>
                    <p class="font-medium text-gray-800">${transaction.category}</p>
                    <p class="text-sm text-gray-400">${transaction.date}</p>
                </div>
            </div>
            <p class="${colorClass} font-bold text-lg">${sign}¥${transaction.amount.toFixed(2)}</p>
        </div>
    `;
}

function getCategoryIcon(category) {
    const icons = {
        '餐饮': '<svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"></path></svg>',
        '交通': '<svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7h8m-8 5h8m-4 5v-5m0 0l-3 3m3-3l3 3M5 7h14a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V9a2 2 0 012-2z"></path></svg>',
        '购物': '<svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z"></path></svg>',
        '娱乐': '<svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M14.828 14.828a4 4 0 01-5.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>',
        '医疗': '<svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"></path></svg>',
        '教育': '<svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"></path></svg>',
        '住房': '<svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"></path></svg>',
        '工资': '<svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>',
        '奖金': '<svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v13m0-13V6a2 2 0 112 2h-2zm0 5.5a1.5 1.5 0 100-3 1.5 1.5 0 000 3z"></path></svg>',
        '投资': '<svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6"></path></svg>',
        '兼职': '<svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"></path></svg>',
        '其他': '<svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 12h.01M12 12h.01M19 12h.01M6 12a1 1 0 11-2 0 1 1 0 012 0zm7 0a1 1 0 11-2 0 1 1 0 012 0zm7 0a1 1 0 11-2 0 1 1 0 012 0z"></path></svg>'
    };
    return icons[category] || icons['其他'];
}

// Modal
function initModal() {
    document.getElementById('cancel-edit').addEventListener('click', closeEditModal);
    document.getElementById('save-edit').addEventListener('click', saveEdit);
    document.getElementById('delete-record').addEventListener('click', deleteRecord);
    document.getElementById('edit-modal').addEventListener('click', (e) => {
        if (e.target.id === 'edit-modal') {
            closeEditModal();
        }
    });
    
    document.getElementById('edit-type-expense').addEventListener('click', () => {
        currentType = 'expense';
        updateEditTypeButtons();
        updateCategoryOptions('edit-category');
    });
    document.getElementById('edit-type-income').addEventListener('click', () => {
        currentType = 'income';
        updateEditTypeButtons();
        updateCategoryOptions('edit-category');
    });
}

function openEditModal(id) {
    editingId = id;
    const transaction = transactions.find(t => t.id === id);
    if (!transaction) return;
    
    currentType = transaction.type;
    
    document.getElementById('edit-amount').value = transaction.amount;
    document.getElementById('edit-description').value = transaction.description;
    updateEditTypeButtons();
    updateCategoryOptions('edit-category');
    document.getElementById('edit-category').value = transaction.category;
    
    const modal = document.getElementById('edit-modal');
    const modalContent = modal.querySelector('div');
    modal.classList.remove('hidden');
    setTimeout(() => {
        modalContent.classList.remove('translate-y-full');
    }, 10);
}

function updateEditTypeButtons() {
    const expenseBtn = document.getElementById('edit-type-expense');
    const incomeBtn = document.getElementById('edit-type-income');
    
    if (currentType === 'expense') {
        expenseBtn.classList.add('bg-red-50', 'border-red-500');
        expenseBtn.classList.remove('border-red-200');
        incomeBtn.classList.remove('bg-emerald-50', 'border-emerald-500');
        incomeBtn.classList.add('border-emerald-200');
    } else {
        incomeBtn.classList.add('bg-emerald-50', 'border-emerald-500');
        incomeBtn.classList.remove('border-emerald-200');
        expenseBtn.classList.remove('bg-red-50', 'border-red-500');
        expenseBtn.classList.add('border-red-200');
    }
}

function closeEditModal() {
    const modal = document.getElementById('edit-modal');
    const modalContent = modal.querySelector('div');
    modalContent.classList.add('translate-y-full');
    setTimeout(() => {
        modal.classList.add('hidden');
    }, 300);
    editingId = null;
}

function saveEdit() {
    const transaction = transactions.find(t => t.id === editingId);
    if (!transaction) return;
    
    const amount = parseFloat(document.getElementById('edit-amount').value);
    if (!amount || amount <= 0) {
        alert('请输入有效金额');
        return;
    }
    
    transaction.amount = amount;
    transaction.type = currentType;
    transaction.category = document.getElementById('edit-category').value;
    transaction.description = document.getElementById('edit-description').value;
    
    saveTransactions();
    closeEditModal();
    renderRecords();
    updateStats();
}

function deleteRecord() {
    if (!confirm('确定要删除这条记录吗？')) return;
    
    transactions = transactions.filter(t => t.id !== editingId);
    saveTransactions();
    closeEditModal();
    renderRecords();
    updateStats();
}

// Stats
function initStats() {
    document.getElementById('prev-month').addEventListener('click', () => {
        selectedMonth = new Date(selectedMonth.getFullYear(), selectedMonth.getMonth() - 1);
        updateStats();
    });
    document.getElementById('next-month').addEventListener('click', () => {
        selectedMonth = new Date(selectedMonth.getFullYear(), selectedMonth.getMonth() + 1);
        updateStats();
    });
}

function updateStats() {
    const year = selectedMonth.getFullYear();
    const month = selectedMonth.getMonth();
    document.getElementById('current-month').textContent = `${year}年${month + 1}月`;
    
    const monthTransactions = transactions.filter(t => {
        const date = new Date(t.date);
        return date.getFullYear() === year && date.getMonth() === month;
    });
    
    const totalIncome = monthTransactions.filter(t => t.type === 'income').reduce((sum, t) => sum + t.amount, 0);
    const totalExpense = monthTransactions.filter(t => t.type === 'expense').reduce((sum, t) => sum + t.amount, 0);
    const balance = totalIncome - totalExpense;
    
    document.getElementById('total-income').textContent = `¥${totalIncome.toFixed(2)}`;
    document.getElementById('total-expense').textContent = `¥${totalExpense.toFixed(2)}`;
    document.getElementById('total-balance').textContent = `¥${balance.toFixed(2)}`;
    
    renderPieChart(monthTransactions);
    renderLineChart(monthTransactions);
}

function renderPieChart(monthTransactions) {
    const container = document.getElementById('pie-chart');
    const expenses = monthTransactions.filter(t => t.type === 'expense');
    
    if (expenses.length === 0) {
        container.innerHTML = '<div class="h-full flex items-center justify-center text-gray-400">暂无支出数据</div>';
        return;
    }
    
    const categoryData = {};
    expenses.forEach(t => {
        categoryData[t.category] = (categoryData[t.category] || 0) + t.amount;
    });
    
    const data = Object.entries(categoryData).map(([name, value], i) => ({
        name,
        value,
        fill: COLORS[i % COLORS.length]
    }));
    
    const total = data.reduce((sum, d) => sum + d.value, 0);
    
    const cx = 120;
    const cy = 100;
    const r = 70;
    
    let currentAngle = -Math.PI / 2;
    const paths = data.map((d, i) => {
        const angle = (d.value / total) * Math.PI * 2;
        const endAngle = currentAngle + angle;
        const x1 = cx + r * Math.cos(currentAngle);
        const y1 = cy + r * Math.sin(currentAngle);
        const x2 = cx + r * Math.cos(endAngle);
        const y2 = cy + r * Math.sin(endAngle);
        const largeArc = angle > Math.PI ? 1 : 0;
        currentAngle = endAngle;
        return `<path d="M${cx},${cy} L${x1},${y1} A${r},${r} 0 ${largeArc},1 ${x2},${y2} Z" fill="${d.fill}"></path>`;
    });
    
    const legend = data.map((d, i) => `
        <div class="flex items-center gap-2">
            <div class="w-3 h-3 rounded-full" style="background: ${d.fill}"></div>
            <span class="text-sm text-gray-600">${d.name}: ¥${d.value.toFixed(0)}</span>
        </div>
    `).join('');
    
    container.innerHTML = `
        <div class="flex items-center justify-center gap-4 h-full">
            <svg width="240" height="200">
                ${paths.join('')}
            </svg>
            <div class="flex flex-col gap-1">${legend}</div>
        </div>
    `;
}

function renderLineChart(monthTransactions) {
    const container = document.getElementById('line-chart');
    const year = selectedMonth.getFullYear();
    const month = selectedMonth.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    
    const dailyData = Array(daysInMonth).fill(0).map((_, i) => {
        const day = i + 1;
        const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const dayExpenses = monthTransactions.filter(t => t.date === dateStr && t.type === 'expense');
        const dayIncome = monthTransactions.filter(t => t.date === dateStr && t.type === 'income');
        return {
            day,
            expense: dayExpenses.reduce((sum, t) => sum + t.amount, 0),
            income: dayIncome.reduce((sum, t) => sum + t.amount, 0)
        };
    });
    
    const maxValue = Math.max(...dailyData.map(d => Math.max(d.expense, d.income)), 100);
    
    const width = 320;
    const height = 200;
    const padding = 40;
    const chartWidth = width - padding * 2;
    const chartHeight = height - padding * 2;
    
    const expensePoints = dailyData.map((d, i) => {
        const x = padding + (i / (dailyData.length - 1)) * chartWidth;
        const y = height - padding - (d.expense / maxValue) * chartHeight;
        return `${x},${y}`;
    }).join(' ');
    
    const incomePoints = dailyData.map((d, i) => {
        const x = padding + (i / (dailyData.length - 1)) * chartWidth;
        const y = height - padding - (d.income / maxValue) * chartHeight;
        return `${x},${y}`;
    }).join(' ');
    
    container.innerHTML = `
        <svg width="100%" height="100%" viewBox="0 0 ${width} ${height}">
            <!-- Grid lines -->
            ${[0, 0.25, 0.5, 0.75, 1].map(ratio => {
                const y = height - padding - ratio * chartHeight;
                const value = Math.round(ratio * maxValue);
                return `
                    <line x1="${padding}" y1="${y}" x2="${width - padding}" y2="${y}" stroke="#f0f0f0" stroke-width="1"/>
                    <text x="${padding - 5}" y="${y + 4}" text-anchor="end" fill="#9ca3af" font-size="10">${value}</text>
                `;
            }).join('')}
            
            <!-- Expense line -->
            <polyline points="${expensePoints}" fill="none" stroke="#EF4444" stroke-width="2"/>
            ${dailyData.map((d, i) => {
                const x = padding + (i / (dailyData.length - 1)) * chartWidth;
                const y = height - padding - (d.expense / maxValue) * chartHeight;
                return `<circle cx="${x}" cy="${y}" r="3" fill="#EF4444"/>`;
            }).join('')}
            
            <!-- Income line -->
            <polyline points="${incomePoints}" fill="none" stroke="#10B981" stroke-width="2"/>
            ${dailyData.map((d, i) => {
                const x = padding + (i / (dailyData.length - 1)) * chartWidth;
                const y = height - padding - (d.income / maxValue) * chartHeight;
                return `<circle cx="${x}" cy="${y}" r="3" fill="#10B981"/>`;
            }).join('')}
            
            <!-- Labels -->
            <text x="${padding}" y="${height - 10}" fill="#9ca3af" font-size="10">1</text>
            <text x="${width / 2}" y="${height - 10}" text-anchor="middle" fill="#9ca3af" font-size="10">15</text>
            <text x="${width - padding}" y="${height - 10}" text-anchor="end" fill="#9ca3af" font-size="10">${daysInMonth}</text>
            
            <!-- Legend -->
            <circle cx="${width - 80}" cy="15" r="4" fill="#EF4444"/>
            <text x="${width - 70}" y="19" fill="#6b7280" font-size="12">支出</text>
            <circle cx="${width - 30}" cy="15" r="4" fill="#10B981"/>
            <text x="${width - 20}" y="19" fill="#6b7280" font-size="12">收入</text>
        </svg>
    `;
}
