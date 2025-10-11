const express = require('express');
const CSVManager = require('../utils/csvManager');

const router = express.Router();
const csvManager = new CSVManager();

/**
 * 验证学习记录类型
 * @param {string} type - 记录类型
 * @returns {string} 文件名
 */
function validateRecordType(type) {
    const validTypes = ['e2c', 'c2e'];
    if (!validTypes.includes(type)) {
        throw new Error('无效的记录类型，支持的类型: e2c, c2e');
    }
    return `${type}_record.csv`;
}

/**
 * GET /api/records/:type - 获取学习记录
 */
router.get('/:type', async (req, res) => {
    try {
        const { type } = req.params;
        const { limit, offset, word, date } = req.query;
        
        console.log(`收到获取学习记录请求: type=${type}, limit=${limit}, offset=${offset}`);
        
        // 验证记录类型
        const filename = validateRecordType(type);
        
        // 读取记录文件
        const content = await csvManager.readCSV(filename);
        const data = csvManager.parseCSV(content);
        
        // 转换为JSON格式，跳过表头
        let records = [];
        for (let i = 1; i < data.length; i++) {
            if (data[i].length >= 4) {
                records.push({
                    word: data[i][0],
                    date: data[i][1],
                    correct: parseInt(data[i][2]) === 1,
                    confident: parseInt(data[i][3]) === 1
                });
            }
        }
        
        // 应用过滤条件
        if (word) {
            records = records.filter(record => 
                record.word.toLowerCase().includes(word.toLowerCase())
            );
        }
        
        if (date) {
            records = records.filter(record => record.date === date);
        }
        
        // 按日期倒序排列
        records.sort((a, b) => new Date(b.date) - new Date(a.date));
        
        // 应用分页
        const totalRecords = records.length;
        const startIndex = parseInt(offset) || 0;
        const limitNum = parseInt(limit) || totalRecords;
        const paginatedRecords = records.slice(startIndex, startIndex + limitNum);
        
        console.log(`成功返回 ${paginatedRecords.length}/${totalRecords} 条学习记录`);
        
        res.json({
            success: true,
            message: '获取学习记录成功',
            data: paginatedRecords,
            pagination: {
                total: totalRecords,
                offset: startIndex,
                limit: limitNum,
                hasMore: startIndex + limitNum < totalRecords
            }
        });
        
    } catch (error) {
        console.error('获取学习记录失败:', error);
        
        if (error.message.includes('无效的记录类型')) {
            res.status(400).json({
                success: false,
                error: 'Bad Request',
                message: error.message
            });
        } else {
            res.status(500).json({
                success: false,
                error: 'Internal Server Error',
                message: '获取学习记录失败: ' + error.message
            });
        }
    }
});

/**
 * POST /api/records/:type - 保存学习记录
 */
router.post('/:type', async (req, res) => {
    try {
        const { type } = req.params;
        const { word, correct, confident, date } = req.body;
        
        console.log(`收到保存学习记录请求: type=${type}`, { word, correct, confident, date });
        
        // 验证记录类型
        const filename = validateRecordType(type);
        
        // 验证请求数据
        if (!word) {
            return res.status(400).json({
                success: false,
                error: 'Bad Request',
                message: '请提供单词信息'
            });
        }
        
        if (correct === undefined || confident === undefined) {
            return res.status(400).json({
                success: false,
                error: 'Bad Request',
                message: '请提供完整的学习结果（correct和confident字段）'
            });
        }
        
        // 准备记录数据
        const recordDate = date || new Date().toISOString().split('T')[0];
        const recordData = [word, recordDate, correct, confident];
        
        // 保存记录到CSV文件
        await csvManager.appendToCSV(filename, recordData);
        
        console.log(`成功保存学习记录: ${word} (${type})`);
        
        res.status(201).json({
            success: true,
            message: '学习记录保存成功',
            data: {
                word: word,
                date: recordDate,
                correct: Boolean(correct),
                confident: Boolean(confident),
                type: type
            }
        });
        
    } catch (error) {
        console.error('保存学习记录失败:', error);
        
        if (error.message.includes('无效的记录类型') || 
            error.message.includes('不能为空') || 
            error.message.includes('必须是')) {
            res.status(400).json({
                success: false,
                error: 'Bad Request',
                message: error.message
            });
        } else {
            res.status(500).json({
                success: false,
                error: 'Internal Server Error',
                message: '保存学习记录失败: ' + error.message
            });
        }
    }
});

