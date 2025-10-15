const express = require('express');
const CSVManager = require('../utils/csvManager');

const router = express.Router();
const csvManager = new CSVManager();

/**
 * GET /api/words - 获取所有词汇
 */
router.get('/', async (req, res) => {
    try {
        console.log('🔥🔥🔥 新版本API - 获取词汇列表请求 🔥🔥🔥');
        
        // 直接读取文件
        const fs = require('fs').promises;
        const path = require('path');
        const filePath = path.join(__dirname, '..', 'data', 'wordlist.csv');
        
        console.log('文件路径:', filePath);
        const fileContent = await fs.readFile(filePath, 'utf8');
        console.log('文件内容长度:', fileContent.length);
        console.log('文件前100字符:', fileContent.substring(0, 100));
        
        const lines = fileContent.trim().split('\n');
        console.log('文件行数:', lines.length);
        console.log('表头:', lines[0]);
        
        const words = [];
        
        // 从第二行开始解析（跳过表头）
        for (let i = 1; i < lines.length; i++) {
            const line = lines[i].trim();
            if (line) {
                const columns = line.split(',');
                console.log(`第${i}行解析:`, columns);
                
                if (columns.length >= 2) {
                    const wordObj = {
                        word: columns[0] ? columns[0].trim() : '',
                        chinese: columns[1] ? columns[1].trim() : '',
                        phonetic: columns[2] ? columns[2].trim() : ''
                    };
                    words.push(wordObj);
                    
                    if (i <= 2) {
                        console.log(`词汇对象 ${i}:`, wordObj);
                    }
                }
            }
        }
        
        console.log(`=== 成功解析 ${words.length} 个词汇 ===`);
        
        res.json({
            success: true,
            message: '获取词汇列表成功',
            data: words,
            total: words.length
        });
        
    } catch (error) {
        console.error('获取词汇列表失败:', error);
        res.status(500).json({
            success: false,
            error: 'Internal Server Error',
            message: '获取词汇列表失败: ' + error.message
        });
    }
});

/**
 * POST /api/words - 添加新词汇
 */
router.post('/', async (req, res) => {
    try {
        const { word, chinese, phonetic } = req.body;
        
        console.log('收到添加词汇请求:', { word, chinese, phonetic });
        
        // 验证请求数据
        if (!word || !chinese) {
            return res.status(400).json({
                success: false,
                error: 'Bad Request',
                message: '请提供完整的词汇信息（word和chinese字段）'
            });
        }
        
        // 检查词汇是否已存在
        const exists = await csvManager.wordExists(word);
        if (exists) {
            return res.status(409).json({
                success: false,
                error: 'Conflict',
                message: '该词汇已存在'
            });
        }
        
        // 添加词汇到CSV文件
        await csvManager.appendToCSV('wordlist.csv', [word, chinese, phonetic || '']);
        
        console.log(`成功添加词汇: ${word} - ${chinese} - ${phonetic || ''}`);
        
        res.status(201).json({
            success: true,
            message: '词汇添加成功',
            data: {
                word: word,
                chinese: chinese,
                phonetic: phonetic || ''
            }
        });
        
    } catch (error) {
        console.error('添加词汇失败:', error);
        
        // 根据错误类型返回不同状态码
        if (error.message.includes('不能为空') || error.message.includes('长度')) {
            res.status(400).json({
                success: false,
                error: 'Bad Request',
                message: error.message
            });
        } else {
            res.status(500).json({
                success: false,
                error: 'Internal Server Error',
                message: '添加词汇失败: ' + error.message
            });
        }
    }
});

/**
 * GET /api/words/stats - 获取词汇统计信息
 */
router.get('/stats', async (req, res) => {
    try {
        console.log('收到获取词汇统计请求');
        
        const stats = await csvManager.getFileStats('wordlist.csv');
        
        res.json({
            success: true,
            message: '获取词汇统计成功',
            data: {
                totalWords: stats.rowCount,
                fileSize: stats.size,
                lastModified: stats.modified,
                exists: stats.exists
            }
        });
        
    } catch (error) {
        console.error('获取词汇统计失败:', error);
        res.status(500).json({
            success: false,
            error: 'Internal Server Error',
            message: '获取词汇统计失败: ' + error.message
        });
    }
});

/**
 * DELETE /api/words/:word - 删除指定词汇（可选功能）
 */
router.delete('/:word', async (req, res) => {
    try {
        const wordParam = req.params.word || '';
        const word = decodeURIComponent(wordParam);
        
        console.log('收到删除词汇请求:', word);
        
        await csvManager.deleteWord(word);
        
        console.log(`成功删除词汇: ${word}`);
        
        res.json({
            success: true,
            message: '词汇删除成功',
            data: { word: word }
        });
        
    } catch (error) {
        console.error('删除词汇失败:', error);
        
        if (error.message.includes('不存在')) {
            res.status(404).json({
                success: false,
                error: 'Not Found',
                message: error.message
            });
        } else {
            res.status(500).json({
                success: false,
                error: 'Internal Server Error',
                message: '删除词汇失败: ' + error.message
            });
        }
    }
});

/**
 * PUT /api/words/:word - 更新指定词汇
 */
router.put('/:word', async (req, res) => {
    try {
        const wordParam = req.params.word || '';
        const originalWord = decodeURIComponent(wordParam);
        const { word, chinese, phonetic } = req.body || {};

        console.log('收到更新词汇请求:', {
            originalWord,
            updates: { word, chinese, phonetic }
        });

        if (!originalWord) {
            return res.status(400).json({
                success: false,
                error: 'Bad Request',
                message: '请提供要更新的词汇'
            });
        }

        const updatedWord = await csvManager.updateWord(originalWord, {
            word,
            chinese,
            phonetic
        });

        console.log(`成功更新词汇: ${originalWord} -> ${JSON.stringify(updatedWord)}`);

        res.json({
            success: true,
            message: '词汇更新成功',
            data: updatedWord
        });
    } catch (error) {
        console.error('更新词汇失败:', error);

        if (error.message.includes('不存在')) {
            res.status(404).json({
                success: false,
                error: 'Not Found',
                message: error.message
            });
        } else if (error.message.includes('已存在')) {
            res.status(409).json({
                success: false,
                error: 'Conflict',
                message: error.message
            });
        } else if (error.message.includes('不能为空')) {
            res.status(400).json({
                success: false,
                error: 'Bad Request',
                message: error.message
            });
        } else {
            res.status(500).json({
                success: false,
                error: 'Internal Server Error',
                message: '更新词汇失败: ' + error.message
            });
        }
    }
});

module.exports = router;
