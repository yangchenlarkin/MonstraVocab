const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// ==================== 中间件配置 ====================
// 启用CORS，允许跨域请求
app.use(cors());

// 解析JSON请求体
app.use(express.json());

// 解析URL编码的请求体
app.use(express.urlencoded({ extended: true }));

// 提供静态文件服务
app.use(express.static(path.join(__dirname, 'public')));

// 请求日志中间件
app.use((req, res, next) => {
    console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
    next();
});

// ==================== API路由 ====================
// 词汇管理API路由
app.use('/api/words', require('./routes/words'));

// 学习记录API路由
app.use('/api/records', require('./routes/records'));

// ==================== 静态文件路由 ====================
// 主页路由
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// 404处理
app.use((req, res) => {
    res.status(404).json({
        success: false,
        error: 'Not Found',
        message: '请求的资源不存在'
    });
});

// ==================== 错误处理中间件 ====================
app.use((err, req, res, next) => {
    console.error('服务器错误:', err);
    res.status(500).json({
        success: false,
        error: 'Internal Server Error',
        message: '服务器内部错误'
    });
});

// ==================== 启动服务器 ====================
app.listen(PORT, () => {
    console.log('='.repeat(50));
    console.log('🚀 词汇学习系统后端服务启动成功!');
    console.log(`📡 服务器运行在: http://localhost:${PORT}`);
    console.log(`📁 静态文件目录: ${path.join(__dirname, 'public')}`);
    console.log(`📊 数据文件目录: ${path.join(__dirname, 'data')}`);
    console.log(`⏰ 启动时间: ${new Date().toLocaleString()}`);
    console.log('='.repeat(50));
});

// 优雅关闭处理
process.on('SIGTERM', () => {
    console.log('收到SIGTERM信号，正在关闭服务器...');
    process.exit(0);
});

process.on('SIGINT', () => {
    console.log('收到SIGINT信号，正在关闭服务器...');
    process.exit(0);
});