/**
 * GET /api/records/:type/stats - 获取学习记录统计
 */
router.get('/:type/stats', async (req, res) => {
    try {
        const { type } = req.params;
        const { period } = req.query; // today, week, month, all
        
        console.log(`收到获取学习统计请求: type=${type}, period=${period}`);
        
        // 验证记录类型
        const filename = validateRecordType(type);
        
        // 读取记录文件
        const content = await csvManager.readCSV(filename);
        const data = csvManager.parseCSV(content);
        
        // 解析记录数据
        const records = [];
        for (let i = 1; i < data.length; i++) {
            if (data[i].length >= 4) {
                records.push({
                    word: data[i][0],
                    date: data[i][1],
                    correct: parseInt(data[i][2]) === 1,
                    confident: parseInt(data[i][3]) === 1
                });
            }
        }
        
        // 应用时间过滤
        let filteredRecords = records;
        const now = new Date();
        const today = now.toISOString().split('T')[0];
        
        if (period === 'today') {
            filteredRecords = records.filter(record => record.date === today);
        } else if (period === 'week') {
            const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
            const weekAgoStr = weekAgo.toISOString().split('T')[0];
            filteredRecords = records.filter(record => record.date >= weekAgoStr);
        } else if (period === 'month') {
            const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
            const monthAgoStr = monthAgo.toISOString().split('T')[0];
            filteredRecords = records.filter(record => record.date >= monthAgoStr);
        }
        
        // 计算统计数据
        const totalPractices = filteredRecords.length;
        const correctPractices = filteredRecords.filter(r => r.correct).length;
        const confidentPractices = filteredRecords.filter(r => r.confident).length;
        const uniqueWords = new Set(filteredRecords.map(r => r.word)).size;
        
        const stats = {
            totalPractices,
            correctPractices,
            confidentPractices,
            uniqueWords,
            accuracy: totalPractices > 0 ? Math.round((correctPractices / totalPractices) * 100) : 0,
            confidence: totalPractices > 0 ? Math.round((confidentPractices / totalPractices) * 100) : 0,
            period: period || 'all'
        };
        
        console.log(`成功返回学习统计: ${JSON.stringify(stats)}`);
        
        res.json({
            success: true,
            message: '获取学习统计成功',
            data: stats
        });
        
    } catch (error) {
        console.error('获取学习统计失败:', error);
        
        if (error.message.includes('无效的记录类型')) {
            res.status(400).json({
                success: false,
                error: 'Bad Request',
                message: error.message
            });
        } else {
            res.status(500).json({
                success: false,
                error: 'Internal Server Error',
                message: '获取学习统计失败: ' + error.message
            });
        }
    }
});

/**
 * DELETE /api/records/:type - 清空学习记录（可选功能）
 */
router.delete('/:type', async (req, res) => {
    try {
        const { type } = req.params;
        
        console.log(`收到清空学习记录请求: type=${type}`);
        
        // 验证记录类型
        const filename = validateRecordType(type);
        
        // 备份现有文件
        await csvManager.backupFile(filename);
        
        // 重新创建空文件
        await csvManager.createEmptyCSV(filename);
        
        console.log(`成功清空学习记录: ${type}`);
        
        res.json({
            success: true,
            message: '学习记录清空成功',
            data: { type: type }
        });
        
    } catch (error) {
        console.error('清空学习记录失败:', error);
        
        if (error.message.includes('无效的记录类型')) {
            res.status(400).json({
                success: false,
                error: 'Bad Request',
                message: error.message
            });
        } else {
            res.status(500).json({
                success: false,
                error: 'Internal Server Error',
                message: '清空学习记录失败: ' + error.message
            });
        }
    }
});

module.exports = router;