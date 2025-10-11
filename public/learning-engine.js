// ==================== 学习引擎 ====================
console.log('learning-engine.js 开始加载...');

/**
 * 学习引擎类
 */
class LearningEngine {
    constructor() {
        this.currentMode = 'e2c';
        this.currentWordIndex = 0;
        this.todayWords = [];
        this.showingAnswer = false;
        this.sessionStats = {
            total: 0,
            correct: 0,
            confident: 0,
            startTime: null
        };
    }

    /**
     * 初始化学习模式
     */
    initLearningMode() {
        console.log('初始化学习模式...');
        this.setupModeSelector();
        this.loadTodayWords();
        console.log('学习模式初始化完成');
    }

    /**
     * 设置模式选择器
     */
    setupModeSelector() {
        console.log('设置模式选择器...');
        const modeBtns = document.querySelectorAll('.mode-btn');
        console.log('找到模式按钮:', modeBtns.length);
        
        modeBtns.forEach((btn, index) => {
            console.log(`绑定模式按钮 ${index + 1}:`, btn.dataset.mode);
            btn.addEventListener('click', () => {
                console.log('模式按钮被点击:', btn.dataset.mode);
                const newMode = btn.dataset.mode;
                if (newMode !== this.currentMode) {
                    this.switchMode(newMode);
                }
            });
        });
        
        console.log('模式选择器设置完成');
    }

    /**
     * 切换学习模式
     */
    switchMode(newMode) {
        this.currentMode = newMode;
        currentMode = newMode;
        
        document.querySelectorAll('.mode-btn').forEach(btn => {
            btn.classList.remove('active');
            if (btn.dataset.mode === newMode) {
                btn.classList.add('active');
            }
        });
        
        this.loadTodayWords();
        
        const modeText = newMode === 'e2c' ? '英译中' : '中译英';
        showMessage(`已切换到${modeText}模式`, 'info');
    }

    /**
     * 加载今日需要学习的单词
     */
    loadTodayWords() {
        if (!wordList || wordList.length === 0) {
            this.todayWords = [];
            this.showEmptyState();
            return;
        }

        const records = this.currentMode === 'e2c' ? e2cRecords : c2eRecords;
        
        // 筛选需要学习的单词
        this.todayWords = wordList.filter(word => {
            const wordRecords = records.filter(r => r.word === word.word);
            return this.shouldReviewToday(wordRecords);
        });
        
        // 随机打乱顺序
        this.todayWords = this.shuffleArray([...this.todayWords]);
        this.currentWordIndex = 0;
        this.resetSessionStats();
        
        console.log(`加载了 ${this.todayWords.length} 个需要学习的单词`);
        this.showCurrentWord();
    }

    /**
     * 判断单词是否需要今日复习
     */
    shouldReviewToday(wordRecords) {
        if (wordRecords.length === 0) return true; // 新单词需要学习
        
        // 获取最近的学习记录
        const sortedRecords = wordRecords.sort((a, b) => new Date(b.date) - new Date(a.date));
        const lastRecord = sortedRecords[0];
        
        const daysSinceLastReview = this.getDaysDiff(lastRecord.date, this.getTodayString());
        
        // 如果答错了，需要复习
        if (!lastRecord.correct) return true;
        
        // 如果不自信，1天后复习
        if (!lastRecord.confident) return daysSinceLastReview >= 1;
        
        // 如果答对且自信，根据复习次数决定间隔
        const correctCount = wordRecords.filter(r => r.correct).length;
        const reviewInterval = Math.min(7, Math.pow(2, correctCount - 1)); // 1, 2, 4, 7天
        
        return daysSinceLastReview >= reviewInterval;
    }

    /**
     * 显示当前单词
     */
    showCurrentWord() {
        if (this.todayWords.length === 0) {
            this.showEmptyState();
            return;
        }

        if (this.currentWordIndex >= this.todayWords.length) {
            this.showCompletionState();
            return;
        }

        const currentWord = this.todayWords[this.currentWordIndex];
        console.log('当前单词数据:', currentWord);
        const wordDisplay = document.querySelector('.word-display');
        const meaningDisplay = document.querySelector('.meaning-display');
        const progressIndicator = document.querySelector('.progress-indicator');
        const actionButtons = document.getElementById('actionButtons');

        // 重置状态
        this.showingAnswer = false;
        meaningDisplay.classList.remove('show');
        
        // 显示单词或释义
        if (this.currentMode === 'e2c') {
            wordDisplay.innerHTML = `
                <div class="word-text">${currentWord.word}</div>
                ${currentWord.phonetic ? `<div class="word-phonetic-display">${currentWord.phonetic}</div>` : ''}
            `;
            meaningDisplay.textContent = currentWord.chinese;
        } else {
            wordDisplay.textContent = currentWord.chinese;
            meaningDisplay.innerHTML = `
                <div class="word-text">${currentWord.word}</div>
                ${currentWord.phonetic ? `<div class="word-phonetic-display">${currentWord.phonetic}</div>` : ''}
            `;
        }

        // 更新进度
        progressIndicator.textContent = `进度: ${this.currentWordIndex + 1}/${this.todayWords.length}`;

        // 显示"显示答案"按钮
        actionButtons.innerHTML = `
            <button class="btn btn-primary" onclick="learningEngine.showAnswer()">显示答案</button>
        `;
    }

