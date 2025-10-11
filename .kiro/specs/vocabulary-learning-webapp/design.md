# Design Document

## Overview

词汇学习网页应用是一个前后端分离的Web应用程序，前端使用HTML、CSS和JavaScript构建，后端使用Node.js和Express框架提供RESTful API服务。后端负责CSV文件的读写操作和数据管理，前端专注于用户界面和交互逻辑。应用采用模块化设计，包含词汇管理、学习模式、历史记录和统计分析等核心功能模块。

## Architecture

### 系统架构
```
┌─────────────────────────────────────────┐
│              前端界面层                    │
│  ┌─────────┬─────────┬─────────┬─────────┐ │
│  │学习模式  │词汇管理  │统计分析  │历史记录  │ │
│  └─────────┴─────────┴─────────┴─────────┘ │
└─────────────────────────────────────────┘
                      │ HTTP/JSON
                      ▼
┌─────────────────────────────────────────┐
│              后端API层                    │
│  ┌─────────┬─────────┬─────────┬─────────┐ │
│  │路由控制  │数据验证  │错误处理  │静态服务  │ │
│  └─────────┴─────────┴─────────┴─────────┘ │
└─────────────────────────────────────────┘
┌─────────────────────────────────────────┐
│              业务逻辑层                    │
│  ┌─────────┬─────────┬─────────┬─────────┐ │
│  │词汇管理  │记录管理  │文件操作  │数据解析  │ │
│  └─────────┴─────────┴─────────┴─────────┘ │
└─────────────────────────────────────────┘
┌─────────────────────────────────────────┐
│              数据存储层                    │
│  ┌─────────┬─────────┬─────────────────┐  │
│  │wordlist │e2c_record│c2e_record.csv  │  │
│  │.csv     │.csv     │                │  │
│  └─────────┴─────────┴─────────────────┘  │
└─────────────────────────────────────────┘
```

### 技术栈选择
- **前端框架**: 原生HTML/CSS/JavaScript (轻量级，无依赖)
- **后端框架**: Node.js + Express.js (轻量级，易于部署)
- **数据存储**: CSV文件 (简单易用，可读性强)
- **API通信**: RESTful API + JSON (标准化接口)
- **样式设计**: CSS3 + Flexbox/Grid (响应式设计)

## Components and Interfaces

### 1. 应用主框架 (App Framework)
```javascript
class VocabularyApp {
  constructor() {
    this.wordList = [];
    this.e2cRecords = [];
    this.c2eRecords = [];
    this.currentMode = 'e2c';
  }
  
  async init() {
    await this.loadAllData();
    this.initNavigation();
    this.initLearningMode();
  }
}
```

### 2. 词汇管理模块 (Vocabulary Manager)
```javascript
class VocabularyManager {
  async addWord(english, chinese) {
    // 验证输入
    // 检查重复
    // 添加到wordList
    // 保存到CSV
  }
  
  async loadWordList() {
    // 从wordlist.csv读取数据
    // 解析CSV格式
    // 返回词汇数组
  }
  
  async saveWordList() {
    // 将wordList转换为CSV格式
    // 写入wordlist.csv文件
  }
}
```

### 3. 学习引擎 (Learning Engine)
```javascript
class LearningEngine {
  constructor(mode) {
    this.mode = mode; // 'e2c' or 'c2e'
    this.currentIndex = 0;
    this.todayWords = [];
  }
  
  loadTodayWords() {
    // 筛选需要学习的单词
    // 随机打乱顺序
  }
  
  showCurrentWord() {
    // 显示当前单词
    // 隐藏答案
  }
  
  recordAnswer(correct, confident) {
    // 记录学习结果
    // 保存到对应CSV文件
    // 进入下一个单词
  }
}
```

### 4. API客户端模块 (API Client)
```javascript
class APIClient {
  constructor(baseURL = '/api') {
    this.baseURL = baseURL;
  }
  
  async getWords() {
    // GET /api/words - 获取所有词汇
  }
  
  async addWord(word, chinese) {
    // POST /api/words - 添加新词汇
  }
  
  async getRecords(type) {
    // GET /api/records/:type - 获取学习记录
  }
  
  async saveRecord(type, record) {
    // POST /api/records/:type - 保存学习记录
  }
}
```

