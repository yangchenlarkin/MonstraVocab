const fs = require('fs').promises;
const path = require('path');

/**
 * CSV文件管理工具类
 * 提供CSV文件的读取、写入、解析等功能
 */
class CSVManager {
    constructor(dataDir = 'data') {
        this.dataDir = dataDir;
        this.fileLocks = new Map(); // 文件锁机制
    }

    /**
     * 获取CSV文件的完整路径
     * @param {string} filename - 文件名
     * @returns {string} 完整路径
     */
    getFilePath(filename) {
        return path.join(this.dataDir, filename);
    }

    /**
     * 读取CSV文件内容
     * @param {string} filename - 文件名
     * @returns {Promise<string>} 文件内容
     */
    async readCSV(filename) {
        const filePath = this.getFilePath(filename);
        
        try {
            console.log(`读取CSV文件: ${filePath}`);
            const content = await fs.readFile(filePath, 'utf8');
            console.log(`成功读取文件 ${filename}, 内容长度: ${content.length}`);
            return content;
        } catch (error) {
            if (error.code === 'ENOENT') {
                console.log(`文件 ${filename} 不存在，将自动创建`);
                await this.createEmptyCSV(filename);
                return await this.readCSV(filename);
            }
            console.error(`读取文件 ${filename} 失败:`, error);
            throw new Error(`读取CSV文件失败: ${error.message}`);
        }
    }

    /**
     * 写入CSV文件内容（原子性操作）
     * @param {string} filename - 文件名
     * @param {string} content - 文件内容
     * @returns {Promise<void>}
     */
    async writeCSV(filename, content) {
        const filePath = this.getFilePath(filename);
        const tempFilePath = filePath + '.tmp';
        
        // 获取文件锁
        await this.acquireLock(filename);
        
        try {
            console.log(`写入CSV文件: ${filePath}`);
            
            // 先写入临时文件
            await fs.writeFile(tempFilePath, content, 'utf8');
            
            // 原子性重命名
            await fs.rename(tempFilePath, filePath);
            
            console.log(`成功写入文件 ${filename}, 内容长度: ${content.length}`);
        } catch (error) {
            // 清理临时文件
            try {
                await fs.unlink(tempFilePath);
            } catch (cleanupError) {
                // 忽略清理错误
            }
            
            console.error(`写入文件 ${filename} 失败:`, error);
            throw new Error(`写入CSV文件失败: ${error.message}`);
        } finally {
            // 释放文件锁
            this.releaseLock(filename);
        }
    }

    /**
     * 解析CSV内容为数组
     * @param {string} content - CSV内容
     * @returns {Array<Array<string>>} 解析后的数据数组
     */
    parseCSV(content) {
        if (!content || content.trim() === '') {
            return [];
        }

        const lines = content.trim().split('\n');
        const result = [];

        for (let i = 0; i < lines.length; i++) {
            const line = lines[i].trim();
            if (line === '') continue;

            const row = this.parseCSVLine(line);
            result.push(row);
        }

        console.log(`解析CSV完成，共 ${result.length} 行数据`);
        return result;
    }

    /**
     * 解析单行CSV数据，处理引号和逗号转义
     * @param {string} line - CSV行数据
     * @returns {Array<string>} 解析后的字段数组
     */
    parseCSVLine(line) {
        const result = [];
        let current = '';
        let inQuotes = false;
        let i = 0;

        while (i < line.length) {
            const char = line[i];
            const nextChar = line[i + 1];

            if (char === '"') {
                if (inQuotes && nextChar === '"') {
                    // 转义的引号
                    current += '"';
                    i += 2;
                } else {
                    // 开始或结束引号
                    inQuotes = !inQuotes;
                    i++;
                }
            } else if (char === ',' && !inQuotes) {
                // 字段分隔符
                result.push(current.trim());
                current = '';
                i++;
            } else {
                current += char;
                i++;
            }
        }

        // 添加最后一个字段
        result.push(current.trim());
        return result;
    }

    /**
     * 将数据数组转换为CSV格式
     * @param {Array<Array<string>>} data - 数据数组
     * @returns {string} CSV格式字符串
     */
    arrayToCSV(data) {
        if (!data || data.length === 0) {
            return '';
        }

        const lines = data.map(row => {
            return row.map(field => this.escapeCSVField(field)).join(',');
        });

        return lines.join('\n');
    }