    /**
     * 显示答案
     */
    showAnswer() {
        if (this.showingAnswer) return;
        
        this.showingAnswer = true;
        const meaningDisplay = document.querySelector('.meaning-display');
        const actionButtons = document.getElementById('actionButtons');
        
        // 显示答案
        meaningDisplay.classList.add('show');
        
        // 显示评价按钮
        actionButtons.innerHTML = `
            <button class="btn btn-danger" onclick="learningEngine.recordAnswer(false, false)">😕不认识</button>
            <button class="btn btn-warning" onclick="learningEngine.recordAnswer(true, false)">🤔模糊</button>
            <button class="btn btn-success" onclick="learningEngine.recordAnswer(true, true)">😊认识</button>
        `;
    }

    /**
     * 记录学习结果
     */
    async recordAnswer(correct, confident) {
        if (!this.showingAnswer) return;
        
        const currentWord = this.todayWords[this.currentWordIndex];
        
        try {
            // 保存学习记录到API
            await saveRecord(currentWord.word, correct, confident);
            
            // 更新会话统计
            this.sessionStats.total++;
            if (correct) this.sessionStats.correct++;
            if (confident) this.sessionStats.confident++;
            
            // 显示反馈
            this.showFeedback(correct, confident);
            
            // 延迟后进入下一个单词
            setTimeout(() => {
                this.nextWord();
            }, 1500);
            
        } catch (error) {
            console.error('记录学习结果失败:', error);
            showMessage('记录学习结果失败，但可以继续学习', 'warning');
            
            // 即使保存失败也继续学习
            setTimeout(() => {
                this.nextWord();
            }, 1000);
        }
    }

    /**
     * 显示学习反馈
     */
    showFeedback(correct, confident) {
        const wordCard = document.querySelector('.word-card');
        const actionButtons = document.getElementById('actionButtons');
        
        // 添加反馈样式
        wordCard.classList.remove('feedback-correct', 'feedback-incorrect', 'feedback-uncertain');
        
        if (correct && confident) {
            wordCard.classList.add('feedback-correct');
            actionButtons.innerHTML = `
                <div class="feedback-message feedback-excellent">
                    <div class="feedback-text">太棒了！ 🎉</div>
                    <div class="feedback-progress">继续保持这个状态</div>
                </div>
            `;
        } else if (correct && !confident) {
            wordCard.classList.add('feedback-uncertain');
            actionButtons.innerHTML = `
                <div class="feedback-message feedback-good">
                    <div class="feedback-text">不错！ 👍</div>
                    <div class="feedback-progress">多练习会更熟练</div>
                </div>
            `;
        } else {
            wordCard.classList.add('feedback-incorrect');
            actionButtons.innerHTML = `
                <div class="feedback-message feedback-encourage">
                    <div class="feedback-text">没关系，继续努力！ 💪</div>
                    <div class="feedback-progress">多看几遍就记住了</div>
                </div>
            `;
        }
    }

    /**
     * 进入下一个单词
     */
    nextWord() {
        // 清除反馈样式
        const wordCard = document.querySelector('.word-card');
        wordCard.classList.remove('feedback-correct', 'feedback-incorrect', 'feedback-uncertain');
        
        this.currentWordIndex++;
        this.showCurrentWord();
    }

    /**
     * 显示空状态
     */
    showEmptyState() {
        const wordDisplay = document.querySelector('.word-display');
        const meaningDisplay = document.querySelector('.meaning-display');
        const progressIndicator = document.querySelector('.progress-indicator');
        const actionButtons = document.getElementById('actionButtons');

        wordDisplay.textContent = '暂无需要学习的单词';
        meaningDisplay.textContent = '';
        meaningDisplay.classList.remove('show');
        progressIndicator.textContent = '今日学习已完成';

        actionButtons.innerHTML = `
            <button class="btn btn-primary" onclick="learningEngine.loadTodayWords()">重新加载</button>
        `;
    }

