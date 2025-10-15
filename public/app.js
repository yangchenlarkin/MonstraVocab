// ==================== 全局变量 ====================
console.log('app.js 开始加载...');

let wordList = [];
let e2cRecords = [];
let c2eRecords = [];
let currentMode = 'e2c';
let currentWordIndex = 0;
let todayWords = [];
let showingAnswer = false;
let isLoading = false;
let editingWordIndex = null;
let editingOriginalWord = '';
let currentSearchTerm = '';

console.log('全局变量初始化完成');

// ==================== API数据管理功能 ====================

/**
 * 加载所有词汇数据
 */
async function loadWordList() {
    try {
        showLoading('正在加载词汇列表...');
        console.log('开始加载词汇列表');
        
        const words = await apiClient.getWords();
        wordList = words;
        
        console.log(`成功加载 ${wordList.length} 个词汇`);
        console.log('第一个词汇数据:', wordList[0]);
        console.log('第一个词汇JSON:', JSON.stringify(wordList[0], null, 2));
        console.log('是否有phonetic字段:', 'phonetic' in wordList[0]);
        console.log('phonetic字段值:', wordList[0].phonetic);
        refreshWordListDisplay();
        updateStats();
        
    } catch (error) {
        console.error('加载词汇列表失败:', error);
        showMessage('加载词汇列表失败: ' + error.message, 'error');
        
        // 降级到空数组
        wordList = [];
    } finally {
        hideLoading();
    }
}

/**
 * 加载学习记录
 */
async function loadLearningRecords() {
    try {
        console.log('开始加载学习记录');
        
        const [e2cResult, c2eResult] = await Promise.all([
            apiClient.getRecords('e2c'),
            apiClient.getRecords('c2e')
        ]);
        
        e2cRecords = e2cResult.records;
        c2eRecords = c2eResult.records;
        
        console.log(`成功加载学习记录: E2C ${e2cRecords.length} 条, C2E ${c2eRecords.length} 条`);
        
    } catch (error) {
        console.error('加载学习记录失败:', error);
        showMessage('加载学习记录失败: ' + error.message, 'warning');
        
        // 降级到空数组
        e2cRecords = [];
        c2eRecords = [];
    }
}

/**
 * 添加新词汇
 */
async function addWord() {
    const wordInput = document.getElementById('wordInput');
    const chineseInput = document.getElementById('chineseInput');
    const phoneticInput = document.getElementById('phoneticInput');
    const messageDiv = document.getElementById('addMessage');
    
    const word = wordInput.value.trim();
    const chinese = chineseInput.value.trim();
    const phonetic = phoneticInput ? phoneticInput.value.trim() : '';
    
    // 清除之前的消息
    messageDiv.className = 'message';
    messageDiv.textContent = '';
    
    // 验证输入
    if (!word || !chinese) {
        showMessage('请填写完整的词汇信息', 'error', 'addMessage');
        return;
    }
    
    try {
        showLoading('正在添加词汇...');
        console.log('添加词汇:', { word, chinese, phonetic });
        
        // 调用API添加词汇
        await apiClient.addWord(word, chinese, phonetic);
        
        // 添加到本地列表
        wordList.push({ word, chinese, phonetic });
        
        // 清空输入框
        wordInput.value = '';
        chineseInput.value = '';
        if (phoneticInput) phoneticInput.value = '';
        
        // 更新显示
        refreshWordListDisplay();
        updateStats();
        
        showMessage('词汇添加成功！', 'success', 'addMessage');
        console.log('词汇添加成功');
        
    } catch (error) {
        console.error('添加词汇失败:', error);
        
        if (error.status === 409) {
            showMessage('该词汇已存在', 'error', 'addMessage');
        } else {
            showMessage('添加词汇失败: ' + error.message, 'error', 'addMessage');
        }
    } finally {
        hideLoading();
    }
}

/**
 * 保存学习记录
 */
async function saveRecord(word, correct, confident) {
    try {
        console.log('保存学习记录:', { word, correct, confident, mode: currentMode });
        
        const record = {
            word: word,
            correct: correct,
            confident: confident
        };
        
        // 调用API保存记录
        await apiClient.saveRecord(currentMode, record);
        
        // 添加到本地记录
        const recordWithDate = {
            ...record,
            date: new Date().toISOString().split('T')[0]
        };
        
        if (currentMode === 'e2c') {
            e2cRecords.unshift(recordWithDate);
        } else {
            c2eRecords.unshift(recordWithDate);
        }
        
        // 更新统计
        updateStats();
        
        console.log('学习记录保存成功');
        
    } catch (error) {
        console.error('保存学习记录失败:', error);
        showMessage('保存学习记录失败，但可以继续学习', 'warning');
    }
}

// ==================== 统计数据更新 ====================

/**
 * 更新统计信息
 */
async function updateStats() {
    try {
        // 更新基础统计
        const totalWords = wordList.length;
        document.getElementById('totalWords').textContent = totalWords;
        document.getElementById('statTotal').textContent = totalWords;
        
        // 获取API统计数据
        const [allStats, progress] = await Promise.all([
            apiClient.getAllStats(),
            Promise.resolve(calculateLearningProgress())
        ]);
        
        // 更新今日学习数
        const todayLearned = allStats.todayTotal;
        document.getElementById('todayLearned').textContent = todayLearned;
        document.getElementById('statTodayTotal').textContent = todayLearned;
        
        // 更新正确率
        const accuracy = allStats.overallAccuracy;
        document.getElementById('accuracy').textContent = accuracy + '%';
        document.getElementById('statOverallAccuracy').textContent = accuracy + '%';
        
        // 更新详细统计
        document.getElementById('statTodayE2C').textContent = allStats.e2c.todayPractices || 0;
        document.getElementById('statTodayC2E').textContent = allStats.c2e.todayPractices || 0;
        
        // 计算总练习次数
        const totalPractice = e2cRecords.length + c2eRecords.length;
        document.getElementById('statTotalPractice').textContent = totalPractice;
        
        // 计算学习天数
        document.getElementById('statDays').textContent = progress.studyStreak;
        
        // 更新掌握程度
        document.getElementById('statMastery').textContent = progress.masteryRate + '%';
        document.getElementById('statLearned').textContent = progress.learnedWords;
        
        // 清理任何重复的可视化元素
        const allStatCards = document.querySelectorAll('.stat-card');
        allStatCards.forEach(card => {
            const duplicateElements = card.querySelectorAll('.visualization-container, .trend-chart, .progress-bar');
            duplicateElements.forEach(el => el.remove());
        });
        
    } catch (error) {
        console.error('更新统计信息失败:', error);
        // 显示基础统计作为降级方案
        updateBasicStats();
    }
}