    /**
     * 转义CSV字段，处理特殊字符
     * @param {string} field - 字段值
     * @returns {string} 转义后的字段值
     */
    escapeCSVField(field) {
        if (field == null) {
            return '';
        }

        const str = String(field);
        
        // 如果包含逗号、引号或换行符，需要用引号包围
        if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
            // 转义内部的引号
            const escaped = str.replace(/"/g, '""');
            return `"${escaped}"`;
        }

        return str;
    }

    /**
     * 创建空的CSV文件
     * @param {string} filename - 文件名
     * @returns {Promise<void>}
     */
    async createEmptyCSV(filename) {
        let headers = '';
        
        // 根据文件名设置默认表头
        if (filename === 'wordlist.csv') {
            headers = 'word,chinese,phonetic';
        } else if (filename.includes('record.csv')) {
            headers = 'word,date,correct,confident';
        }

        await this.writeCSV(filename, headers);
        console.log(`创建空CSV文件: ${filename}`);
    }

    /**
     * 获取文件锁
     * @param {string} filename - 文件名
     * @returns {Promise<void>}
     */
    async acquireLock(filename) {
        while (this.fileLocks.has(filename)) {
            // 等待锁释放
            await new Promise(resolve => setTimeout(resolve, 10));
        }
        this.fileLocks.set(filename, true);
    }

    /**
     * 释放文件锁
     * @param {string} filename - 文件名
     */
    releaseLock(filename) {
        this.fileLocks.delete(filename);
    }

    /**
     * 检查文件是否存在
     * @param {string} filename - 文件名
     * @returns {Promise<boolean>} 文件是否存在
     */
    async fileExists(filename) {
        const filePath = this.getFilePath(filename);
        try {
            await fs.access(filePath);
            return true;
        } catch {
            return false;
        }
    }

    /**
     * 追加单行数据到CSV文件
     * @param {string} filename - 文件名
     * @param {Array<string>} row - 要追加的行数据
     * @returns {Promise<void>}
     */
    async appendToCSV(filename, row) {
        // 验证数据
        const validatedRow = this.validateRowData(filename, row);
        
        // 读取现有内容
        const content = await this.readCSV(filename);
        const lines = content.split('\n').filter(line => line.trim() !== '');
        
        // 添加新行
        const csvRow = validatedRow.map(field => this.escapeCSVField(field)).join(',');
        lines.push(csvRow);
        
        // 写回文件
        const newContent = lines.join('\n');
        await this.writeCSV(filename, newContent);
        
        console.log(`成功追加数据到 ${filename}: ${csvRow}`);
    }

    /**
     * 验证行数据格式和完整性
     * @param {string} filename - 文件名
     * @param {Array<string>} row - 行数据
     * @returns {Array<string>} 验证后的行数据
     */
    validateRowData(filename, row) {
        if (!Array.isArray(row)) {
            throw new Error('行数据必须是数组格式');
        }

        // 根据文件类型验证数据
        if (filename === 'wordlist.csv') {
            return this.validateWordData(row);
        } else if (filename.includes('record.csv')) {
            return this.validateRecordData(row);
        }

        return row.map(field => this.sanitizeField(field));
    }

    /**
     * 验证词汇数据
     * @param {Array<string>} row - 词汇数据行
     * @returns {Array<string>} 验证后的数据
     */
    validateWordData(row) {
        if (row.length < 2) {
            throw new Error('词汇数据必须包含英文单词和中文释义');
        }

        const [word, chinese, phonetic] = row;

        // 验证英文单词
        if (!word || typeof word !== 'string' || word.trim() === '') {
            throw new Error('英文单词不能为空');
        }

        // 验证中文释义
        if (!chinese || typeof chinese !== 'string' || chinese.trim() === '') {
            throw new Error('中文释义不能为空');
        }

        // 清理和格式化数据
        const cleanWord = this.sanitizeField(word.trim());
        const cleanChinese = this.sanitizeField(chinese.trim());
        const cleanPhonetic = phonetic ? this.sanitizeField(phonetic.trim()) : '';

        // 长度限制
        if (cleanWord.length > 100) {
            throw new Error('英文单词长度不能超过100个字符');
        }

        if (cleanChinese.length > 200) {
            throw new Error('中文释义长度不能超过200个字符');
        }

        if (cleanPhonetic && cleanPhonetic.length > 150) {
            throw new Error('音标长度不能超过150个字符');
        }

        return [cleanWord, cleanChinese, cleanPhonetic];
    }

