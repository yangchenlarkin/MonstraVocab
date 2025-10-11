# Requirements Document

## Introduction

本项目旨在开发一个基于网页的词汇学习系统，帮助用户有效地学习和记忆词汇。系统将提供词汇管理、双向学习模式和学习历史追踪功能，通过后端API服务提供CSV文件的读写能力，实现可靠的数据持久化存储。

## Requirements

### Requirement 1

**User Story:** 作为一个学习者，我希望能够添加新的词汇到系统中，以便建立我的个人词汇库。

#### Acceptance Criteria

1. WHEN 用户访问添加词汇页面 THEN 系统 SHALL 显示包含英文单词和中文释义输入框的表单
2. WHEN 用户输入英文单词和中文释义并点击添加按钮 THEN 系统 SHALL 验证输入内容不为空
3. WHEN 输入验证通过 THEN 系统 SHALL 将词汇保存到wordlist.csv文件中
4. WHEN 词汇成功添加 THEN 系统 SHALL 显示成功提示信息并清空输入框
5. WHEN 用户尝试添加已存在的单词 THEN 系统 SHALL 显示错误提示信息并拒绝添加
6. IF 保存过程中发生错误 THEN 系统 SHALL 显示错误提示信息

### Requirement 2

**User Story:** 作为一个学习者，我希望能够进行英译中的单词学习，以便提高我的英语词汇理解能力。

#### Acceptance Criteria

1. WHEN 用户选择英译中学习模式 THEN 系统 SHALL 显示英文单词并隐藏中文释义
2. WHEN 用户点击"显示答案"按钮 THEN 系统 SHALL 显示对应的中文释义
3. WHEN 答案显示后 THEN 系统 SHALL 提供"认识"、"模糊"、"不认识"三个选项按钮
4. WHEN 用户选择任一选项 THEN 系统 SHALL 记录学习结果并进入下一个单词
5. WHEN 所有单词学习完成 THEN 系统 SHALL 显示学习完成提示
6. IF 没有可学习的单词 THEN 系统 SHALL 显示空状态提示

### Requirement 3

**User Story:** 作为一个学习者，我希望能够进行中译英的单词学习，以便提高我的英语词汇表达能力。

#### Acceptance Criteria

1. WHEN 用户选择中译英学习模式 THEN 系统 SHALL 显示中文释义并隐藏英文单词
2. WHEN 用户点击"显示答案"按钮 THEN 系统 SHALL 显示对应的英文单词
3. WHEN 答案显示后 THEN 系统 SHALL 提供"认识"、"模糊"、"不认识"三个选项按钮
4. WHEN 用户选择任一选项 THEN 系统 SHALL 记录学习结果并进入下一个单词
5. WHEN 所有单词学习完成 THEN 系统 SHALL 显示学习完成提示
6. IF 没有可学习的单词 THEN 系统 SHALL 显示空状态提示

### Requirement 4

**User Story:** 作为一个学习者，我希望系统能够记录我的学习历史，以便跟踪我的学习进度和复习安排。

#### Acceptance Criteria

1. WHEN 用户完成一个单词的学习 THEN 系统 SHALL 记录单词、学习日期、正确性和信心度到对应的CSV文件
2. WHEN 学习模式为英译中 THEN 系统 SHALL 将记录保存到e2c_record.csv文件
3. WHEN 学习模式为中译英 THEN 系统 SHALL 将记录保存到c2e_record.csv文件
4. WHEN 保存学习记录 THEN 系统 SHALL 包含以下字段：单词、日期、是否正确(1/0)、是否自信(1/0)
5. IF 保存过程中发生错误 THEN 系统 SHALL 显示错误提示但不影响学习流程继续

### Requirement 5

**User Story:** 作为一个学习者，我希望能够查看我的词汇列表，以便管理和浏览我已添加的所有词汇。

#### Acceptance Criteria

1. WHEN 用户访问词汇列表页面 THEN 系统 SHALL 显示所有已添加的词汇
2. WHEN 显示词汇列表 THEN 系统 SHALL 包含英文单词、中文释义和学习进度信息
3. WHEN 用户在搜索框中输入内容 THEN 系统 SHALL 实时过滤显示匹配的词汇
4. WHEN 搜索内容匹配英文或中文 THEN 系统 SHALL 显示相关词汇
5. IF 没有匹配的词汇 THEN 系统 SHALL 显示"未找到匹配词汇"提示
6. IF 词汇列表为空 THEN 系统 SHALL 显示"暂无词汇"提示

