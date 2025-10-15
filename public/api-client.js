/**
 * API客户端模块
 * 封装所有与后端API的通信
 */
class APIClient {
    constructor(baseURL = '/api') {
        this.baseURL = baseURL;
        this.retryCount = 3;
        this.retryDelay = 1000;
    }

    /**
     * 发送HTTP请求的通用方法
     * @param {string} endpoint - API端点
     * @param {Object} options - 请求选项
     * @returns {Promise<Object>} 响应数据
     */
    async request(endpoint, options = {}) {
        const url = `${this.baseURL}${endpoint}`;
        const config = {
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            },
            ...options
        };

        // 如果有请求体且不是FormData，转换为JSON
        if (config.body && !(config.body instanceof FormData)) {
            config.body = JSON.stringify(config.body);
        }

        let lastError;
        
        // 重试机制
        for (let attempt = 0; attempt < this.retryCount; attempt++) {
            try {
                console.log(`API请求 (尝试 ${attempt + 1}/${this.retryCount}): ${config.method || 'GET'} ${url}`);
                
                const response = await fetch(url, config);
                const data = await response.json();

                if (!response.ok) {
                    throw new APIError(data.message || '请求失败', response.status, data);
                }

                console.log(`API请求成功: ${url}`, data);
                return data;

            } catch (error) {
                lastError = error;
                console.warn(`API请求失败 (尝试 ${attempt + 1}/${this.retryCount}):`, error);

                // 如果是客户端错误（4xx），不重试
                if (error instanceof APIError && error.status >= 400 && error.status < 500) {
                    throw error;
                }

                // 如果不是最后一次尝试，等待后重试
                if (attempt < this.retryCount - 1) {
                    await this.delay(this.retryDelay * (attempt + 1));
                }
            }
        }

        throw lastError;
    }

    /**
     * 延迟函数
     * @param {number} ms - 延迟毫秒数
     * @returns {Promise<void>}
     */
    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    // ==================== 词汇管理API ====================

    /**
     * 获取所有词汇
     * @returns {Promise<Array>} 词汇列表
     */
    async getWords() {
        const response = await this.request('/words');
        return response.data;
    }

    /**
     * 添加新词汇
     * @param {string} word - 英文单词
     * @param {string} chinese - 中文释义
     * @param {string} phonetic - 音标（可选）
     * @returns {Promise<Object>} 添加结果
     */
    async addWord(word, chinese, phonetic = '') {
        const response = await this.request('/words', {
            method: 'POST',
            body: { word, chinese, phonetic }
        });
        return response.data;
    }

    /**
     * 更新现有词汇
     * @param {string} originalWord - 原始英文单词
     * @param {Object} updates - 更新后的词汇数据
     * @param {string} [updates.word] - 新的英文单词
     * @param {string} [updates.chinese] - 新的中文释义
     * @param {string} [updates.phonetic] - 新的音标
     * @returns {Promise<Object>} 更新后的词汇数据
     */
    async updateWord(originalWord, updates) {
        const response = await this.request(`/words/${encodeURIComponent(originalWord)}`, {
            method: 'PUT',
            body: updates
        });
        return response.data;
    }

    /**
     * 删除词汇
     * @param {string} word - 要删除的单词
     * @returns {Promise<Object>} 删除结果
     */
    async deleteWord(word) {
        const response = await this.request(`/words/${encodeURIComponent(word)}`, {
            method: 'DELETE'
        });
        return response.data;
    }

    /**
     * 获取词汇统计信息
     * @returns {Promise<Object>} 统计数据
     */
    async getWordsStats() {
        const response = await this.request('/words/stats');
        return response.data;
    }

    // ==================== 学习记录API ====================

    /**
     * 获取学习记录
     * @param {string} type - 记录类型 (e2c 或 c2e)
     * @param {Object} options - 查询选项
     * @returns {Promise<Array>} 学习记录列表
     */
    async getRecords(type, options = {}) {
        const params = new URLSearchParams();
        
        if (options.limit) params.append('limit', options.limit);
        if (options.offset) params.append('offset', options.offset);
        if (options.word) params.append('word', options.word);
        if (options.date) params.append('date', options.date);

        const queryString = params.toString();
        const endpoint = `/records/${type}${queryString ? '?' + queryString : ''}`;
        
        const response = await this.request(endpoint);
        return {
            records: response.data,
            pagination: response.pagination
        };
    }

    /**
     * 保存学习记录
     * @param {string} type - 记录类型 (e2c 或 c2e)
     * @param {Object} record - 学习记录
     * @returns {Promise<Object>} 保存结果
     */
    async saveRecord(type, record) {
        const response = await this.request(`/records/${type}`, {
            method: 'POST',
            body: record
        });
        return response.data;
    }

    /**
     * 获取学习统计
     * @param {string} type - 记录类型 (e2c 或 c2e)
     * @param {string} period - 统计周期 (today, week, month, all)
     * @returns {Promise<Object>} 统计数据
     */
    async getRecordsStats(type, period = 'all') {
        const response = await this.request(`/records/${type}/stats?period=${period}`);
        return response.data;
    }

    /**
     * 清空学习记录
     * @param {string} type - 记录类型 (e2c 或 c2e)
     * @returns {Promise<Object>} 清空结果
     */
    async clearRecords(type) {
        const response = await this.request(`/records/${type}`, {
            method: 'DELETE'
        });
        return response.data;
    }

    // ==================== 批量操作API ====================

    /**
     * 获取所有统计数据
     * @returns {Promise<Object>} 完整统计数据
     */
    async getAllStats() {
        try {
            const [wordsStats, e2cStats, c2eStats] = await Promise.all([
                this.getWordsStats(),
                this.getRecordsStats('e2c', 'today'),
                this.getRecordsStats('c2e', 'today')
            ]);

            return {
                words: wordsStats,
                e2c: e2cStats,
                c2e: c2eStats,
                todayTotal: e2cStats.totalPractices + c2eStats.totalPractices,
                overallAccuracy: this.calculateOverallAccuracy(e2cStats, c2eStats)
            };
        } catch (error) {
            console.error('获取统计数据失败:', error);
            throw error;
        }
    }

    /**
     * 计算总体正确率
     * @param {Object} e2cStats - 英译中统计
     * @param {Object} c2eStats - 中译英统计
     * @returns {number} 总体正确率
     */
    calculateOverallAccuracy(e2cStats, c2eStats) {
        const totalPractices = e2cStats.totalPractices + c2eStats.totalPractices;
        const totalCorrect = e2cStats.correctPractices + c2eStats.correctPractices;
        
        return totalPractices > 0 ? Math.round((totalCorrect / totalPractices) * 100) : 0;
    }

    // ==================== 健康检查API ====================

    /**
     * 检查API服务器状态
     * @returns {Promise<boolean>} 服务器是否正常
     */
    async checkHealth() {
        try {
            await this.request('/words/stats');
            return true;
        } catch (error) {
            console.error('API健康检查失败:', error);
            return false;
        }
    }
}

/**
 * API错误类
 */
class APIError extends Error {
    constructor(message, status, data) {
        super(message);
        this.name = 'APIError';
        this.status = status;
        this.data = data;
    }
}

// 创建全局API客户端实例
const apiClient = new APIClient();

// 导出API客户端
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { APIClient, APIError, apiClient };
} else {
    window.APIClient = APIClient;
    window.APIError = APIError;
    window.apiClient = apiClient;
}