    /**
     * 验证学习记录数据
     * @param {Array<string>} row - 学习记录数据行
     * @returns {Array<string>} 验证后的数据
     */
    validateRecordData(row) {
        if (row.length < 3) {
            // 如果没有提供日期，自动添加当前日期
            const now = new Date();
            const dateStr = now.toISOString().split('T')[0]; // YYYY-MM-DD格式
            row = [row[0], dateStr, ...row.slice(1)];
        }

        if (row.length < 4) {
            throw new Error('学习记录数据必须包含单词、日期、正确性和信心度');
        }

        const [word, date, correct, confident] = row;

        // 验证单词
        if (!word || typeof word !== 'string' || word.trim() === '') {
            throw new Error('单词不能为空');
        }

        // 验证日期格式
        if (!this.isValidDate(date)) {
            throw new Error('日期格式无效，应为YYYY-MM-DD格式');
        }

        // 验证正确性（0或1）
        if (!['0', '1', 0, 1, false, true].includes(correct)) {
            throw new Error('正确性必须是0或1');
        }

        // 验证信心度（0或1）
        if (!['0', '1', 0, 1, false, true].includes(confident)) {
            throw new Error('信心度必须是0或1');
        }

        // 标准化数据
        const cleanWord = this.sanitizeField(word.trim());
        const cleanDate = date;
        const cleanCorrect = correct == true || correct == 1 || correct === '1' ? '1' : '0';
        const cleanConfident = confident == true || confident == 1 || confident === '1' ? '1' : '0';

        return [cleanWord, cleanDate, cleanCorrect, cleanConfident];
    }

    /**
     * 清理字段数据，移除危险字符
     * @param {string} field - 字段值
     * @returns {string} 清理后的字段值
     */
    sanitizeField(field) {
        if (field == null) {
            return '';
        }

        return String(field)
            .replace(/[\r\n\t]/g, ' ')  // 替换换行符和制表符为空格
            .replace(/\s+/g, ' ')       // 合并多个空格
            .trim();                    // 去除首尾空格
    }

    /**
     * 验证日期格式
     * @param {string} dateStr - 日期字符串
     * @returns {boolean} 是否为有效日期
     */
    isValidDate(dateStr) {
        if (typeof dateStr !== 'string') {
            return false;
        }

        // 检查YYYY-MM-DD格式
        const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
        if (!dateRegex.test(dateStr)) {
            return false;
        }

        // 检查是否为有效日期
        const date = new Date(dateStr);
        return date instanceof Date && !isNaN(date) && date.toISOString().startsWith(dateStr);
    }

    /**
     * 检查词汇是否已存在
     * @param {string} word - 要检查的单词
     * @returns {Promise<boolean>} 是否已存在
     */
    async wordExists(word) {
        try {
            const content = await this.readCSV('wordlist.csv');
            const data = this.parseCSV(content);
            
            // 跳过表头，检查是否有重复单词
            for (let i = 1; i < data.length; i++) {
                if (data[i][0] && data[i][0].toLowerCase() === word.toLowerCase()) {
                    return true;
                }
            }
            return false;
        } catch (error) {
            console.error('检查单词重复时出错:', error);
            return false;
        }
    }

    /**
     * 更新指定单词的内容
     * @param {string} originalWord - 原始单词
     * @param {Object} updates - 更新后的内容
     * @param {string} [updates.word] - 新的英文单词
     * @param {string} [updates.chinese] - 新的中文释义
     * @param {string} [updates.phonetic] - 新的音标
     * @returns {Promise<Object>} 更新后的词汇数据
     */
    async updateWord(originalWord, updates = {}) {
        if (!originalWord || typeof originalWord !== 'string') {
            throw new Error('原始单词不能为空');
        }

        const content = await this.readCSV('wordlist.csv');
        const data = this.parseCSV(content);

        if (!data || data.length === 0) {
            throw new Error('词汇数据为空');
        }

        const targetWord = originalWord.trim();
        const lowerTargetWord = targetWord.toLowerCase();

        let targetIndex = -1;
        let currentWord = '';
        let currentChinese = '';
        let currentPhonetic = '';

        for (let i = 1; i < data.length; i++) {
            const rowWord = (data[i][0] || '').toLowerCase();
            if (rowWord === lowerTargetWord) {
                targetIndex = i;
                currentWord = data[i][0] || '';
                currentChinese = data[i][1] || '';
                currentPhonetic = data[i][2] || '';
                break;
            }
        }

        if (targetIndex === -1) {
            throw new Error('词汇不存在');
        }

        const newWord = (typeof updates.word === 'string' ? updates.word : currentWord).trim();
        const newChinese = (typeof updates.chinese === 'string' ? updates.chinese : currentChinese).trim();
        const newPhonetic = (typeof updates.phonetic === 'string' ? updates.phonetic : currentPhonetic).trim();

        if (!newWord) {
            throw new Error('更新后的单词不能为空');
        }

        if (!newChinese) {
            throw new Error('中文释义不能为空');
        }

        const lowerNewWord = newWord.toLowerCase();

        for (let i = 1; i < data.length; i++) {
            if (i === targetIndex) continue;
            const rowWord = (data[i][0] || '').toLowerCase();
            if (rowWord === lowerNewWord) {
                throw new Error('该词汇已存在');
            }
        }

        data[targetIndex] = [
            newWord,
            newChinese,
            newPhonetic
        ];

        const updatedContent = this.arrayToCSV(data);
        await this.writeCSV('wordlist.csv', updatedContent);

        return {
            word: newWord,
            chinese: newChinese,
            phonetic: newPhonetic
        };
    }