### Requirement 6

**User Story:** 作为一个学习者，我希望能够查看学习统计信息，以便了解我的整体学习进度和表现。

#### Acceptance Criteria

1. WHEN 用户访问统计页面 THEN 系统 SHALL 显示总词汇数、今日学习数、学习进度等统计信息
2. WHEN 计算学习进度 THEN 系统 SHALL 基于学习历史记录分析每个单词的掌握程度
3. WHEN 显示统计信息 THEN 系统 SHALL 包含正确率、学习天数、复习次数等指标
4. WHEN 统计数据更新 THEN 系统 SHALL 实时反映最新的学习状态
5. IF 没有学习记录 THEN 系统 SHALL 显示初始状态的统计信息

### Requirement 7

**User Story:** 作为一个学习者，我希望系统界面简洁美观且易于使用，以便获得良好的学习体验。

#### Acceptance Criteria

1. WHEN 用户访问网页 THEN 系统 SHALL 显示响应式设计的现代化界面
2. WHEN 用户在不同设备上访问 THEN 系统 SHALL 适配移动端和桌面端显示
3. WHEN 用户进行操作 THEN 系统 SHALL 提供清晰的视觉反馈和状态提示
4. WHEN 页面加载或切换 THEN 系统 SHALL 提供平滑的过渡动画效果
5. WHEN 用户进行学习 THEN 系统 SHALL 提供专注的学习环境和清晰的操作指引

### Requirement 8

**User Story:** 作为系统管理员，我希望有一个后端服务来处理CSV文件的读写操作，以便提供可靠的数据持久化和并发访问支持。

#### Acceptance Criteria

1. WHEN 前端请求读取词汇数据 THEN 后端 SHALL 从wordlist.csv文件读取数据并返回JSON格式
2. WHEN 前端请求添加新词汇 THEN 后端 SHALL 验证数据并将其追加到wordlist.csv文件
3. WHEN 前端请求保存学习记录 THEN 后端 SHALL 将记录追加到对应的CSV文件(e2c_record.csv或c2e_record.csv)
4. WHEN 前端请求读取学习历史 THEN 后端 SHALL 从学习记录CSV文件读取数据并返回JSON格式
5. WHEN 多个用户同时操作 THEN 后端 SHALL 确保文件操作的原子性和数据一致性
6. IF CSV文件不存在 THEN 后端 SHALL 自动创建文件并添加适当的表头
7. IF 文件操作失败 THEN 后端 SHALL 返回适当的HTTP错误状态码和错误信息

### Requirement 9

**User Story:** 作为开发者，我希望后端API提供RESTful接口，以便前端能够方便地进行数据交互。

#### Acceptance Criteria

1. WHEN 前端发送GET请求到/api/words THEN 后端 SHALL 返回所有词汇的JSON数组
2. WHEN 前端发送POST请求到/api/words THEN 后端 SHALL 添加新词汇并返回操作结果
3. WHEN 前端发送GET请求到/api/records/:type THEN 后端 SHALL 返回指定类型的学习记录
4. WHEN 前端发送POST请求到/api/records/:type THEN 后端 SHALL 保存学习记录并返回操作结果
5. WHEN API请求包含无效数据 THEN 后端 SHALL 返回400状态码和详细的验证错误信息
6. WHEN API请求成功处理 THEN 后端 SHALL 返回200状态码和相应的数据或确认信息
7. WHEN 发生服务器错误 THEN 后端 SHALL 返回500状态码和通用错误信息

### Requirement 10

**User Story:** 作为系统用户，我希望后端服务能够处理CORS和静态文件服务，以便前端应用能够正常运行。

#### Acceptance Criteria

1. WHEN 前端从不同域名访问API THEN 后端 SHALL 设置适当的CORS头部允许跨域请求
2. WHEN 用户访问根路径 THEN 后端 SHALL 提供静态HTML文件服务
3. WHEN 用户请求CSS、JS等静态资源 THEN 后端 SHALL 正确提供这些文件并设置适当的Content-Type
4. WHEN 后端启动 THEN 系统 SHALL 在控制台显示服务器运行状态和端口信息
5. IF 请求的静态文件不存在 THEN 后端 SHALL 返回404状态码