/**
 * 更新高级统计信息
 */
async function updateAdvancedStats(allStats, progress) {
    try {
        // 暂时禁用高级统计以避免重复显示问题
        console.log('高级统计已禁用，使用基础统计');
        return;
        
    } catch (error) {
        console.error('更新高级统计失败:', error);
    }
}

/**
 * 更新统计卡片
 */
function updateStatCard(cardType, data) {
    // 这里可以根据需要更新特定的统计卡片
    // 由于HTML结构已经存在，我们主要更新数值
    console.log(`更新统计卡片 ${cardType}:`, data);
}

/**
 * 估算学习时间
 */
function estimateStudyTime(practiceCount) {
    // 假设每个单词平均学习30秒
    const totalSeconds = practiceCount * 30;
    const minutes = Math.round(totalSeconds / 60);
    
    if (minutes < 60) {
        return `${minutes}分钟`;
    } else {
        const hours = Math.floor(minutes / 60);
        const remainingMinutes = minutes % 60;
        return `${hours}小时${remainingMinutes}分钟`;
    }
}

/**
 * 更新基础统计（降级方案）
 */
function updateBasicStats() {
    const totalWords = wordList.length;
    const totalPractice = e2cRecords.length + c2eRecords.length;
    
    // 更新基础数据
    document.getElementById('totalWords').textContent = totalWords;
    document.getElementById('statTotal').textContent = totalWords;
    document.getElementById('statTotalPractice').textContent = totalPractice;
    
    // 计算简单统计
    const todayRecords = [...e2cRecords, ...c2eRecords].filter(r => 
        r.date === new Date().toISOString().split('T')[0]
    );
    
    document.getElementById('todayLearned').textContent = todayRecords.length;
    document.getElementById('statTodayTotal').textContent = todayRecords.length;
    
    const correctToday = todayRecords.filter(r => r.correct).length;
    const accuracyToday = todayRecords.length > 0 ? 
        Math.round((correctToday / todayRecords.length) * 100) : 0;
    
    document.getElementById('accuracy').textContent = accuracyToday + '%';
    document.getElementById('statOverallAccuracy').textContent = accuracyToday + '%';
}

// ==================== UI辅助函数 ====================

/**
 * 显示加载状态
 */
function showLoading(message = '加载中...') {
    isLoading = true;
    
    // 创建或更新加载提示
    let loadingDiv = document.getElementById('loadingIndicator');
    if (!loadingDiv) {
        loadingDiv = document.createElement('div');
        loadingDiv.id = 'loadingIndicator';
        loadingDiv.className = 'loading-overlay';
        loadingDiv.innerHTML = `
            <div style="text-align: center; color: #667eea;">
                <div class="loading"></div>
                <div style="margin-top: 10px;">${message}</div>
            </div>
        `;
        document.body.appendChild(loadingDiv);
    } else {
        loadingDiv.querySelector('div:last-child').textContent = message;
        loadingDiv.style.display = 'flex';
    }
}

/**
 * 隐藏加载状态
 */
function hideLoading() {
    isLoading = false;
    const loadingDiv = document.getElementById('loadingIndicator');
    if (loadingDiv) {
        loadingDiv.style.display = 'none';
    }
}

/**
 * 显示消息提示
 */
function showMessage(text, type = 'info', targetId = null) {
    const messageDiv = targetId ? document.getElementById(targetId) : createGlobalMessage();
    
    messageDiv.className = `message ${type} show`;
    messageDiv.textContent = text;
    
    // 自动隐藏消息（除了错误消息）
    if (type !== 'error') {
        setTimeout(() => {
            messageDiv.className = 'message';
            messageDiv.textContent = '';
        }, 3000);
    }
}

/**
 * 创建全局消息提示
 */