    /**
     * 显示完成状态
     */
    showCompletionState() {
        const wordDisplay = document.querySelector('.word-display');
        const meaningDisplay = document.querySelector('.meaning-display');
        const progressIndicator = document.querySelector('.progress-indicator');
        const actionButtons = document.getElementById('actionButtons');

        const accuracy = this.sessionStats.total > 0 ? 
            Math.round((this.sessionStats.correct / this.sessionStats.total) * 100) : 0;

        wordDisplay.innerHTML = `
            <div class="completion-state">
                <div class="completion-icon">🎉</div>
                <div class="completion-title">学习完成！</div>
            </div>
        `;
        
        meaningDisplay.innerHTML = `
            <div class="session-stats">
                <div>本次学习: ${this.sessionStats.total} 个单词</div>
                <div>正确率: ${accuracy}%</div>
                <div>自信度: ${this.sessionStats.total > 0 ? Math.round((this.sessionStats.confident / this.sessionStats.total) * 100) : 0}%</div>
            </div>
        `;
        meaningDisplay.classList.add('show');
        
        progressIndicator.textContent = '今日学习目标达成';

        actionButtons.innerHTML = `
            <button class="btn btn-primary" onclick="learningEngine.loadTodayWords()">重新开始</button>
            <button class="btn btn-secondary" onclick="learningEngine.switchMode('${this.currentMode === 'e2c' ? 'c2e' : 'e2c'}')">切换模式</button>
        `;

        // 更新全局统计
        updateStats();
    }

    /**
     * 重置会话统计
     */
    resetSessionStats() {
        this.sessionStats = {
            total: 0,
            correct: 0,
            confident: 0,
            startTime: new Date()
        };
    }

    /**
     * 随机打乱数组
     */
    shuffleArray(array) {
        const shuffled = [...array];
        for (let i = shuffled.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
        }
        return shuffled;
    }

    /**
     * 计算日期差
     */
    getDaysDiff(date1, date2) {
        const d1 = new Date(date1);
        const d2 = new Date(date2);
        const diffTime = Math.abs(d2 - d1);
        return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    }

    /**
     * 获取今日日期字符串
     */
    getTodayString() {
        return new Date().toISOString().split('T')[0];
    }
}

// ==================== 导航系统 ====================

/**
 * 初始化导航系统
 */
function initNavigation() {
    console.log('初始化导航系统...');
    
    const navTabs = document.querySelectorAll('.nav-tab');
    const pages = document.querySelectorAll('.page');
    
    console.log('找到导航标签:', navTabs.length);
    console.log('找到页面:', pages.length);
    
    navTabs.forEach((tab, index) => {
        console.log(`绑定导航标签 ${index + 1}:`, tab.dataset.page);
        tab.addEventListener('click', () => {
            console.log('导航标签被点击:', tab.dataset.page);
            const targetPage = tab.dataset.page;
            switchPage(targetPage);
        });
    });
    
    console.log('导航系统初始化完成');
}

/**
 * 切换页面
 */
function switchPage(targetPage) {
    console.log('切换到页面:', targetPage);
    
    // 更新导航标签状态
    document.querySelectorAll('.nav-tab').forEach(tab => {
        tab.classList.remove('active');
        if (tab.dataset.page === targetPage) {
            tab.classList.add('active');
        }
    });
    
    // 更新页面显示
    document.querySelectorAll('.page').forEach(page => {
        page.classList.remove('active');
        if (page.id === targetPage + '-page') {
            page.classList.add('active');
        }
    });
    
    // 页面切换后的特殊处理
    if (targetPage === 'learn') {
        learningEngine.loadTodayWords();
    } else if (targetPage === 'list') {
        updateWordListDisplay();
    } else if (targetPage === 'stats') {
        updateStats();
    }
}

// ==================== 学习功能 ====================

/**
 * 开始学习
 */
function startLearning() {
    console.log('开始学习...');
    learningEngine.loadTodayWords();
}

// ==================== 全局学习引擎实例 ====================

const learningEngine = new LearningEngine();

// 导出到全局作用域
if (typeof window !== 'undefined') {
    window.learningEngine = learningEngine;
    window.initNavigation = initNavigation;
    window.switchPage = switchPage;
    window.startLearning = startLearning;
}

console.log('learning-engine.js 加载完成');