### 5. 后端API控制器 (Backend Controllers)
```javascript
// words.js - 词汇管理控制器
class WordsController {
  async getAllWords(req, res) {
    // 读取wordlist.csv并返回JSON
  }
  
  async addWord(req, res) {
    // 验证输入并添加到wordlist.csv
  }
}

// records.js - 学习记录控制器  
class RecordsController {
  async getRecords(req, res) {
    // 读取对应的记录CSV文件
  }
  
  async saveRecord(req, res) {
    // 保存记录到对应的CSV文件
  }
}
```

### 6. 后端数据管理模块 (Backend Data Manager)
```javascript
class CSVManager {
  async readCSV(filename) {
    // 读取CSV文件
    // 解析CSV内容
    // 返回数据数组
  }
  
  async writeCSV(filename, data) {
    // 将数据转换为CSV格式
    // 原子性写入文件
  }
  
  async appendToCSV(filename, row) {
    // 追加单行数据到CSV文件
  }
  
  parseCSV(content) {
    // 处理CSV解析逻辑
    // 支持引号和逗号转义
  }
}
```

### 7. 统计分析模块 (Statistics Analyzer)
```javascript
class StatisticsAnalyzer {
  calculateProgress() {
    // 计算学习进度
    // 分析掌握程度
  }
  
  getTodayStats() {
    // 获取今日学习统计
  }
  
  getOverallStats() {
    // 获取总体学习统计
  }
}
```

## API Design

### RESTful API端点

#### 词汇管理API
```
GET /api/words
- 描述: 获取所有词汇列表
- 响应: 200 OK
- 数据格式: [{"word": "algorithm", "chinese": "算法"}, ...]

POST /api/words  
- 描述: 添加新词汇
- 请求体: {"word": "algorithm", "chinese": "算法"}
- 响应: 201 Created / 400 Bad Request / 409 Conflict
- 数据格式: {"success": true, "message": "词汇添加成功"}
```

#### 学习记录API
```
GET /api/records/:type
- 描述: 获取学习记录 (type: e2c 或 c2e)
- 响应: 200 OK
- 数据格式: [{"word": "algorithm", "date": "2024-01-15", "correct": 1, "confident": 1}, ...]

POST /api/records/:type
- 描述: 保存学习记录
- 请求体: {"word": "algorithm", "correct": 1, "confident": 1}
- 响应: 201 Created / 400 Bad Request
- 数据格式: {"success": true, "message": "记录保存成功"}
```

#### 静态文件服务
```
GET /
- 描述: 提供主页HTML文件

GET /styles.css, /app.js, etc.
- 描述: 提供静态资源文件
```

### 错误响应格式
```json
{
  "success": false,
  "error": "错误类型",
  "message": "详细错误信息"
}
```

### HTTP状态码使用
- 200 OK: 成功获取数据
- 201 Created: 成功创建资源
- 400 Bad Request: 请求数据无效
- 404 Not Found: 资源不存在
- 409 Conflict: 资源冲突（如重复添加）
- 500 Internal Server Error: 服务器内部错误

## Data Models

### 1. 词汇数据模型 (Word Model)
```csv
# wordlist.csv
word,chinese
algorithm,算法
recursion,递归
```

**字段说明:**
- `word`: 英文单词或短语
- `chinese`: 对应的中文释义

### 2. 学习记录模型 (Learning Record Model)
```csv
# e2c_record.csv / c2e_record.csv
word,date,correct,confident
algorithm,2024-01-15,1,1
recursion,2024-01-15,0,0
```

**字段说明:**
- `word`: 学习的单词
- `date`: 学习日期 (YYYY-MM-DD格式)
- `correct`: 是否答对 (1=正确, 0=错误)
- `confident`: 是否自信 (1=自信, 0=不自信)

### 3. 内存数据结构
```javascript
// 词汇列表
wordList = [
  ['algorithm', '算法'],
  ['recursion', '递归']
];

// 学习记录
e2cRecords = [
  ['algorithm', '2024-01-15', '1', '1'],
  ['recursion', '2024-01-15', '0', '0']
];
```

## User Interface Design

### 1. 页面布局结构
```
┌─────────────────────────────────────┐
│              页面标题                 │
│           统计信息面板                │
├─────────────────────────────────────┤
│  学习  │ 添加 │ 列表 │ 统计 │ 设置   │
├─────────────────────────────────────┤
│                                    │
│            主内容区域                │
│                                    │
│                                    │
└─────────────────────────────────────┘
```