function createGlobalMessage() {
    let messageDiv = document.getElementById('globalMessage');
    if (!messageDiv) {
        messageDiv = document.createElement('div');
        messageDiv.id = 'globalMessage';
        messageDiv.className = 'message';
        messageDiv.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            z-index: 10000;
            max-width: 300px;
        `;
        document.body.appendChild(messageDiv);
    }
    return messageDiv;
}

// ==================== 词汇列表显示 ====================

/**
 * 更新词汇列表显示
 * @param {Array} wordsToRender - 可选的词汇数组（用于过滤结果）
 */
function updateWordListDisplay(wordsToRender = wordList) {
    const container = document.getElementById('wordListContainer');
    const list = Array.isArray(wordsToRender) ? wordsToRender : wordList;
    const hasSearch = Boolean(currentSearchTerm);
    
    if (!list || list.length === 0) {
        container.innerHTML = hasSearch ? `
            <div class="empty-state">
                <div class="empty-state-icon">🔍</div>
                <div class="empty-state-text">未找到匹配的词汇</div>
            </div>
        ` : `
            <div class="empty-state">
                <div class="empty-state-icon">📚</div>
                <div class="empty-state-text">暂无词汇，请先添加一些词汇</div>
            </div>
        `;
        return;
    }
    
    const html = list.map((item) => {
        let index = wordList.indexOf(item);
        if (index === -1) {
            index = wordList.findIndex(w => 
                w.word === item.word && 
                w.chinese === item.chinese && 
                w.phonetic === item.phonetic
            );
        }

        const isEditing = editingWordIndex !== null && index === editingWordIndex;
        const highlightTerm = currentSearchTerm;
        const wordDisplay = highlightTerm ? highlightText(item.word, highlightTerm) : escapeHtml(item.word);
        const phoneticDisplay = item.phonetic 
            ? (highlightTerm ? highlightText(item.phonetic, highlightTerm) : escapeHtml(item.phonetic))
            : '';
        const chineseDisplay = highlightTerm ? highlightText(item.chinese, highlightTerm) : escapeHtml(item.chinese);

        return `
        <div class="word-item${isEditing ? ' editing' : ''}" data-index="${index}">
            <div class="word-info">
                <div class="word-english">${wordDisplay}</div>
                ${item.phonetic ? `<div class="word-phonetic">${phoneticDisplay}</div>` : ''}
                <div class="word-chinese">${chineseDisplay}</div>
                <div class="progress-info">
                    <span class="practice-count">练习次数: <span class="total-practice">${getWordPracticeCount(item.word)}</span></span>
                </div>
            </div>
            <div class="word-actions">
                <button class="word-action-btn" onclick="startEditWord(${index})" title="编辑词汇">✏️ 编辑</button>
                <button class="word-action-btn danger" onclick="confirmDeleteWord(${index})" title="删除词汇">🗑️ 删除</button>
            </div>
        </div>
        `;
    }).join('');
    
    container.innerHTML = html;
}

/**
 * 根据当前搜索词刷新列表显示
 */
function refreshWordListDisplay() {
    if (currentSearchTerm) {
        const filtered = getFilteredWords(currentSearchTerm);
        updateWordListDisplay(filtered);
    } else {
        updateWordListDisplay();
    }
}

/**
 * 根据搜索词获取过滤后的词汇
 * @param {string} searchTerm - 搜索关键字
 * @returns {Array} 过滤后的词汇数组
 */
function getFilteredWords(searchTerm) {
    const term = (searchTerm || '').toLowerCase().trim();
    if (!term) {
        return [...wordList];
    }

    return wordList.filter(item => 
        item.word.toLowerCase().includes(term) || 
        item.chinese.includes(searchTerm) ||
        (item.phonetic && item.phonetic.toLowerCase().includes(term))
    );
}

/**
 * 获取单词练习次数
 */
function getWordPracticeCount(word) {
    const e2cCount = e2cRecords.filter(r => r.word === word).length;
    const c2eCount = c2eRecords.filter(r => r.word === word).length;
    return e2cCount + c2eCount;
}

/**
 * 过滤词汇列表
 */
function filterWordList() {
    const searchInput = document.getElementById('searchInput');
    const searchTerm = searchInput.value.toLowerCase().trim();
    
    currentSearchTerm = searchTerm;
    refreshWordListDisplay();
}

/**
 * 高亮搜索文本
 */
function highlightText(text, searchTerm) {
    if (!searchTerm) return escapeHtml(text);
    
    const escapedText = escapeHtml(text);
    const escapedTerm = escapeHtml(searchTerm);
    const regex = new RegExp(`(${escapedTerm})`, 'gi');
    
    return escapedText.replace(regex, '<mark>$1</mark>');
}

/**
 * HTML转义
 */
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

/**
 * 开始编辑指定索引的词汇
 * @param {number} index - 词汇在列表中的索引
 */
function startEditWord(index) {
    if (typeof index !== 'number' || index < 0 || index >= wordList.length) {
        console.warn('无效的编辑索引:', index);
        return;
    }

    editingWordIndex = index;
    editingOriginalWord = wordList[index].word;

    const panel = document.getElementById('editWordPanel');
    const title = document.getElementById('editWordTitle');
    const wordInput = document.getElementById('editWordInput');
    const chineseInput = document.getElementById('editChineseInput');
    const phoneticInput = document.getElementById('editPhoneticInput');
    const message = document.getElementById('editMessage');

    if (!panel || !wordInput || !chineseInput || !phoneticInput) {
        console.error('编辑面板元素缺失');
        return;
    }

    const current = wordList[index];

    wordInput.value = current.word || '';
    chineseInput.value = current.chinese || '';
    phoneticInput.value = current.phonetic || '';
    if (title) {
        title.textContent = `编辑词汇：${current.word}`;
    }
    if (message) {
        message.className = 'message';
        message.textContent = '';
    }

    panel.classList.remove('hidden');
    refreshWordListDisplay();
}

/**
 * 取消编辑
 */
function cancelEditWord() {
    editingWordIndex = null;
    editingOriginalWord = '';

    const panel = document.getElementById('editWordPanel');
    if (panel) {
        panel.classList.add('hidden');
    }

    const message = document.getElementById('editMessage');
    if (message) {
        message.className = 'message';
        message.textContent = '';
    }

    refreshWordListDisplay();
}

/**
 * 保存编辑后的词汇
 */
async function saveEditedWord() {
    if (editingWordIndex === null || editingWordIndex < 0 || editingWordIndex >= wordList.length) {
        showMessage('未选择要编辑的词汇', 'error', 'editMessage');
        return;
    }

    const wordInput = document.getElementById('editWordInput');
    const chineseInput = document.getElementById('editChineseInput');
    const phoneticInput = document.getElementById('editPhoneticInput');

    const newWord = wordInput ? wordInput.value.trim() : '';
    const newChinese = chineseInput ? chineseInput.value.trim() : '';
    const newPhonetic = phoneticInput ? phoneticInput.value.trim() : '';

    if (!newWord || !newChinese) {
        showMessage('请填写完整的词汇信息', 'error', 'editMessage');
        return;
    }

    try {
        showLoading('正在更新词汇...');

        const updated = await apiClient.updateWord(editingOriginalWord, {
            word: newWord,
            chinese: newChinese,
            phonetic: newPhonetic
        });

        wordList[editingWordIndex] = {
            word: updated.word,
            chinese: updated.chinese,
            phonetic: updated.phonetic
        };

        editingOriginalWord = updated.word;

        showMessage('词汇更新成功！', 'success', 'editMessage');
        updateStats();
        refreshWordListDisplay();

        setTimeout(() => {
            cancelEditWord();
        }, 800);
    } catch (error) {
        console.error('更新词汇失败:', error);

        if (error.status === 409) {
            showMessage('该单词已存在，无法更新', 'error', 'editMessage');
        } else if (error.status === 404) {
            showMessage('词汇不存在或已被删除', 'error', 'editMessage');
        } else {
            showMessage('更新词汇失败: ' + error.message, 'error', 'editMessage');
        }
    } finally {
        hideLoading();
    }
}

/**
 * 删除指定索引的词汇
 * @param {number} index - 词汇在列表中的索引
 */
async function confirmDeleteWord(index) {
    if (typeof index !== 'number' || index < 0 || index >= wordList.length) {
        console.warn('无效的删除索引:', index);
        return;
    }

    const target = wordList[index];
    const confirmed = window.confirm(`确定要删除 "${target.word}" 吗？该操作无法撤销。`);
    if (!confirmed) {
        return;
    }

    const isEditingTarget = editingWordIndex === index;
    const editingWordSnapshot = editingOriginalWord;

    try {
        showLoading('正在删除词汇...');
        await apiClient.deleteWord(target.word);

        wordList.splice(index, 1);

        if (isEditingTarget || (editingWordSnapshot && editingWordSnapshot === target.word)) {
            cancelEditWord();
        } else if (editingWordIndex !== null && index < editingWordIndex) {
            editingWordIndex -= 1;
        }

        showMessage(`已删除词汇：${target.word}`, 'success');
        updateStats();
        refreshWordListDisplay();
    } catch (error) {
        console.error('删除词汇失败:', error);

        if (error.status === 404) {
            showMessage('词汇不存在或已被删除', 'error');
        } else {
            showMessage('删除词汇失败: ' + error.message, 'error');
        }
    } finally {
        hideLoading();
    }
}

// ==================== 学习数据分析 ====================

/**
 * 分析学习进度
 */
function calculateLearningProgress() {
    if (wordList.length === 0) {
        return {
            totalWords: 0,
            learnedWords: 0,
            masteryRate: 0,
            averageAccuracy: 0,
            studyStreak: 0
        };
    }

    const allRecords = [...e2cRecords, ...c2eRecords];
    const wordProgress = new Map();

    // 分析每个单词的掌握程度
    wordList.forEach(word => {
        const wordRecords = allRecords.filter(r => r.word === word.word);
        const progress = analyzeWordProgress(wordRecords);
        wordProgress.set(word.word, progress);
    });

    // 计算总体统计
    const learnedWords = Array.from(wordProgress.values()).filter(p => p.mastered).length;
    const totalAccuracy = Array.from(wordProgress.values()).reduce((sum, p) => sum + p.accuracy, 0);
    const averageAccuracy = wordProgress.size > 0 ? Math.round(totalAccuracy / wordProgress.size) : 0;

    return {
        totalWords: wordList.length,
        learnedWords: learnedWords,
        masteryRate: Math.round((learnedWords / wordList.length) * 100),
        averageAccuracy: averageAccuracy,
        studyStreak: calculateStudyStreak(allRecords),
        wordProgress: wordProgress
    };
}

/**
 * 分析单词掌握程度
 */
function analyzeWordProgress(wordRecords) {
    if (wordRecords.length === 0) {
        return {
            practiced: false,
            mastered: false,
            accuracy: 0,
            confidence: 0,
            lastPracticed: null,
            practiceCount: 0,
            needsReview: true
        };
    }

    const sortedRecords = wordRecords.sort((a, b) => new Date(b.date) - new Date(a.date));
    const recentRecords = sortedRecords.slice(0, 5); // 最近5次练习
    
    const correctCount = recentRecords.filter(r => r.correct).length;
    const confidentCount = recentRecords.filter(r => r.confident).length;
    
    const accuracy = Math.round((correctCount / recentRecords.length) * 100);
    const confidence = Math.round((confidentCount / recentRecords.length) * 100);
    
    // 判断是否掌握：最近3次练习都正确且自信
    const lastThree = recentRecords.slice(0, 3);
    const mastered = lastThree.length >= 3 && 
                    lastThree.every(r => r.correct && r.confident);

    return {
        practiced: true,
        mastered: mastered,
        accuracy: accuracy,
        confidence: confidence,
        lastPracticed: sortedRecords[0].date,
        practiceCount: wordRecords.length,
        needsReview: shouldReviewWord(sortedRecords[0])
    };
}

/**
 * 判断单词是否需要复习
 */
function shouldReviewWord(lastRecord) {
    if (!lastRecord) return true;
    
    const daysSince = getDaysDifference(lastRecord.date, new Date().toISOString().split('T')[0]);
    
    if (!lastRecord.correct) return true; // 答错了需要复习
    if (!lastRecord.confident) return daysSince >= 1; // 不自信1天后复习
    
    return daysSince >= 3; // 自信的3天后复习
}

/**
 * 计算学习连续天数
 */
function calculateStudyStreak(allRecords) {
    if (allRecords.length === 0) return 0;
    
    const uniqueDates = [...new Set(allRecords.map(r => r.date))].sort().reverse();
    const today = new Date().toISOString().split('T')[0];
    
    let streak = 0;
    let currentDate = today;
    
    for (const date of uniqueDates) {
        if (date === currentDate) {
            streak++;
            // 计算前一天
            const prevDate = new Date(currentDate);
            prevDate.setDate(prevDate.getDate() - 1);
            currentDate = prevDate.toISOString().split('T')[0];
        } else {
            break;
        }
    }
    
    return streak;
}

/**
 * 获取学习趋势数据
 */
async function getLearningTrends(days = 7) {
    try {
        const trends = [];
        const today = new Date();
        
        for (let i = days - 1; i >= 0; i--) {
            const date = new Date(today);
            date.setDate(date.getDate() - i);
            const dateStr = date.toISOString().split('T')[0];
            
            const [e2cStats, c2eStats] = await Promise.all([
                apiClient.getRecordsStats('e2c', 'all'),
                apiClient.getRecordsStats('c2e', 'all')
            ]);
            
            // 筛选当天的记录
            const dayE2cRecords = e2cRecords.filter(r => r.date === dateStr);
            const dayC2eRecords = c2eRecords.filter(r => r.date === dateStr);
            
            const totalPractices = dayE2cRecords.length + dayC2eRecords.length;
            const correctPractices = dayE2cRecords.filter(r => r.correct).length + 
                                   dayC2eRecords.filter(r => r.correct).length;
            
            trends.push({
                date: dateStr,
                practices: totalPractices,
                accuracy: totalPractices > 0 ? Math.round((correctPractices / totalPractices) * 100) : 0,
                e2cPractices: dayE2cRecords.length,
                c2ePractices: dayC2eRecords.length
            });
        }
        
        return trends;
    } catch (error) {
        console.error('获取学习趋势失败:', error);
        return [];
    }
}

/**
 * 获取需要复习的单词
 */
function getWordsNeedingReview() {
    const progress = calculateLearningProgress();
    const needReview = [];
    
    progress.wordProgress.forEach((wordProgress, word) => {
        if (wordProgress.needsReview) {
            const wordData = wordList.find(w => w.word === word);
            if (wordData) {
                needReview.push({
                    ...wordData,
                    progress: wordProgress
                });
            }
        }
    });
    
    // 按优先级排序：错误的 > 不自信的 > 久未练习的
    needReview.sort((a, b) => {
        if (a.progress.accuracy !== b.progress.accuracy) {
            return a.progress.accuracy - b.progress.accuracy; // 准确率低的优先
        }
        if (a.progress.confidence !== b.progress.confidence) {
            return a.progress.confidence - b.progress.confidence; // 信心度低的优先
        }
        return new Date(a.progress.lastPracticed || '1970-01-01') - 
               new Date(b.progress.lastPracticed || '1970-01-01'); // 久未练习的优先
    });
    
    return needReview;
}

/**
 * 计算日期差
 */
function getDaysDifference(date1, date2) {
    const d1 = new Date(date1);
    const d2 = new Date(date2);
    const diffTime = Math.abs(d2 - d1);
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}

// ==================== 导航功能 ====================

/**
 * 初始化导航功能
 */
function initNavigation() {
    const navTabs = document.querySelectorAll('.nav-tab');
    const pages = document.querySelectorAll('.page');
    
    navTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            const targetPage = tab.getAttribute('data-page');
            
            // 更新标签状态
            navTabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            
            // 更新页面显示
            pages.forEach(page => {
                page.classList.remove('active');
                if (page.id === targetPage + '-page') {
                    page.classList.add('active');
                }
            });
            
            // 如果切换到统计页面，更新统计数据
            if (targetPage === 'stats') {
                updateStats();
            }
        });
    });
}

// ==================== 应用初始化 ====================

/**
 * 初始化应用
 */
async function initializeApp() {
    try {
        console.log('开始初始化应用...');
        
        // 检查API服务器状态
        const isHealthy = await apiClient.checkHealth();
        if (!isHealthy) {
            showMessage('无法连接到服务器，某些功能可能不可用', 'warning');
        }
        
        // 加载数据
        await Promise.all([
            loadWordList(),
            loadLearningRecords()
        ]);
        
        // 初始化导航
        initNavigation();
        
        // 初始化学习模式
        if (typeof learningEngine !== 'undefined' && learningEngine.initLearningMode) {
            learningEngine.initLearningMode();
        }
        
        console.log('应用初始化完成');
        
    } catch (error) {
        console.error('应用初始化失败:', error);
        showMessage('应用初始化失败: ' + error.message, 'error');
    }
}

// ==================== 页面加载完成后初始化 ====================

document.addEventListener('DOMContentLoaded', function() {
    console.log('DOM加载完成，开始初始化应用');
    initializeApp();
});

// ==================== 数据可视化 ====================

/**
 * 创建简单的进度条
 */
function createProgressBar(percentage, container) {
    const progressBar = document.createElement('div');
    progressBar.className = 'progress-bar';
    progressBar.style.cssText = `
        width: 100%;
        height: 8px;
        background: #e9ecef;
        border-radius: 4px;
        overflow: hidden;
        margin: 5px 0;
    `;
    
    const progressFill = document.createElement('div');
    progressFill.className = 'progress-fill';
    progressFill.style.cssText = `
        height: 100%;
        background: linear-gradient(90deg, #667eea, #764ba2);
        width: ${Math.min(100, Math.max(0, percentage))}%;
        transition: width 0.3s ease;
        border-radius: 4px;
    `;
    
    progressBar.appendChild(progressFill);
    
    if (container) {
        container.appendChild(progressBar);
    }
    
    return progressBar;
}

/**
 * 创建学习趋势图表
 */
function createTrendChart(trends, container) {
    if (!trends || trends.length === 0) return;
    
    const chartContainer = document.createElement('div');
    chartContainer.className = 'trend-chart';
    chartContainer.style.cssText = `
        display: flex;
        align-items: end;
        height: 60px;
        gap: 2px;
        padding: 10px 0;
        border-bottom: 1px solid #e9ecef;
    `;
    
    const maxPractices = Math.max(...trends.map(t => t.practices), 1);
    
    trends.forEach((trend, index) => {
        const bar = document.createElement('div');
        const height = (trend.practices / maxPractices) * 50;
        
        bar.style.cssText = `
            flex: 1;
            background: ${trend.practices > 0 ? '#667eea' : '#e9ecef'};
            height: ${height}px;
            border-radius: 2px 2px 0 0;
            position: relative;
            cursor: pointer;
            transition: all 0.2s ease;
        `;
        
        bar.title = `${trend.date}: ${trend.practices}次练习, 正确率${trend.accuracy}%`;
        
        bar.addEventListener('mouseenter', () => {
            bar.style.background = trend.practices > 0 ? '#5a6fd8' : '#dee2e6';
            bar.style.transform = 'translateY(-2px)';
        });
        
        bar.addEventListener('mouseleave', () => {
            bar.style.background = trend.practices > 0 ? '#667eea' : '#e9ecef';
            bar.style.transform = 'translateY(0)';
        });
        
        chartContainer.appendChild(bar);
    });
    
    if (container) {
        container.appendChild(chartContainer);
    }
    
    return chartContainer;
}

/**
 * 创建掌握程度饼图
 */
function createMasteryPieChart(progress, container) {
    const { totalWords, learnedWords } = progress;
    const masteredPercentage = totalWords > 0 ? (learnedWords / totalWords) * 100 : 0;
    
    const pieChart = document.createElement('div');
    pieChart.className = 'mastery-pie-chart';
    pieChart.style.cssText = `
        width: 80px;
        height: 80px;
        border-radius: 50%;
        background: conic-gradient(
            #667eea 0deg ${masteredPercentage * 3.6}deg,
            #e9ecef ${masteredPercentage * 3.6}deg 360deg
        );
        display: flex;
        align-items: center;
        justify-content: center;
        position: relative;
        margin: 10px auto;
    `;
    
    const centerCircle = document.createElement('div');
    centerCircle.style.cssText = `
        width: 60px;
        height: 60px;
        background: white;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        font-weight: bold;
        color: #667eea;
        font-size: 14px;
    `;
    centerCircle.textContent = Math.round(masteredPercentage) + '%';
    
    pieChart.appendChild(centerCircle);
    
    if (container) {
        container.appendChild(pieChart);
    }
    
    return pieChart;
}

/**
 * 更新统计页面的可视化元素
 */
async function updateStatisticsVisualization() {
    try {
        // 暂时禁用可视化以避免重复显示问题
        console.log('统计可视化已禁用，使用基础统计显示');
        return;
        
    } catch (error) {
        console.error('更新统计可视化失败:', error);
    }
}

/**
 * 创建词汇掌握程度分布图
 */
function createMasteryDistribution(wordProgress) {
    const distribution = {
        mastered: 0,    // 已掌握
        learning: 0,    // 学习中
        difficult: 0,   // 困难
        new: 0         // 新词汇
    };
    
    wordProgress.forEach(progress => {
        if (!progress.practiced) {
            distribution.new++;
        } else if (progress.mastered) {
            distribution.mastered++;
        } else if (progress.accuracy < 50) {
            distribution.difficult++;
        } else {
            distribution.learning++;
        }
    });
    
    return distribution;
}

/**
 * 显示学习建议
 */
function showLearningRecommendations(progress) {
    const needReview = getWordsNeedingReview();
    const recommendations = [];
    
    if (needReview.length > 0) {
        recommendations.push(`有 ${needReview.length} 个单词需要复习`);
    }
    
    if (progress.studyStreak === 0) {
        recommendations.push('今天还没有学习，开始第一个单词吧！');
    } else if (progress.studyStreak >= 7) {
        recommendations.push(`太棒了！已经连续学习 ${progress.studyStreak} 天`);
    }
    
    if (progress.averageAccuracy < 70) {
        recommendations.push('建议多复习错误的单词，提高准确率');
    }
    
    return recommendations;
}

// ==================== 全局错误处理 ====================

/**
 * 全局错误处理器
 */
class GlobalErrorHandler {
    constructor() {
        this.setupGlobalHandlers();
        this.retryQueue = new Map();
        this.offlineMode = false;
    }

    /**
     * 设置全局错误处理器
     */
    setupGlobalHandlers() {
        // 捕获未处理的Promise错误
        window.addEventListener('unhandledrejection', (event) => {
            console.error('未处理的Promise错误:', event.reason);
            this.handleError(event.reason, 'Promise错误');
            event.preventDefault();
        });

        // 捕获JavaScript运行时错误
        window.addEventListener('error', (event) => {
            console.error('JavaScript错误:', event.error);
            this.handleError(event.error, 'JavaScript错误');
        });

        // 监听网络状态变化
        window.addEventListener('online', () => {
            this.handleOnline();
        });

        window.addEventListener('offline', () => {
            this.handleOffline();
        });
    }

    /**
     * 处理错误
     */
    handleError(error, context = '未知错误') {
        const errorInfo = {
            message: error.message || error,
            context: context,
            timestamp: new Date().toISOString(),
            userAgent: navigator.userAgent,
            url: window.location.href
        };

        // 记录错误日志
        this.logError(errorInfo);

        // 根据错误类型显示不同的用户提示
        if (error instanceof APIError) {
            this.handleAPIError(error);
        } else if (error.name === 'NetworkError' || error.message.includes('fetch')) {
            this.handleNetworkError(error);
        } else {
            this.handleGenericError(error, context);
        }
    }

    /**
     * 处理API错误
     */
    handleAPIError(error) {
        let message = '服务器请求失败';
        let type = 'error';

        if (error.status === 400) {
            message = '请求数据格式错误: ' + error.message;
        } else if (error.status === 401) {
            message = '访问权限不足';
        } else if (error.status === 404) {
            message = '请求的资源不存在';
        } else if (error.status === 409) {
            message = error.message; // 冲突错误直接显示消息
            type = 'warning';
        } else if (error.status >= 500) {
            message = '服务器内部错误，请稍后重试';
            this.addToRetryQueue('api', error);
        }

        showMessage(message, type);
    }

    /**
     * 处理网络错误
     */
    handleNetworkError(error) {
        if (!navigator.onLine) {
            this.handleOffline();
        } else {
            showMessage('网络连接不稳定，请检查网络设置', 'warning');
            this.addToRetryQueue('network', error);
        }
    }

    /**
     * 处理通用错误
     */
    handleGenericError(error, context) {
        console.error(`${context}:`, error);
        
        // 不向用户显示技术性错误，而是显示友好提示
        if (context.includes('统计') || context.includes('可视化')) {
            showMessage('统计数据更新失败，但不影响正常使用', 'warning');
        } else {
            showMessage('操作失败，请重试', 'error');
        }
    }

    /**
     * 处理离线状态
     */
    handleOffline() {
        this.offlineMode = true;
        showMessage('网络连接已断开，部分功能可能不可用', 'warning');
        
        // 显示离线提示
        this.showOfflineIndicator();
    }

    /**
     * 处理重新上线
     */
    handleOnline() {
        if (this.offlineMode) {
            this.offlineMode = false;
            showMessage('网络连接已恢复', 'success');
            this.hideOfflineIndicator();
            
            // 重试队列中的操作
            this.retryQueuedOperations();
        }
    }

    /**
     * 添加到重试队列
     */
    addToRetryQueue(type, error) {
        const retryId = Date.now().toString();
        this.retryQueue.set(retryId, {
            type: type,
            error: error,
            timestamp: Date.now(),
            retryCount: 0
        });
    }

    /**
     * 重试队列中的操作
     */
    async retryQueuedOperations() {
        for (const [retryId, operation] of this.retryQueue.entries()) {
            if (operation.retryCount < 3) {
                try {
                    operation.retryCount++;
                    
                    if (operation.type === 'api') {
                        // 重新加载数据
                        await loadWordList();
                        await loadLearningRecords();
                    }
                    
                    this.retryQueue.delete(retryId);
                    console.log(`重试操作成功: ${retryId}`);
                    
                } catch (error) {
                    console.warn(`重试操作失败: ${retryId}`, error);
                    
                    if (operation.retryCount >= 3) {
                        this.retryQueue.delete(retryId);
                    }
                }
            }
        }
    }

    /**
     * 显示离线指示器
     */
    showOfflineIndicator() {
        let indicator = document.getElementById('offlineIndicator');
        if (!indicator) {
            indicator = document.createElement('div');
            indicator.id = 'offlineIndicator';
            indicator.style.cssText = `
                position: fixed;
                top: 0;
                left: 0;
                right: 0;
                background: #dc3545;
                color: white;
                text-align: center;
                padding: 8px;
                font-size: 14px;
                z-index: 10001;
                animation: slideDown 0.3s ease;
            `;
            indicator.textContent = '🔌 网络连接已断开';
            document.body.appendChild(indicator);
        }
    }

    /**
     * 隐藏离线指示器
     */
    hideOfflineIndicator() {
        const indicator = document.getElementById('offlineIndicator');
        if (indicator) {
            indicator.style.animation = 'slideUp 0.3s ease';
            setTimeout(() => {
                indicator.remove();
            }, 300);
        }
    }

    /**
     * 记录错误日志
     */
    logError(errorInfo) {
        // 将错误信息存储到localStorage，用于调试
        try {
            const errorLogs = JSON.parse(localStorage.getItem('errorLogs') || '[]');
            errorLogs.push(errorInfo);
            
            // 只保留最近50条错误日志
            if (errorLogs.length > 50) {
                errorLogs.splice(0, errorLogs.length - 50);
            }
            
            localStorage.setItem('errorLogs', JSON.stringify(errorLogs));
        } catch (e) {
            console.warn('无法保存错误日志:', e);
        }
    }

    /**
     * 获取错误日志
     */
    getErrorLogs() {
        try {
            return JSON.parse(localStorage.getItem('errorLogs') || '[]');
        } catch (e) {
            return [];
        }
    }

    /**
     * 清除错误日志
     */
    clearErrorLogs() {
        localStorage.removeItem('errorLogs');
    }
}

// 创建全局错误处理器实例
const globalErrorHandler = new GlobalErrorHandler();

// ==================== 用户体验优化 ====================

/**
 * 性能监控
 */
class PerformanceMonitor {
    constructor() {
        this.metrics = {
            loadTime: 0,
            apiResponseTimes: [],
            renderTimes: []
        };
        this.startTime = performance.now();
    }

    /**
     * 记录页面加载时间
     */
    recordLoadTime() {
        this.metrics.loadTime = performance.now() - this.startTime;
        console.log(`页面加载时间: ${this.metrics.loadTime.toFixed(2)}ms`);
    }

    /**
     * 记录API响应时间
     */
    recordAPITime(startTime, endTime, endpoint) {
        const responseTime = endTime - startTime;
        this.metrics.apiResponseTimes.push({
            endpoint: endpoint,
            time: responseTime,
            timestamp: Date.now()
        });
        
        if (responseTime > 3000) {
            console.warn(`API响应较慢: ${endpoint} - ${responseTime.toFixed(2)}ms`);
        }
    }

    /**
     * 记录渲染时间
     */
    recordRenderTime(operation, time) {
        this.metrics.renderTimes.push({
            operation: operation,
            time: time,
            timestamp: Date.now()
        });
    }

    /**
     * 获取性能报告
     */
    getPerformanceReport() {
        const avgAPITime = this.metrics.apiResponseTimes.length > 0 ?
            this.metrics.apiResponseTimes.reduce((sum, item) => sum + item.time, 0) / this.metrics.apiResponseTimes.length : 0;

        return {
            loadTime: this.metrics.loadTime,
            avgAPIResponseTime: avgAPITime,
            totalAPIRequests: this.metrics.apiResponseTimes.length,
            slowAPIRequests: this.metrics.apiResponseTimes.filter(item => item.time > 2000).length
        };
    }
}

// 创建性能监控实例
const performanceMonitor = new PerformanceMonitor();

// 页面加载完成后记录加载时间
window.addEventListener('load', () => {
    performanceMonitor.recordLoadTime();
});

// ==================== 用户交互优化 ====================

/**
 * 键盘快捷键支持
 */
function setupKeyboardShortcuts() {
    document.addEventListener('keydown', (event) => {
        // 防止在输入框中触发快捷键
        if (event.target.tagName === 'INPUT' || event.target.tagName === 'TEXTAREA') {
            return;
        }

        switch (event.key) {
            case '1':
                if (learningEngine && learningEngine.showingAnswer) {
                    learningEngine.recordAnswer(false, false); // 不认识
                }
                break;
            case '2':
                if (learningEngine && learningEngine.showingAnswer) {
                    learningEngine.recordAnswer(true, false); // 模糊
                }
                break;
            case '3':
                if (learningEngine && learningEngine.showingAnswer) {
                    learningEngine.recordAnswer(true, true); // 认识
                }
                break;
            case ' ':
            case 'Enter':
                event.preventDefault();
                if (learningEngine && !learningEngine.showingAnswer) {
                    learningEngine.showAnswer();
                }
                break;
            case 'r':
                if (event.ctrlKey || event.metaKey) {
                    event.preventDefault();
                    location.reload();
                }
                break;
        }
    });
}

/**
 * 触摸手势支持
 */
function setupTouchGestures() {
    let touchStartX = 0;
    let touchStartY = 0;
    let touchEndX = 0;
    let touchEndY = 0;

    const wordCard = document.querySelector('.word-card');
    if (!wordCard) return;

    wordCard.addEventListener('touchstart', (event) => {
        touchStartX = event.changedTouches[0].screenX;
        touchStartY = event.changedTouches[0].screenY;
    });

    wordCard.addEventListener('touchend', (event) => {
        touchEndX = event.changedTouches[0].screenX;
        touchEndY = event.changedTouches[0].screenY;
        handleSwipe();
    });

    function handleSwipe() {
        const deltaX = touchEndX - touchStartX;
        const deltaY = touchEndY - touchStartY;
        const minSwipeDistance = 50;

        if (Math.abs(deltaX) > Math.abs(deltaY) && Math.abs(deltaX) > minSwipeDistance) {
            if (deltaX > 0) {
                // 向右滑动 - 显示答案或下一题
                if (learningEngine && !learningEngine.showingAnswer) {
                    learningEngine.showAnswer();
                }
            } else {
                // 向左滑动 - 可以添加其他功能
            }
        }
    }
}

/**
 * 自动保存功能
 */
class AutoSave {
    constructor() {
        this.saveQueue = [];
        this.isSaving = false;
        this.setupAutoSave();
    }

    setupAutoSave() {
        // 每30秒自动保存一次
        setInterval(() => {
            this.processSaveQueue();
        }, 30000);

        // 页面卸载前保存
        window.addEventListener('beforeunload', () => {
            this.processSaveQueue();
        });
    }

    addToSaveQueue(data) {
        this.saveQueue.push({
            data: data,
            timestamp: Date.now()
        });
    }

    async processSaveQueue() {
        if (this.isSaving || this.saveQueue.length === 0) return;

        this.isSaving = true;
        try {
            // 处理保存队列中的数据
            const itemsToSave = [...this.saveQueue];
            this.saveQueue = [];

            for (const item of itemsToSave) {
                // 这里可以添加具体的保存逻辑
                console.log('自动保存数据:', item);
            }
        } catch (error) {
            console.error('自动保存失败:', error);
        } finally {
            this.isSaving = false;
        }
    }
}

/**
 * 智能提示系统
 */
class SmartTips {
    constructor() {
        this.tips = [
            '💡 使用空格键快速显示答案',
            '⌨️ 使用数字键1、2、3快速选择答案',
            '📊 查看统计页面了解学习进度',
            '🔄 定期复习错误的单词效果更好',
            '⭐ 连续学习可以提高记忆效果',
            '📱 支持触摸滑动操作',
            '🎯 专注学习，避免分心'
        ];
        this.shownTips = new Set();
        this.setupTipSystem();
    }

    setupTipSystem() {
        // 每5分钟显示一个提示
        setInterval(() => {
            this.showRandomTip();
        }, 300000);
    }

    showRandomTip() {
        const availableTips = this.tips.filter((_, index) => !this.shownTips.has(index));
        
        if (availableTips.length === 0) {
            this.shownTips.clear(); // 重置已显示的提示
            return;
        }

        const randomIndex = Math.floor(Math.random() * availableTips.length);
        const tip = availableTips[randomIndex];
        const originalIndex = this.tips.indexOf(tip);
        
        this.shownTips.add(originalIndex);
        this.displayTip(tip);
    }

    displayTip(tip) {
        const tipElement = document.createElement('div');
        tipElement.className = 'smart-tip';
        tipElement.style.cssText = `
            position: fixed;
            bottom: 20px;
            right: 20px;
            background: linear-gradient(135deg, #667eea, #764ba2);
            color: white;
            padding: 12px 16px;
            border-radius: 8px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.15);
            font-size: 14px;
            max-width: 250px;
            z-index: 10000;
            animation: slideInRight 0.3s ease;
            cursor: pointer;
        `;
        tipElement.textContent = tip;

        // 点击关闭
        tipElement.addEventListener('click', () => {
            tipElement.remove();
        });

        document.body.appendChild(tipElement);

        // 5秒后自动消失
        setTimeout(() => {
            if (tipElement.parentNode) {
                tipElement.style.animation = 'slideOutRight 0.3s ease';
                setTimeout(() => {
                    tipElement.remove();
                }, 300);
            }
        }, 5000);
    }

    showTip(message) {
        this.displayTip(message);
    }
}

/**
 * 学习进度提醒
 */
class ProgressReminder {
    constructor() {
        this.checkInterval = 60000; // 每分钟检查一次
        this.setupReminders();
    }

    setupReminders() {
        setInterval(() => {
            this.checkProgress();
        }, this.checkInterval);
    }

    async checkProgress() {
        try {
            const progress = calculateLearningProgress();
            const needReview = getWordsNeedingReview();

            // 如果有很多单词需要复习
            if (needReview.length > 10) {
                smartTips.showTip(`📚 有 ${needReview.length} 个单词需要复习，建议优先学习`);
            }

            // 如果学习连续天数较高
            if (progress.studyStreak >= 7) {
                smartTips.showTip(`🔥 太棒了！已经连续学习 ${progress.studyStreak} 天`);
            }

            // 如果正确率较低
            if (progress.averageAccuracy < 60 && progress.totalWords > 0) {
                smartTips.showTip('💪 多复习错误的单词可以提高正确率');
            }

        } catch (error) {
            console.error('检查学习进度失败:', error);
        }
    }
}

// 创建实例
const autoSave = new AutoSave();
const smartTips = new SmartTips();
const progressReminder = new ProgressReminder();

// 初始化用户交互优化
document.addEventListener('DOMContentLoaded', () => {
    setupKeyboardShortcuts();
    setupTouchGestures();
});

// 添加CSS动画
const style = document.createElement('style');
style.textContent = `
    @keyframes slideInRight {
        from { transform: translateX(100%); opacity: 0; }
        to { transform: translateX(0); opacity: 1; }
    }
    
    @keyframes slideOutRight {
        from { transform: translateX(0); opacity: 1; }
        to { transform: translateX(100%); opacity: 0; }
    }
    
    @keyframes slideDown {
        from { transform: translateY(-100%); }
        to { transform: translateY(0); }
    }
    
    @keyframes slideUp {
        from { transform: translateY(0); }
        to { transform: translateY(-100%); }
    }
`;
document.head.appendChild(style);

// 添加音标相关的CSS样式
const phoneticStyle = document.createElement('style');
phoneticStyle.textContent = `
    .word-phonetic {
        font-size: 14px;
        color: #6c757d;
        font-style: italic;
        margin: 2px 0 5px 0;
        font-family: 'Times New Roman', serif;
    }
    
    .word-phonetic-display {
        font-size: 16px;
        color: #764ba2;
        font-style: italic;
        margin-top: 8px;
        font-family: 'Times New Roman', serif;
        background: rgba(118, 75, 162, 0.1);
        padding: 4px 8px;
        border-radius: 4px;
        display: inline-block;
    }
    
    .word-text {
        margin-bottom: 5px;
    }
    
    .form-group label[for="phoneticInput"] {
        position: relative;
    }
    
    .form-group label[for="phoneticInput"]:after {
        content: " (可选)";
        font-size: 12px;
        color: #6c757d;
        font-weight: normal;
    }
    
    #phoneticInput {
        font-family: 'Times New Roman', serif;
    }
    
    #phoneticInput::placeholder {
        font-family: 'Times New Roman', serif;
        font-style: italic;
    }
`;
document.head.appendChild(phoneticStyle);

console.log('app.js 加载完成');