    /**
     * 删除指定单词
     * @param {string} word - 要删除的单词
     * @returns {Promise<boolean>} 是否删除成功
     */
    async deleteWord(word) {
        if (!word || typeof word !== 'string') {
            throw new Error('单词不能为空');
        }

        const targetWord = word.trim();
        const lowerTarget = targetWord.toLowerCase();

        const content = await this.readCSV('wordlist.csv');
        const data = this.parseCSV(content);

        if (!data || data.length === 0) {
            throw new Error('词汇数据为空');
        }

        const filteredData = [];
        let found = false;

        for (let i = 0; i < data.length; i++) {
            if (i === 0) {
                filteredData.push(data[i]);
                continue;
            }

            const rowWord = (data[i][0] || '').toLowerCase();
            if (rowWord === lowerTarget) {
                found = true;
                continue;
            }

            filteredData.push(data[i]);
        }

        if (!found) {
            throw new Error('词汇不存在');
        }

        const updatedContent = this.arrayToCSV(filteredData);
        await this.writeCSV('wordlist.csv', updatedContent);

        return true;
    }

    /**
     * 获取CSV文件的行数（不包括表头）
     * @param {string} filename - 文件名
     * @returns {Promise<number>} 数据行数
     */
    async getRowCount(filename) {
        try {
            const content = await this.readCSV(filename);
            const data = this.parseCSV(content);
            return Math.max(0, data.length - 1); // 减去表头
        } catch (error) {
            console.error(`获取文件 ${filename} 行数时出错:`, error);
            return 0;
        }
    }

    /**
     * 初始化所有必要的CSV文件
     * @returns {Promise<void>}
     */
    async initializeFiles() {
        const files = ['wordlist.csv', 'e2c_record.csv', 'c2e_record.csv'];
        
        for (const filename of files) {
            const exists = await this.fileExists(filename);
            if (!exists) {
                await this.createEmptyCSV(filename);
                console.log(`初始化文件: ${filename}`);
            }
        }
    }

    /**
     * 获取文件统计信息
     * @param {string} filename - 文件名
     * @returns {Promise<Object>} 文件统计信息
     */
    async getFileStats(filename) {
        const filePath = this.getFilePath(filename);
        try {
            const stats = await fs.stat(filePath);
            const rowCount = await this.getRowCount(filename);
            
            return {
                size: stats.size,
                created: stats.birthtime,
                modified: stats.mtime,
                rowCount: rowCount,
                exists: true
            };
        } catch (error) {
            return {
                size: 0,
                created: null,
                modified: null,
                rowCount: 0,
                exists: false
            };
        }
    }

    /**
     * 备份CSV文件
     * @param {string} filename - 文件名
     * @returns {Promise<string>} 备份文件路径
     */
    async backupFile(filename) {
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const backupFilename = `${filename}.backup.${timestamp}`;
        const backupPath = this.getFilePath(backupFilename);
        
        try {
            const content = await this.readCSV(filename);
            await fs.writeFile(backupPath, content, 'utf8');
            console.log(`文件备份成功: ${backupFilename}`);
            return backupPath;
        } catch (error) {
            console.error(`备份文件 ${filename} 失败:`, error);
            throw new Error(`备份文件失败: ${error.message}`);
        }
    }
}

module.exports = CSVManager;