### 2. 学习界面设计
```
┌─────────────────────────────────────┐
│        [英译中] [中译英]              │
├─────────────────────────────────────┤
│                                    │
│          algorithm                 │
│                                    │
│         [显示答案]                   │
│                                    │
│    [😕不认识] [🤔模糊] [😊认识]        │
│                                    │
│         进度: 1/10                  │
└─────────────────────────────────────┘
```

### 3. 添加词汇界面
```
┌─────────────────────────────────────┐
│  英文单词: [________________]        │
│                                    │
│  中文释义: [________________]        │
│           [________________]        │
│                                    │
│           [添加单词]                 │
└─────────────────────────────────────┘
```

## Error Handling

### 1. 后端文件操作错误处理
- **文件不存在**: 自动创建新文件并初始化CSV表头
- **文件读取失败**: 返回500错误，记录详细日志
- **文件写入失败**: 返回500错误，保持数据一致性
- **并发写入冲突**: 使用文件锁机制确保原子性操作

### 2. API请求错误处理
- **无效JSON格式**: 返回400错误和格式错误信息
- **缺少必需字段**: 返回400错误和字段验证信息
- **重复词汇添加**: 返回409错误和冲突提示
- **服务器内部错误**: 返回500错误和通用错误信息

### 3. 前端错误处理
- **网络请求失败**: 显示"网络连接错误"提示
- **API响应错误**: 根据错误码显示相应提示信息
- **数据加载失败**: 显示重试按钮和错误说明
- **学习流程中断**: 保存当前进度，提供恢复选项

### 4. 数据验证错误处理
- **空输入**: 前后端双重验证，显示"请填写完整信息"
- **格式错误**: 显示"输入格式不正确"提示
- **数据长度限制**: 限制输入长度并提供提示

### 5. 学习流程错误处理
- **无可学习单词**: 显示"暂无需要学习的单词"
- **学习记录保存失败**: 显示警告但允许继续学习
- **API超时**: 提供重试机制和离线模式提示

## Testing Strategy

### 1. 单元测试重点
- CSV文件读写功能
- 数据解析和验证逻辑
- 学习算法和统计计算
- 用户输入验证

### 2. 集成测试重点
- 完整的学习流程测试
- 数据持久化测试
- 页面导航和状态管理
- 错误恢复机制测试

### 3. 用户体验测试
- 响应式设计在不同设备上的表现
- 学习流程的流畅性
- 错误提示的清晰度
- 界面操作的直观性

### 4. 性能测试
- 大量词汇数据的加载性能
- CSV文件读写性能
- 内存使用优化
- 页面渲染性能

## Backend Configuration

### 服务器配置
```javascript
// server.js
const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// 中间件配置
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// API路由
app.use('/api/words', require('./routes/words'));
app.use('/api/records', require('./routes/records'));

// 启动服务器
app.listen(PORT, () => {
  console.log(`服务器运行在端口 ${PORT}`);
});
```

### 目录结构
```
project/
├── server.js          # 主服务器文件
├── routes/            # API路由
│   ├── words.js       # 词汇管理路由
│   └── records.js     # 学习记录路由
├── utils/             # 工具函数
│   └── csvManager.js  # CSV文件操作
├── data/              # CSV数据文件
│   ├── wordlist.csv
│   ├── e2c_record.csv
│   └── c2e_record.csv
└── public/            # 前端静态文件
    ├── index.html
    ├── styles.css
    ├── app.js
    └── learning-engine.js
```

## Security Considerations

### 1. 数据安全
- 数据存储在服务器本地，通过API控制访问
- CSV文件格式简单透明，便于备份和迁移
- 实现数据导出API，支持数据备份

### 2. 输入安全
- 后端对所有输入进行严格验证和清理
- 防止CSV注入攻击，转义特殊字符
- 限制输入长度和格式，防止恶意数据
- 使用参数化查询避免注入攻击

### 3. API安全
- 实现适当的CORS策略，限制跨域访问
- 添加请求频率限制，防止滥用
- 验证Content-Type，确保请求格式正确
- 记录API访问日志，便于监控和调试

### 4. 文件系统安全
- 限制文件操作范围在指定目录内
- 使用原子性文件操作，防止数据损坏
- 实现文件锁机制，处理并发访问
- 定期备份CSV文件，防止数据丢失